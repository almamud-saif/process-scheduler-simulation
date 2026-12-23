"use strict";

const COLORS = ["#4f46e5", "#0ea5e9", "#f59e0b", "#10b981", "#ec4899", "#8b5cf6",
  "#f97316", "#14b8a6", "#ef4444", "#6366f1", "#84cc16", "#06b6d4"];

const ALGORITHMS = [
  { id: "fcfs", name: "FCFS", desc: "First come, first served. Simple, but a long job blocks everyone (convoy effect)." },
  { id: "sjf", name: "SJF", desc: "Shortest job first, non-preemptive. Great average waiting, long jobs may starve." },
  { id: "srtf", name: "SRTF", desc: "Shortest remaining time first. Preemptive SJF, best average waiting here." },
  { id: "priority_np", name: "Priority", desc: "Lowest priority number first, runs to completion once started." },
  { id: "priority_p", name: "Priority (preemptive)", desc: "A higher-priority arrival immediately takes the CPU." },
  { id: "rr", name: "Round Robin", desc: "Everyone gets a fixed time quantum in turn. Fair, good response time." },
  { id: "mlq", name: "Multilevel Queue", desc: "Q0 system RR(2), Q1 interactive RR(4), Q2 batch FCFS. Higher queue wins." },
];

const EXPLANATIONS = {
  fcfs: "FCFS runs processes strictly in arrival order. It is fair and simple, but one long burst at the front makes every short job behind it wait — the convoy effect. Try the convoy preset, then compare with SJF.",
  sjf: "SJF always picks the shortest burst among the processes that have arrived, then lets it finish. Average waiting time drops a lot, but a steady stream of short jobs can starve a long one.",
  srtf: "SRTF is preemptive SJF: whenever a new process arrives with less remaining time than the running one, it takes over immediately. This gives the lowest average waiting time of these algorithms, at the cost of more context switches.",
  priority_np: "Priority scheduling runs the lowest priority number first (1 beats 3), and once a process starts it keeps the CPU until it finishes. Low-priority processes can wait a long time.",
  priority_p: "Preemptive priority: the moment a higher-priority process arrives, the running process is paused. Important work responds fast, but low-priority work may starve.",
  rr: "Round Robin gives each ready process one time quantum, then moves it to the back of the queue. Everyone makes progress and response time is good; a quantum that is too small wastes time on context switches, too large behaves like FCFS.",
  mlq: "Multilevel Queue keeps three separate queues: Q0 system processes (Round Robin, quantum 2), Q1 interactive (Round Robin, quantum 4) and Q2 batch (FCFS). A higher queue always preempts a lower one, so batch work only runs when nothing else is ready.",
};

const BANGLA_EXPLANATIONS = {
  fcfs: "FCFS-এ যে process আগে আসে, সেটাই আগে CPU পায়। সহজ, কিন্তু সামনে একটা বড় কাজ থাকলে পেছনের ছোট কাজগুলোকে অনেকক্ষণ অপেক্ষা করতে হয়। এটাকেই convoy effect বলে।",
  sjf: "SJF-এ যেসব process এসে গেছে, তাদের মধ্যে সবচেয়ে ছোট burst time-এরটা আগে চলে এবং শেষ না হওয়া পর্যন্ত CPU ছাড়ে না। গড় waiting time কমে, কিন্তু বড় কাজ অনেকক্ষণ আটকে থাকতে পারে।",
  srtf: "SRTF হলো preemptive SJF। নতুন কোনো process এলে তার বাকি কাজ চলমান process-এর চেয়ে কম হলে সে সঙ্গে সঙ্গে CPU নিয়ে নেয়। এতে গড় waiting time সবচেয়ে কম হয়।",
  priority_np: "Priority scheduling-এ ছোট priority number মানে বেশি গুরুত্ব। ১ নম্বর priority, ৩ নম্বরের আগে চলবে। একবার শুরু হলে process টা শেষ না হওয়া পর্যন্ত CPU ছাড়ে না।",
  priority_p: "Preemptive priority-তে বেশি গুরুত্বের process এলেই চলমান কাজ থামিয়ে সেটা আগে চালানো হয়। জরুরি কাজ দ্রুত হয়, কিন্তু কম গুরুত্বের কাজ আটকে থাকতে পারে।",
  rr: "Round Robin-এ সবাই পালা করে নির্দিষ্ট time quantum পর্যন্ত CPU পায়, তারপর লাইনের পেছনে যায়। সবাই এগোতে থাকে বলে response time ভালো হয়। Quantum খুব ছোট হলে বারবার switch করতে হয়, খুব বড় হলে FCFS-এর মতো হয়ে যায়।",
  mlq: "Multilevel Queue-তে তিনটা আলাদা লাইন থাকে: Q0 system কাজ, Q1 interactive কাজ, Q2 batch কাজ। উপরের queue-তে কাজ থাকলে নিচের queue অপেক্ষা করে।",
};

