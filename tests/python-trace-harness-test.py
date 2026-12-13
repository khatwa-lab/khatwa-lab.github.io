import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("trace_harness", Path(__file__).resolve().parents[1] / "python-trace-harness.py")
h = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)


class PythonTraceTests(unittest.TestCase):
    def test_actual_loops_and_branch_results(self):
        for n, expected in [(0, "0"), (1, "1"), (2, "11")]:
            s = f"n = {n}\ntotal = 0\nfor i in range(n):\n    if i == 1:\n        total += 10\n    else:\n        total += 1\nprint(total)"
            r = h._trace_source(s)
            self.assertEqual(r["status"], "ok")
            self.assertEqual(r["steps"][-1]["output"], expected)
            self.assertEqual(r["steps"][-1]["line"], 8)
            self.assertFalse(any(step.get("output") for step in r["steps"][:-1]))
            self.assertEqual(any(step["line"] == 5 for step in r["steps"]), n == 2)

    def test_custom_while_and_local_state(self):
        r = h._trace_source("x = 3\nwhile x < 12:\n    x *= 2\nprint(x)")
        self.assertEqual(r["steps"][-1]["output"], "12")
        self.assertTrue(any(v.get("before") == 6 and v.get("after") == 12 for i in r["steps"] for v in i["vars"]))

    def test_unsupported_constructs_report_without_running(self):
        for s in ["import sys", "print(open('file'))", "x = (1).real", "x = 'a' * 300", "range = 4", "def f():\n    return 1"]:
            r = h._trace_source(s)
            self.assertEqual(r["diagnostic"]["category"], "unsupported", s)
            self.assertEqual(r["steps"], [])

    def test_recoverable_errors_and_bounded_execution(self):
        for s, category in [("x = (", "syntax"), ("x = 1 / 0", "runtime"), ("while True:\n    pass", "budget")]:
            r = h._trace_source(s)
            self.assertEqual(r["diagnostic"]["category"], category)
        self.assertEqual(len(r["steps"]), 240)

if __name__ == "__main__":
    unittest.main()
