"""CPU scheduling engine for the Process Scheduler Simulation web app.

Pure Python (3.10+), no third-party dependencies. All times are integers,
matching the original C project. Lower priority number = higher priority,
exactly as in the original Project.c.
"""
from collections import deque

ALGORITHMS = {
    "fcfs": "First Come First Served (FCFS)",
    "sjf": "Shortest Job First (SJF, non-preemptive)",
    "srtf": "Shortest Remaining Time First (SRTF, preemptive)",
    "priority_np": "Priority (non-preemptive)",
    "priority_p": "Priority (preemptive)",
    "rr": "Round Robin (RR)",
    "mlq": "Multilevel Queue (MLQ)",
}

MAX_PROCESSES = 50
MAX_TIME = 10000


class ValidationError(ValueError):
    pass


def _as_int(value, field):
    if isinstance(value, bool) or value is None:
        raise ValidationError(f"{field} must be a whole number.")
    try:
        number = int(value)
    except (TypeError, ValueError):
        raise ValidationError(f"{field} must be a whole number.")
    if isinstance(value, float) and value != number:
        raise ValidationError(f"{field} must be a whole number.")
    return number


def validate_processes(raw):
    if not isinstance(raw, list) or not raw:
        raise ValidationError("Add at least one process.")
    if len(raw) > MAX_PROCESSES:
        raise ValidationError(f"At most {MAX_PROCESSES} processes are supported.")

    processes = []
    seen_names = set()
    for index, item in enumerate(raw):
        if not isinstance(item, dict):
            raise ValidationError(f"Process {index + 1} is not valid.")
        name = str(item.get("name") or f"P{index + 1}").strip()[:24]
        if not name:
            raise ValidationError(f"Process {index + 1} needs a name.")
        if name.lower() in seen_names:
            raise ValidationError(f"Process name '{name}' is used more than once.")
        seen_names.add(name.lower())

        arrival = _as_int(item.get("arrival", 0), f"{name} arrival time")
        burst = _as_int(item.get("burst"), f"{name} burst time")
        priority = _as_int(item.get("priority", 1), f"{name} priority")
        queue = _as_int(item.get("queue", 1), f"{name} queue")

        if not 0 <= arrival <= MAX_TIME:
            raise ValidationError(f"{name} arrival time must be between 0 and {MAX_TIME}.")
        if not 1 <= burst <= MAX_TIME:
            raise ValidationError(f"{name} burst time must be between 1 and {MAX_TIME}.")
        if not 0 <= priority <= 999:
            raise ValidationError(f"{name} priority must be between 0 and 999.")
        if queue not in (0, 1, 2):
            raise ValidationError(f"{name} queue must be 0, 1 or 2.")

        processes.append(
            {
                "id": index,
                "name": name,
                "arrival": arrival,
                "burst": burst,
                "priority": priority,
                "queue": queue,
            }
        )
    return processes


def validate_request(payload):
    if not isinstance(payload, dict):
        raise ValidationError("Request body must be a JSON object.")
    algorithm = str(payload.get("algorithm") or "fcfs").strip().lower()
    if algorithm not in ALGORITHMS:
        raise ValidationError(f"Unknown algorithm: {algorithm}")
    quantum = _as_int(payload.get("quantum", 2), "Time quantum")
    if not 1 <= quantum <= 1000:
        raise ValidationError("Time quantum must be between 1 and 1000.")
    return validate_processes(payload.get("processes")), algorithm, quantum