const PRESETS = {
  classic: [
    ["P1", 0, 8, 3, 1], ["P2", 1, 4, 1, 1], ["P3", 2, 9, 4, 2],
    ["P4", 3, 5, 2, 1], ["P5", 4, 2, 5, 2],
  ],
  convoy: [["P1", 0, 24, 1, 1], ["P2", 1, 3, 1, 1], ["P3", 2, 3, 1, 1]],
  rr: [["P1", 0, 24, 1, 1], ["P2", 0, 3, 1, 1], ["P3", 0, 3, 1, 1]],
  priority: [
    ["P1", 0, 10, 3, 1], ["P2", 0, 1, 1, 1], ["P3", 0, 2, 4, 1],
    ["P4", 0, 1, 5, 1], ["P5", 0, 5, 2, 1],
  ],
  mlq: [
    ["Batch", 0, 8, 1, 2], ["Editor", 1, 5, 1, 1], ["Kernel", 3, 2, 1, 0],
    ["Browser", 4, 4, 1, 1], ["Backup", 6, 6, 1, 2],
  ],
};

const $ = (id) => document.getElementById(id);
const state = {
  processes: [],
  algorithm: "fcfs",
  result: null,
  compare: null,
  time: 0,
  playing: false,
  timer: null,
  bangla: false,
  undoStack: [],
  autoTimer: null,
  dragIndex: null,
};

function colorFor(index) { return COLORS[index % COLORS.length]; }
function colorForProcess(index) {
  const custom = state.processes[index] && state.processes[index].color;
  return colorFor(typeof custom === "number" ? custom : index);
}
function fmtTime(t) {
  return Number.isInteger(t) ? String(t) : t.toFixed(1);
}
function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { el.hidden = true; }, 2600);
}
function showError(message) {
  const box = $("errorBox");
  box.textContent = message || "";
  box.hidden = !message;
}

/* ---------------- process editor ---------------- */

function renderProcesses() {
  $("processRows").innerHTML = state.processes.map((p, i) => `
    <tr data-index="${i}">
      <td><span class="drag-handle" title="Drag to reorder">&#9776;</span><button type="button" class="swatch-btn" data-action="colour" title="Change colour"><span class="swatch" style="background:${colorForProcess(i)}"></span></button></td>
      <td><input type="text" data-field="name" value="${escapeHtml(p.name)}" maxlength="24" aria-label="Process name"></td>
      <td><input type="number" data-field="arrival" value="${p.arrival}" min="0" step="1" aria-label="Arrival time"></td>
      <td><input type="number" data-field="burst" value="${p.burst}" min="1" step="1" aria-label="Burst time"></td>
      <td><input type="number" data-field="priority" value="${p.priority}" min="0" step="1" aria-label="Priority"></td>
      <td>
        <select data-field="queue" aria-label="Queue">
          ${[0, 1, 2].map((q) => `<option value="${q}" ${p.queue === q ? "selected" : ""}>Q${q}</option>`).join("")}
        </select>
      </td>
      <td>
        <button class="icon-btn" data-action="duplicate" title="Duplicate" type="button">&#10697;</button>
        <button class="icon-btn" data-action="delete" title="Delete" type="button">&#10005;</button>
      </td>
    </tr>`).join("");
  saveScenario();
  validateProcessesUI();
}

function validateProcessesUI() {
  const problems = [];
  const names = new Set();
  state.processes.forEach((proc) => {
    const name = String(proc.name || "").trim();
    if (!name) problems.push("A process needs a name.");
    else if (names.has(name.toLowerCase())) problems.push(`"${name}" is used twice. Give each process a different name.`);
    names.add(name.toLowerCase());
    if (!(proc.burst >= 1)) problems.push(`${name || "A process"} needs a burst time of at least 1.`);
    if (!(proc.arrival >= 0)) problems.push(`${name || "A process"} cannot arrive before time 0.`);
  });
  const box = $("validationBox");
  box.hidden = problems.length === 0;
  box.textContent = problems[0] || "";
  return problems.length === 0;
}

function scheduleAutoRun() {
  if (!state.result) return;
  clearTimeout(state.autoTimer);
  state.autoTimer = setTimeout(() => {
    if (validateProcessesUI()) runSimulation(false, true);
  }, 450);
}

function pushUndo() {
  state.undoStack.push(JSON.stringify(state.processes));
  if (state.undoStack.length > 30) state.undoStack.shift();
}

function nextName() {
  let n = state.processes.length + 1;
  const names = new Set(state.processes.map((p) => p.name.toLowerCase()));
  while (names.has(`p${n}`)) n += 1;
  return `P${n}`;
}

