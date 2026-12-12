from __future__ import annotations

from pathlib import Path

from hypothesis import given, settings
from hypothesis import strategies as st

from resumen import load_rows, summarize_budget

DATA_DIR = Path(__file__).parent.parent / "work" / "data"


def test_consistent_slice_exact_centavos() -> None:
    rows = load_rows(DATA_DIR / "consistent.csv")
    result = summarize_budget(rows, "E.11.011")
    assert result["as_of"] == "2026-12-09"
    assert result["pliego_key"] == "E.11.011"
    assert result["metrics_c"]["pim_c"] == 5927072400
    assert result["metrics_c"]["certificado_sin_comprometer_c"] == 139148326
    assert result["flags"] == []
    assert result["cuello"] == "comprometido_sin_devengar"


def test_mixed_cutoff_fails_with_mixed_cutoff_error() -> None:
    rows = load_rows(DATA_DIR / "mixed_cutoff.csv")
    result = summarize_budget(rows, "E.11.011")
    assert result == {
        "error": "MIXED_CUTOFF",
        "as_of_dates": ["2026-11-30", "2026-12-09"],
    }


def test_inverted_sequence_preserves_negative_gap_and_nulls_cuello() -> None:
    rows = load_rows(DATA_DIR / "inverted_sequence.csv")
    result = summarize_budget(rows, "E.11.011")
    assert result["metrics_c"]["certificado_sin_comprometer_c"] == -18500000
    assert result["flags"] == ["SECUENCIA_INVERTIDA"]
    assert result["cuello"] is None


def test_pliego_011_excludes_despacho_presidencial() -> None:
    rows = load_rows(DATA_DIR / "pliego_011.csv")
    result = summarize_budget(rows, "E.11.011")
    assert result["pliego_key"] == "E.11.011"
    assert result["metrics_c"]["pim_c"] == 1186543407500


@settings(derandomize=True, database=None, max_examples=60)
@given(
    pim=st.integers(min_value=0, max_value=10**11),
    cert=st.integers(min_value=0, max_value=10**11),
    comp_a=st.integers(min_value=0, max_value=10**11),
    comp_m=st.integers(min_value=0, max_value=10**11),
    dev=st.integers(min_value=0, max_value=10**11),
    gir=st.integers(min_value=0, max_value=10**11),
)
def test_telescoping_identity_holds_under_any_sequence(
    pim: int,
    cert: int,
    comp_a: int,
    comp_m: int,
    dev: int,
    gir: int,
) -> None:
    """Telescoping identity: sum of the 5 phase gaps MUST equal PIM - Girado.

    Any clamping with max(0, x) breaks this algebraic identity whenever an
    annulment or rebate creates a negative gap.
    """
    rows = [
        {
            "as_of": "2026-12-09",
            "nivel": "E",
            "sector": "11",
            "pliego": "011",
            "pim_c": str(pim),
            "certificacion_c": str(cert),
            "comp_anual_c": str(comp_a),
            "comp_mensual_c": str(comp_m),
            "devengado_c": str(dev),
            "girado_c": str(gir),
        }
    ]
    res = summarize_budget(rows, "E.11.011")
    m = res["metrics_c"]
    gap_sum = (
        m["por_certificar_c"]
        + m["certificado_sin_comprometer_c"]
        + m["comp_anual_sin_mensual_c"]
        + m["comprometido_sin_devengar_c"]
        + m["devengado_sin_girar_c"]
    )
    assert gap_sum == m["pim_c"] - m["girado_c"]
    assert m["saldo_por_devengar_c"] == m["pim_c"] - m["devengado_c"]
    assert m["saldo_por_devengar_c"] + m["devengado_sin_girar_c"] == gap_sum
    has_neg = any(
        m[k] < 0
        for k in (
            "por_certificar_c",
            "certificado_sin_comprometer_c",
            "comp_anual_sin_mensual_c",
            "comprometido_sin_devengar_c",
            "devengado_sin_girar_c",
        )
    )
    if has_neg:
        assert "SECUENCIA_INVERTIDA" in res["flags"]
        assert res["cuello"] is None
    else:
        assert res["flags"] == []


@settings(derandomize=True, database=None, max_examples=60)
@given(
    vals=st.lists(st.integers(min_value=0, max_value=10**11), min_size=6, max_size=6).map(
        lambda xs: sorted(xs, reverse=True)
    )
)
def test_monotone_sequence_selects_largest_bottleneck_phase(vals: list[int]) -> None:
    """Domain rule: when phases are monotone (PIM >= Cert >= ... >= Girado),
    there is no SECUENCIA_INVERTIDA and cuello picks the largest positive
    pre-devengado gap (or None if PIM == 0 or all three gaps are 0).
    """
    pim, cert, comp_a, comp_m, dev, gir = vals
    rows = [
        {
            "as_of": "2026-12-09",
            "nivel": "E",
            "sector": "11",
            "pliego": "011",
            "pim_c": str(pim),
            "certificacion_c": str(cert),
            "comp_anual_c": str(comp_a),
            "comp_mensual_c": str(comp_m),
            "devengado_c": str(dev),
            "girado_c": str(gir),
        }
    ]
    res = summarize_budget(rows, "E.11.011")
    m = res["metrics_c"]
    assert res["flags"] == []
    cands = [
        ("por_certificar", m["por_certificar_c"]),
        ("certificado_sin_comprometer", m["certificado_sin_comprometer_c"]),
        ("comprometido_sin_devengar", m["comprometido_sin_devengar_c"]),
    ]
    top_phase, top_val = max(cands, key=lambda item: item[1])
    if pim == 0 or top_val == 0:
        assert res["cuello"] is None
    else:
        assert res["cuello"] == top_phase


def test_empty_slice_and_zero_gap_boundaries() -> None:
    assert summarize_budget([], "E.11.011") == {"error": "EMPTY_SLICE", "as_of_dates": []}
    zero_row = [
        {
            "as_of": "2026-12-09",
            "nivel": "E",
            "sector": "11",
            "pliego": "011",
            "pim_c": "100",
            "certificacion_c": "100",
            "comp_anual_c": "100",
            "comp_mensual_c": "100",
            "devengado_c": "100",
            "girado_c": "100",
        }
    ]
    assert summarize_budget(zero_row, "E.11.011")["cuello"] is None
    zero_pim = [
        dict(
            zero_row[0],
            pim_c="0",
            certificacion_c="0",
            comp_anual_c="0",
            comp_mensual_c="0",
            devengado_c="0",
            girado_c="0",
        )
    ]
    assert summarize_budget(zero_pim, "E.11.011")["cuello"] is None
