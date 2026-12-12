from __future__ import annotations

import ast
import copy
import dataclasses
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Literal

MutantOutcome = Literal["KILLED", "KILLED_TIMEOUT", "SURVIVED", "ERROR"]


class BaselineTestError(RuntimeError):
    """Raised when the unmutated baseline test suite fails or collects zero tests."""


@dataclasses.dataclass(frozen=True)
class MutantSite:
    index: int
    operator: str
    lineno: int
    description: str
    source: str


@dataclasses.dataclass(frozen=True)
class MutantResult:
    index: int
    operator: str
    lineno: int
    description: str
    outcome: MutantOutcome


@dataclasses.dataclass(frozen=True)
class MutationReport:
    target: str
    total: int
    killed: int
    killed_timeout: int
    survived: int
    errors: int
    results: list[MutantResult]

    @property
    def score(self) -> float:
        """Fraction of evaluated non-timeout, non-error mutants killed by test failures."""
        denom = self.killed + self.survived
        if denom == 0:
            return 0.0
        return self.killed / denom


def _is_max_zero_call(node: ast.AST) -> ast.expr | None:
    if (
        isinstance(node, ast.Call)
        and isinstance(node.func, ast.Name)
        and node.func.id == "max"
        and len(node.args) == 2
        and not node.keywords
    ):
        a0, a1 = node.args
        if isinstance(a0, ast.Constant) and a0.value == 0 and not isinstance(a0.value, bool):
            return a1
        if isinstance(a1, ast.Constant) and a1.value == 0 and not isinstance(a1.value, bool):
            return a0
    return None


def _loop_condition_ids(tree: ast.AST) -> set[int]:
    """Collect AST node ids inside while/for loop headers to avoid trivial hangs."""
    ids: set[int] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.While):
            for sub in ast.walk(node.test):
                ids.add(id(sub))
        elif isinstance(node, ast.For):
            for sub in ast.walk(node.iter):
                ids.add(id(sub))
    return ids


