from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path

SCENARIOS = (
    ("consistent", "consistent.csv", "consistent.json"),
    ("mixed_cutoff", "mixed_cutoff.csv", "mixed_cutoff.json"),
    ("inverted_sequence", "inverted_sequence.csv", "inverted_sequence.json"),
    ("pliego_011", "pliego_011.csv", "pliego_011.json"),
)


def load_module(module_path: Path):
    spec = importlib.util.spec_from_file_location("resumen_under_test", module_path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Could not load module from {module_path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def run_all(module_path: Path, data_dir: Path, out_dir: Path) -> None:
    mod = load_module(module_path)
    out_dir.mkdir(parents=True, exist_ok=True)
    for _scenario_id, csv_name, out_name in SCENARIOS:
        rows = mod.load_rows(data_dir / csv_name)
        artifact = mod.summarize_budget(rows, "E.11.011")
        (out_dir / out_name).write_text(
            json.dumps(artifact, indent=2, sort_keys=False) + "\n",
            encoding="utf-8",
        )


def main(argv: list[str]) -> int:
    work_dir = Path(__file__).parent
    module_path = Path(argv[1]) if len(argv) > 1 else work_dir / "resumen.py"
    data_dir = Path(argv[2]) if len(argv) > 2 else work_dir / "data"
    out_dir = Path(argv[3]) if len(argv) > 3 else work_dir.parent / "out"
    run_all(module_path, data_dir, out_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
