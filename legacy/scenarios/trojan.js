/**
 * ==============================================================================
 * SCENARIO: TROJAN DOWNLOAD (scenarios/trojan.js)
 * Closed browser sandbox. Plain JavaScript objects only. Nothing executed.
 * SAFETY BADGE: "Sandbox: nothing here affects your computer."
 * ==============================================================================
 */

import {
  pick, makeSubnet, docIp, takePid, ensureFlags, psCommand, netstatCommand,
  killCommand, blockCommand, isolateCommand, filesCommand, hostsCommand, benignProcess, decoysFor,
  quarantineCommand
} from './helpers.js';

const TROJAN_VARIANTS = [
  {
    name: 'Free_PDF_Tool.exe',
    proc: 'pdfconvert_svc.sim',
    path: 'C:\\Users\\Operator\\Downloads\\Free_PDF_Tool.exe',
    persistPath: 'C:\\Users\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\pdfsync.bat',
    c2Ip: '198.51.100.84',
    c2Port: 4444
  },
  {
    name: 'Invoice_Viewer_Pro.exe',
    proc: 'inv_viewer.sim',
    path: 'C:\\Users\\Finance\\Downloads\\Invoice_Viewer_Pro.exe',
    persistPath: 'C:\\Users\\AppData\\Roaming\\Startup\\invoice_helper.vbs',
    c2Ip: '203.0.113.49',
    c2Port: 8080
  },
  {
    name: 'Speed_Booster_v2.exe',
    proc: 'sysspeedup.sim',
    path: 'C:\\Users\\Workstation\\Downloads\\Speed_Booster_v2.exe',
    persistPath: 'C:\\ProgramData\\UpdateTasks\\syscheck.bat',
    c2Ip: '192.0.2.115',
    c2Port: 9001
  }
];