function setProcesses(rows) {
  state.processes = rows.map(([name, arrival, burst, priority, queue]) => ({
    name, arrival, burst, priority, queue,
  }));
  renderProcesses();
}

function saveScenario() {
  try {
    localStorage.setItem("scheduler-scenario", JSON.stringify({
      processes: state.processes,
      algorithm: state.algorithm,
      quantum: $("quantumInput").value,
    }));
  } catch (e) { /* storage unavailable: ignore */ }
}

function loadScenario() {
  try {
    const saved = JSON.parse(localStorage.getItem("scheduler-scenario") || "null");
    if (saved && Array.isArray(saved.processes) && saved.processes.length) {
      state.processes = saved.processes;
      if (ALGORITHMS.some((a) => a.id === saved.algorithm)) state.algorithm = saved.algorithm;
      if (saved.quantum) $("quantumInput").value = saved.quantum;
      return true;
    }
  } catch (e) { /* ignore */ }
  return false;
}

/* ---------------- algorithm picker ---------------- */

function renderAlgorithms() {
  $("algorithmGrid").innerHTML = ALGORITHMS.map((a) => `
    <button type="button" class="algo-card ${a.id === state.algorithm ? "selected" : ""}" data-algo="${a.id}">
      <strong>${a.name}</strong><small>${a.desc}</small>
    </button>`).join("");
  $("quantumRow").hidden = state.algorithm !== "rr";
}

/* ---------------- backend calls ---------------- */

async function api(path, payload) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Backend request failed.");
  return data;
}

function payload() {
  return {
    algorithm: state.algorithm,
    quantum: Number($("quantumInput").value || 2),
    processes: state.processes,
  };
}

async function runSimulation(autoplay = true, keepTime = false) {
  if (!validateProcessesUI()) return;
  showError("");
  const previousTime = state.time;
  try {
    state.result = await api("/api/simulate", payload());
  } catch (err) {
    showError(err.message + " (Is the backend running? Start it with START-SCHEDULER.bat.)");
    return;
  }
  stopPlayback();
  state.time = keepTime ? Math.min(previousTime, state.result.makespan) : 0;
  renderResult();
  if (autoplay) startPlayback();
}