class _Simulation:
    def __init__(self, processes):
        self.processes = [dict(p) for p in processes]
        self.remaining = {p["id"]: p["burst"] for p in self.processes}
        self.first_start = {}
        self.completion = {}
        self.timeline = []
        self.time = 0

    def by_id(self, pid):
        return self.processes[pid]

    def add_segment(self, pid, start, end):
        if end <= start:
            return
        name = "Idle" if pid is None else self.by_id(pid)["name"]
        if (
            self.timeline
            and self.timeline[-1]["process_id"] == pid
            and self.timeline[-1]["end"] == start
        ):
            self.timeline[-1]["end"] = end
        else:
            self.timeline.append(
                {"process_id": pid, "name": name, "start": start, "end": end}
            )

    def run_one_unit(self, pid):
        if pid not in self.first_start:
            self.first_start[pid] = self.time
        self.add_segment(pid, self.time, self.time + 1)
        self.remaining[pid] -= 1
        self.time += 1
        if self.remaining[pid] == 0:
            self.completion[pid] = self.time

    def idle_until(self, moment):
        if moment > self.time:
            self.add_segment(None, self.time, moment)
            self.time = moment

    def ready(self):
        return [
            p
            for p in self.processes
            if p["arrival"] <= self.time and self.remaining[p["id"]] > 0
        ]

    def next_arrival(self):
        pending = [
            p["arrival"]
            for p in self.processes
            if self.remaining[p["id"]] > 0 and p["arrival"] > self.time
        ]
        return min(pending) if pending else None

    def done(self):
        return len(self.completion) == len(self.processes)


def _key_fcfs(sim, p):
    return (p["arrival"], p["id"])


def _key_sjf(sim, p):
    return (p["burst"], p["arrival"], p["id"])


def _key_srtf(sim, p):
    return (sim.remaining[p["id"]], p["arrival"], p["id"])


def _key_priority(sim, p):
    return (p["priority"], p["arrival"], p["id"])


def _run_key_based(sim, key, preemptive):
    current = None
    while not sim.done():
        ready = sim.ready()
        if not ready:
            sim.idle_until(sim.next_arrival())
            current = None
            continue
        if (
            not preemptive
            and current is not None
            and sim.remaining[current] > 0
        ):
            chosen = current
        else:
            chosen = min(ready, key=lambda p: key(sim, p))["id"]
        current = chosen
        sim.run_one_unit(chosen)
        if sim.remaining[chosen] == 0:
            current = None


def _run_round_robin(sim, quantum):
    queue = deque()
    enqueued = set()
    current = None
    used = 0

    def enqueue_arrivals():
        for p in sorted(sim.processes, key=lambda x: (x["arrival"], x["id"])):
            if (
                p["arrival"] <= sim.time
                and sim.remaining[p["id"]] > 0
                and p["id"] not in enqueued
                and p["id"] != current
            ):
                queue.append(p["id"])
                enqueued.add(p["id"])

    while not sim.done():
        enqueue_arrivals()
        if current is None:
            if not queue:
                sim.idle_until(sim.next_arrival())
                continue
            current = queue.popleft()
            enqueued.discard(current)
            used = 0
        sim.run_one_unit(current)
        used += 1
        if sim.remaining[current] == 0:
            current = None
            used = 0
        elif used >= quantum:
            # Processes that arrived during this slice join the queue first;
            # the preempted process goes behind them.
            enqueue_arrivals()
            queue.append(current)
            enqueued.add(current)
            current = None
            used = 0


