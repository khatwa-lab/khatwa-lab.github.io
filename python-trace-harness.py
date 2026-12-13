"""Bounded beginner CPython trace for Khatwa. No arbitrary Python or host APIs."""
import ast
import json
import math
import re
import sys

_MAX_SOURCE = 4096
_MAX_NODES = 240
_MAX_STEPS = 240
_INT_BITS = 256
_USER_FILE = "<khatwa-python>"
_SCALARS = (int, bool, float, type(None))
_ALLOWED = (
    ast.Module, ast.Assign, ast.AugAssign, ast.Expr, ast.If, ast.For, ast.While,
    ast.Break, ast.Continue, ast.Pass, ast.Name, ast.Load, ast.Store, ast.Constant,
    ast.Call, ast.BinOp, ast.UnaryOp, ast.BoolOp, ast.Compare,
    ast.Add, ast.Sub, ast.Mult, ast.Div, ast.FloorDiv, ast.Mod,
    ast.UAdd, ast.USub, ast.Not, ast.And, ast.Or, ast.Eq, ast.NotEq,
    ast.Lt, ast.LtE, ast.Gt, ast.GtE,
)


class _Limit(Exception):
    pass


class _Unsupported(Exception):
    pass


def _validate(tree):
    allowed_calls = {}
    allowed_text = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.For) and isinstance(node.iter, ast.Call):
            allowed_calls[id(node.iter)] = "range"
        if isinstance(node, ast.Expr) and isinstance(node.value, ast.Call):
            allowed_calls[id(node.value)] = "print"
            allowed_text.update(id(a) for a in node.value.args if isinstance(a, ast.Constant))
    for count, node in enumerate(ast.walk(tree), 1):
        row = getattr(node, "lineno", 1)
        if count > _MAX_NODES:
            raise _Limit(row, "PYTHON_NODE_LIMIT")
        if not isinstance(node, _ALLOWED):
            raise _Unsupported(row, type(node).__name__)
        if isinstance(node, ast.Name):
            if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]{0,31}", node.id):
                raise _Unsupported(row, "identifier")
            if isinstance(node.ctx, ast.Store) and node.id in {"print", "range"}:
                raise _Unsupported(row, "reserved name")
        if isinstance(node, ast.Constant):
            v = node.value
            if type(v) is str and id(node) in allowed_text and len(v) <= 200:
                continue
            if type(v) not in _SCALARS or (type(v) is int and v.bit_length() > _INT_BITS) or (
                type(v) is float and not math.isfinite(v)
            ):
                raise _Unsupported(row, "literal")
        if isinstance(node, ast.Call):
            allowed = allowed_calls.get(id(node))
            if not allowed or not isinstance(node.func, ast.Name) or node.func.id != allowed or node.keywords:
                raise _Unsupported(row, "function call")
            if not (1 <= len(node.args) <= 3 if allowed == "range" else len(node.args) <= 6):
                raise _Unsupported(row, "argument count")
    # The two callable names may only be used as functions in approved positions,
    # not assigned to variables or passed through other expressions.
    functions = {id(n.func) for n in ast.walk(tree) if isinstance(n, ast.Call)}
    for node in ast.walk(tree):
        if isinstance(node, ast.Name) and node.id in {"print", "range"} and id(node) not in functions:
            raise _Unsupported(node.lineno, "reserved name")


def _diagnostic(category, code, line, ar, en, col=1):
    return dict(category=category, code=code, line=max(1, line or 1), col=max(1, col or 1),
                messageAr=ar, messageEn=en,
                hintAr="النسخة تدعم الأعداد والشروط والحلقات والطباعة دون مكتبات أو دوال مخصّصة.",
                hintEn="This preview supports numbers, conditions, loops and print, without imports or custom functions.")