async function runCompare() {
  showError("");
  try {
    state.compare = await api("/api/compare", payload());
  } catch (err) {
    showError(err.message + " (Is the backend running? Start it with START-SCHEDULER.bat.)");
    return;
  }
  renderCompare();
  $("comparePanel").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/* ---------------- result rendering ---------------- */

function renderResult() {
  const r = state.result;
  $("emptyState").hidden = true;
  $("resultBody").hidden = false;
  $("resultTitle").textContent = `Gantt chart — ${r.algorithm_name}` +
    (r.quantum ? ` (quantum ${r.quantum})` : "");
  $("explanation").textContent = state.bangla
    ? (BANGLA_EXPLANATIONS[r.algorithm] || "")
    : (EXPLANATIONS[r.algorithm] || "");
  $("banglaBtn").textContent = state.bangla ? "Explain in English" : "বাংলায় বুঝাও";

  const slider = $("timeSlider");
  slider.max = r.makespan;
  slider.value = state.time;

  $("gantt").innerHTML = r.timeline.map((seg) => {
    const width = ((seg.end - seg.start) / r.makespan) * 100;
    const color = seg.process_id === null ? "" : `background:${colorForProcess(seg.process_id)};`;
    return `<div class="gantt-segment ${seg.process_id === null ? "idle" : ""}"
      style="width:${width}%;${color}" data-start="${seg.start}" data-end="${seg.end}"
      title="${escapeHtml(seg.name)} runs from ${seg.start} to ${seg.end}. Click to jump here.">
      <div class="fill"></div><span class="seg-label">${escapeHtml(seg.name)}</span><span class="seg-time">${seg.end - seg.start}</span></div>`;
  }).join("") + `<div class="playhead" id="playhead"></div>`;

  const marks = new Set([0, r.makespan]);
  r.timeline.forEach((s) => { marks.add(s.start); marks.add(s.end); });
  $("ganttScale").innerHTML = [...marks].sort((a, b) => a - b)
    .map((t) => `<span style="left:${(t / r.makespan) * 100}%">${t}</span>`).join("");

  const stats = [
    [r.averages.waiting, "Avg waiting time"],
    [r.averages.turnaround, "Avg turnaround time"],
    [r.averages.response, "Avg response time"],
    [`${r.cpu_utilization}%`, "CPU utilization"],
    [r.context_switches, "Context switches"],
    [r.makespan, "Total time (makespan)"],
  ];
  $("statCards").innerHTML = stats.map(([value, label]) =>
    `<div class="stat-card"><div class="value">${value}</div><div class="label">${label}</div></div>`).join("");

  $("resultRows").innerHTML = r.processes.map((p, i) => `
    <tr>
      <td><span class="swatch" style="background:${colorForProcess(i)}"></span> ${escapeHtml(p.name)}</td>
      <td>${p.arrival}</td><td>${p.burst}</td><td>${p.priority}</td>
      <td>${p.first_start}</td><td>${p.completion}</td><td>${p.turnaround}</td>
      <td><strong>${p.waiting}</strong></td><td>${p.response}</td>
    </tr>`).join("") + `
    <tr>
      <td>Average</td><td colspan="5"></td>
      <td><strong>${r.averages.turnaround}</strong></td>
      <td><strong>${r.averages.waiting}</strong></td>
      <td><strong>${r.averages.response}</strong></td>
    </tr>`;

  updateClock();
}

function executedBy(time) {
  const done = {};
  state.result.timeline.forEach((seg) => {
    if (seg.process_id === null) return;
    const overlap = Math.max(0, Math.min(seg.end, time) - seg.start);
    done[seg.process_id] = (done[seg.process_id] || 0) + overlap;
  });
  return done;
}

function chip(p, note) {
  return `<span class="chip" style="background:${colorForProcess(p.id)}">${escapeHtml(p.name)}${note ? ` <small>${note}</small>` : ""}</span>`;
}

function buildEvents() {
  const r = state.result;
  const events = [];
  r.processes.forEach((p) => {
    events.push({ time: p.arrival, text: `${p.name} arrives and joins the ready queue.` });
    events.push({ time: p.completion, text: `${p.name} finishes. Turnaround ${p.turnaround}, waiting ${p.waiting}.` });
  });
  r.timeline.forEach((seg, i) => {
    if (seg.process_id === null) {
      events.push({ time: seg.start, text: `CPU sits idle until ${seg.end}.` });
    } else if (seg.start === r.processes[seg.process_id].first_start) {
      events.push({ time: seg.start, text: `${seg.name} starts on the CPU.` });
    } else {
      events.push({ time: seg.start, text: `${seg.name} resumes on the CPU.` });
    }
    const next = r.timeline[i + 1];
    if (seg.process_id !== null && next && next.process_id !== seg.process_id &&
        seg.end < r.processes[seg.process_id].completion) {
      events.push({ time: seg.end, text: `${seg.name} is paused and goes back to the ready queue.` });
    }
  });
  return events.sort((a, b) => a.time - b.time);
}

function updateClock() {
  const r = state.result;
  if (!r) return;
  $("clock").textContent = `t = ${fmtTime(Math.round(state.time * 10) / 10)} / ${r.makespan}`;
  $("timeSlider").value = state.time;

  document.querySelectorAll(".gantt-segment").forEach((el) => {
    const start = Number(el.dataset.start);
    const end = Number(el.dataset.end);
    const fraction = Math.min(1, Math.max(0, (state.time - start) / (end - start)));
    el.querySelector(".fill").style.width = `${fraction * 100}%`;
    el.classList.toggle("active", start <= state.time && state.time < end);
  });
  const playhead = $("playhead");
  if (playhead) playhead.style.left = `${(state.time / r.makespan) * 100}%`;

  const executed = executedBy(state.time);
  const runningSeg = r.timeline.find(
    (seg) => seg.process_id !== null && seg.start <= state.time && state.time < seg.end);
  const groups = { running: [], ready: [], done: [], future: [] };
  r.processes.forEach((p) => {
    const remaining = p.burst - (executed[p.id] || 0);
    if (remaining <= 0.001) groups.done.push(chip(p, `done @${p.completion}`));
    else if (runningSeg && runningSeg.process_id === p.id) groups.running.push(chip(p, `${Math.ceil(remaining)} left`));
    else if (p.arrival <= state.time) groups.ready.push(chip(p, `${Math.ceil(remaining)} left`));
    else groups.future.push(chip(p, `arrives @${p.arrival}`));
  });
  const idleNow = !runningSeg && state.time < r.makespan;
  $("runningNow").innerHTML = groups.running.join("") ||
    `<span class="none">${idleNow ? "CPU idle" : "—"}</span>`;
  $("readyNow").innerHTML = groups.ready.join("") || `<span class="none">Empty</span>`;
  $("doneNow").innerHTML = groups.done.join("") || `<span class="none">None yet</span>`;
  $("waitingArrival").innerHTML = groups.future.join("") || `<span class="none">All arrived</span>`;

  // CPU stage
  const nextSeg = r.timeline.find((seg) => seg.process_id !== null && seg.start > state.time);
  if (runningSeg) {
    const p = r.processes[runningSeg.process_id];
    const remaining = Math.ceil(p.burst - (executed[p.id] || 0));
    $("cpuNow").textContent = p.name;
    $("cpuNow").style.color = colorForProcess(p.id);
    $("cpuProgressFill").style.width =
      `${((state.time - runningSeg.start) / (runningSeg.end - runningSeg.start)) * 100}%`;
    $("cpuDetail").textContent =
      `Running since ${runningSeg.start}, this turn ends at ${runningSeg.end}. ${remaining} unit(s) of work left in total.`;
  } else {
    $("cpuNow").textContent = state.time >= r.makespan ? "All done" : "Idle";
    $("cpuNow").style.color = "";
    $("cpuProgressFill").style.width = state.time >= r.makespan ? "100%" : "0";
    $("cpuDetail").textContent = state.time >= r.makespan
      ? `Every process finished by time ${r.makespan}. Press Play to watch it again.`
      : "No process is ready right now, so the CPU is waiting for the next arrival.";
  }
  if (nextSeg) {
    $("nextNow").textContent = nextSeg.name;
    $("nextNow").style.color = colorForProcess(nextSeg.process_id);
    $("nextDetail").textContent = `Gets the CPU at time ${nextSeg.start}.`;
  } else {
    $("nextNow").textContent = "—";
    $("nextNow").style.color = "";
    $("nextDetail").textContent = runningSeg ? "Nothing is scheduled after this turn." : "Nothing left to schedule.";
  }

  // Event log
  const events = buildEvents();
  const past = events.filter((e) => e.time <= state.time).slice(-5);
  const future = events.find((e) => e.time > state.time);
  $("eventList").innerHTML =
    (past.length
      ? past.map((e) => `<li><span class="when">t=${e.time}</span><span>${escapeHtml(e.text)}</span></li>`).join("")
      : `<li><span class="when">t=0</span><span>Press Play and watch what happens step by step.</span></li>`) +
    (future
      ? `<li class="future"><span class="when">next</span><span>At t=${future.time}: ${escapeHtml(future.text)}</span></li>`
      : "");
}

/* ---------------- playback ---------------- */

function startPlayback() {
  if (!state.result) return;
  if (state.time >= state.result.makespan) state.time = 0;
  state.playing = true;
  $("playBtn").innerHTML = "&#10073;&#10073; Pause";
  cancelAnimationFrame(state.timer);
  let last = performance.now();
  const tick = (now) => {
    if (!state.playing) return;
    const unitsPerSecond = Number($("speedSelect").value);
    state.time += ((now - last) / 1000) * unitsPerSecond;
    last = now;
    if (state.time >= state.result.makespan) {
      state.time = state.result.makespan;
      updateClock();
      stopPlayback();
      return;
    }
    updateClock();
    state.timer = requestAnimationFrame(tick);
  };
  state.timer = requestAnimationFrame(tick);
  updateClock();
}

function stopPlayback() {
  state.playing = false;
  cancelAnimationFrame(state.timer);
  $("playBtn").innerHTML = "&#9654; Play";
}

/* ---------------- comparison ---------------- */

function renderCompare() {
  const rows = state.compare.results;
  const maxWaiting = Math.max(...rows.map((r) => r.averages.waiting), 0.01);
  const maxTurnaround = Math.max(...rows.map((r) => r.averages.turnaround), 0.01);
  $("comparePanel").hidden = false;
  $("compareBody").innerHTML = rows.map((r, i) => `
    <div class="compare-row" data-algo="${r.algorithm}" title="Click to run ${escapeHtml(r.algorithm_name)}">
      <div class="name">${escapeHtml(r.algorithm_name)}${i === 0 ? '<span class="best-badge">BEST WAITING</span>' : ""}</div>
      <div class="bars">
        <div class="bar-line"><span style="width:74px">Waiting</span>
          <div class="bar-track"><div class="bar-fill waiting" style="width:${(r.averages.waiting / maxWaiting) * 100}%"></div></div>
          <strong>${r.averages.waiting}</strong></div>
        <div class="bar-line"><span style="width:74px">Turnaround</span>
          <div class="bar-track"><div class="bar-fill turnaround" style="width:${(r.averages.turnaround / maxTurnaround) * 100}%"></div></div>
          <strong>${r.averages.turnaround}</strong></div>
      </div>
      <div class="compare-nums">
        response <strong>${r.averages.response}</strong><br>
        CPU <strong>${r.cpu_utilization}%</strong> &middot; switches <strong>${r.context_switches}</strong>
      </div>
    </div>`).join("");
}

/* ---------------- export / import ---------------- */

function download(filename, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function exportCsv() {
  if (!state.result) return toast("Run a simulation first.");
  const head = "Process,Arrival,Burst,Priority,Queue,First Start,Completion,Turnaround,Waiting,Response";
  const lines = state.result.processes.map((p) =>
    [p.name, p.arrival, p.burst, p.priority, p.queue, p.first_start,
     p.completion, p.turnaround, p.waiting, p.response].join(","));
  lines.push(`Average,,,,,,,${state.result.averages.turnaround},${state.result.averages.waiting},${state.result.averages.response}`);
  download(`scheduler-${state.result.algorithm}.csv`, [head, ...lines].join("\n"), "text/csv");
}

function exportJson() {
  download("scheduler-scenario.json", JSON.stringify({
    algorithm: state.algorithm,
    quantum: Number($("quantumInput").value || 2),
    processes: state.processes,
    result: state.result,
  }, null, 2), "application/json");
}

async function copySummary() {
  if (!state.result) return toast("Run a simulation first.");
  const r = state.result;
  const order = r.timeline.map((s) => `${s.name}(${s.start}-${s.end})`).join(" → ");
  const text = `${r.algorithm_name}${r.quantum ? ` (quantum ${r.quantum})` : ""}\n` +
    `Gantt: ${order}\n` +
    `Avg waiting ${r.averages.waiting}, avg turnaround ${r.averages.turnaround}, ` +
    `avg response ${r.averages.response}, CPU ${r.cpu_utilization}%`;
  try {
    await navigator.clipboard.writeText(text);
    toast("Summary copied.");
  } catch (e) {
    toast("Copy failed in this browser.");
  }
}

function exportGanttPng() {
  if (!state.result) return toast("Run a simulation first.");
  const r = state.result;
  const canvas = document.createElement("canvas");
  canvas.width = 1500;
  canvas.height = 380;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#17203a";
  ctx.font = "bold 34px Segoe UI, Arial, sans-serif";
  ctx.fillText(`Process Scheduler — ${r.algorithm_name}`, 50, 62);
  ctx.font = "24px Segoe UI, Arial, sans-serif";
  ctx.fillStyle = "#5b6785";
  ctx.fillText(`Avg waiting ${r.averages.waiting} · Avg turnaround ${r.averages.turnaround} · CPU ${r.cpu_utilization}%`, 50, 102);
  const left = 50, width = canvas.width - 100, top = 150, height = 96;
  r.timeline.forEach((seg) => {
    const x = left + (seg.start / r.makespan) * width;
    const w = ((seg.end - seg.start) / r.makespan) * width;
    ctx.fillStyle = seg.process_id === null ? "#d9e0f0" : colorForProcess(seg.process_id);
    ctx.fillRect(x, top, Math.max(w - 3, 2), height);
    ctx.fillStyle = seg.process_id === null ? "#5b6785" : "#ffffff";
    ctx.font = "bold 27px Segoe UI, Arial, sans-serif";
    ctx.textAlign = "center";
    if (w > 46) ctx.fillText(seg.name, x + w / 2, top + 58);
    ctx.fillStyle = "#5b6785";
    ctx.font = "22px Segoe UI, Arial, sans-serif";
    ctx.fillText(String(seg.start), x, top + height + 36);
    ctx.textAlign = "left";
  });
  ctx.fillStyle = "#5b6785";
  ctx.font = "22px Segoe UI, Arial, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(String(r.makespan), left + width, top + height + 36);
  canvas.toBlob((blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gantt-${r.algorithm}.png`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

async function copyShareLink() {
  const data = {
    algorithm: state.algorithm,
    quantum: Number($("quantumInput").value || 2),
    processes: state.processes,
  };
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(data))));
  const url = `${location.origin}${location.pathname}#s=${encoded}`;
  try {
    await navigator.clipboard.writeText(url);
    toast("Share link copied. Anyone opening it sees this exact scenario.");
  } catch (e) {
    toast("Copy failed in this browser.");
  }
}

function loadFromHash() {
  if (!location.hash.startsWith("#s=")) return false;
  try {
    const data = JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(3)))));
    if (!Array.isArray(data.processes) || !data.processes.length) return false;
    state.processes = data.processes;
    if (ALGORITHMS.some((a) => a.id === data.algorithm)) state.algorithm = data.algorithm;
    if (data.quantum) {
      $("quantumInput").value = data.quantum;
      $("quantumRange").value = Math.min(12, data.quantum);
    }
    return true;
  } catch (e) {
    return false;
  }
}

