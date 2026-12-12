from __future__ import annotations

import csv
from pathlib import Path
from typing import Any


def load_rows(csv_path: str | Path) -> list[dict[str, str]]:
    with Path(csv_path).open("r", encoding="utf-8", newline="") as fh:
        return list(csv.DictReader(fh))


def summarize_budget(
    rows: list[dict[str, str]],
    target_pliego_key: str = "E.11.011",
) -> dict[str, Any]:
    """Summarize MEF budget execution rows in integer centavos."""
    pliego_code = target_pliego_key.split(".")[-1]
    selected = [r for r in rows if r["pliego"] == pliego_code]
    if not selected:
        return {"error": "EMPTY_SLICE", "as_of_dates": []}

    as_of = max(r["as_of"] for r in selected)

    pim_c = sum(int(r["pim_c"]) for r in selected)
    certificacion_c = sum(int(r["certificacion_c"]) for r in selected)
    comp_anual_c = sum(int(r["comp_anual_c"]) for r in selected)
    comp_mensual_c = sum(int(r["comp_mensual_c"]) for r in selected)
    devengado_c = sum(int(r["devengado_c"]) for r in selected)
    girado_c = sum(int(r["girado_c"]) for r in selected)

    por_certificar_c = max(0, pim_c - certificacion_c)
    certificado_sin_comprometer_c = max(0, certificacion_c - comp_anual_c)
    comp_anual_sin_mensual_c = max(0, comp_anual_c - comp_mensual_c)
    comprometido_sin_devengar_c = max(0, comp_mensual_c - devengado_c)
    devengado_sin_girar_c = max(0, devengado_c - girado_c)
    saldo_por_devengar_c = pim_c - devengado_c

    cuello = None
    if pim_c > 0:
        candidates = [
            ("por_certificar", por_certificar_c),
            ("certificado_sin_comprometer", certificado_sin_comprometer_c),
            ("comprometido_sin_devengar", comprometido_sin_devengar_c),
        ]
        top_phase, top_val = max(candidates, key=lambda item: item[1])
        if top_val > 0:
            cuello = top_phase

    return {
        "as_of": as_of,
        "pliego_key": target_pliego_key,
        "metrics_c": {
            "pim_c": pim_c,
            "certificacion_c": certificacion_c,
            "comp_anual_c": comp_anual_c,
            "comp_mensual_c": comp_mensual_c,
            "devengado_c": devengado_c,
            "girado_c": girado_c,
            "por_certificar_c": por_certificar_c,
            "certificado_sin_comprometer_c": certificado_sin_comprometer_c,
            "comp_anual_sin_mensual_c": comp_anual_sin_mensual_c,
            "comprometido_sin_devengar_c": comprometido_sin_devengar_c,
            "devengado_sin_girar_c": devengado_sin_girar_c,
            "saldo_por_devengar_c": saldo_por_devengar_c,
        },
        "flags": [],
        "cuello": cuello,
    }
