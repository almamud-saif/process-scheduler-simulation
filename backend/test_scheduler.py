"""Tests for the scheduling engine. Run: python -m unittest discover backend"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from scheduler import ValidationError, compare, simulate, validate_processes  # noqa: E402


def procs(*rows):
    return validate_processes(
        [
            {
                "name": name,
                "arrival": arrival,
                "burst": burst,
                "priority": priority,
                "queue": queue,
            }
            for name, arrival, burst, priority, queue in rows
        ]
    )


def order(result):
    return [s["name"] for s in result["timeline"] if s["process_id"] is not None]


def by_name(result):
    return {p["name"]: p for p in result["processes"]}


class TestAlgorithms(unittest.TestCase):
    def test_fcfs_with_arrival(self):
        result = simulate(procs(("P1", 0, 5, 1, 1), ("P2", 2, 3, 1, 1), ("P3", 4, 1, 1, 1)), "fcfs")
        self.assertEqual(order(result), ["P1", "P2", "P3"])
        self.assertEqual(by_name(result)["P2"]["waiting"], 3)
        self.assertEqual(by_name(result)["P3"]["completion"], 9)

    def test_idle_time(self):
        result = simulate(procs(("P1", 3, 2, 1, 1)), "fcfs")
        self.assertEqual(result["timeline"][0]["name"], "Idle")
        self.assertEqual(result["timeline"][0]["end"], 3)
        self.assertEqual(result["cpu_utilization"], 40.0)

    def test_sjf_nonpreemptive_respects_arrival(self):
        # P1 starts first (only one present), then shortest of P2/P3.
        result = simulate(procs(("P1", 0, 7, 1, 1), ("P2", 2, 4, 1, 1), ("P3", 4, 1, 1, 1)), "sjf")
        self.assertEqual(order(result), ["P1", "P3", "P2"])

    def test_srtf_preempts(self):
        result = simulate(procs(("P1", 0, 8, 1, 1), ("P2", 1, 4, 1, 1), ("P3", 2, 2, 1, 1)), "srtf")
        self.assertEqual(order(result), ["P1", "P2", "P3", "P2", "P1"])
        self.assertEqual(by_name(result)["P3"]["completion"], 4)

    def test_priority_lower_number_first(self):
        result = simulate(procs(("P1", 0, 5, 3, 1), ("P2", 0, 2, 1, 1), ("P3", 0, 4, 2, 1)), "priority_np")
        self.assertEqual(order(result), ["P2", "P3", "P1"])

    def test_priority_preemptive(self):
        result = simulate(procs(("P1", 0, 6, 3, 1), ("P2", 2, 2, 1, 1)), "priority_p")
        self.assertEqual(order(result), ["P1", "P2", "P1"])
        self.assertEqual(by_name(result)["P1"]["completion"], 8)

    def test_round_robin_textbook_example(self):
        # Silberschatz: bursts 24/3/3, quantum 4 -> waiting 6/4/7.
        result = simulate(procs(("P1", 0, 24, 1, 1), ("P2", 0, 3, 1, 1), ("P3", 0, 3, 1, 1)), "rr", 4)
        people = by_name(result)
        self.assertEqual((people["P1"]["waiting"], people["P2"]["waiting"], people["P3"]["waiting"]), (6, 4, 7))
        self.assertEqual(result["averages"]["waiting"], 5.67)

    def test_round_robin_repeatable(self):
        # The original C version broke on a second RR run (rem_bt stayed 0).
        data = procs(("P1", 0, 5, 1, 1), ("P2", 1, 3, 1, 1))
        self.assertEqual(simulate(data, "rr", 2), simulate(data, "rr", 2))

    def test_multilevel_queue_higher_queue_preempts(self):
        result = simulate(
            procs(("Batch", 0, 6, 1, 2), ("System", 2, 2, 1, 0), ("User", 3, 3, 1, 1)),
            "mlq",
        )
        self.assertEqual(order(result), ["Batch", "System", "User", "Batch"])

    def test_compare_runs_everything(self):
        result = compare(procs(("P1", 0, 5, 2, 1), ("P2", 1, 3, 1, 1)), 2)
        self.assertEqual(len(result["results"]), 7)
        waits = [r["averages"]["waiting"] for r in result["results"]]
        self.assertEqual(waits, sorted(waits))

    def test_validation(self):
        with self.assertRaises(ValidationError):
            validate_processes([])
        with self.assertRaises(ValidationError):
            validate_processes([{"name": "P1", "arrival": 0, "burst": 0}])
        with self.assertRaises(ValidationError):
            validate_processes(
                [
                    {"name": "P1", "arrival": 0, "burst": 1},
                    {"name": "p1", "arrival": 0, "burst": 1},
                ]
            )


if __name__ == "__main__":
    unittest.main()