/* ---------------- events ---------------- */

$("processRows").addEventListener("input", (event) => {
  const row = event.target.closest("tr");
  if (!row) return;
  const field = event.target.dataset.field;
  const process = state.processes[Number(row.dataset.index)];
  process[field] = field === "name" ? event.target.value : Number(event.target.value);
  saveScenario();
  validateProcessesUI();
  scheduleAutoRun();
});

$("processRows").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const index = Number(button.closest("tr").dataset.index);
  if (button.dataset.action === "colour") {
    const proc = state.processes[index];
    proc.color = ((typeof proc.color === "number" ? proc.color : index) + 1) % COLORS.length;
    renderProcesses();
    if (state.result) renderResult();
    return;
  }
  pushUndo();
  if (button.dataset.action === "delete") {
    if (state.processes.length === 1) return toast("Keep at least one process.");
    state.processes.splice(index, 1);
    toast("Process deleted. Ctrl+Z brings it back.");
  } else {
    const copy = { ...state.processes[index], name: nextName() };
    state.processes.splice(index + 1, 0, copy);
  }
  renderProcesses();
  scheduleAutoRun();
});

// Drag to reorder processes
$("processRows").addEventListener("mousedown", (event) => {
  const handle = event.target.closest(".drag-handle");
  if (handle) handle.closest("tr").draggable = true;
});
$("processRows").addEventListener("dragstart", (event) => {
  const row = event.target.closest("tr");
  state.dragIndex = Number(row.dataset.index);
  row.classList.add("dragging");
});
$("processRows").addEventListener("dragover", (event) => {
  event.preventDefault();
  const row = event.target.closest("tr");
  document.querySelectorAll("#processRows tr").forEach((r) => r.classList.toggle("drag-over", r === row));
});
$("processRows").addEventListener("drop", (event) => {
  event.preventDefault();
  const target = Number(event.target.closest("tr").dataset.index);
  if (state.dragIndex === null || state.dragIndex === target) return;
  pushUndo();
  const [moved] = state.processes.splice(state.dragIndex, 1);
  state.processes.splice(target, 0, moved);
  state.dragIndex = null;
  renderProcesses();
  scheduleAutoRun();
});
$("processRows").addEventListener("dragend", () => {
  document.querySelectorAll("#processRows tr").forEach((r) => {
    r.classList.remove("dragging", "drag-over");
    r.draggable = false;
  });
});

