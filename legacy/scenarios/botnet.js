/**
 * ==============================================================================
 * SCENARIO: BOTNET C2 TAKEDOWN (scenarios/botnet.js)
 * Closed browser sandbox. Plain JavaScript objects only. Nothing executed.
 * SAFETY BADGE: "Sandbox: nothing here affects your computer."
 * ==============================================================================
 */

import {
  pick, makeSubnet, docIp, ensureFlags, psCommand, netstatCommand,
  killCommand, blockCommand, filesCommand, hostsCommand, quarantineCommand
} from './helpers.js';

export function createBotnet() {
  return {
    id: 'botnet-c2',
    title: 'Botnet C2 Takedown & Sinkholing',
    icon: '🤖',
    blurb: 'Infected internal bots are synchronizing heartbeat beacons with a remote botmaster. Sever communication channels, sinkhole the C2 IP, and purge daemon binaries.',
    defaultDifficulty: 'hard',
    estimatedMinutes: 5,
    baseSeconds: 240,
    story: 'Multiple endpoints in the enterprise pool have begun synchronized periodic beaconing toward an external bulletproof hosting server. Prevent an impending coordinated DDoS payload execution by severing the command and control relay.',
    hints: [
      'Use "netstat" to identify the shared remote C2 server address.',
      'Use "block <ip>" or "sinkhole <ip>" to cut the botmaster command stream.',
      'Use "ps" and "kill <pid>" across infected workstations to disable the client daemons.'
    ],
    explanation: 'Botnets consist of compromised client devices ("zombies") controlled centrally by a botmaster using automated C2 communication (IRC, HTTP, or custom encrypted protocols).',
    prevention: 'Deploy DNS sinkholing, enforce strict egress firewall filtering on unapproved protocols, and monitor for high-frequency low-payload heartbeat traffic.',
    intro() {
      return [
        '[SANDBOX ACTIVE] Botnet C2 takedown sandbox online.',
        'WS-A and WS-B are actively beaconing to remote C2 server 198.51.100.99.',
        'Primary Objectives: (1) Block remote C2 server, (2) Terminate bot daemons on all hosts, (3) Quarantine persistence droppers.',
        'Commands available: hosts, ps, netstat, files, kill, block, sinkhole, quarantine, report, hint.'
      ];
    },
    openingAlerts() {
      return [
        'THREAT INTEL: Egress beaconing matching Mirai/Mirage botnet signatures detected.',
        'DNS ALERT: Fast-flux domain lookup resolved to malicious external cluster.'
      ];
    },
    setup(ctx) {
      const ip = makeSubnet(ctx.rng);
      const c2Ip = '198.51.100.99';

      const state = ensureFlags({
        pidSeq: 6200,
        allowDecoys: ctx.decoys,
        badIps: [c2Ip],
        variantName: 'MirageBot_Client.sim',
        targetFile: 'C:\\ProgramData\\WindowsTasks\\bot_worker.exe',
        links: [
          ['gw', 'dc'], ['gw', 'files'], ['dc', 'ws-a'], ['files', 'ws-b']
        ],
        hosts: [
          { id: 'gw', name: 'GW', ip: ip(1), role: 'gateway', infected: false, isolated: false },
          { id: 'dc', name: 'DC', ip: ip(10), role: 'directory', infected: false, isolated: false },
          { id: 'files', name: 'FILES', ip: ip(20), role: 'files', infected: false, isolated: false },
          { id: 'ws-a', name: 'WS-A', ip: ip(101), role: 'workstation', infected: true, isolated: false },
          { id: 'ws-b', name: 'WS-B', ip: ip(102), role: 'workstation', infected: true, isolated: false }
        ],
        processes: [
          { host: 'ws-a', pid: 6210, name: 'bot_worker.sim', user: 'SYSTEM', cpu: 32, mem: 84, bad: true },
          { host: 'ws-b', pid: 6224, name: 'bot_worker.sim', user: 'SYSTEM', cpu: 28, mem: 82, bad: true },
          { host: 'ws-a', pid: 1044, name: 'explorer.sim', user: 'j_doe', cpu: 2, mem: 58, bad: false },
          { host: 'ws-b', pid: 1102, name: 'explorer.sim', user: 'm_smith', cpu: 3, mem: 62, bad: false }
        ],
        sockets: [
          { host: 'ws-a', proto: 'TCP', local: `${ip(101)}:49210`, remote: `${c2Ip}:6667`, state: 'ESTABLISHED', bad: true },
          { host: 'ws-b', proto: 'TCP', local: `${ip(102)}:49212`, remote: `${c2Ip}:6667`, state: 'ESTABLISHED', bad: true }
        ],
        files: [
          { host: 'ws-a', path: 'C:\\ProgramData\\WindowsTasks\\bot_worker.exe', size: '180 KB', sha256: '7c8d9e22fa11cb44', bad: true, quarantined: false },
          { host: 'ws-b', path: 'C:\\ProgramData\\WindowsTasks\\bot_worker.exe', size: '180 KB', sha256: '7c8d9e22fa11cb44', bad: true, quarantined: false }
        ],
        c2Blocked: false,
        botsKilled: 0
      });

      return state;
    },
    tick(ctx) {
      const { state } = ctx;
      const alerts = [];

      // If C2 is not blocked, periodically issue attacker heartbeat telemetry
      if (!state.c2Blocked && ctx.elapsed % 15 === 0) {
        alerts.push('BEACON LOG: Outbound TCP heartbeat confirmed to 198.51.100.99:6667.');
      }

      return { alerts };
    },
    isWon(state) {
      const activeBots = state.processes.filter((p) => p.bad).length;
      return state.c2Blocked && activeBots === 0;
    },
    isLost(ctx) {
      return false;
    },
    runCommand(cmdName, arg, ctx) {
      const { state } = ctx;
      const lower = (arg || '').toLowerCase().trim();

      if (cmdName === 'hosts') return hostsCommand(state);
      if (cmdName === 'ps') return psCommand(state);
      if (cmdName === 'netstat') return netstatCommand(state);
      if (cmdName === 'files') return filesCommand(state, lower);

      if (cmdName === 'block' || cmdName === 'sinkhole') {
        state.c2Blocked = true;
        state.sockets = state.sockets.filter((s) => !s.remote.includes('198.51.100.99') && !s.remote.includes(lower));
        return {
          out: `[DEFENSE SUCCESS] C2 address ${arg || '198.51.100.99'} sinkholed. All botmaster commands dropped at perimeter gateway.`,
          ok: true
        };
      }

      if (cmdName === 'kill') {
        const pid = parseInt(lower, 10);
        const p = state.processes.find((proc) => proc.pid === pid);
        if (!p) return { out: `Process PID ${arg} not found.`, ok: false };
        if (p.bad) {
          state.processes = state.processes.filter((proc) => proc.pid !== pid);
          state.botsKilled += 1;
          const remaining = state.processes.filter((proc) => proc.bad).length;
          return { out: `[PURGED] Malicious bot daemon (PID ${pid}) terminated. Remaining bots: ${remaining}.`, ok: true };
        }
        return { out: `[WARNING] Terminated legitimate service ${p.name}.`, ok: false };
      }

      if (cmdName === 'quarantine') {
        return quarantineCommand(state, arg);
      }

      if (cmdName === 'report') {
        return {
          out: `[INCIDENT REPORT] Botnet infrastructure documented and neutralized. C2 sinkhole active.`,
          ok: true
        };
      }

      return { out: `Command "${cmdName}" not recognized. Valid commands: hosts, ps, netstat, files, kill, block, sinkhole, quarantine, report.`, ok: false };
    }
  };
}
