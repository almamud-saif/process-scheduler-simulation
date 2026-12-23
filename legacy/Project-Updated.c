/*
 * Process Scheduler Simulation - updated console version
 *
 * The original 2024 Project.c (kept beside this file as Project-Original.c)
 * had no arrival time, an unimplemented multilevel queue, a Round Robin that
 * broke on the second run, and a Compare that printed sentinel values if an
 * algorithm had not been run first. This version fixes all of that while
 * staying a plain, portable C program (no conio.h).
 *
 * The main, interactive version of the project is the web app in the parent
 * folder. This file exists so the C original can still be compiled and shown.
 *
 * Compile:  gcc Project-Updated.c -o scheduler
 * Run:      ./scheduler        (Windows: scheduler.exe)
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAXP 20
#define MAXTIME 100000

typedef struct {
    char name[16];
    int arrival, burst, priority, queue;
} Process;

static Process proc[MAXP];
static int n;

/* Result of one run */
static int first_start[MAXP], completion[MAXP];
static int seg_pid[MAXTIME], seg_start[MAXTIME], seg_end[MAXTIME], seg_count;

static void add_segment(int pid, int start, int end)
{
    if (end <= start) return;
    if (seg_count > 0 && seg_pid[seg_count - 1] == pid &&
        seg_end[seg_count - 1] == start) {
        seg_end[seg_count - 1] = end;
        return;
    }
    seg_pid[seg_count] = pid;
    seg_start[seg_count] = start;
    seg_end[seg_count] = end;
    seg_count++;
}

/* algorithm: 1 FCFS, 2 SJF, 3 SRTF, 4 Priority NP, 5 Priority P,
              6 Round Robin, 7 Multilevel Queue (strict, FCFS inside queue) */
static void simulate(int algorithm, int quantum)
{
    int remaining[MAXP], done = 0, time = 0, current = -1, used = 0;
    int queue[MAXP * 64], qhead = 0, qtail = 0, enqueued[MAXP] = {0};
    seg_count = 0;
    for (int i = 0; i < n; i++) {
        remaining[i] = proc[i].burst;
        first_start[i] = -1;
        completion[i] = -1;
    }

    while (done < n) {
        int chosen = -1;

        if (algorithm == 6) { /* Round Robin */
            for (int i = 0; i < n; i++)
                if (proc[i].arrival <= time && remaining[i] > 0 &&
                    !enqueued[i] && i != current) {
                    queue[qtail++] = i;
                    enqueued[i] = 1;
                }
            if (current == -1 && qhead < qtail) {
                current = queue[qhead++];
                enqueued[current] = 0;
                used = 0;
            }
            chosen = current;
        } else {
            int nonpreemptive = (algorithm == 1 || algorithm == 2 || algorithm == 4);
            if (nonpreemptive && current != -1 && remaining[current] > 0) {
                chosen = current;
            } else {
                for (int i = 0; i < n; i++) {
                    if (proc[i].arrival > time || remaining[i] == 0) continue;
                    if (chosen == -1) { chosen = i; continue; }
                    int better = 0;
                    switch (algorithm) {
                    case 1: better = proc[i].arrival < proc[chosen].arrival; break;
                    case 2: better = proc[i].burst < proc[chosen].burst; break;
                    case 3: better = remaining[i] < remaining[chosen]; break;
                    case 4:
                    case 5: better = proc[i].priority < proc[chosen].priority; break;
                    case 7:
                        better = proc[i].queue < proc[chosen].queue ||
                                 (proc[i].queue == proc[chosen].queue &&
                                  proc[i].arrival < proc[chosen].arrival);
                        break;
                    }
                    if (better) chosen = i;
                }
                current = chosen;
            }
        }

        if (chosen == -1) { /* CPU idle until the next arrival */
            int next = MAXTIME;
            for (int i = 0; i < n; i++)
                if (remaining[i] > 0 && proc[i].arrival > time && proc[i].arrival < next)
                    next = proc[i].arrival;
            add_segment(-1, time, next);
            time = next;
            continue;
        }

        if (first_start[chosen] == -1) first_start[chosen] = time;
        add_segment(chosen, time, time + 1);
        remaining[chosen]--;
        time++;
        used++;

        if (remaining[chosen] == 0) {
            completion[chosen] = time;
            done++;
            current = -1;
            used = 0;
        } else if (algorithm == 6 && used >= quantum) {
            for (int i = 0; i < n; i++)
                if (proc[i].arrival <= time && remaining[i] > 0 &&
                    !enqueued[i] && i != chosen) {
                    queue[qtail++] = i;
                    enqueued[i] = 1;
                }
            queue[qtail++] = chosen;
            enqueued[chosen] = 1;
            current = -1;
            used = 0;
        }
    }
}