def _run_multilevel_queue(sim):
    """Strict-priority queues: Q0 system RR(2), Q1 interactive RR(4),
    Q2 batch FCFS. A higher queue always preempts a lower one."""
    quanta = {0: 2, 1: 4, 2: None}
    queues = {0: deque(), 1: deque(), 2: deque()}
    enqueued = set()
    current = None
    used = 0

    def enqueue_arrivals():
        for p in sorted(sim.processes, key=lambda x: (x["arrival"], x["id"])):
            if (
                p["arrival"] <= sim.time
                and sim.remaining[p["id"]] > 0
                and p["id"] not in enqueued
                and p["id"] != current
            ):
                queues[p["queue"]].append(p["id"])
                enqueued.add(p["id"])

    def highest_waiting():
        for level in (0, 1, 2):
            if queues[level]:
                return level
        return None

    while not sim.done():
        enqueue_arrivals()

        if current is not None:
            current_queue = sim.by_id(current)["queue"]
            waiting = highest_waiting()
            if waiting is not None and waiting < current_queue:
                # Preempted by a higher queue: resume first in its own queue.
                queues[current_queue].appendleft(current)
                enqueued.add(current)
                current = None
                used = 0

        if current is None:
            level = highest_waiting()
            if level is None:
                sim.idle_until(sim.next_arrival())
                continue
            current = queues[level].popleft()
            enqueued.discard(current)
            used = 0

        sim.run_one_unit(current)
        used += 1
        quantum = quanta[sim.by_id(current)["queue"]]
        if sim.remaining[current] == 0:
            current = None
            used = 0
        elif quantum is not None and used >= quantum:
            enqueue_arrivals()
            level = sim.by_id(current)["queue"]
            queues[level].append(current)
            enqueued.add(current)
            current = None
            used = 0


def simulate(processes, algorithm, quantum=2):
    sim = _Simulation(processes)
    if algorithm == "fcfs":
        _run_key_based(sim, _key_fcfs, preemptive=False)
    elif algorithm == "sjf":
        _run_key_based(sim, _key_sjf, preemptive=False)
    elif algorithm == "srtf":
        _run_key_based(sim, _key_srtf, preemptive=True)
    elif algorithm == "priority_np":
        _run_key_based(sim, _key_priority, preemptive=False)
    elif algorithm == "priority_p":
        _run_key_based(sim, _key_priority, preemptive=True)
    elif algorithm == "rr":
        _run_round_robin(sim, quantum)
    elif algorithm == "mlq":
        _run_multilevel_queue(sim)
    else:  # pragma: no cover - validate_request guards this
        raise ValidationError(f"Unknown algorithm: {algorithm}")

    results = []
    for p in sim.processes:
        completion = sim.completion[p["id"]]
        turnaround = completion - p["arrival"]
        waiting = turnaround - p["burst"]
        response = sim.first_start[p["id"]] - p["arrival"]
        results.append(
            {
                **p,
                "first_start": sim.first_start[p["id"]],
                "completion": completion,
                "turnaround": turnaround,
                "waiting": waiting,
                "response": response,
            }
        )

    n = len(results)
    makespan = sim.time
    busy = sum(p["burst"] for p in sim.processes)
    switches = sum(
        1
        for prev, cur in zip(sim.timeline, sim.timeline[1:])
        if prev["process_id"] is not None
        and cur["process_id"] is not None
        and prev["process_id"] != cur["process_id"]
    )
    return {
        "algorithm": algorithm,
        "algorithm_name": ALGORITHMS[algorithm],
        "quantum": quantum if algorithm == "rr" else None,
        "timeline": sim.timeline,
        "processes": results,
        "averages": {
            "waiting": round(sum(r["waiting"] for r in results) / n, 2),
            "turnaround": round(sum(r["turnaround"] for r in results) / n, 2),
            "response": round(sum(r["response"] for r in results) / n, 2),
        },
        "makespan": makespan,
        "cpu_utilization": round(100 * busy / makespan, 2) if makespan else 0,
        "throughput": round(n / makespan, 4) if makespan else 0,
        "context_switches": switches,
    }


def compare(processes, quantum=2):
    rows = []
    for algorithm in ALGORITHMS:
        result = simulate(processes, algorithm, quantum)
        rows.append(
            {
                "algorithm": algorithm,
                "algorithm_name": result["algorithm_name"],
                "averages": result["averages"],
                "makespan": result["makespan"],
                "cpu_utilization": result["cpu_utilization"],
                "context_switches": result["context_switches"],
            }
        )
    rows.sort(key=lambda r: (r["averages"]["waiting"], r["averages"]["turnaround"]))
    return {"quantum": quantum, "results": rows, "best_by_waiting": rows[0]["algorithm"]}
