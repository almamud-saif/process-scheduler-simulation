/* CPU scheduling engine, JavaScript port of backend/scheduler.py.
 *
 * Developed by Md. Al Mamud.
 *
 * This is a faithful port of the Python engine so the live GitHub Pages
 * version runs fully in the browser with no backend. Same inputs, same
 * outputs, same validation messages. The Python backend stays in the repo
 * for local use (START-SCHEDULER.bat).
 */
(function (global) {
  "use strict";

  var ALGORITHMS = {
    fcfs: "First Come First Served (FCFS)",
    sjf: "Shortest Job First (SJF, non-preemptive)",
    srtf: "Shortest Remaining Time First (SRTF, preemptive)",
    priority_np: "Priority (non-preemptive)",
    priority_p: "Priority (preemptive)",
    rr: "Round Robin (RR)",
    mlq: "Multilevel Queue (MLQ)",
  };
  var ALGORITHM_ORDER = ["fcfs", "sjf", "srtf", "priority_np", "priority_p", "rr", "mlq"];
  var MAX_PROCESSES = 50;
  var MAX_TIME = 10000;

  function ValidationError(message) {
    var err = new Error(message);
    err.name = "ValidationError";
    return err;
  }

  /* Python round(): round half to even. */
  function pyRound(value, digits) {
    var factor = Math.pow(10, digits);
    var scaled = value * factor;
    var floor = Math.floor(scaled);
    var diff = scaled - floor;
    var rounded;
    if (diff > 0.5 + 1e-9) rounded = floor + 1;
    else if (diff < 0.5 - 1e-9) rounded = floor;
    else rounded = floor % 2 === 0 ? floor : floor + 1;
    return rounded / factor;
  }

  function asInt(value, field) {
    if (typeof value === "boolean" || value === null || value === undefined) {
      throw ValidationError(field + " must be a whole number.");
    }
    var number;
    if (typeof value === "number") {
      if (!isFinite(value) || Math.floor(value) !== value) {
        throw ValidationError(field + " must be a whole number.");
      }
      number = value;
    } else if (typeof value === "string") {
      var text = value.trim();
      if (!/^[+-]?\d+$/.test(text)) {
        throw ValidationError(field + " must be a whole number.");
      }
      number = parseInt(text, 10);
    } else {
      throw ValidationError(field + " must be a whole number.");
    }
    return number;
  }

  function validateProcesses(raw) {
    if (!Array.isArray(raw) || raw.length === 0) {
      throw ValidationError("Add at least one process.");
    }
    if (raw.length > MAX_PROCESSES) {
      throw ValidationError("At most " + MAX_PROCESSES + " processes are supported.");
    }
    var processes = [];
    var seenNames = {};
    raw.forEach(function (item, index) {
      if (item === null || typeof item !== "object" || Array.isArray(item)) {
        throw ValidationError("Process " + (index + 1) + " is not valid.");
      }
      var rawName = item.name || ("P" + (index + 1));
      var name = String(rawName).trim().slice(0, 24);
      if (!name) {
        throw ValidationError("Process " + (index + 1) + " needs a name.");
      }
      if (seenNames[name.toLowerCase()]) {
        throw ValidationError("Process name '" + name + "' is used more than once.");
      }
      seenNames[name.toLowerCase()] = true;

      var arrival = asInt(item.arrival === undefined ? 0 : item.arrival, name + " arrival time");
      var burst = asInt(item.burst, name + " burst time");
      var priority = asInt(item.priority === undefined ? 1 : item.priority, name + " priority");
      var queue = asInt(item.queue === undefined ? 1 : item.queue, name + " queue");

      if (!(arrival >= 0 && arrival <= MAX_TIME)) {
        throw ValidationError(name + " arrival time must be between 0 and " + MAX_TIME + ".");
      }
      if (!(burst >= 1 && burst <= MAX_TIME)) {
        throw ValidationError(name + " burst time must be between 1 and " + MAX_TIME + ".");
      }
      if (!(priority >= 0 && priority <= 999)) {
        throw ValidationError(name + " priority must be between 0 and 999.");
      }
      if ([0, 1, 2].indexOf(queue) === -1) {
        throw ValidationError(name + " queue must be 0, 1 or 2.");
      }
      processes.push({
        id: index, name: name, arrival: arrival,
        burst: burst, priority: priority, queue: queue,
      });
    });
    return processes;
  }

  function validateRequest(payload) {
    if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
      throw ValidationError("Request body must be a JSON object.");
    }
    var algorithm = String(payload.algorithm || "fcfs").trim().toLowerCase();
    if (!ALGORITHMS[algorithm]) {
      throw ValidationError("Unknown algorithm: " + algorithm);
    }
    var quantum = asInt(payload.quantum === undefined ? 2 : payload.quantum, "Time quantum");
    if (!(quantum >= 1 && quantum <= 1000)) {
      throw ValidationError("Time quantum must be between 1 and 1000.");
    }
    return { processes: validateProcesses(payload.processes), algorithm: algorithm, quantum: quantum };
  }

  function Simulation(processes) {
    this.processes = processes.map(function (p) { return Object.assign({}, p); });
    this.remaining = {};
    var self = this;
    this.processes.forEach(function (p) { self.remaining[p.id] = p.burst; });
    this.firstStart = {};
    this.completion = {};
    this.timeline = [];
    this.time = 0;
  }
  Simulation.prototype.byId = function (pid) { return this.processes[pid]; };
  Simulation.prototype.addSegment = function (pid, start, end) {
    if (end <= start) return;
    var name = pid === null ? "Idle" : this.byId(pid).name;
    var last = this.timeline[this.timeline.length - 1];
    if (last && last.process_id === pid && last.end === start) {
      last.end = end;
    } else {
      this.timeline.push({ process_id: pid, name: name, start: start, end: end });
    }
  };
  Simulation.prototype.runOneUnit = function (pid) {
    if (!(pid in this.firstStart)) this.firstStart[pid] = this.time;
    this.addSegment(pid, this.time, this.time + 1);
    this.remaining[pid] -= 1;
    this.time += 1;
    if (this.remaining[pid] === 0) this.completion[pid] = this.time;
  };
  Simulation.prototype.idleUntil = function (moment) {
    if (moment > this.time) {
      this.addSegment(null, this.time, moment);
      this.time = moment;
    }
  };
  Simulation.prototype.ready = function () {
    var self = this;
    return this.processes.filter(function (p) {
      return p.arrival <= self.time && self.remaining[p.id] > 0;
    });
  };
  Simulation.prototype.nextArrival = function () {
    var self = this;
    var pending = this.processes
      .filter(function (p) { return self.remaining[p.id] > 0 && p.arrival > self.time; })
      .map(function (p) { return p.arrival; });
    return pending.length ? Math.min.apply(null, pending) : null;
  };
  Simulation.prototype.done = function () {
    return Object.keys(this.completion).length === this.processes.length;
  };

  function compareKeys(a, b) {
    for (var i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return a[i] - b[i];
    }
    return 0;
  }
  function keyFcfs(sim, p) { return [p.arrival, p.id]; }
  function keySjf(sim, p) { return [p.burst, p.arrival, p.id]; }
  function keySrtf(sim, p) { return [sim.remaining[p.id], p.arrival, p.id]; }
  function keyPriority(sim, p) { return [p.priority, p.arrival, p.id]; }

  function runKeyBased(sim, key, preemptive) {
    var current = null;
    while (!sim.done()) {
      var ready = sim.ready();
      if (!ready.length) {
        sim.idleUntil(sim.nextArrival());
        current = null;
        continue;
      }
      var chosen;
      if (!preemptive && current !== null && sim.remaining[current] > 0) {
        chosen = current;
      } else {
        chosen = ready.slice().sort(function (a, b) {
          return compareKeys(key(sim, a), key(sim, b));
        })[0].id;
      }
      current = chosen;
      sim.runOneUnit(chosen);
      if (sim.remaining[chosen] === 0) current = null;
    }
  }

  function sortedProcesses(sim) {
    return sim.processes.slice().sort(function (a, b) {
      return compareKeys([a.arrival, a.id], [b.arrival, b.id]);
    });
  }

  function runRoundRobin(sim, quantum) {
    var queue = [];
    var enqueued = {};
    var current = null;
    var used = 0;
    function enqueueArrivals() {
      sortedProcesses(sim).forEach(function (p) {
        if (p.arrival <= sim.time && sim.remaining[p.id] > 0 &&
            !enqueued[p.id] && p.id !== current) {
          queue.push(p.id);
          enqueued[p.id] = true;
        }
      });
    }
    while (!sim.done()) {
      enqueueArrivals();
      if (current === null) {
        if (!queue.length) {
          sim.idleUntil(sim.nextArrival());
          continue;
        }
        current = queue.shift();
        delete enqueued[current];
        used = 0;
      }
      sim.runOneUnit(current);
      used += 1;
      if (sim.remaining[current] === 0) {
        current = null;
        used = 0;
      } else if (used >= quantum) {
        enqueueArrivals();
        queue.push(current);
        enqueued[current] = true;
        current = null;
        used = 0;
      }
    }
  }

  function runMultilevelQueue(sim) {
    var quanta = { 0: 2, 1: 4, 2: null };
    var queues = { 0: [], 1: [], 2: [] };
    var enqueued = {};
    var current = null;
    var used = 0;
    function enqueueArrivals() {
      sortedProcesses(sim).forEach(function (p) {
        if (p.arrival <= sim.time && sim.remaining[p.id] > 0 &&
            !enqueued[p.id] && p.id !== current) {
          queues[p.queue].push(p.id);
          enqueued[p.id] = true;
        }
      });
    }
    function highestWaiting() {
      for (var level = 0; level <= 2; level++) {
        if (queues[level].length) return level;
      }
      return null;
    }
    while (!sim.done()) {
      enqueueArrivals();
      if (current !== null) {
        var currentQueue = sim.byId(current).queue;
        var waiting = highestWaiting();
        if (waiting !== null && waiting < currentQueue) {
          queues[currentQueue].unshift(current);
          enqueued[current] = true;
          current = null;
          used = 0;
        }
      }
      if (current === null) {
        var level = highestWaiting();
        if (level === null) {
          sim.idleUntil(sim.nextArrival());
          continue;
        }
        current = queues[level].shift();
        delete enqueued[current];
        used = 0;
      }
      sim.runOneUnit(current);
      used += 1;
      var quantum = quanta[sim.byId(current).queue];
      if (sim.remaining[current] === 0) {
        current = null;
        used = 0;
      } else if (quantum !== null && used >= quantum) {
        enqueueArrivals();
        var lvl = sim.byId(current).queue;
        queues[lvl].push(current);
        enqueued[current] = true;
        current = null;
        used = 0;
      }
    }
  }

  function simulate(processes, algorithm, quantum) {
    if (quantum === undefined) quantum = 2;
    var sim = new Simulation(processes);
    if (algorithm === "fcfs") runKeyBased(sim, keyFcfs, false);
    else if (algorithm === "sjf") runKeyBased(sim, keySjf, false);
    else if (algorithm === "srtf") runKeyBased(sim, keySrtf, true);
    else if (algorithm === "priority_np") runKeyBased(sim, keyPriority, false);
    else if (algorithm === "priority_p") runKeyBased(sim, keyPriority, true);
    else if (algorithm === "rr") runRoundRobin(sim, quantum);
    else if (algorithm === "mlq") runMultilevelQueue(sim);
    else throw ValidationError("Unknown algorithm: " + algorithm);

    var results = sim.processes.map(function (p) {
      var completion = sim.completion[p.id];
      var turnaround = completion - p.arrival;
      return Object.assign({}, p, {
        first_start: sim.firstStart[p.id],
        completion: completion,
        turnaround: turnaround,
        waiting: turnaround - p.burst,
        response: sim.firstStart[p.id] - p.arrival,
      });
    });
    var n = results.length;
    var makespan = sim.time;
    var busy = sim.processes.reduce(function (s, p) { return s + p.burst; }, 0);
    var switches = 0;
    for (var i = 1; i < sim.timeline.length; i++) {
      var prev = sim.timeline[i - 1], cur = sim.timeline[i];
      if (prev.process_id !== null && cur.process_id !== null &&
          prev.process_id !== cur.process_id) switches += 1;
    }
    function avg(field) {
      return pyRound(results.reduce(function (s, r) { return s + r[field]; }, 0) / n, 2);
    }
    return {
      algorithm: algorithm,
      algorithm_name: ALGORITHMS[algorithm],
      quantum: algorithm === "rr" ? quantum : null,
      timeline: sim.timeline,
      processes: results,
      averages: { waiting: avg("waiting"), turnaround: avg("turnaround"), response: avg("response") },
      makespan: makespan,
      cpu_utilization: makespan ? pyRound(100 * busy / makespan, 2) : 0,
      throughput: makespan ? pyRound(n / makespan, 4) : 0,
      context_switches: switches,
    };
  }

  function compare(processes, quantum) {
    if (quantum === undefined) quantum = 2;
    var rows = ALGORITHM_ORDER.map(function (algorithm) {
      var result = simulate(processes, algorithm, quantum);
      return {
        algorithm: algorithm,
        algorithm_name: result.algorithm_name,
        averages: result.averages,
        makespan: result.makespan,
        cpu_utilization: result.cpu_utilization,
        context_switches: result.context_switches,
      };
    });
    rows.sort(function (a, b) {
      return compareKeys(
        [a.averages.waiting, a.averages.turnaround],
        [b.averages.waiting, b.averages.turnaround]);
    });
    return { quantum: quantum, results: rows, best_by_waiting: rows[0].algorithm };
  }

  /* Same shapes as POST /api/simulate and /api/compare. */
  function handleApi(path, payload) {
    var req = validateRequest(payload);
    if (path === "/api/simulate") return simulate(req.processes, req.algorithm, req.quantum);
    if (path === "/api/compare") return compare(req.processes, req.quantum);
    throw ValidationError("Not found.");
  }

  var api = {
    ALGORITHMS: ALGORITHMS,
    ValidationError: ValidationError,
    validateProcesses: validateProcesses,
    validateRequest: validateRequest,
    simulate: simulate,
    compare: compare,
    handleApi: handleApi,
  };
  global.SchedulerEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
