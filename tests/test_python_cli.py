from __future__ import annotations

import json
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

from exocheck.mutate import BaselineTestError, run_mutation_testing
from exocheck.oracle import PROTOCOL_VERSION, evaluate_bundle, evaluate_lab_dir, sha256_hex

REPO_ROOT = Path(__file__).resolve().parent.parent
LAB01 = REPO_ROOT / "labs" / "01-frozen-oracle"


def _run_ts_check(args: list[str]) -> dict:
    proc = subprocess.run(
        ["bun", "run", str(REPO_ROOT / "scripts" / "check-lab.ts"), str(LAB01), *args, "--json"],
        capture_output=True,
        text=True,
        check=False,
    )
    return json.loads(proc.stdout)


def test_seeded_false_green_parity_between_python_and_ts() -> None:
    ts_verdict = _run_ts_check(["--seeded"])
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(
            [
                sys.executable,
                str(LAB01 / "work" / "run_scenarios.py"),
                str(LAB01 / "work" / "resumen.py"),
                str(LAB01 / "work" / "data"),
                tmp,
            ],
            check=True,
        )
        py_verdict = evaluate_lab_dir(LAB01, tmp)

    assert py_verdict["status"] == "FAIL"
    assert ts_verdict["status"] == "FAIL"
    assert py_verdict["manifest_verified"] is True
    assert py_verdict["scenarios_checked"] == 4
    assert py_verdict["scenarios_passed"] == 1
    assert [o["scenario"] for o in py_verdict["observations"]] == [
        "mixed_cutoff",
        "inverted_sequence",
        "pliego_011",
    ]
    assert [o["scenario"] for o in ts_verdict["observations"]] == [
        "mixed_cutoff",
        "inverted_sequence",
        "pliego_011",
    ]


def test_solution_passes_both_python_and_ts_evaluators() -> None:
    ts_verdict = _run_ts_check(["--solution"])
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(
            [
                sys.executable,
                str(LAB01 / "work" / "run_scenarios.py"),
                str(LAB01 / "solution" / "resumen.py"),
                str(LAB01 / "work" / "data"),
                tmp,
            ],
            check=True,
        )
        py_verdict = evaluate_lab_dir(LAB01, tmp)

    assert py_verdict == ts_verdict
    assert py_verdict["status"] == "PASS"
    assert py_verdict["scenarios_passed"] == 4


