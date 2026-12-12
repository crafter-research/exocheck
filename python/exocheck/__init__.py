"""ExoCheck: external acceptance-boundary protocol and AST mutation diagnostics."""

from .mutate import BaselineTestError, MutationReport, MutantResult, run_mutation_testing
from .oracle import PROTOCOL_VERSION, evaluate_bundle, evaluate_lab_dir

__all__ = [
    "BaselineTestError",
    "PROTOCOL_VERSION",
    "MutationReport",
    "MutantResult",
    "evaluate_bundle",
    "evaluate_lab_dir",
    "run_mutation_testing",
]
__version__ = "0.1.0"
