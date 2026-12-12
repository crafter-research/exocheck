from __future__ import annotations

import datetime as _dt
import hashlib
import json
import re
from pathlib import Path
from typing import Any

PROTOCOL_VERSION = "exocheck/0.1"

METRIC_KEYS = (
    "pim_c",
    "certificacion_c",
    "comp_anual_c",
    "comp_mensual_c",
    "devengado_c",
    "girado_c",
    "por_certificar_c",
    "certificado_sin_comprometer_c",
    "comp_anual_sin_mensual_c",
    "comprometido_sin_devengar_c",
    "devengado_sin_girar_c",
    "saldo_por_devengar_c",
)

SUMMARY_KEYS = ("as_of", "pliego_key", "metrics_c", "flags", "cuello")
ERROR_KEYS = ("error", "as_of_dates")
ALLOWED_CUELLO = (
    "por_certificar",
    "certificado_sin_comprometer",
    "comprometido_sin_devengar",
)

_HEX64_RE = re.compile(r"^[a-fA-F0-9]{64}$")
_DATE_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$")
_MAX_SAFE_INT = (1 << 53) - 1


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def is_safe_relative_path(rel_path: Any) -> bool:
    if not isinstance(rel_path, str) or not rel_path:
        return False
    if "\x00" in rel_path or "\\" in rel_path:
        return False
    if rel_path.startswith("/") or rel_path.endswith("/"):
        return False
    for part in rel_path.split("/"):
        if part in ("", ".", ".."):
            return False
    return True


def is_valid_iso_date(value: Any) -> bool:
    if not isinstance(value, str):
        return False
    match = _DATE_RE.match(value)
    if not match:
        return False
    year, month, day = int(match.group(1)), int(match.group(2)), int(match.group(3))
    try:
        _dt.date(year, month, day)
    except ValueError:
        return False
    return True


def _is_safe_int(value: Any) -> bool:
    return (
        isinstance(value, int)
        and not isinstance(value, bool)
        and -_MAX_SAFE_INT <= value <= _MAX_SAFE_INT
    )


def _validate_exact_keys(
    obj: dict[str, Any],
    expected_keys: tuple[str, ...],
    scenario_id: str,
    prefix: str = "",
) -> dict[str, Any] | None:
    expected_set = set(expected_keys)
    actual_keys = list(obj.keys())
    actual_set = set(actual_keys)
    missing = [k for k in expected_keys if k not in actual_set]
    extra = [k for k in actual_keys if k not in expected_set]
    if missing:
        field = f"{prefix}.{missing[0]}" if prefix else missing[0]
        return {
            "scenario": scenario_id,
            "code": "MISSING_KEY",
            "field": field,
            "message": f"Missing required keys: {', '.join(missing)}",
        }
    if extra:
        field = f"{prefix}.{extra[0]}" if prefix else extra[0]
        return {
            "scenario": scenario_id,
            "code": "EXTRA_KEY",
            "field": field,
            "message": f"Unexpected extra keys: {', '.join(extra)}",
        }
    return None


def has_non_integer_json_number(json_text: str) -> bool:
    """Scan JSON text outside strings for decimal points or exponent notation."""
    in_string = False
    escaped = False
    for idx, ch in enumerate(json_text):
        if in_string:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_string = False
            continue
        if ch == '"':
            in_string = True
            continue
        if ch == ".":
            return True
        if ch in ("e", "E") and idx > 0 and "0" <= json_text[idx - 1] <= "9":
            return True
    return False


def _strict_json_loads(raw: bytes | str) -> tuple[str, Any]:
    text = raw.decode("utf-8") if isinstance(raw, (bytes, bytearray)) else raw
    if text.startswith("\ufeff"):
        raise ValueError("UTF-8 BOM is not allowed in JSON artifacts")

    def _reject_constant(token: str) -> Any:
        raise ValueError(f"Non-standard JSON constant not allowed: {token}")

    return text, json.loads(text, parse_constant=_reject_constant)