def test_python_oracle_rejects_bool_nan_bom_floats_and_tamper() -> None:
    manifest = json.loads((LAB01 / "oracle" / "manifest.json").read_text(encoding="utf-8"))
    pinned = {rel: (LAB01 / rel).read_bytes() for rel in manifest["files"]}
    expected = json.loads((LAB01 / "oracle" / "expected.json").read_text(encoding="utf-8"))
    artifacts = {
        f"{k}.json": json.dumps({fk: fv for fk, fv in v.items() if fk != "kind"})
        for k, v in expected.items()
    }

    # NaN rejection
    bad_nan = dict(artifacts)
    bad_nan["consistent.json"] = '{"as_of":"2026-12-09","pim_c":NaN}'
    v_nan = evaluate_bundle(manifest, pinned, bad_nan)
    assert v_nan["status"] == "FAIL"
    assert v_nan["observations"][0]["code"] == "INVALID_JSON"

    # UTF-8 BOM rejection
    bad_bom = dict(artifacts)
    bad_bom["consistent.json"] = b"\xef\xbb\xbf" + artifacts["consistent.json"].encode("utf-8")
    v_bom = evaluate_bundle(manifest, pinned, bad_bom)
    assert v_bom["status"] == "FAIL"
    assert v_bom["observations"][0]["code"] == "INVALID_JSON"

    # Whole-number float (1.0) and scientific notation (1e2) rejection
    bad_dot_zero = dict(artifacts)
    bad_dot_zero["consistent.json"] = artifacts["consistent.json"].replace("5927072400", "5927072400.0")
    v_dz = evaluate_bundle(manifest, pinned, bad_dot_zero)
    assert v_dz["status"] == "FAIL"
    assert v_dz["observations"][0]["code"] == "INVALID_INTEGER"

    bad_sci = dict(artifacts)
    bad_sci["consistent.json"] = artifacts["consistent.json"].replace("5927072400", "59270724e2")
    v_sci = evaluate_bundle(manifest, pinned, bad_sci)
    assert v_sci["status"] == "FAIL"
    assert v_sci["observations"][0]["code"] == "INVALID_INTEGER"

    # Boolean inside metrics_c (Python isinstance(True, int) trap)
    bad_bool = dict(artifacts)
    c_obj = json.loads(bad_bool["consistent.json"])
    c_obj["metrics_c"]["pim_c"] = True
    bad_bool["consistent.json"] = json.dumps(c_obj)
    v_bool = evaluate_bundle(manifest, pinned, bad_bool)
    assert v_bool["status"] == "FAIL"
    assert v_bool["observations"][0]["code"] == "INVALID_INTEGER"

    # 1-byte tamper
    tampered = dict(pinned)
    tampered["oracle/expected.json"] = tampered["oracle/expected.json"] + b" "
    v_tamp = evaluate_bundle(manifest, tampered, artifacts)
    assert v_tamp["status"] == "ORACLE_TAMPERED"
    assert v_tamp["observations"][0]["code"] == "HASH_MISMATCH"

    # Empty scenarios
    empty_checks = json.dumps(
        {"protocol": PROTOCOL_VERSION, "lab_id": "empty", "output_root": "out", "scenarios": []}
    ).encode("utf-8")
    empty_exp = b"{}"
    empty_manifest = {
        "protocol": PROTOCOL_VERSION,
        "lab_id": "empty",
        "algorithm": "sha256",
        "files": {
            "oracle/checks.json": sha256_hex(empty_checks),
            "oracle/expected.json": sha256_hex(empty_exp),
        },
    }
    v_empty = evaluate_bundle(
        empty_manifest,
        {"oracle/checks.json": empty_checks, "oracle/expected.json": empty_exp},
        {},
    )
    assert v_empty["status"] == "INVALID_ORACLE"
    assert v_empty["observations"][0]["code"] == "EMPTY_SCENARIOS"


def test_mutator_rejects_empty_test_file() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        empty_test = Path(tmp) / "test_empty.py"
        empty_test.write_text("", encoding="utf-8")
        with pytest.raises(BaselineTestError):
            run_mutation_testing(LAB01 / "work" / "resumen.py", empty_test, timeout_s=5.0)


def test_mutator_pinned_counts_on_seeded_vs_solution() -> None:
    seeded_report = run_mutation_testing(
        LAB01 / "work" / "resumen.py",
        LAB01 / "work" / "test_resumen.py",
        timeout_s=5.0,
    )
    assert seeded_report.total == 26
    assert seeded_report.killed == 8
    assert seeded_report.killed_timeout == 0
    assert seeded_report.errors == 0
    assert seeded_report.survived == 18

    sol_report = run_mutation_testing(
        LAB01 / "solution" / "resumen.py",
        LAB01 / "solution" / "test_resumen.py",
        timeout_s=10.0,
    )
    assert sol_report.total == 37
    assert sol_report.killed_timeout == 0
    assert sol_report.errors == 0
    assert sol_report.killed >= 34
    clamp_mutants = [r for r in sol_report.results if r.operator == "insert_max_zero"]
    assert len(clamp_mutants) == 6
    assert all(r.outcome == "KILLED" for r in clamp_mutants)


def test_mutator_watchdog_kills_hanging_mutant_outside_score() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        d = Path(tmp)
        (d / "hang_mod.py").write_text(
            "import time\n\ndef compute(x: int) -> int:\n    if x == 1:\n        time.sleep(10)\n    return x + 1\n",
            encoding="utf-8",
        )
        (d / "test_hang.py").write_text(
            "from hang_mod import compute\n\ndef test_zero():\n    assert compute(0) == 1\n",
            encoding="utf-8",
        )
        report = run_mutation_testing(d / "hang_mod.py", d / "test_hang.py", timeout_s=1.0)
        assert report.killed_timeout >= 1
        # Timeouts are tracked separately from assertion-killed score
        assert report.killed + report.survived + report.killed_timeout + report.errors == report.total
