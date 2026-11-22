/**
 * Ransomware Outbreak — closed lab. The "encryptor" is a flag on a fake process.
 */
import {
  pick, makeSubnet, docIp, takePid, ensureFlags, psCommand, netstatCommand,
  killCommand, blockCommand, isolateCommand, filesCommand, hostsCommand, benignProcess, decoysFor
} from './helpers.js';

const ENTRIES = [
  {
    id: 'macro',
    label: 'Untrusted macro',
    detail: 'A shared invoice with a macro was opened on one workstation.',
    choice: 'A person opened a shared invoice and allowed its macro to run.'
  },
  {
    id: 'remote',
    label: 'Guessed remote login',
    detail: 'A workstation remote-login password was guessed.',
    choice: 'A guessed remote-login password on one workstation.'
  },
  {
    id: 'share',
    label: 'Open writable share',
    detail: 'A public writable share let the encryptor copy itself.',
    choice: 'A writable public file share.'
  }
];

function items() {
  return [
    { id: 'ps', label: 'Find the encryptor process', done: (s) => s.flags.sawProcess === true },
    { id: 'net', label: 'Review outbound connections', done: (s) => s.flags.sawNet === true },
    { id: 'hold', label: 'Isolate or restore every encrypted host', done: (s) => s.hosts.every((h) => !h.infected || h.isolated) },
    { id: 'kill', label: 'Stop the encryptor', done: (s) => !s.processes.some((p) => p.malicious && p.alive) },
    { id: 'block', label: 'Block the attacker address', done: (s) => s.badIps.every((ip) => s.firewall.blocked.includes(ip)) },
    { id: 'backup', label: 'Keep the backup server recoverable', done: (s) => !s.hosts.find((h) => h.role === 'backup').infected }
  ];
}

