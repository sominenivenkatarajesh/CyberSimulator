/**
 * challengeDefs.js
 * Definitions, starter templates, hints, and automated evaluation suites
 * for challenges C1 through C6.
 */

import { FakeMachine } from '../engine/FakeMachine.js';
import { runSimScript } from '../interpreter/interpreter.js';

export const TROJAN_CHALLENGES = [
  {
    id: 'c1',
    code: 'C1',
    title: 'Triage & Process Investigation',
    mode: 'terminal',
    points: 150,
    summary: 'Inspect endpoint process telemetry to identify the disguised dropper binary and rogue child daemon.',
    instructions: `Telemetry detected suspicious background activity on workstation WS-ENG-04.
Use the terminal to investigate active processes. Find the unverified application running out of a user download folder and its suspicious child daemon.
Commands:
  ps aux
  ps aux | grep Downloads`,
    hints: [
      { tier: 1, cost: 25, label: 'Nudge', text: 'Run "ps aux" in the Terminal to inspect all processes and look at the COMMAND / PATH column.' },
      { tier: 2, cost: 50, label: 'Approach', text: 'Look for an executable running out of "C:\\Users\\analyst\\Downloads\\" that spawned a child process in "C:\\ProgramData\\".' },
      { tier: 3, cost: 100, label: 'Solution Guide', text: 'Identify "CompressPro_v2.exe" (PID 4120) which spawned child daemon "beacon_daemon.dll" (PID 8841).' }
    ],
    validate: (machine) => {
      // Completed when user has inspected processes or identified dropper
      return machine.evidenceFlags.has('CompressPro_v2.exe') ||
             machine.evidenceFlags.has('4120') ||
             machine.evidenceFlags.has('8841') ||
             machine.evidenceFlags.has('beacon_daemon.dll') ||
             machine.processes.some(p => p.inspected);
    }
  },

  {
    id: 'c2',
    code: 'C2',
    title: 'Analyze Network Flows & Pinpoint C2 Beacon',
    mode: 'editor',
    points: 250,
    summary: 'Write a SimScript algorithm to analyze network flow timestamps, calculate inter-arrival gaps, and flag the periodic C2 address.',
    instructions: `Adversary beacons transmit on regular time intervals (heartbeats) to check for remote operator commands.
In the EDITOR tab, write a script to:
1. Fetch all timestamped flow events using: flows = lab.flows()
2. Group timestamps by remote address (flow.remote).
3. Compute the time delta (gaps) between successive packets for each destination.
4. Calculate variance or standard deviation: the C2 beacon will have nearly constant intervals (gap ≈ 24s-26s, low variance), while legitimate web/cloud traffic has high variance.
5. Call lab.flag(c2_remote_address) to register your finding!`,
    starterCode: `# Challenge 2: Beacon Telemetry Analysis
# Goal: Identify the remote address with constant heartbeat interval (low variance).

flows = lab.flows()
print(f"Ingested {len(flows)} network flow records.")

# Group flow timestamps by remote destination
address_times = {}
for f in flows:
    addr = f.remote
    if addr not in address_times:
        address_times[addr] = []
    address_times[addr].append(f.t)

# Find destination with regular interval (nearly constant gap)
for addr in address_times.keys():
    times = address_times[addr]
    if len(times) >= 3:
        gaps = []
        for i in range(1, len(times)):
            gaps.append(times[i] - times[i-1])
        
        avg_gap = sum(gaps) / len(gaps)
        # Check if gaps are consistent (spread <= 14s for beacon heartbeats)
        spread = max(gaps) - min(gaps)
        print(f"{addr} -> packets: {len(times)}, avg gap: {round(avg_gap, 1)}s, spread: {spread}s")
        
        # If avg gap is between 20s and 30s with low spread, this is the C2 beacon!
        if avg_gap >= 20 and avg_gap <= 30 and spread <= 14:
            print(f"FLAGGING C2 BEACON: {addr}")
            lab.flag(addr)
`,
    hints: [
      { tier: 1, cost: 25, label: 'Nudge', text: 'Call lab.flows() to get a list of past packets. Each flow object has "remote" and "t" (timestamp).' },
      { tier: 2, cost: 50, label: 'Approach', text: 'Subtract consecutive timestamps for each IP. A legitimate website like Google has random burst gaps, whereas a C2 beacon fires every ~25 seconds.' },
      { tier: 3, cost: 100, label: 'Partial Code', text: 'if max(gaps) - min(gaps) <= 5 and avg_gap > 15:\n    lab.flag(addr)' }
    ],
    testCases: [
      { name: 'Seed #133742 (Standard Jitter)', seed: 133742, difficulty: 'medium' },
      { name: 'Seed #924108 (High Decoy Noise)', seed: 924108, difficulty: 'hard' },
      { name: 'Seed #582193 (Alternate Subnet)', seed: 582193, difficulty: 'medium' }
    ],
    evaluateSubmission: (source) => {
      // Run against live machine and 3 test cases
      const seeds = [133742, 924108, 582193];
      const results = [];

      for (const s of seeds) {
        const testMachine = new FakeMachine(s, 'hard');
        const runRes = runSimScript(source, testMachine);
        if (!runRes.success) {
          return {
            passed: false,
            error: runRes.error,
            details: `Failed on test case Seed #${s}: ${runRes.error}`
          };
        }
        const flagged = testMachine.evidenceFlags.has(testMachine.c2Full) ||
                        testMachine.evidenceFlags.has(testMachine.c2Ip);
        results.push({ seed: s, passed: flagged });
      }

      const allPassed = results.every(r => r.passed);
      return {
        passed: allPassed,
        results,
        details: allPassed
          ? 'All 3 test cases passed! C2 heartbeat correctly isolated from background traffic.'
          : 'Failed: The script did not successfully call lab.flag() with the true C2 address.'
      };
    }
  },

  {
    id: 'c3',
    code: 'C3',
    title: 'Neutralize Persistence Mechanisms',
    mode: 'hybrid', // terminal or editor
    points: 200,
    summary: 'Locate and delete the scheduled task and registry run key used to auto-relaunch the payload.',
    instructions: `The adversary established persistent auto-start hooks so the trojan respawns even if killed.
Find and eliminate BOTH persistence mechanisms:
1. Scheduled Task: Query scheduled tasks using "schtasks /query", locate the rogue item, and delete it with:
   schtasks /delete /tn <TaskName>
2. Registry Run Key: Query the user autorun key using "reg query HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run", then delete the updater entry with:
   reg delete HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run /v <ValueName>

(Alternatively in the Editor: lab.remove_task(name) and lab.remove_startup(valName))`,
    starterCode: `# Challenge 3 Alternative: Remove Persistence via Script
# Check tasks and startup entries

for t in lab.tasks():
    print("Task:", t.name, "->", t.action)
    if "CompressPro" in t.name or "beacon" in t.action:
        lab.remove_task(t.name)
        print("Removed task:", t.name)

for s in lab.startup():
    print("Startup:", s.name, "->", s.value)
    if "CompressPro" in s.name or "beacon" in s.value:
        lab.remove_startup(s.name)
        print("Removed startup key:", s.name)
`,
    hints: [
      { tier: 1, cost: 25, label: 'Nudge', text: 'Run "schtasks /query | grep Compress" in terminal to find the task name.' },
      { tier: 2, cost: 50, label: 'Approach', text: 'Delete the task with: schtasks /delete /tn CompressPro_Sync' },
      { tier: 3, cost: 100, label: 'Command Syntax', text: 'reg delete HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run /v CompressProUpdater' }
    ],
    validate: (machine) => {
      return !machine.taskExists && !machine.registryExists;
    }
  },

  {
    id: 'c4',
    code: 'C4',
    title: 'Containment & Firewall Quarantine',
    mode: 'terminal',
    points: 200,
    summary: 'Apply a targeted outbound firewall rule to sever C2 communications without interrupting legitimate services.',
    instructions: `Enforce boundary containment on the host firewall.
Block outbound egress traffic to the C2 IP address and port 8443, ensuring that legitimate HTTPS port 443 traffic to Microsoft and Google remains unaffected.
Terminal syntax:
  firewall add deny out <C2_IP> 8443
Verify active rules:
  firewall list`,
    hints: [
      { tier: 1, cost: 25, label: 'Nudge', text: 'Check the foreign address of the beacon connection via "netstat -an | grep 8443".' },
      { tier: 2, cost: 50, label: 'Approach', text: 'Use: firewall add deny out <remote_ip> 8443' },
      { tier: 3, cost: 100, label: 'Command Syntax', text: 'Execute: firewall add deny out 194.26.29.X 8443 (substituting the discovered IP)' }
    ],
    validate: (machine) => {
      return machine.c2Blocked === true;
    }
  },

  {
    id: 'c5',
    code: 'C5',
    title: 'Eradicate Process Chain & Quarantine Dropper',
    mode: 'editor',
    points: 300,
    summary: 'Write an eradication script to terminate all rogue processes in the dropper tree and quarantine malicious binaries by hash.',
    instructions: `Write an eradication script in SimScript:
1. Inspect all active processes via: procs = lab.processes()
2. Identify the dropper PID and terminate every process in its descendant hierarchy (or matching the trojan name).
3. Do NOT terminate critical system binaries (System, svchost, explorer, smss).
4. Quarantine both the dropper ("C:\\Users\\analyst\\Downloads\\CompressPro_v2.exe") and the staged DLL ("C:\\ProgramData\\SystemServices\\beacon_daemon.dll") using lab.quarantine(path).`,
    starterCode: `# Challenge 5: Eradication Script
# Goal: Terminate malicious process tree and quarantine files.

procs = lab.processes()

# Protected system processes that must NEVER be touched
protected = ["System", "smss.exe", "csrss.exe", "wininit.exe", "services.exe", "lsass.exe", "svchost.exe", "explorer.exe"]

for p in procs:
    if p.name not in protected:
        if "CompressPro" in p.name or "beacon" in p.name:
            print(f"Terminating rogue process {p.name} (PID {p.pid})...")
            lab.kill(p.pid)

# Quarantine malicious binaries
lab.quarantine("C:\\Users\\analyst\\Downloads\\CompressPro_v2.exe")
lab.quarantine("C:\\ProgramData\\SystemServices\\beacon_daemon.dll")
print("Eradication script complete.")
`,
    hints: [
      { tier: 1, cost: 25, label: 'Nudge', text: 'Loop through lab.processes() and call lab.kill(p.pid) only for processes with "CompressPro" or "beacon".' },
      { tier: 2, cost: 50, label: 'Approach', text: 'Make sure not to kill explorer.exe or svchost.exe. Then call lab.quarantine(path).' },
      { tier: 3, cost: 100, label: 'Partial Code', text: 'for p in lab.processes():\n    if p.pid in [4120, 8841]:\n        lab.kill(p.pid)' }
    ],
    evaluateSubmission: (source, machine) => {
      const runRes = runSimScript(source, machine);
      if (!runRes.success) {
        return { passed: false, error: runRes.error, details: `Execution error: ${runRes.error}` };
      }

      const hasMalProc = machine.processes.some(p => p.name === machine.dropperName || p.name === machine.payloadName);
      const dropperQuarantined = machine.files[machine.dropperPath] && machine.files[machine.dropperPath].quarantined;
      const payloadQuarantined = machine.files[machine.payloadPath] && machine.files[machine.payloadPath].quarantined;

      const passed = !hasMalProc && (dropperQuarantined || payloadQuarantined);
      return {
        passed,
        details: passed
          ? 'Process chain terminated and malicious binaries moved to quarantine vault.'
          : 'Incomplete: Ensure all malicious processes are killed and binaries are quarantined.'
      };
    }
  },

  {
    id: 'c6',
    code: 'C6',
    title: 'Incident Summary & Evidence Submission',
    mode: 'report',
    points: 200,
    summary: 'Compile key indicators of compromise (IOCs) and submit formal post-incident containment evidence.',
    instructions: `Confirm that all 4 critical indicators of compromise (IOCs) are flagged:
1. Foreign C2 Address (IP:Port)
2. Dropper Binary File Path
3. Scheduled Task Name
4. Staged Payload DLL Path

Review the collected telemetry and submit the incident resolution report!`,
    starterCode: `# Flag all key evidence items for final SOC review:
lab.flag(c2_address)
lab.flag(dropper_path)
lab.flag(task_name)
lab.flag(payload_path)
`,
    hints: [
      { tier: 1, cost: 25, label: 'Nudge', text: 'Submit the IOCs using the evidence form in the Incident Report tab.' },
      { tier: 2, cost: 50, label: 'Approach', text: 'Double check the IP address from Challenge 2 and the task name from Challenge 3.' },
      { tier: 3, cost: 100, label: 'Answer Summary', text: 'C2: discovered IP:8443, Dropper: CompressPro_v2.exe, Task: CompressPro_Sync' }
    ],
    validate: (machine) => {
      // Passed if C2 is blocked and malicious processes are eliminated
      const hasMalProc = machine.processes.some(p => p.name === machine.dropperName || p.name === machine.payloadName);
      return machine.c2Blocked && !hasMalProc && !machine.taskExists;
    }
  }
];