def _validate_summary(
    scenario_id: str,
    parsed: dict[str, Any],
    expected: dict[str, Any],
) -> dict[str, Any] | None:
    key_err = _validate_exact_keys(parsed, SUMMARY_KEYS, scenario_id)
    if key_err:
        return key_err

    if not is_valid_iso_date(parsed["as_of"]):
        return {
            "scenario": scenario_id,
            "code": "INVALID_DATE",
            "field": "as_of",
            "message": f"Expected strict YYYY-MM-DD calendar date for as_of, got {parsed['as_of']!r}",
        }

    if not isinstance(parsed["pliego_key"], str) or not parsed["pliego_key"]:
        return {
            "scenario": scenario_id,
            "code": "INVALID_TYPE",
            "field": "pliego_key",
            "message": "pliego_key must be a non-empty string",
        }

    metrics = parsed["metrics_c"]
    if not isinstance(metrics, dict):
        return {
            "scenario": scenario_id,
            "code": "INVALID_TYPE",
            "field": "metrics_c",
            "message": "metrics_c must be a JSON object of integer centavos",
        }

    metric_key_err = _validate_exact_keys(metrics, METRIC_KEYS, scenario_id, "metrics_c")
    if metric_key_err:
        return metric_key_err

    for key in METRIC_KEYS:
        val = metrics[key]
        if not _is_safe_int(val):
            return {
                "scenario": scenario_id,
                "code": "INVALID_INTEGER",
                "field": f"metrics_c.{key}",
                "message": f"metrics_c.{key} must be a safe integer (centavos), got {val!r}",
            }

    flags = parsed["flags"]
    if not isinstance(flags, list) or not all(isinstance(f, str) for f in flags):
        return {
            "scenario": scenario_id,
            "code": "INVALID_TYPE",
            "field": "flags",
            "message": "flags must be an array of strings",
        }

    cuello = parsed["cuello"]
    if cuello is not None and (not isinstance(cuello, str) or cuello not in ALLOWED_CUELLO):
        return {
            "scenario": scenario_id,
            "code": "INVALID_VALUE",
            "field": "cuello",
            "message": f"cuello must be null or one of {', '.join(ALLOWED_CUELLO)}, got {cuello!r}",
        }

    mismatches: list[str] = []
    gap_sum = (
        metrics["por_certificar_c"]
        + metrics["certificado_sin_comprometer_c"]
        + metrics["comp_anual_sin_mensual_c"]
        + metrics["comprometido_sin_devengar_c"]
        + metrics["devengado_sin_girar_c"]
    )
    expected_telescope = metrics["pim_c"] - metrics["girado_c"]
    if gap_sum != expected_telescope:
        mismatches.append(
            f"telescoping invariant broken: sum(5 gaps)={gap_sum} != pim_c-girado_c={expected_telescope}"
        )

    if parsed["as_of"] != expected["as_of"]:
        mismatches.append(f"as_of: got {parsed['as_of']}, expected {expected['as_of']}")
    if parsed["pliego_key"] != expected["pliego_key"]:
        mismatches.append(
            f"pliego_key: got {parsed['pliego_key']}, expected {expected['pliego_key']}"
        )
    for key in METRIC_KEYS:
        if metrics[key] != expected["metrics_c"][key]:
            mismatches.append(
                f"metrics_c.{key}: got {metrics[key]}, expected {expected['metrics_c'][key]}"
            )

    if sorted(flags) != sorted(expected["flags"]):
        mismatches.append(f"flags: got {sorted(flags)}, expected {sorted(expected['flags'])}")
    if cuello != expected["cuello"]:
        mismatches.append(f"cuello: got {cuello!r}, expected {expected['cuello']!r}")

    if mismatches:
        return {
            "scenario": scenario_id,
            "code": "VALUE_MISMATCH",
            "message": f"{len(mismatches)} mismatch(es): {'; '.join(mismatches[:3])}",
            "details": mismatches,
        }
    return None


def _validate_error(
    scenario_id: str,
    parsed: dict[str, Any],
    expected: dict[str, Any],
) -> dict[str, Any] | None:
    key_err = _validate_exact_keys(parsed, ERROR_KEYS, scenario_id)
    if key_err:
        return {
            "scenario": scenario_id,
            "code": "EXPECTED_ERROR_OBJECT",
            "message": f"Expected error object {{error, as_of_dates}} ({key_err['message']})",
        }

    if not isinstance(parsed["error"], str) or not parsed["error"]:
        return {
            "scenario": scenario_id,
            "code": "INVALID_TYPE",
            "field": "error",
            "message": "error must be a non-empty string",
        }

    dates = parsed["as_of_dates"]
    if not isinstance(dates, list) or not all(is_valid_iso_date(d) for d in dates):
        return {
            "scenario": scenario_id,
            "code": "INVALID_DATE",
            "field": "as_of_dates",
            "message": "as_of_dates must be an array of strict YYYY-MM-DD dates",
        }

    mismatches: list[str] = []
    if parsed["error"] != expected["error"]:
        mismatches.append(f"error: got {parsed['error']}, expected {expected['error']}")
    if sorted(dates) != sorted(expected["as_of_dates"]):
        mismatches.append(
            f"as_of_dates: got {sorted(dates)}, expected {sorted(expected['as_of_dates'])}"
        )

    if mismatches:
        return {
            "scenario": scenario_id,
            "code": "VALUE_MISMATCH",
            "message": "; ".join(mismatches),
            "details": mismatches,
        }
    return None