$("addBtn").addEventListener("click", () => {
  pushUndo();
  state.processes.push({ name: nextName(), arrival: 0, burst: 5, priority: 1, queue: 1 });
  renderProcesses();
  scheduleAutoRun();
});
$("clearBtn").addEventListener("click", () => {
  pushUndo();
  setProcesses([["P1", 0, 5, 1, 1]]);
  scheduleAutoRun();
  toast("Cleared. Ctrl+Z brings everything back.");
});
$("randomBtn").addEventListener("click", () => {
  pushUndo();
  const count = 4 + Math.floor(Math.random() * 3);
  setProcesses(Array.from({ length: count }, (_, i) => [
    `P${i + 1}`,
    Math.floor(Math.random() * 6),
    1 + Math.floor(Math.random() * 12),
    1 + Math.floor(Math.random() * 5),
    Math.floor(Math.random() * 3),
  ]));
  toast("Random processes generated.");
  scheduleAutoRun();
});
$("presetSelect").addEventListener("change", (event) => {
  const preset = PRESETS[event.target.value];
  if (preset) {
    pushUndo();
    setProcesses(preset);
    if (event.target.value === "rr") { state.algorithm = "rr"; $("quantumInput").value = 4; }
    if (event.target.value === "mlq") state.algorithm = "mlq";
    if (event.target.value === "priority") state.algorithm = "priority_np";
    renderAlgorithms();
    runSimulation(true);
  }
  event.target.value = "";
});