def _trace_source(source):
    steps = []
    pending = None
    outputs = []
    printed = []
    empty = {"__type": "uninitialized"}
    failing_line = 1

    def emit_print(*items):
        row = " ".join(str(x) for x in items)
        if len(row) > 1000 or len(outputs) + len(printed) >= 64:
            raise _Limit(failing_line, "PYTHON_OUTPUT_LIMIT")
        printed.append(row)

    def snapshot(frame):
        current = {}
        for key, value in frame.f_locals.items():
            if key == "__builtins__":
                continue
            if len(current) >= 24:
                raise _Limit(failing_line, "PYTHON_VARIABLE_LIMIT")
            if type(value) not in _SCALARS:
                raise _Unsupported(failing_line, "variable type")
            if (type(value) is int and value.bit_length() > _INT_BITS) or (
                type(value) is float and not math.isfinite(value)
            ):
                raise _Limit(failing_line, "PYTHON_VALUE_LIMIT")
            # JSON parse must not silently round large Python integers in the browser.
            current[key] = (str(value) if type(value) is int and abs(value) > 2**53-1 else value)
        return current

    def record(line, event, variables, output=None):
        if len(steps) >= _MAX_STEPS:
            raise _Limit(line, "PYTHON_STEP_LIMIT")
        entry = dict(n=len(steps)+1, line=line, col=1, event=event, depth=0, vars=variables)
        if output is not None:
            entry["output"] = output
        steps.append(entry)

    def tracer(frame, event, arg):
        nonlocal pending, failing_line
        if frame.f_code.co_filename != _USER_FILE:
            return None
        if event == "exception":
            pending = None
            return tracer
        if event not in {"line", "return"}:
            return tracer
        after = snapshot(frame)
        if pending is not None:
            line, before = pending
            keys = sorted(set(before) | set(after))
            values = [
                dict(name=k, scope="global", before=before.get(k, empty), after=after.get(k, empty),
                     changed=type(before.get(k, empty)) is not type(after.get(k, empty))
                     or before.get(k, empty) != after.get(k, empty))
                for k in keys
            ]
            # Print is itself a step. It never leaks into an earlier state when rewinding.
            if printed:
                for output in printed:
                    record(line, "output", values, output)
                    outputs.append(output)
                printed.clear()
            else:
                record(line, "line", values)
        pending = (frame.f_lineno, after) if event == "line" else None
        if pending is not None:
            failing_line = frame.f_lineno
        return tracer

    try:
        if not isinstance(source, str) or len(source.encode("utf-8")) > _MAX_SOURCE:
            raise _Limit(1, "PYTHON_SOURCE_LIMIT")
        tree = ast.parse(source, filename=_USER_FILE, mode="exec")
        _validate(tree)
        code = compile(tree, _USER_FILE, "exec")
        previous_trace = sys.gettrace()
        sys.settrace(tracer)
        try:
            exec(code, {"__builtins__": {"range": range, "print": emit_print}})
        finally:
            sys.settrace(previous_trace)
        return {"status": "ok", "steps": steps, "truncated": False}
    except SyntaxError as exc:
        d = _diagnostic("syntax", "PYTHON_SYNTAX", exc.lineno, "راجع صياغة Python والمسافات في هذا السطر.",
                        "Check Python syntax and indentation on this line: " + exc.msg, exc.offset)
    except _Unsupported as exc:
        line, feature = exc.args
        d = _diagnostic("unsupported", "PYTHON_UNSUPPORTED", line, "هذه الصيغة خارج نطاق معاينة Python.",
                        "This syntax is outside the Python preview scope: " + feature)
    except _Limit as exc:
        line, code = exc.args
        d = _diagnostic("budget", code, line, "توقّف التنفيذ عند حد المعاينة.",
                        "Execution stopped at a preview limit.")
        return {"status": "truncated", "steps": steps, "truncated": True, "diagnostic": d}
    except (ArithmeticError, NameError, TypeError, ValueError) as exc:
        d = _diagnostic("runtime", "PYTHON_RUNTIME", failing_line, "حدث خطأ أثناء تشغيل هذا السطر.",
                        "Python runtime error: " + type(exc).__name__)
    return {"status": "error", "steps": steps, "truncated": False, "diagnostic": d}


def run_khatwa_trace(source):
    return json.dumps(_trace_source(source), ensure_ascii=True, allow_nan=False)
