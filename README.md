# Process Scheduler Simulation

**Live demo:** https://almamud-saif.github.io/process-scheduler-simulation/  
The live version runs fully in your browser (the scheduling/lab engine is ported to JavaScript in `frontend/engine.js`), so there is nothing to install and no server to wait for. The Python backend stays in this repo for local use.


An interactive CPU scheduling simulator. It started in 2024 as a C console
program (`legacy/Project-Original.c`) and is now a small web app: a Python
backend runs the scheduling algorithms and the browser shows an animated
Gantt chart, the live ready queue and a full comparison of every algorithm.

![Process Scheduler Simulation](screenshots/app.png)

## Algorithms

| Algorithm | Notes |
|---|---|
| FCFS | First come, first served |
| SJF | Shortest job first, non-preemptive |
| SRTF | Shortest remaining time first, preemptive |
| Priority | Non-preemptive and preemptive variants; lower number = higher priority |
| Round Robin | Configurable time quantum |
| Multilevel Queue | Q0 system RR(2), Q1 interactive RR(4), Q2 batch FCFS; higher queues preempt lower ones |

Every run reports completion, turnaround, waiting and response time per
process, plus averages, CPU utilization, throughput, context switches and
makespan. Idle CPU time (waiting for the next arrival) is shown on the
Gantt chart.

## Features

- One-click quick start: try an example, compare everything, or load a random
  example — no setup needed to see it work
- Add, edit, duplicate, delete and drag-to-reorder processes (arrival, burst,
  priority, queue), with friendly inline validation and Ctrl+Z undo
- Everything re-runs automatically as you type, drag the quantum slider or
  switch algorithm; no need to keep pressing Run
- Smooth animated playback: play, pause, step, scrub, click the Gantt chart
  to jump to a moment, change speed, go fullscreen
- A live CPU stage showing what is running, its progress and what is next,
  plus running / ready / finished / not-arrived queues and a plain-language
  event log ("P2 arrives", "P1 is paused", ...)
- Algorithm explanations in English with a one-click Bangla version
- Download the Gantt chart as a PNG, or copy a share link that reopens the
  exact same scenario
- Compare all seven algorithms on the same processes, best waiting time first
- Preset examples (convoy effect, Round Robin textbook, priority, MLQ) and
  random process generation
- Export results to CSV, export/import a scenario as JSON, copy a text summary
- Light and dark mode; your scenario is remembered in the browser

## Run it

**Windows:** double-click `START-SCHEDULER.bat`. The browser opens by itself.

**Any system with Python 3.10+:**

```bash
python backend/app.py
```

Then open the printed address (usually http://127.0.0.1:8765).

There is nothing to install: the backend uses only the Python standard
library, and the frontend is plain HTML, CSS and JavaScript with no build
step and no external requests, so it also works fully offline.

## API

```http
POST /api/simulate
{"algorithm": "rr", "quantum": 4,
 "processes": [{"name": "P1", "arrival": 0, "burst": 24, "priority": 1, "queue": 1}]}

POST /api/compare
{"quantum": 4, "processes": [ ... ]}
```

`algorithm` is one of `fcfs`, `sjf`, `srtf`, `priority_np`, `priority_p`,
`rr`, `mlq`. The response contains the Gantt `timeline`, per-process metrics
and the summary statistics.

## Tests

```bash
python -m unittest discover backend -v
```

The tests cover textbook examples (for example Round Robin with bursts
24/3/3 and quantum 4 giving waiting times 6/4/7), arrival times, idle time,
preemption and multilevel queue behaviour.

## Project structure

```
process-scheduler/
├── START-SCHEDULER.bat      one-click start on Windows
├── backend/
│   ├── app.py               standard-library HTTP server + JSON API
│   ├── scheduler.py         the scheduling engine
│   └── test_scheduler.py    unit tests
├── frontend/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── legacy/
│   ├── Project-Original.c   the original 2024 console program
│   └── Project-Updated.c    fixed, portable console version
└── screenshots/
```

## What was fixed from the original C version

- **Arrival time** did not exist; every process was assumed to arrive at 0.
- **Multilevel Queue** printed "No code implement here"; it is now implemented.
- **Round Robin** could not be run twice because remaining burst times were
  never reset.
- **Compare** printed sentinel values (9990, 9991, ...) for any algorithm
  that had not been run before comparing; it now runs everything itself.
- Sorting for SJF/Priority permanently reordered the shared process arrays,
  so later algorithms saw scrambled input.
- `conio.h` made the program Windows-only; the updated C version is portable.

The updated console version can still be compiled on its own:

```bash
gcc legacy/Project-Updated.c -o scheduler
./scheduler
```

## Author

**Md. Al Mamud**

- GitHub: https://github.com/almamud-saif
- Portfolio: https://mdalmamud.netlify.app

Copyright (c) 2026 Md. Al Mamud. Released under the [MIT License](LICENSE); please keep the copyright notice when reusing this work.