$("algorithmGrid").addEventListener("click", (event) => {
  const card = event.target.closest("[data-algo]");
  if (!card) return;
  state.algorithm = card.dataset.algo;
  renderAlgorithms();
  saveScenario();
  runSimulation(true);
});
$("quantumInput").addEventListener("input", () => {
  $("quantumRange").value = Math.min(12, Math.max(1, Number($("quantumInput").value || 1)));
  saveScenario();
  scheduleAutoRun();
});
$("quantumRange").addEventListener("input", () => {
  $("quantumInput").value = $("quantumRange").value;
  saveScenario();
  scheduleAutoRun();
});

$("quickExampleBtn").addEventListener("click", () => {
  pushUndo();
  setProcesses(PRESETS.classic);
  state.algorithm = "srtf";
  renderAlgorithms();
  runSimulation(true);
  toast("Example loaded. Watch the CPU on the right.");
});
$("quickCompareBtn").addEventListener("click", async () => {
  await runSimulation(false, true);
  runCompare();
});
$("quickRandomBtn").addEventListener("click", () => {
  $("randomBtn").click();
  setTimeout(() => runSimulation(true), 60);
});
$("runBtn").addEventListener("click", () => runSimulation(true));
$("compareBtn").addEventListener("click", runCompare);
$("compareBody").addEventListener("click", (event) => {
  const row = event.target.closest("[data-algo]");
  if (!row) return;
  state.algorithm = row.dataset.algo;
  renderAlgorithms();
  runSimulation(true);
  window.scrollTo({ top: 0, behavior: "smooth" });
});