export function createRansomware() {
  return {
    id: 'ransomware',
    title: 'Ransomware Outbreak',
    icon: '🔒',
    blurb: 'Encryption is spreading from one workstation. Contain it, stop the encryptor, and keep the backups usable.',
    defaultDifficulty: 'hard',
    estimatedMinutes: 5,
    baseSeconds: 210,
    story: 'A lab workstation started renaming files and contacting an outside address. Isolate encrypted hosts, stop the encryptor, block that address, and restore from backup if you still can. This network exists only in the browser.',
    hints: [
      'Run hosts, then ps and netstat. The encryptor is a process, and it has one outbound address.',
      'Isolate a host that is already encrypted before the backup server is reached. isolate <host>',
      'kill <pid> stops the encryptor. block <ip> stops the call home. restore <host> works only while BACKUP is still healthy.'
    ],
    explanation: 'In real life, ransomware is a program that scrambles files and demands payment for the key. Attackers often start from a stolen password, an unsafe attachment, or a share anyone can write to. Paying does not reliably return the files. Teams that recover usually do it from backups that were kept offline, after the scrambled machines were disconnected so the program could not reach the copies.',
    prevention: 'Keep a backup the infected machines cannot change, and practice restoring it. Disable macros from the internet. Limit who can write to shared folders. Separate user machines from backup servers. Alert on a process that suddenly renames thousands of files.',
    intro() {
      return [
        'Ransomware lab armed. One workstation is already encrypting files.',
        'Map colors show lab state: red is encrypted, gray is isolated, green is healthy.',
        'Suggested commands: hosts, ps, netstat, isolate, kill, block, restore.'
      ];
    },
    openingAlerts() {
      return ['File-rename burst reported on the lab subnet.'];
    },
    setup(ctx) {
      const ip = makeSubnet(ctx.rng);
      const entry = pick(ctx.rng, ENTRIES);
      const procName = pick(ctx.rng, ['filelock.sim', 'vaultjob.sim', 'sealcopy.sim']);
      const patients = ['ws-a', 'ws-b', 'ws-c'];
      const patientId = pick(ctx.rng, patients);
      const state = ensureFlags({
        pidSeq: 4100 + Math.floor(ctx.rng() * 80),
        allowDecoys: ctx.decoys,
        entryId: entry.id,
        entryLabel: entry.label,
        entryDetail: entry.detail,
        links: [
          ['gw', 'dc'], ['gw', 'files'], ['gw', 'backup'],
          ['dc', 'ws-a'], ['dc', 'ws-b'], ['files', 'ws-c'],
          ['files', 'backup'], ['dc', 'files']
        ],
        hosts: [
          { id: 'gw', name: 'GW', ip: ip(1), role: 'gateway' },
          { id: 'dc', name: 'DC', ip: ip(10), role: 'directory' },
          { id: 'files', name: 'FILES', ip: ip(20), role: 'files' },
          { id: 'backup', name: 'BACKUP', ip: ip(30), role: 'backup' },
          { id: 'ws-a', name: 'WS-A', ip: ip(41), role: 'workstation' },
          { id: 'ws-b', name: 'WS-B', ip: ip(42), role: 'workstation' },
          { id: 'ws-c', name: 'WS-C', ip: ip(43), role: 'workstation' }
        ]
      });
      state.hosts.forEach((host) => {
        host.infected = host.id === patientId;
        host.isolated = false;
        host.patched = false;
        host.cleaned = false;
      });
      const c2 = docIp(ctx.rng);
      state.badIps = [c2];
      state.c2 = c2;
      state.procName = procName;
      state.hosts.forEach((host) => {
        state.processes.push(benignProcess(state, host.id, 'mail-client', 1, false));
        state.processes.push(benignProcess(state, host.id, 'search-index', 4, false));
      });
      state.processes.push(benignProcess(state, 'backup', 'backup-agent', 3, true));
      const patient = state.hosts.find((host) => host.id === patientId);
      const pid = takePid(state);
      state.processes.push({
        pid,
        name: procName,
        host: patientId,
        cpu: 62,
        alive: true,
        malicious: true,
        file: 'invoice.sim'
      });
      state.connections.push({
        proto: 'TCP', remote: c2, host: patientId, pid, state: 'ESTAB', malicious: true, active: true
      });
      state.files.push({
        name: 'invoice.sim',
        host: patientId,
        malicious: true,
        note: 'Opened on the first encrypted workstation',
        body: [
          'LAB BANNER',
          'This is not a real ransom note and it has no payment address.',
          'In a real incident, disconnect the machine and restore from backups the attacker cannot change.',
          `Entry in this run: ${entry.detail}`
        ]
      });
      state.processes.push(...decoysFor(state, patientId, ctx.rng));
      if (ctx.decoys) state.processes.push(...decoysFor(state, 'files', ctx.rng));
      state.meter = { label: 'Uncontained encrypted hosts', value: 15 };
      return state;
    },
    onTick(state, ctx) {
      const encrypting = state.processes.some((proc) => proc.malicious && proc.alive);
      const sources = state.hosts.filter((host) => host.infected && !host.isolated && encrypting);
      const interval = ctx.difficulty === 'hard' ? 6 : ctx.difficulty === 'easy' ? 12 : 8;
      if (sources.length && ctx.elapsed % interval === 0) {
        const source = sources[Math.floor(ctx.rng() * sources.length)];
        const linked = [];
        state.links.forEach(([a, b]) => {
          if (a === source.id) linked.push(b);
          if (b === source.id) linked.push(a);
        });
        let target = state.hosts.find((host) => linked.includes(host.id) && !host.infected && !host.isolated);
        if (!target) target = state.hosts.find((host) => !host.infected && !host.isolated);
        if (target) {
          target.infected = true;
          ctx.alert(`Encryption activity reached ${target.name}.`);
        }
      }
      const open = state.hosts.filter((host) => host.infected && !host.isolated).length;
      state.meter = { label: 'Uncontained encrypted hosts', value: Math.round((open / state.hosts.length) * 100) };
    },
    commands() {
      const hosts = hostsCommand();
      return [
        psCommand(),
        netstatCommand(),
        killCommand(),
        blockCommand(),
        isolateCommand(),
        filesCommand(),
        {
          name: 'hosts',
          usage: 'hosts',
          run(state, args) {
            const result = hosts.run(state, args);
            if (!state.flags.notedEntry) {
              state.flags.notedEntry = true;
              result.evidence = [{
                id: 'entry-ransom',
                kind: 'Entry point',
                label: state.entryLabel,
                detail: state.entryDetail
              }];
            }
            return result;
          }
        },
        {
          name: 'restore',
          usage: 'restore <host>',
          run(state, args) {
            const backup = state.hosts.find((host) => host.role === 'backup');
            if (!args[0]) return { lines: ['Usage: restore <host>'] };
            if (backup.infected) {
              return { lines: ['BACKUP is already encrypted. This lab has no second copy.'] };
            }
            const host = state.hosts.find((item) => item.name.toLowerCase() === args[0].toLowerCase() || item.id === args[0].toLowerCase());
            if (!host) return { lines: [`No host named ${args[0]}.`] };
            if (!host.infected) return { lines: [`${host.name} does not need a restore.`] };
            host.infected = false;
            host.cleaned = true;
            return { lines: [`Restored ${host.name} from the lab backup snapshot.`] };
          }
        }
      ];
    },
    checklist() { return items(); },
    checkWin(state) { return items().every((item) => item.done(state)); },
    checkLose(state) {
      const backup = state.hosts.find((host) => host.role === 'backup');
      const files = state.hosts.find((host) => host.role === 'files');
      if (backup.infected && files.infected) {
        return 'FILES and BACKUP were both encrypted. There is nothing left to restore.';
      }
      return null;
    },
    rootCauseQuestion(state) {
      const correct = ENTRIES.find((entry) => entry.id === state.entryId);
      return {
        prompt: 'What started the encryption in this run?',
        choices: [
          correct.choice,
          'A missing desktop wallpaper policy.',
          'The backup server asked for the files.',
          'A lab monitor was unplugged.'
        ],
        answer: 0
      };
    },
    attackerTimeline(state) {
      const patient = state.hosts.find((host) => host.infected) || state.hosts.find((host) => host.role === 'workstation');
      const backup = state.hosts.find((host) => host.role === 'backup');
      return [
        { at: -180, text: state.entryDetail },
        { at: 0, text: `${state.procName} started on the first workstation and called ${state.c2}.` },
        { at: 30, text: 'The program tried to walk shared folders toward FILES and BACKUP.', prevented: !backup.infected },
        { at: 90, text: `A note was dropped beside scrambled files on ${patient ? patient.name : 'a workstation'}.`, prevented: false }
      ];
    }
  };
}