def generate_mutants(source: str) -> list[MutantSite]:
    """Generate stdlib-only AST mutants for a Python module.

    Supported operators:
    - comparison flip (< <-> <=, > <-> >=, == <-> !=)
    - arithmetic swap (+ <-> -)
    - max(0, x) clamp removal AND clamp insertion on subtraction (a - b -> max(0, a - b))
    - integer constant swap (0 <-> 1)
    - boolean operator / negation flip (and <-> or, not x -> x)
    - return value neutralization (return expr -> return None)
    """
    base_tree = ast.parse(source)
    skip_ids = _loop_condition_ids(base_tree)
    sites: list[tuple[int, str, int, str, str]] = []

    def _record(mut_tree: ast.AST, operator: str, lineno: int, desc: str) -> None:
        ast.fix_missing_locations(mut_tree)
        mut_src = ast.unparse(mut_tree) + "\n"
        if mut_src != source:
            sites.append((len(sites) + 1, operator, lineno, desc, mut_src))

    nodes = list(ast.walk(base_tree))

    def _mutate_at(node_idx: int, transform, operator: str, lineno: int, desc: str) -> None:
        cloned = copy.deepcopy(base_tree)
        cloned_nodes = list(ast.walk(cloned))
        target_node = cloned_nodes[node_idx]
        if transform(cloned, target_node):
            _record(cloned, operator, lineno, desc)

    parent_map: dict[int, tuple[int, str, int | None]] = {}
    node_to_idx = {id(n): i for i, n in enumerate(nodes)}
    for p_idx, p in enumerate(nodes):
        for field, val in ast.iter_fields(p):
            if isinstance(val, ast.AST):
                parent_map[node_to_idx[id(val)]] = (p_idx, field, None)
            elif isinstance(val, list):
                for pos, item in enumerate(val):
                    if isinstance(item, ast.AST):
                        parent_map[node_to_idx[id(item)]] = (p_idx, field, pos)

    def _replace_expr(cloned: ast.AST, node_idx: int, replacement: ast.AST) -> bool:
        if node_idx not in parent_map:
            return False
        p_idx, field, pos = parent_map[node_idx]
        cloned_nodes = list(ast.walk(cloned))
        parent = cloned_nodes[p_idx]
        if pos is None:
            setattr(parent, field, replacement)
        else:
            lst = getattr(parent, field)
            lst[pos] = replacement
        return True

    comp_flip: dict[type[ast.cmpop], type[ast.cmpop]] = {
        ast.Lt: ast.LtE,
        ast.LtE: ast.Lt,
        ast.Gt: ast.GtE,
        ast.GtE: ast.Gt,
        ast.Eq: ast.NotEq,
        ast.NotEq: ast.Eq,
    }

    for idx, node in enumerate(nodes):
        if id(node) in skip_ids:
            continue
        lineno = getattr(node, "lineno", 0)

        inner = _is_max_zero_call(node)
        if inner is not None:
            def _rm_max(cloned: ast.AST, target: ast.AST, i=idx) -> bool:
                arg = _is_max_zero_call(target)
                return arg is not None and _replace_expr(cloned, i, copy.deepcopy(arg))
            _mutate_at(idx, _rm_max, "remove_max_zero", lineno, "replace max(0, x) with x")
            continue

        if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Sub):
            parent_info = parent_map.get(idx)
            already_clamped = False
            if parent_info is not None:
                p_node = nodes[parent_info[0]]
                if _is_max_zero_call(p_node) is not None:
                    already_clamped = True
            if not already_clamped:
                def _ins_max(cloned: ast.AST, target: ast.AST, i=idx) -> bool:
                    wrapped = ast.Call(
                        func=ast.Name(id="max", ctx=ast.Load()),
                        args=[ast.Constant(value=0), copy.deepcopy(target)],
                        keywords=[],
                    )
                    return _replace_expr(cloned, i, wrapped)
                _mutate_at(idx, _ins_max, "insert_max_zero", lineno, "wrap subtraction in max(0, a - b)")

            def _sub_to_add(_cloned: ast.AST, target: ast.AST) -> bool:
                assert isinstance(target, ast.BinOp)
                target.op = ast.Add()
                return True
            _mutate_at(idx, _sub_to_add, "arith_swap", lineno, "swap '-' to '+'")

        elif isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
            def _add_to_sub(_cloned: ast.AST, target: ast.AST) -> bool:
                assert isinstance(target, ast.BinOp)
                target.op = ast.Sub()
                return True
            _mutate_at(idx, _add_to_sub, "arith_swap", lineno, "swap '+' to '-'")

        elif isinstance(node, ast.Compare) and len(node.ops) == 1:
            op_type = type(node.ops[0])
            if op_type in comp_flip:
                new_cls = comp_flip[op_type]
                def _flip_cmp(_cloned: ast.AST, target: ast.AST, cls=new_cls) -> bool:
                    assert isinstance(target, ast.Compare)
                    target.ops[0] = cls()
                    return True
                _mutate_at(
                    idx,
                    _flip_cmp,
                    "comparison_flip",
                    lineno,
                    f"flip {op_type.__name__} -> {new_cls.__name__}",
                )

        elif (
            isinstance(node, ast.Constant)
            and isinstance(node.value, int)
            and not isinstance(node.value, bool)
            and node.value in (0, 1)
        ):
            parent_info = parent_map.get(idx)
            if parent_info is not None and isinstance(nodes[parent_info[0]], (ast.Subscript, ast.UnaryOp)):
                continue
            new_val = 1 if node.value == 0 else 0
            def _swap_const(_cloned: ast.AST, target: ast.AST, v=new_val) -> bool:
                assert isinstance(target, ast.Constant)
                target.value = v
                return True
            _mutate_at(idx, _swap_const, "const_0_1", lineno, f"swap constant {node.value} -> {new_val}")

        elif isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.Not):
            def _drop_not(cloned: ast.AST, target: ast.AST, i=idx) -> bool:
                assert isinstance(target, ast.UnaryOp)
                return _replace_expr(cloned, i, copy.deepcopy(target.operand))
            _mutate_at(idx, _drop_not, "bool_negation", lineno, "drop unary 'not'")

        elif isinstance(node, ast.BoolOp) and isinstance(node.op, (ast.And, ast.Or)):
            new_op = ast.Or if isinstance(node.op, ast.And) else ast.And
            def _flip_bool(_cloned: ast.AST, target: ast.AST, cls=new_op) -> bool:
                assert isinstance(target, ast.BoolOp)
                target.op = cls()
                return True
            _mutate_at(idx, _flip_bool, "bool_op_swap", lineno, f"swap BoolOp -> {new_op.__name__}")

        elif isinstance(node, ast.Return) and node.value is not None:
            def _ret_none(_cloned: ast.AST, target: ast.AST) -> bool:
                assert isinstance(target, ast.Return)
                target.value = ast.Constant(value=None)
                return True
            _mutate_at(idx, _ret_none, "return_none", lineno, "replace return value with None")

    return [MutantSite(*s) for s in sites]


