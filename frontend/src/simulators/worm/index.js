/**
 * ==============================================================================
 * SCENARIO: WORM SPREADING (scenarios/worm.js)
 * Closed browser sandbox. Plain JavaScript objects only. Nothing executed.
 * SAFETY BADGE: "Sandbox: nothing here affects your computer."
 * ==============================================================================
 */

import {
  pick, makeSubnet, docIp, takePid, ensureFlags, psCommand, netstatCommand,
  killCommand, blockCommand, isolateCommand, filesCommand, hostsCommand, quarantineCommand
} from './helpers.js';

const WORM_VARIANTS = [
  {
    name: 'EternalBlue_Replicator.sim',
    proc: 'spool_worm.sim',
    port: 445,
    c2Ip: '198.51.100.77',
    payloadPath: 'C:\\Windows\\System32\\spool_helper.dll'
  },
  {
    name: 'Conficker_v4.sim',
    proc: 'svchost_repl.sim',
    port: 445,
    c2Ip: '203.0.113.88',
    payloadPath: 'C:\\Windows\\Temp\\msnet_scan.exe'
  }
];

export function createWorm() {
  return {
    id: 'worm-spread',
    title: 'Worm Lateral Spread Containment',
    icon: '🐛',
    blurb: 'A self-replicating network worm is probing port 445 across the internal subnet. Isolate infected nodes, terminate the replication process, and apply security patches.',
    defaultDifficulty: 'medium',
    estimatedMinutes: 5,
    baseSeconds: 210,
    story: 'SOC monitoring flagged automated SMB port scanning and rapid exploitation attempts originating from WS-A towards file servers and adjacent workstations. Halt the lateral spread before the worm compromises the domain directory.',
    hints: [
      'Use "hosts" to check infection statuses across the network.',
      'Use "isolate <host>" immediately to prevent lateral movement to adjacent servers.',
      'Use "ps" and "kill <pid>" to stop the replication daemon, then "block <ip>" to cut remote command channels.'
    ],
    explanation: 'Network worms propagate autonomously across networks by exploiting unpatched system vulnerabilities (such as SMB or RPC exploits) without requiring any user execution or file clicking.',
    prevention: 'Disable legacy SMBv1 protocols, enforce network segmentation between workstation pools and sensitive servers, and maintain regular automated security patch cycles.',
    intro() {
      return [
        '[SANDBOX ACTIVE] Worm lateral spread containment simulator online.',
        'WS-A is actively attempting network replication across SMB port 445.',
        'Primary Objectives: (1) Isolate infected host, (2) Terminate worm process, (3) Block C2 endpoint, (4) Patch unpatched systems.',
        'Commands available: hosts, ps, netstat, files, isolate, kill, block, patch, report, hint.'
      ];
    },
    openingAlerts() {
      return [
        'FIREWALL WARNING: Excessive port 445 connection requests between WS-A and FILES server.',
        'IDS ALERT: Automated exploit payload signature detected in memory on WS-A.'
      ];
    },
    setup(ctx) {
      const ip = makeSubnet(ctx.rng);
      const variant = pick(ctx.rng, WORM_VARIANTS);
      const badIp = docIp(ctx.rng);

      const state = ensureFlags({
        pidSeq: 5100 + Math.floor(ctx.rng() * 100),
        allowDecoys: ctx.decoys,
        badIps: [badIp, variant.c2Ip],
        variantName: variant.name,
        targetFile: variant.payloadPath,
        links: [
          ['gw', 'dc'], ['gw', 'files'], ['dc', 'ws-a'], ['files', 'ws-b'], ['ws-a', 'ws-b']
        ],
        hosts: [
          { id: 'gw', name: 'GW', ip: ip(1), role: 'gateway', infected: false, isolated: false },
          { id: 'dc', name: 'DC', ip: ip(10), role: 'directory', infected: false, isolated: false },
          { id: 'files', name: 'FILES', ip: ip(20), role: 'files', infected: false, isolated: false },
          { id: 'ws-a', name: 'WS-A', ip: ip(101), role: 'workstation', infected: true, isolated: false },
          { id: 'ws-b', name: 'WS-B', ip: ip(102), role: 'workstation', infected: false, isolated: false }
        ],
        processes: [
          { host: 'ws-a', pid: 5120, name: variant.proc, user: 'SYSTEM', cpu: 78, mem: 142, bad: true, targetPath: variant.payloadPath },
          { host: 'ws-a', pid: 1044, name: 'explorer.sim', user: 'j_doe', cpu: 3, mem: 58, bad: false },
          { host: 'ws-a', pid: 688, name: 'svchost.sim', user: 'SYSTEM', cpu: 1, mem: 24, bad: false },
          { host: 'ws-b', pid: 1102, name: 'explorer.sim', user: 'm_smith', cpu: 2, mem: 62, bad: false },
          { host: 'files', pid: 740, name: 'smb_file_svc.sim', user: 'SYSTEM', cpu: 8, mem: 210, bad: false }
        ],
        sockets: [
          { host: 'ws-a', proto: 'TCP', local: `${ip(101)}:49812`, remote: `${ip(20)}:445`, state: 'SYN_SENT', bad: true },
          { host: 'ws-a', proto: 'TCP', local: `${ip(101)}:49814`, remote: `${ip(102)}:445`, state: 'ESTABLISHED', bad: true },
          { host: 'ws-a', proto: 'TCP', local: `${ip(101)}:50110`, remote: `${variant.c2Ip}:8080`, state: 'ESTABLISHED', bad: true }
        ],
        files: [
          { host: 'ws-a', path: variant.payloadPath, size: '248 KB', sha256: '9a4c8e1102bbcd87', bad: true, quarantined: false }
        ],
        wormKilled: false,
        isolatedHost: false,
        c2Blocked: false,
        patched: false
      });

      return state;
    },
    tick(ctx) {
      const { state } = ctx;
      const alerts = [];

      // If infected host WS-A is not isolated and worm not killed, spread to WS-B
      if (!state.wormKilled && !state.isolatedHost) {
        const wsB = state.hosts.find((h) => h.id === 'ws-b');
        if (wsB && !wsB.infected && ctx.elapsed > 25) {
          wsB.infected = true;
          state.processes.push({
            host: 'ws-b', pid: 5188, name: 'spool_worm.sim', user: 'SYSTEM', cpu: 65, mem: 130, bad: true
          });
          alerts.push('CRITICAL ALERT: Worm successfully replicated across port 445 into WS-B!');
        }
      }

      return { alerts };
    },
    isWon(state) {
      return state.wormKilled && (state.isolatedHost || state.c2Blocked);
    },
    isLost(state) {
      const infectedCount = state.hosts.filter((h) => h.infected).length;
      return infectedCount >= 4;
    },
    runCommand(cmdName, arg, ctx) {
      const { state } = ctx;
      const lower = (arg || '').toLowerCase().trim();

      if (cmdName === 'hosts') return hostsCommand(state);
      if (cmdName === 'ps') return psCommand(state);
      if (cmdName === 'netstat') return netstatCommand(state);
      if (cmdName === 'files') return filesCommand(state, lower);

      if (cmdName === 'isolate') {
        const h = state.hosts.find((host) => host.id === lower || host.name.toLowerCase() === lower);
        if (!h) return { out: `Host "${arg}" not found. Type "hosts" to list systems.`, ok: false };
        h.isolated = true;
        if (h.id === 'ws-a' || h.id === 'ws-b') state.isolatedHost = true;
        return {
          out: `[CONTAINED] Host ${h.name} (${h.ip}) isolated from internal network. Network egress blocked.`,
          ok: true
        };
      }

      if (cmdName === 'kill') {
        const pid = parseInt(lower, 10);
        const p = state.processes.find((proc) => proc.pid === pid);
        if (!p) return { out: `No running process with PID ${arg}.`, ok: false };
        if (p.bad) {
          state.wormKilled = true;
          state.processes = state.processes.filter((proc) => proc.pid !== pid);
          return { out: `[SUCCESS] Terminated malicious worm process ${p.name} (PID ${pid}). Active spreading halted.`, ok: true };
        }
        return { out: `[WARNING] Terminated legitimate service ${p.name}.`, ok: false };
      }

      if (cmdName === 'block') {
        state.c2Blocked = true;
        state.sockets = state.sockets.filter((s) => !s.remote.includes(lower));
        return { out: `[FIREWALL] Ingress and egress traffic for ${arg} successfully dropped.`, ok: true };
      }

      if (cmdName === 'patch') {
        state.patched = true;
        return { out: `[UPDATE] MS17-010 security patch installed across all internal endpoints. Vulnerability sealed.`, ok: true };
      }

      if (cmdName === 'quarantine') {
        return quarantineCommand(state, arg);
      }

      if (cmdName === 'report') {
        return {
          out: `[INCIDENT REPORT] Incident documented. Vector: SMBv1 worm replication. Resolution verified.`,
          ok: true
        };
      }

      return { out: `Command "${cmdName}" not recognized in closed worm sandbox. Type "help" for valid tools.`, ok: false };
    }
  };
}