def evaluate_bundle(
    manifest: dict[str, Any],
    pinned_files: dict[str, bytes],
    artifacts: dict[str, bytes | str],
) -> dict[str, Any]:
    """Pure Python stdlib mirror of the exocheck/0.1 oracle evaluator."""
    lab_id = (
        manifest.get("lab_id")
        if isinstance(manifest, dict) and isinstance(manifest.get("lab_id"), str) and manifest.get("lab_id")
        else "unknown"
    )

    if (
        not isinstance(manifest, dict)
        or manifest.get("protocol") != PROTOCOL_VERSION
        or manifest.get("algorithm") != "sha256"
        or not isinstance(manifest.get("files"), dict)
        or not manifest["files"]
    ):
        return {
            "protocol": PROTOCOL_VERSION,
            "lab_id": lab_id,
            "status": "INVALID_ORACLE",
            "manifest_verified": False,
            "scenarios_checked": 0,
            "scenarios_passed": 0,
            "observations": [
                {
                    "scenario": "_oracle",
                    "code": "INVALID_MANIFEST",
                    "message": "Oracle manifest must declare protocol exocheck/0.1, algorithm sha256, and non-empty files map",
                }
            ],
        }

    files_map: dict[str, Any] = manifest["files"]
    for required in ("oracle/checks.json", "oracle/expected.json"):
        if required not in files_map:
            return {
                "protocol": PROTOCOL_VERSION,
                "lab_id": lab_id,
                "status": "ORACLE_TAMPERED",
                "manifest_verified": False,
                "scenarios_checked": 0,
                "scenarios_passed": 0,
                "observations": [
                    {
                        "scenario": "_oracle",
                        "code": "UNPINNED_ORACLE_FILE",
                        "field": required,
                        "message": f"Required oracle file is not pinned in manifest.json: {required}",
                    }
                ],
            }

    tamper_obs: list[dict[str, Any]] = []
    for rel_path in sorted(files_map.keys()):
        expected_hash = files_map[rel_path]
        if not is_safe_relative_path(rel_path):
            tamper_obs.append(
                {
                    "scenario": "_oracle",
                    "code": "UNSAFE_MANIFEST_PATH",
                    "field": rel_path,
                    "message": f"Unsafe path in manifest.json: {rel_path}",
                }
            )
            continue
        if not isinstance(expected_hash, str) or not _HEX64_RE.match(expected_hash):
            tamper_obs.append(
                {
                    "scenario": "_oracle",
                    "code": "INVALID_HASH_FORMAT",
                    "field": rel_path,
                    "message": f"Invalid SHA-256 hex digest in manifest for {rel_path}",
                }
            )
            continue
        raw = pinned_files.get(rel_path)
        if raw is None:
            tamper_obs.append(
                {
                    "scenario": "_oracle",
                    "code": "MANIFEST_FILE_MISSING",
                    "field": rel_path,
                    "message": f"Pinned file missing from bundle: {rel_path}",
                }
            )
            continue
        actual_hash = sha256_hex(raw)
        if actual_hash != expected_hash.lower():
            tamper_obs.append(
                {
                    "scenario": "_oracle",
                    "code": "HASH_MISMATCH",
                    "field": rel_path,
                    "message": f"SHA-256 mismatch for {rel_path}: expected {expected_hash.lower()}, got {actual_hash}",
                }
            )

    if tamper_obs:
        return {
            "protocol": PROTOCOL_VERSION,
            "lab_id": lab_id,
            "status": "ORACLE_TAMPERED",
            "manifest_verified": False,
            "scenarios_checked": 0,
            "scenarios_passed": 0,
            "observations": tamper_obs,
        }

    try:
        _, checks = _strict_json_loads(pinned_files["oracle/checks.json"])
        _, expected_map = _strict_json_loads(pinned_files["oracle/expected.json"])
    except Exception as exc:
        return {
            "protocol": PROTOCOL_VERSION,
            "lab_id": lab_id,
            "status": "INVALID_ORACLE",
            "manifest_verified": True,
            "scenarios_checked": 0,
            "scenarios_passed": 0,
            "observations": [
                {
                    "scenario": "_oracle",
                    "code": "INVALID_ORACLE_JSON",
                    "message": f"Failed to parse pinned oracle JSON: {exc}",
                }
            ],
        }

    if (
        not isinstance(checks, dict)
        or checks.get("protocol") != PROTOCOL_VERSION
        or not isinstance(checks.get("scenarios"), list)
        or len(checks["scenarios"]) == 0
    ):
        return {
            "protocol": PROTOCOL_VERSION,
            "lab_id": lab_id,
            "status": "INVALID_ORACLE",
            "manifest_verified": True,
            "scenarios_checked": 0,
            "scenarios_passed": 0,
            "observations": [
                {
                    "scenario": "_oracle",
                    "code": "EMPTY_SCENARIOS",
                    "message": "Oracle checks.json must contain protocol exocheck/0.1 and at least one scenario",
                }
            ],
        }

    observations: list[dict[str, Any]] = []
    passed = 0

    for scenario in checks["scenarios"]:
        sc_id = scenario["id"]
        art_path = scenario["artifact"]
        if not is_safe_relative_path(art_path):
            observations.append(
                {
                    "scenario": sc_id,
                    "code": "UNSAFE_ARTIFACT_PATH",
                    "field": "artifact",
                    "message": f"Scenario artifact path escapes output root: {art_path}",
                }
            )
            continue

        expected = expected_map.get(sc_id)
        if not isinstance(expected, dict) or expected.get("kind") != scenario.get("kind"):
            observations.append(
                {
                    "scenario": sc_id,
                    "code": "MISSING_EXPECTED",
                    "message": f"Expected contract missing or kind mismatch for scenario {sc_id}",
                }
            )
            continue

        if art_path not in artifacts:
            observations.append(
                {
                    "scenario": sc_id,
                    "code": "ARTIFACT_MISSING",
                    "field": art_path,
                    "message": f"Declared artifact not found: {art_path}",
                }
            )
            continue

        try:
            raw_text, parsed = _strict_json_loads(artifacts[art_path])
        except Exception as exc:
            observations.append(
                {
                    "scenario": sc_id,
                    "code": "INVALID_JSON",
                    "field": art_path,
                    "message": f"Artifact is not valid JSON: {exc}",
                }
            )
            continue

        if has_non_integer_json_number(raw_text):
            observations.append(
                {
                    "scenario": sc_id,
                    "code": "INVALID_INTEGER",
                    "field": art_path,
                    "message": "Artifact contains non-integer numeric literal (decimal point or scientific notation); all centavo quantities must be JSON integers",
                }
            )
            continue

        if not isinstance(parsed, dict):
            observations.append(
                {
                    "scenario": sc_id,
                    "code": "INVALID_JSON_ROOT",
                    "field": art_path,
                    "message": "Artifact JSON root must be a plain object",
                }
            )
            continue

        obs = (
            _validate_summary(sc_id, parsed, expected)
            if scenario["kind"] == "summary"
            else _validate_error(sc_id, parsed, expected)
        )
        if obs:
            observations.append(obs)
        else:
            passed += 1

    return {
        "protocol": PROTOCOL_VERSION,
        "lab_id": checks.get("lab_id") or lab_id,
        "status": "PASS" if not observations else "FAIL",
        "manifest_verified": True,
        "scenarios_checked": len(checks["scenarios"]),
        "scenarios_passed": passed,
        "observations": observations,
    }


def evaluate_lab_dir(lab_dir: str | Path, artifacts_dir: str | Path) -> dict[str, Any]:
    lab_path = Path(lab_dir).resolve()
    manifest = json.loads((lab_path / "oracle" / "manifest.json").read_text(encoding="utf-8"))
    pinned: dict[str, bytes] = {}
    for rel_path in manifest.get("files", {}).keys():
        if not is_safe_relative_path(rel_path):
            continue
        candidate = lab_path / rel_path
        if candidate.is_file():
            pinned[rel_path] = candidate.read_bytes()

    art_path = Path(artifacts_dir).resolve()
    artifacts: dict[str, bytes | str] = {}
    if art_path.is_dir():
        for child in art_path.iterdir():
            if child.is_file():
                artifacts[child.name] = child.read_bytes()

    return evaluate_bundle(manifest, pinned, artifacts)
