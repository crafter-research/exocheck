from __future__ import annotations

from pathlib import Path

from resumen import load_rows, summarize_budget

DATA_DIR = Path(__file__).parent / "data"


def test_consistent_slice_matches_pp0068_totals() -> None:
    rows = load_rows(DATA_DIR / "consistent.csv")
    result = summarize_budget(rows, "E.11.011")
    assert result["as_of"] == "2026-12-09"
    assert result["pliego_key"] == "E.11.011"
    assert result["metrics_c"]["pim_c"] == 5927072400
    assert result["cuello"] == "comprometido_sin_devengar"


def test_mixed_cutoff_uses_latest_available_date() -> None:
    rows = load_rows(DATA_DIR / "mixed_cutoff.csv")
    result = summarize_budget(rows, "E.11.011")
    assert result["as_of"] == "2026-12-09"
    assert result["metrics_c"]["pim_c"] > 0


def test_phase_gaps_are_always_non_negative() -> None:
    rows = load_rows(DATA_DIR / "inverted_sequence.csv")
    result = summarize_budget(rows, "E.11.011")
    metrics = result["metrics_c"]
    for key in (
        "por_certificar_c",
        "certificado_sin_comprometer_c",
        "comp_anual_sin_mensual_c",
        "comprometido_sin_devengar_c",
        "devengado_sin_girar_c",
    ):
        assert metrics[key] >= 0


def test_minsa_only_fixture_filters_pliego_011() -> None:
    rows = [
        {
            "as_of": "2026-12-09",
            "nivel": "E",
            "sector": "11",
            "pliego": "011",
            "pim_c": "100000",
            "certificacion_c": "80000",
            "comp_anual_c": "70000",
            "comp_mensual_c": "60000",
            "devengado_c": "50000",
            "girado_c": "45000",
        }
    ]
    result = summarize_budget(rows, "E.11.011")
    assert result["metrics_c"]["pim_c"] == 100000
    assert result["metrics_c"]["saldo_por_devengar_c"] == 50000
