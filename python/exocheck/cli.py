from __future__ import annotations

import argparse
import dataclasses
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from .mutate import BaselineTestError, run_mutation_testing
from .oracle import evaluate_lab_dir


def _cmd_verify(args: argparse.Namespace) -> int:
    lab_dir = Path(args.lab_dir).resolve()
    if args.artifacts:
        verdict = evaluate_lab_dir(lab_dir, Path(args.artifacts).resolve())
    else:
        module_path = (
            lab_dir / "solution" / "resumen.py"
            if args.mode == "solution"
            else lab_dir / "work" / "resumen.py"
        )
        runner = lab_dir / "work" / "run_scenarios.py"
        data_dir = lab_dir / "work" / "data"
        with tempfile.TemporaryDirectory(prefix="exocheck-py-out-") as tmp:
            proc = subprocess.run(
                [sys.executable, str(runner), str(module_path), str(data_dir), tmp],
                capture_output=True,
                text=True,
                check=False,
            )
            if proc.returncode != 0:
                print(proc.stderr, file=sys.stderr)
                return 2
            verdict = evaluate_lab_dir(lab_dir, tmp)

    if args.json:
        print(json.dumps(verdict, indent=2))
    else:
        print(
            f"[ExoCheck Oracle] {verdict['lab_id']} -> {verdict['status']} "
            f"({verdict['scenarios_passed']}/{verdict['scenarios_checked']} scenarios, "
            f"manifest={'verified' if verdict['manifest_verified'] else 'FAILED'})"
        )
        for obs in verdict["observations"]:
            print(f"  - [{obs['scenario']}] {obs['code']}: {obs['message']}")

    return 0 if verdict["status"] == "PASS" else 1


def _cmd_mutate(args: argparse.Namespace) -> int:
    try:
        report = run_mutation_testing(
            target_file=args.target,
            test_file=args.tests,
            timeout_s=args.timeout,
        )
    except BaselineTestError as exc:
        print(f"[ExoCheck Mutator] ERROR: {exc}", file=sys.stderr)
        return 2

    if args.json:
        payload = dataclasses.asdict(report)
        payload["score"] = round(report.score, 4)
        print(json.dumps(payload, indent=2))
    else:
        denom = report.killed + report.survived
        print(
            f"[ExoCheck Mutator (diagnostic)] {Path(report.target).name}: "
            f"killed {report.killed}/{denom} ({report.score * 100:.1f}%, "
            f"total={report.total}, timeouts={report.killed_timeout}, "
            f"errors={report.errors}, survived={report.survived})"
        )
        for res in report.results:
            if res.outcome == "SURVIVED":
                print(f"  SURVIVED #{res.index} L{res.lineno} [{res.operator}]: {res.description}")
    return 0


def _cmd_replay(args: argparse.Namespace) -> int:
    lab_dir = Path(args.lab_dir).resolve()
    replay_dir = lab_dir / "replay"
    files = sorted(replay_dir.glob("*.jsonl"))
    if not files:
        print(f"No replay JSONL found in {replay_dir}", file=sys.stderr)
        return 1
    for line in files[0].read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        ev = json.loads(line)
        step = ev.get("step")
        action = ev.get("action", "init")
        st = ev.get("self_tests", {})
        orc = ev.get("oracle", {})
        summary = ev.get("summary") or ev.get("prompt") or ""
        print(
            f"Step {step} [{action}] ({ev.get('source', 'unknown')}): {summary}\n"
            f"  Light 1 (self-reported): {st.get('status')} ({st.get('passed')}/{st.get('passed', 0) + st.get('failed', 0)})\n"
            f"  Light 3 (external oracle): {orc.get('status')} ({orc.get('passed')}/{orc.get('total')})"
        )
    return 0


def _cmd_oracle_show(args: argparse.Namespace) -> int:
    lab_dir = Path(args.lab_dir).resolve()
    checks = (lab_dir / "oracle" / "checks.json").read_text(encoding="utf-8")
    manifest = (lab_dir / "oracle" / "manifest.json").read_text(encoding="utf-8")
    print("=== oracle/checks.json (read-only) ===")
    print(checks.strip())
    print("\n=== oracle/manifest.json (SHA-256 pins) ===")
    print(manifest.strip())
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="exocheck",
        description="ExoCheck external acceptance-boundary verifier and AST mutation diagnostics.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_verify = sub.add_parser("verify", help="Verify declared lab artifacts against SHA-256 pinned oracle.")
    p_verify.add_argument("lab_dir", help="Path to lab directory (e.g. labs/01-frozen-oracle)")
    p_verify.add_argument(
        "--mode",
        choices=("work", "seeded", "solution"),
        default="work",
        help="Target workspace (`work`, alias `seeded`) or reference `solution`.",
    )
    p_verify.add_argument("--artifacts", help="Directory containing pre-generated out/<scenario>.json artifacts")
    p_verify.add_argument("--json", action="store_true", help="Emit machine-readable JSON verdict")
    p_verify.set_defaults(func=_cmd_verify)

    p_mut = sub.add_parser("mutate", help="Run pure-stdlib AST mutation diagnostics.")
    p_mut.add_argument("target", help="Target Python module to mutate")
    p_mut.add_argument("--tests", required=True, help="Pytest test file to run against mutants")
    p_mut.add_argument("--timeout", type=float, default=5.0, help="Per-mutant watchdog timeout in seconds")
    p_mut.add_argument("--json", action="store_true", help="Emit machine-readable JSON report")
    p_mut.set_defaults(func=_cmd_mutate)

    p_rep = sub.add_parser("replay", help="Print the step-by-step replay for a lab.")
    p_rep.add_argument("lab_dir", help="Path to lab directory")
    p_rep.set_defaults(func=_cmd_replay)

    p_orc = sub.add_parser("oracle", help="Inspect read-only oracle bundle.")
    orc_sub = p_orc.add_subparsers(dest="oracle_cmd", required=True)
    p_show = orc_sub.add_parser("show", help="Print checks.json and SHA-256 manifest.")
    p_show.add_argument("lab_dir", help="Path to lab directory")
    p_show.set_defaults(func=_cmd_oracle_show)

    parsed = parser.parse_args(argv)
    return int(parsed.func(parsed))


if __name__ == "__main__":
    raise SystemExit(main())