export function createTrojan() {
  return {
    id: 'trojan-download',
    title: 'Trojan Dropper Investigation',
    icon: '🪤',
    blurb: 'A deceptive utility was downloaded by a workstation user. Terminate the rogue process, quarantine persistence droppers, and sever C2 communications.',
    defaultDifficulty: 'medium',
    estimatedMinutes: 4,
    baseSeconds: 180,
    story: 'Telemetry detected an anomalous outbound TCP stream originating from WS-A shortly after a user downloaded a third-party tool. Locate the rogue process, eliminate its startup persistence file, and block the remote command & control server.',
    hints: [
      'Use "ps" to inspect active processes and identify high-CPU or unsigned executables.',
      'Use "netstat" to identify the external C2 IP connection established by the rogue process.',
      'Terminate the process using "kill <pid>", remove persistence using "quarantine <path>", and block communication with "block <ip>".'
    ],
    explanation: 'Trojans disguise their malicious intent behind seemingly legitimate applications (PDF converters, system boosters). Once executed, they establish persistence in startup locations and beacon to attacker-controlled C2 servers.',
    prevention: 'Enforce application whitelisting (AppLocker), block executable downloads from untrusted sources, and monitor egress beaconing traffic.',
    intro() {
      return [
        '[SANDBOX ACTIVE] Trojan analysis environment initialized.',
        'WS-A has established an unauthorized outbound beacon.',
        'Primary Objectives: (1) Terminate process, (2) Quarantine persistence file, (3) Block C2 IP.',
        'Commands available: hosts, ps, netstat, files, kill, quarantine, block, hint, help.'
      ];
    },
    openingAlerts() {
      return [
        'SECURITY ALERT: Suspicious outbound beacon on TCP port 4444 from WS-A.',
        'INTEGRITY MONITOR: Unauthorized startup item created in AppData\\Roaming.'
      ];
    },
    setup(ctx) {
      const ip = makeSubnet(ctx.rng);
      const variant = pick(ctx.rng, TROJAN_VARIANTS);
      const badIp = docIp(ctx.rng);

      const state = ensureFlags({
        pidSeq: 4200 + Math.floor(ctx.rng() * 100),
        allowDecoys: ctx.decoys,
        badIps: [badIp],
        variantName: variant.name,
        targetFile: variant.persistPath,
        links: [
          ['gw', 'dc'], ['gw', 'files'], ['dc', 'ws-a'], ['files', 'ws-b']
        ],
        hosts: [
          { id: 'gw', name: 'GW', ip: ip(1), role: 'gateway', infected: false, isolated: false },
          { id: 'dc', name: 'DC', ip: ip(10), role: 'directory', infected: false, isolated: false },
          { id: 'files', name: 'FILES', ip: ip(20), role: 'files', infected: false, isolated: false },
          { id: 'ws-a', name: 'WS-A', ip: ip(41), role: 'workstation', infected: true, isolated: false },
          { id: 'ws-b', name: 'WS-B', ip: ip(42), role: 'workstation', infected: false, isolated: false }
        ]
      });

      const trojanPid = takePid(state);
      state.trojanPid = trojanPid;

      // Populate processes
      state.processes = [
        benignProcess(state, 'System', '0.1%', 'kernel', false),
        benignProcess(state, 'explorer.exe', '1.2%', 'user', false),
        benignProcess(state, 'svchost.exe', '0.4%', 'system', false),
        benignProcess(state, 'chrome.exe', '2.8%', 'user', false),
        {
          pid: trojanPid,
          name: variant.proc,
          user: 'operator',
          cpu: '18.4%',
          mem: '64 MB',
          path: variant.path,
          malicious: true,
          alive: true
        }
      ];

      // Populate network connections
      state.connections = [
        { proto: 'tcp', local: `${ip(41)}:49812`, remote: '10.8.0.1:53', state: 'ESTABLISHED', malicious: false },
        { proto: 'tcp', local: `${ip(41)}:51230`, remote: '142.250.190.46:443', state: 'ESTABLISHED', malicious: false },
        { proto: 'tcp', local: `${ip(41)}:52889`, remote: `${badIp}:${variant.c2Port}`, state: 'ESTABLISHED', malicious: true, pid: trojanPid }
      ];

      // Populate filesystem
      state.files = [
        { path: 'C:\\Windows\\System32\\ntdll.dll', size: '2.1 MB', malicious: false, quarantined: false },
        { path: 'C:\\Users\\Operator\\Documents\\report.docx', size: '42 KB', malicious: false, quarantined: false },
        { path: variant.path, size: '4.8 MB', malicious: true, quarantined: false },
        { path: variant.persistPath, size: '2 KB', malicious: true, quarantined: false }
      ];

      return state;
    },
    tick(state, ctx) {
      const messages = [];
      state.exfilPercent = state.exfilPercent || 0;

      const trojanAlive = state.processes.some((p) => p.malicious && p.alive);
      const c2Blocked = state.badIps.every((ip) => state.firewall.blocked.includes(ip));

      if (trojanAlive && !c2Blocked) {
        state.exfilPercent += (ctx.difficulty === 'hard' ? 4 : 2);
        if (state.exfilPercent >= 100) {
          state.failed = true;
          messages.push('CRITICAL BREACH: C2 data exfiltration complete. Credentials leaked!');
        } else if (state.exfilPercent === 50) {
          messages.push('WARNING: 50% of operator document cache transmitted to remote C2.');
        }
      }

      return { messages, failed: state.failed };
    },
    checkDone(state) {
      const procKilled = !state.processes.some((p) => p.malicious && p.alive);
      const ipBlocked = state.badIps.every((ip) => state.firewall.blocked.includes(ip));
      const fileQuarantined = state.files.filter((f) => f.malicious).every((f) => f.quarantined);

      return procKilled && ipBlocked && fileQuarantined;
    },
    commands() {
      return [
        hostsCommand(),
        psCommand(),
        netstatCommand(),
        killCommand(),
        blockCommand(),
        isolateCommand(),
        filesCommand(),
        quarantineCommand()
      ];
    },
    items() {
      return [
        { id: 'proc', label: 'Identify and kill rogue trojan process', done: (s) => !s.processes.some((p) => p.malicious && p.alive) },
        { id: 'c2', label: 'Block external C2 beacon IP on firewall', done: (s) => s.badIps.every((ip) => s.firewall.blocked.includes(ip)) },
        { id: 'persist', label: 'Quarantine startup persistence payload file', done: (s) => s.files.filter((f) => f.malicious).every((f) => f.quarantined) }
      ];
    }
  };
}
