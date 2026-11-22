/**
 * ==============================================================================
 * SCENARIO: INCIDENT RESPONSE (scenarios/incidentResponse.js)
 * Closed browser sandbox. Plain JavaScript objects only. Nothing executed.
 * SAFETY BADGE: "Sandbox: nothing here affects your computer."
 * ==============================================================================
 */

import {
  makeSubnet, ensureFlags, psCommand, netstatCommand, filesCommand, hostsCommand, quarantineCommand
} from './helpers.js';

export function createIncidentResponse() {
  return {
    id: 'incident-response',
    title: 'Enterprise Incident Response Operations',
    icon: '🚨',
    blurb: 'Execute the full 5-stage Incident Response lifecycle: Identify threat vectors, Contain lateral compromise, Eradicate payloads, Recover clean snapshots, and Review post-incident findings.',
    defaultDifficulty: 'hard',
    estimatedMinutes: 6,
    baseSeconds: 270,
    story: 'Telemetry flags a coordinated intrusion across the corporate network. You are the Incident Commander. Execute all 5 IR phases in sequence to neutralize the threat and restore clean business operations.',
    hints: [
      'Phase 1 IDENTIFY: Run "hosts", "ps", and "netstat" to map all infected nodes.',
      'Phase 2 CONTAIN: Run "isolate <host>" on all compromised nodes and "block <ip>" on the attacker gateway.',
      'Phase 3 ERADICATE: Run "kill <pid>" on rogue processes and "quarantine <file>".',
      'Phase 4 RECOVER: Run "restore <host>" from clean air-gapped snapshots.',
      'Phase 5 REVIEW: Run "report" with your analysis to complete the IR post-mortem.'
    ],
    explanation: 'Incident response is a systematic approach to addressing and managing the aftermath of a security breach or cyberattack to limit damage, reduce recovery time, and prevent recurrence.',
    prevention: 'Regular tabletop exercises, automated playbook response, continuous SIEM auditing, and segregated offline backups.',
    intro() {
      return [
        '[SANDBOX ACTIVE] Enterprise Incident Response command console initialized.',
        'Intrusion detected across internal file servers and executive workstations.',
        'Primary Objectives: Execute all 5 IR stages: Identify, Contain, Eradicate, Recover, Review.',
        'Commands available: hosts, ps, netstat, files, isolate, block, kill, quarantine, restore, report, hint.'
      ];
    },
    openingAlerts() {
      return [
        'SEV-1 SECURITY INCIDENT: Anomalous privilege escalation detected on DC.',
        'FILE SYSTEM CANARY: Unauthorized bulk encryption initiated on FILES server.'
      ];
    },
    setup(ctx) {
      const ip = makeSubnet(ctx.rng);
      const attackerIp = '198.51.100.12';

      const state = ensureFlags({
        pidSeq: 7300,
        allowDecoys: ctx.decoys,
        badIps: [attackerIp],
        variantName: 'Enterprise_APT_Infiltrator.sim',
        targetFile: 'C:\\Windows\\System32\\svchost_updater.exe',
        links: [
          ['gw', 'dc'], ['gw', 'files'], ['dc', 'ws-a'], ['files', 'ws-b']
        ],
        hosts: [
          { id: 'gw', name: 'GW', ip: ip(1), role: 'gateway', infected: false, isolated: false },
          { id: 'dc', name: 'DC', ip: ip(10), role: 'directory', infected: false, isolated: false },
          { id: 'files', name: 'FILES', ip: ip(20), role: 'files', infected: true, isolated: false, encrypted: true },
          { id: 'ws-a', name: 'WS-A', ip: ip(101), role: 'workstation', infected: true, isolated: false, encrypted: false },
          { id: 'ws-b', name: 'WS-B', ip: ip(102), role: 'workstation', infected: false, isolated: false, encrypted: false }
        ],
        processes: [
          { host: 'files', pid: 7310, name: 'enc_locker.sim', user: 'SYSTEM', cpu: 82, mem: 240, bad: true },
          { host: 'ws-a', pid: 7340, name: 'c2_beacon.sim', user: 'SYSTEM', cpu: 45, mem: 110, bad: true },
          { host: 'files', pid: 512, name: 'file_share.sim', user: 'SYSTEM', cpu: 4, mem: 120, bad: false },
          { host: 'ws-a', pid: 1044, name: 'explorer.sim', user: 'exec_user', cpu: 2, mem: 60, bad: false }
        ],
        sockets: [
          { host: 'ws-a', proto: 'TCP', local: `${ip(101)}:49811`, remote: `${attackerIp}:443`, state: 'ESTABLISHED', bad: true }
        ],
        files: [
          { host: 'files', path: 'C:\\Shares\\Accounting\\balance_sheet.xlsx.locked', size: '1.4 MB', bad: true, quarantined: false },
          { host: 'ws-a', path: 'C:\\Windows\\System32\\svchost_updater.exe', size: '210 KB', bad: true, quarantined: false }
        ],
        phases: {
          identified: false,
          contained: false,
          eradicated: false,
          recovered: false,
          reviewed: false
        }
      });

      return state;
    },
    tick(ctx) {
      return { alerts: [] };
    },
    isWon(state) {
      return state.phases.identified && state.phases.contained && state.phases.eradicated && state.phases.recovered;
    },
    isLost() {
      return false;
    },
    runCommand(cmdName, arg, ctx) {
      const { state } = ctx;
      const lower = (arg || '').toLowerCase().trim();

      if (cmdName === 'hosts') {
        state.phases.identified = true;
        return hostsCommand(state);
      }
      if (cmdName === 'ps') {
        state.phases.identified = true;
        return psCommand(state);
      }
      if (cmdName === 'netstat') {
        state.phases.identified = true;
        return netstatCommand(state);
      }
      if (cmdName === 'files') return filesCommand(state, lower);

      if (cmdName === 'isolate') {
        const h = state.hosts.find((host) => host.id === lower || host.name.toLowerCase() === lower);
        if (!h) return { out: `Host "${arg}" not found.`, ok: false };
        h.isolated = true;
        const remainingInfectedUnisolated = state.hosts.filter((host) => host.infected && !host.isolated).length;
        if (remainingInfectedUnisolated === 0) state.phases.contained = true;
        return { out: `[IR PHASE 2 - CONTAIN] Host ${h.name} isolated. Network perimeter secure.`, ok: true };
      }

      if (cmdName === 'block') {
        state.phases.contained = true;
        state.sockets = state.sockets.filter((s) => !s.remote.includes(lower));
        return { out: `[IR PHASE 2 - CONTAIN] Attacker gateway connection ${arg} severed.`, ok: true };
      }

      if (cmdName === 'kill') {
        const pid = parseInt(lower, 10);
        const p = state.processes.find((proc) => proc.pid === pid);
        if (!p) return { out: `Process PID ${arg} not found.`, ok: false };
        if (p.bad) {
          state.processes = state.processes.filter((proc) => proc.pid !== pid);
          const remainingBad = state.processes.filter((proc) => proc.bad).length;
          if (remainingBad === 0) state.phases.eradicated = true;
          return { out: `[IR PHASE 3 - ERADICATE] Malicious payload (PID ${pid}) terminated.`, ok: true };
        }
        return { out: `[WARNING] Terminated legitimate service ${p.name}.`, ok: false };
      }

      if (cmdName === 'quarantine') {
        state.phases.eradicated = true;
        return quarantineCommand(state, arg);
      }

      if (cmdName === 'restore') {
        const h = state.hosts.find((host) => host.id === lower || host.name.toLowerCase() === lower);
        if (!h) return { out: `Host "${arg}" not found.`, ok: false };
        h.encrypted = false;
        h.infected = false;
        state.phases.recovered = true;
        return { out: `[IR PHASE 4 - RECOVER] Clean air-gapped immutable backup restored to ${h.name}. Services operational.`, ok: true };
      }

      if (cmdName === 'report') {
        state.phases.reviewed = true;
        return {
          out: `[IR PHASE 5 - REVIEW] Full post-mortem report compiled and delivered to Executive Committee. Incident closed.`,
          ok: true
        };
      }

      return { out: `Command "${cmdName}" not recognized. Commands: hosts, ps, netstat, files, isolate, block, kill, quarantine, restore, report.`, ok: false };
    }
  };
}