def run_mutation_testing(
    target_file: str | Path,
    test_file: str | Path,
    timeout_s: float = 5.0,
    python_bin: str | None = None,
) -> MutationReport:
    """Run pytest against every AST mutant inside an isolated temp copy with a timeout watchdog.

    First runs the unmutated baseline suite; raises BaselineTestError if the baseline
    does not pass with exit code 0 (prevents empty or broken suites from scoring 100%).
    Only pytest exit code 1 (test assertion failure) counts as KILLED.
    """
    target_path = Path(target_file).resolve()
    test_path = Path(test_file).resolve()
    source = target_path.read_text(encoding="utf-8")
    mutants = generate_mutants(source)
    py = python_bin or sys.executable

    results: list[MutantResult] = []
    killed = 0
    killed_timeout = 0
    survived = 0
    errors = 0

    with tempfile.TemporaryDirectory(prefix="exocheck-mutate-") as tmp:
        tmp_dir = Path(tmp)
        work_copy = tmp_dir / "pkg"
        ignore = shutil.ignore_patterns("__pycache__", "*.pyc", ".pytest_cache", ".hypothesis")
        shutil.copytree(target_path.parent, work_copy, ignore=ignore)
        sibling_work = target_path.parent.parent / "work"
        if sibling_work.is_dir() and sibling_work.resolve() != target_path.parent.resolve():
            shutil.copytree(sibling_work, tmp_dir / "work", ignore=ignore)

        mut_target = work_copy / target_path.name
        if test_path.parent.resolve() == target_path.parent.resolve():
            mut_test = work_copy / test_path.name
        else:
            mut_test = work_copy / test_path.name
            shutil.copy2(test_path, mut_test)

        # Baseline check: unmutated suite MUST pass (exit code 0) with collected tests
        try:
            baseline = subprocess.run(
                [py, "-B", "-m", "pytest", "-q", "-p", "no:cacheprovider", str(mut_test)],
                cwd=str(work_copy),
                capture_output=True,
                text=True,
                timeout=max(timeout_s * 2, 10.0),
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            raise BaselineTestError(
                f"Baseline test suite timed out before mutation testing: {test_path}"
            ) from exc

        if baseline.returncode != 0:
            raise BaselineTestError(
                f"Baseline test suite must pass before mutation testing (pytest exit {baseline.returncode}): "
                f"{(baseline.stdout or baseline.stderr).strip()[:200]}"
            )

        for site in mutants:
            mut_target.write_text(site.source, encoding="utf-8")
            try:
                proc = subprocess.run(
                    [py, "-B", "-m", "pytest", "-q", "-x", "-p", "no:cacheprovider", str(mut_test)],
                    cwd=str(work_copy),
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=timeout_s,
                    check=False,
                )
                if proc.returncode == 0:
                    outcome: MutantOutcome = "SURVIVED"
                    survived += 1
                elif proc.returncode == 1:
                    outcome = "KILLED"
                    killed += 1
                else:
                    outcome = "ERROR"
                    errors += 1
            except subprocess.TimeoutExpired:
                outcome = "KILLED_TIMEOUT"
                killed_timeout += 1

            results.append(
                MutantResult(
                    index=site.index,
                    operator=site.operator,
                    lineno=site.lineno,
                    description=site.description,
                    outcome=outcome,
                )
            )

    return MutationReport(
        target=str(target_path),
        total=len(mutants),
        killed=killed,
        killed_timeout=killed_timeout,
        survived=survived,
        errors=errors,
        results=results,
    )