$("playBtn").addEventListener("click", () => {
  if (!state.result) return runSimulation(true);
  state.playing ? stopPlayback() : startPlayback();
});
$("stepBtn").addEventListener("click", () => {
  if (!state.result) return;
  stopPlayback();
  state.time = Math.min(state.result.makespan, Math.floor(state.time) + 1);
  updateClock();
});
$("resetBtn").addEventListener("click", () => {
  stopPlayback();
  state.time = 0;
  updateClock();
});
$("timeSlider").addEventListener("input", (event) => {
  stopPlayback();
  state.time = Number(event.target.value);
  updateClock();
});
$("speedSelect").addEventListener("change", () => {
  if (state.playing) startPlayback();
});
document.addEventListener("keydown", (event) => {
  const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
  if ((event.ctrlKey || event.metaKey) && event.code === "KeyZ" && !typing) {
    event.preventDefault();
    const previous = state.undoStack.pop();
    if (previous) {
      state.processes = JSON.parse(previous);
      renderProcesses();
      scheduleAutoRun();
      toast("Undone.");
    }
    return;
  }
  if (typing || !state.result) {
    if (event.code === "Space" && !typing && document.activeElement.tagName !== "BUTTON") {
      event.preventDefault();
      $("playBtn").click();
    }
    return;
  }
  if (event.code === "Space" && document.activeElement.tagName !== "BUTTON") {
    event.preventDefault();
    $("playBtn").click();
  } else if (event.code === "ArrowRight") {
    stopPlayback();
    state.time = Math.min(state.result.makespan, Math.floor(state.time) + 1);
    updateClock();
  } else if (event.code === "ArrowLeft") {
    stopPlayback();
    state.time = Math.max(0, Math.ceil(state.time) - 1);
    updateClock();
  }
});

$("gantt").addEventListener("click", (event) => {
  if (!state.result) return;
  const rect = $("gantt").getBoundingClientRect();
  const fraction = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  stopPlayback();
  state.time = fraction * state.result.makespan;
  updateClock();
});
$("pngBtn").addEventListener("click", exportGanttPng);
$("shareBtn").addEventListener("click", copyShareLink);
$("fullscreenBtn").addEventListener("click", () => {
  const panel = $("resultBody").closest(".panel");
  if (document.fullscreenElement) document.exitFullscreen();
  else if (panel.requestFullscreen) panel.requestFullscreen();
});
$("banglaBtn").addEventListener("click", () => {
  state.bangla = !state.bangla;
  if (state.result) renderResult();
});
$("exportCsvBtn").addEventListener("click", exportCsv);
$("exportJsonBtn").addEventListener("click", exportJson);
$("copyBtn").addEventListener("click", copySummary);
$("importFile").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const rows = (data.processes || []).map((p) =>
      [p.name, p.arrival ?? 0, p.burst, p.priority ?? 1, p.queue ?? 1]);
    if (!rows.length) throw new Error("No processes in file.");
    pushUndo();
    setProcesses(rows);
    if (data.algorithm && ALGORITHMS.some((a) => a.id === data.algorithm)) {
      state.algorithm = data.algorithm;
      renderAlgorithms();
    }
    if (data.quantum) $("quantumInput").value = data.quantum;
    toast("Scenario imported.");
    runSimulation(true);
  } catch (err) {
    showError(`Could not import that file: ${err.message}`);
  }
  event.target.value = "";
});

$("themeToggle").addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  $("themeToggle").textContent = next === "dark" ? "Light mode" : "Dark mode";
  try { localStorage.setItem("scheduler-theme", next); } catch (e) { /* ignore */ }
});

/* ---------------- init ---------------- */

(function init() {
  try {
    const theme = localStorage.getItem("scheduler-theme");
    if (theme) {
      document.documentElement.dataset.theme = theme;
      $("themeToggle").textContent = theme === "dark" ? "Light mode" : "Dark mode";
    }
  } catch (e) { /* ignore */ }

  if (loadFromHash()) renderProcesses();
  else if (!loadScenario()) setProcesses(PRESETS.classic);
  else renderProcesses();
  $("quantumRange").value = Math.min(12, Math.max(1, Number($("quantumInput").value || 2)));
  renderAlgorithms();

  fetch("/api/health")
    .then((r) => r.json())
    .then(() => {
      const pill = $("backendStatus");
      pill.classList.add("ok");
      pill.innerHTML = '<span class="dot"></span>Backend connected';
      runSimulation(false).then(() => { state.time = state.result ? state.result.makespan : 0; updateClock(); });
    })
    .catch(() => {
      const pill = $("backendStatus");
      pill.classList.add("down");
      pill.innerHTML = '<span class="dot"></span>Backend not reachable';
      showError("Backend is not reachable. Start the app with START-SCHEDULER.bat, then refresh.");
    });
})();