static void print_result(const char *title)
{
    double avg_wait = 0, avg_tat = 0, avg_resp = 0;
    printf("\n%s\n", title);
    printf("Gantt: ");
    for (int s = 0; s < seg_count; s++)
        printf("| %s (%d-%d) ", seg_pid[s] == -1 ? "Idle" : proc[seg_pid[s]].name,
               seg_start[s], seg_end[s]);
    printf("|\n\n");
    printf("%-10s %-8s %-8s %-9s %-11s %-11s %-9s %-9s\n",
           "Process", "Arrival", "Burst", "Priority", "Completion",
           "Turnaround", "Waiting", "Response");
    for (int i = 0; i < n; i++) {
        int tat = completion[i] - proc[i].arrival;
        int wait = tat - proc[i].burst;
        int resp = first_start[i] - proc[i].arrival;
        avg_wait += wait; avg_tat += tat; avg_resp += resp;
        printf("%-10s %-8d %-8d %-9d %-11d %-11d %-9d %-9d\n",
               proc[i].name, proc[i].arrival, proc[i].burst, proc[i].priority,
               completion[i], tat, wait, resp);
    }
    printf("\nAverage waiting %.2f | turnaround %.2f | response %.2f\n",
           avg_wait / n, avg_tat / n, avg_resp / n);
}

static int read_int(const char *prompt, int min, int max)
{
    int value;
    for (;;) {
        printf("%s", prompt);
        if (scanf("%d", &value) == 1 && value >= min && value <= max)
            return value;
        printf("Please enter a number between %d and %d.\n", min, max);
        int c;
        while ((c = getchar()) != '\n' && c != EOF) { }
    }
}

static void read_processes(void)
{
    n = read_int("\nNumber of processes (1-20): ", 1, MAXP);
    for (int i = 0; i < n; i++) {
        char prompt[64];
        snprintf(proc[i].name, sizeof proc[i].name, "P%d", i + 1);
        snprintf(prompt, sizeof prompt, " %s arrival time: ", proc[i].name);
        proc[i].arrival = read_int(prompt, 0, 10000);
        snprintf(prompt, sizeof prompt, " %s burst time:   ", proc[i].name);
        proc[i].burst = read_int(prompt, 1, 10000);
        snprintf(prompt, sizeof prompt, " %s priority (lower = first): ", proc[i].name);
        proc[i].priority = read_int(prompt, 0, 999);
        snprintf(prompt, sizeof prompt, " %s queue (0 system, 1 interactive, 2 batch): ", proc[i].name);
        proc[i].queue = read_int(prompt, 0, 2);
    }
}

int main(void)
{
    static const char *names[] = {
        "", "FCFS", "SJF (non-preemptive)", "SRTF (preemptive)",
        "Priority (non-preemptive)", "Priority (preemptive)",
        "Round Robin", "Multilevel Queue"
    };
    printf("\n# Welcome to the Process Scheduler Simulation (updated) #\n");
    printf("----------------------------------------------------------\n");
    read_processes();

    for (;;) {
        printf("\n 1 FCFS\n 2 SJF\n 3 SRTF\n 4 Priority (non-preemptive)\n"
               " 5 Priority (preemptive)\n 6 Round Robin\n 7 Multilevel Queue\n"
               " 8 Compare all\n 9 New input\n 0 Exit\n");
        int choice = read_int("Enter your choice: ", 0, 9);
        if (choice == 0) {
            printf("\nExiting... Goodbye!\n");
            return 0;
        }
        if (choice == 9) {
            read_processes();
            continue;
        }
        if (choice == 8) {
            int quantum = read_int("Time quantum for Round Robin: ", 1, 1000);
            for (int algo = 1; algo <= 7; algo++) {
                simulate(algo, quantum);
                print_result(names[algo]);
            }
            continue;
        }
        int quantum = (choice == 6)
            ? read_int("Enter the quantum time: ", 1, 1000) : 2;
        simulate(choice, quantum);
        print_result(names[choice]);
    }
}
