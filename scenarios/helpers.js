/**
 * Shared helpers for closed-lab scenarios.
 * IPs, files, and processes here are plain objects. Nothing is executed.
 */

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function shuffle(rng, list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const swap = copy[i];
    copy[i] = copy[j];
    copy[j] = swap;
  }
  return copy;
}

export function makeSubnet(rng) {
  const third = 10 + Math.floor(rng() * 80);
  return (last) => `10.8.${third}.${last}`;
}

export function docIp(rng) {
  const blocks = ['192.0.2', '198.51.100', '203.0.113'];
  const block = blocks[Math.floor(rng() * blocks.length)];
  return `${block}.${1 + Math.floor(rng() * 200)}`;
}

export function takePid(state) {
  state.pidSeq = (state.pidSeq || 3000) + 1;
  return state.pidSeq;
}

export function labFingerprint(text) {
  let hash = 2166136261;
  const value = String(text);
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, '0');
  return `${hex}${hex}${hex}${hex}`;
}

export function findHost(state, token) {
  if (!token) return null;
  const query = String(token).toLowerCase();
  return state.hosts.find((host) =>
    host.id.toLowerCase() === query
    || host.name.toLowerCase() === query
    || host.ip === token
    || host.ip === query
  ) || null;
}

export function hostStatus(host) {
  if (host.isolated && host.infected) return 'isolated+infected';
  if (host.isolated) return 'isolated';
  if (host.infected) return 'infected';
  if (host.patched) return 'patched';
  if (host.cleaned) return 'cleaned';
  return 'healthy';
}

export function tag(state, suspicious) {
  return suspicious && state.highlight ? '   << unusual' : '';
}

export function ensureFlags(state) {
  state.flags = state.flags || {};
  state.firewall = state.firewall || { blocked: [], deniedPorts: [] };
  state.badIps = state.badIps || [];
  state.processes = state.processes || [];
  state.connections = state.connections || [];
  state.files = state.files || [];
  state.hosts = state.hosts || [];
  return state;
}

function hostName(state, id) {
  const host = state.hosts.find((item) => item.id === id);
  return host ? host.name : id;
}

export function hostsCommand(describe) {
  return {
    name: 'hosts',
    usage: 'hosts',
    run(state) {
      state.flags.inspected = true;
      const lines = ['NAME       IP              STATE'];
      state.hosts.forEach((host) => {
        const extra = describe ? `  ${describe(host)}` : '';
        lines.push(`${host.name.padEnd(10)} ${host.ip.padEnd(15)} ${hostStatus(host)}${extra}${tag(state, host.infected)}`);
      });
      return { lines };
    }
  };
}

export function psCommand() {
  return {
    name: 'ps',
    usage: 'ps [host] [-a]',
    run(state, args) {
      const showHidden = args.includes('-a');
      const hostArg = args.find((arg) => arg !== '-a');
      let list = state.processes.filter((proc) => proc.alive && (showHidden || !proc.hidden));
      if (hostArg) {
        const host = findHost(state, hostArg);
        if (!host) return { lines: [`No host named ${hostArg}.`] };
        list = list.filter((proc) => proc.host === host.id);
      }
      if (showHidden) state.flags.sawHidden = true;
      const lines = ['PID    CPU  HOST        NAME'];
      const evidence = [];
      if (!list.length) lines.push('No matching processes.');
      list.forEach((proc) => {
        lines.push(`${String(proc.pid).padEnd(6)} ${String(proc.cpu).padStart(3)}%  ${hostName(state, proc.host).padEnd(11)} ${proc.name}${tag(state, proc.malicious)}`);
        if (proc.malicious) {
          state.flags.sawProcess = true;
          evidence.push({
            id: `proc-${proc.pid}`,
            kind: 'Malicious process',
            label: proc.name,
            detail: `PID ${proc.pid} on ${hostName(state, proc.host)}`
          });
        }
      });
      return { lines, evidence };
    }
  };
}

export function netstatCommand() {
  return {
    name: 'netstat',
    usage: 'netstat',
    run(state) {
      state.flags.sawNet = true;
      const lines = ['PROTO  HOST        REMOTE            STATE     PID'];
      const evidence = [];
      const rows = state.connections.filter((row) => row.active !== false);
      if (!rows.length) lines.push('No connections.');
      rows.forEach((row) => {
        lines.push(`${(row.proto || 'TCP').padEnd(6)} ${hostName(state, row.host).padEnd(11)} ${String(row.remote).padEnd(16)} ${(row.state || 'ESTAB').padEnd(9)} ${row.pid}${tag(state, row.malicious)}`);
        if (row.malicious) {
          evidence.push({
            id: `ip-${row.remote}`,
            kind: 'Attacker IP',
            label: row.remote,
            detail: `Outbound from ${hostName(state, row.host)}`
          });
        }
      });
      return { lines, evidence };
    }
  };
}

export function killCommand() {
  return {
    name: 'kill',
    usage: 'kill <pid>',
    run(state, args) {
      const pid = args[0];
      if (!pid) return { lines: ['Usage: kill <pid>'] };
      const proc = state.processes.find((item) => String(item.pid) === String(pid) && item.alive);
      if (!proc) return { lines: [`No running process ${pid}.`] };
      proc.alive = false;
      state.connections.forEach((row) => {
        if (String(row.pid) === String(pid)) row.active = false;
      });
      if (proc.malicious) {
        return {
          lines: [`Stopped ${proc.name} (${proc.pid}).`],
          evidence: [{
            id: `killed-${pid}`,
            kind: 'Malicious process',
            label: proc.name,
            detail: 'Process stopped in the lab'
          }]
        };
      }
      return {
        mistake: proc.decoy ? `Stopped decoy process ${proc.name}` : `Stopped normal process ${proc.name}`,
        lines: [proc.critical
          ? `${proc.name} was a normal lab service. That service is now down.`
          : `${proc.name} was not part of this incident.`]
      };
    }
  };
}

export function blockCommand() {
  return {
    name: 'block',
    usage: 'block <ip>',
    run(state, args) {
      if (!args[0]) return { lines: ['Usage: block <ip>'] };
      const ip = String(args[0]).split(':')[0];
      const known = new Set([
        ...state.hosts.map((host) => host.ip),
        ...state.badIps,
        ...state.connections.map((row) => String(row.remote).split(':')[0])
      ]);
      if (!known.has(ip)) return { lines: [`${ip} is not part of this lab network.`] };
      if (state.hosts.some((host) => host.ip === ip)) {
        return {
          mistake: `Blocked internal host ${ip}`,
          lines: [`${ip} belongs to one of your own hosts. That cuts off a real user.`]
        };
      }
      if (state.firewall.blocked.includes(ip)) return { lines: [`${ip} is already blocked.`] };
      state.firewall.blocked.push(ip);
      if (!state.badIps.includes(ip)) {
        return {
          mistake: `Blocked ${ip}, which was not a controller`,
          lines: [`${ip} was not one of the controller addresses in this lab.`]
        };
      }
      return {
        lines: [`Blocked ${ip} at the lab firewall.`],
        evidence: [{
          id: `block-${ip}`,
          kind: 'Attacker IP',
          label: ip,
          detail: 'Blocked at the lab firewall'
        }]
      };
    }
  };
}

export function isolateCommand() {
  return {
    name: 'isolate',
    usage: 'isolate <host>',
    run(state, args) {
      if (!args[0]) return { lines: ['Usage: isolate <host>'] };
      const host = findHost(state, args[0]);
      if (!host) return { lines: [`No host named ${args[0]}.`] };
      if (host.isolated) return { lines: [`${host.name} is already isolated.`] };
      host.isolated = true;
      if (!host.infected) {
        return {
          mistake: `Isolated healthy host ${host.name}`,
          lines: [`${host.name} was not infected. People using it lost the lab network.`]
        };
      }
      return { lines: [`${host.name} is isolated. It can no longer spread across the lab network.`] };
    }
  };
}

export function filesCommand() {
  return {
    name: 'files',
    usage: 'files [host]',
    run(state, args) {
      state.flags.sawFiles = true;
      let list = state.files.slice();
      if (args[0]) {
        const host = findHost(state, args[0]);
        if (!host) return { lines: [`No host named ${args[0]}.`] };
        list = list.filter((file) => file.host === host.id);
      }
      const lines = ['FILE                 HOST        NOTE'];
      const evidence = [];
      if (!list.length) lines.push('No lab files.');
      list.forEach((file) => {
        const quarantined = file.quarantined ? ' (quarantined)' : '';
        lines.push(`${file.name.padEnd(20)} ${hostName(state, file.host).padEnd(11)} ${(file.note || '')}${quarantined}${tag(state, file.malicious)}`);
        if (file.malicious) {
          evidence.push({
            id: `seen-${file.name}`,
            kind: 'Malicious file',
            label: file.name,
            detail: file.note || 'Listed in the lab file table'
          });
        }
      });
      return { lines, evidence };
    }
  };
}

export function catCommand() {
  return {
    name: 'cat',
    usage: 'cat <file>',
    run(state, args) {
      const name = (args[0] || '').toLowerCase();
      if (!name) return { lines: ['Usage: cat <file>'] };
      const file = state.files.find((item) => item.name.toLowerCase() === name);
      if (!file) return { lines: [`No lab file named ${name}. Use files to list lab files.`] };
      state.flags[`read_${file.name}`] = true;
      const lines = [`--- ${file.name} (lab copy) ---`, ...(file.body || ['(empty)'])];
      const evidence = file.evidence ? [file.evidence] : [];
      return { lines, evidence };
    }
  };
}

export function quarantineCommand() {
  return {
    name: 'quarantine',
    usage: 'quarantine <file>',
    run(state, args) {
      const name = (args[0] || '').toLowerCase();
      if (!name) return { lines: ['Usage: quarantine <file>'] };
      const file = state.files.find((item) => item.name.toLowerCase() === name);
      if (!file) return { lines: [`No lab file named ${name}.`] };
      if (file.quarantined) return { lines: [`${file.name} is already quarantined.`] };
      file.quarantined = true;
      if (!file.malicious) {
        return {
          mistake: `Quarantined harmless file ${file.name}`,
          lines: [`${file.name} was a normal lab file.`]
        };
      }
      state.processes.forEach((proc) => {
        if (proc.file === file.name) proc.alive = false;
      });
      state.connections.forEach((row) => {
        if (row.file === file.name) row.active = false;
      });
      return {
        lines: [`Quarantined ${file.name}. Any lab process started from it has been stopped.`],
        evidence: [{
          id: `file-${file.name}`,
          kind: 'Malicious file',
          label: file.name,
          detail: 'Quarantined in the lab'
        }]
      };
    }
  };
}

export function hashcheckCommand() {
  return {
    name: 'hashcheck',
    usage: 'hashcheck <file>',
    run(state, args) {
      const name = (args[0] || '').toLowerCase();
      if (!name) return { lines: ['Usage: hashcheck <file>'] };
      const file = state.files.find((item) => item.name.toLowerCase() === name);
      if (!file) return { lines: [`No lab file named ${name}.`] };
      state.flags[`hashed_${file.name}`] = true;
      const fingerprint = labFingerprint(file.name + (file.catalog || 'clean'));
      if (file.malicious) {
        return {
          lines: [
            `${file.name}`,
            `lab-fp ${fingerprint}`,
            `Training catalog: ${file.catalog || 'LAB-SUSPICIOUS'}. This tag exists only inside the simulator.`
          ],
          evidence: [{
            id: `hash-${file.name}`,
            kind: 'Malicious file',
            label: file.name,
            detail: file.catalog || 'Training catalog match'
          }]
        };
      }
      return { lines: [`${file.name}`, `lab-fp ${fingerprint}`, 'Training catalog: not listed.'] };
    }
  };
}

export function benignProcess(state, hostId, name, cpu, critical) {
  return {
    pid: takePid(state),
    name,
    host: hostId,
    cpu,
    alive: true,
    malicious: false,
    critical: Boolean(critical),
    decoy: false,
    hidden: false
  };
}

export function decoysFor(state, hostId, rng) {
  if (!state.allowDecoys) return [];
  const names = shuffle(rng, ['index-helper', 'font-cache', 'telemetry-client', 'sync-agent']);
  return names.slice(0, 2).map((name, index) => ({
    pid: takePid(state),
    name,
    host: hostId,
    cpu: index === 0 ? 36 : 6,
    alive: true,
    malicious: false,
    decoy: true,
    critical: name === 'telemetry-client',
    hidden: false
  }));
}

export function inboxCommand() {
  return {
    name: 'inbox',
    usage: 'inbox',
    run(state) {
      if (!state.inbox || state.inbox.length === 0) {
        return { lines: ['No mail in queue.'] };
      }
      const lines = ['ID       STATUS      FROM                             SUBJECT'];
      state.inbox.forEach((m) => {
        const st = m.quarantined ? '[REPORTED]' : '[INBOX]   ';
        lines.push(`${m.id.padEnd(8)} ${st} ${m.from.padEnd(32)} ${m.subject.slice(0, 36)}`);
      });
      return { lines };
    }
  };
}

export function inspectCommand() {
  return {
    name: 'inspect',
    usage: 'inspect <msg-id>',
    run(state, args) {
      const id = (args[0] || '').toLowerCase();
      if (!id) return { lines: ['Usage: inspect <msg-id>'] };
      const msg = (state.inbox || []).find((m) => m.id.toLowerCase() === id);
      if (!msg) return { lines: [`No message found with ID ${id}.`] };
      return {
        lines: [
          `--- MESSAGE ${msg.id} ---`,
          `FROM:    ${msg.from}`,
          `SUBJECT: ${msg.subject}`,
          `STATUS:  ${msg.quarantined ? 'Quarantined' : 'Active In Mailbox'}`,
          '',
          `BODY:`,
          `  ${msg.body}`,
          '',
          `Tip: Use "headers ${msg.id}" to inspect authentication headers (SPF/DKIM).`
        ]
      };
    }
  };
}

export function headersCommand() {
  return {
    name: 'headers',
    usage: 'headers <msg-id>',
    run(state, args) {
      const id = (args[0] || '').toLowerCase();
      if (!id) return { lines: ['Usage: headers <msg-id>'] };
      const msg = (state.inbox || []).find((m) => m.id.toLowerCase() === id);
      if (!msg) return { lines: [`No message found with ID ${id}.`] };
      const h = msg.headers || {};
      return {
        lines: [
          `--- EMAIL HEADERS: ${msg.id} ---`,
          `From:         ${h.from || msg.from}`,
          `Return-Path:  ${h.returnPath || 'none'}`,
          `Source-IP:    ${h.sourceIp || 'unknown'}`,
          `SPF-Check:    ${h.spf || 'NOT EVALUATED'}`,
          `DKIM-Check:   ${h.dkim || 'NOT EVALUATED'}`
        ],
        evidence: msg.malicious ? [{
          id: `phish-${msg.id}`,
          kind: 'Phishing email',
          label: msg.from,
          detail: `SPF: ${h.spf || 'FAIL'}`
        }] : []
      };
    }
  };
}

export function reportCommand() {
  return {
    name: 'report',
    usage: 'report <msg-id>',
    run(state, args) {
      const id = (args[0] || '').toLowerCase();
      if (!id) return { lines: ['Usage: report <msg-id>'] };
      const msg = (state.inbox || []).find((m) => m.id.toLowerCase() === id);
      if (!msg) return { lines: [`No message found with ID ${id}.`] };
      if (msg.quarantined) return { lines: [`Message ${msg.id} is already quarantined.`] };
      msg.quarantined = true;
      if (!msg.malicious) {
        return {
          mistake: `Reported legitimate email ${msg.id}`,
          lines: [`Notice: ${msg.id} was normal business correspondence.`]
        };
      }
      return {
        lines: [
          `[SUCCESS] Message ${msg.id} reported as phishing.`,
          `Mail server purged all copies across company inboxes.`,
          `Next step: check "auth-logs" to see if credentials were entered.`
        ],
        evidence: [{
          id: `report-${msg.id}`,
          kind: 'Lure Mitigated',
          label: msg.from,
          detail: 'Quarantined corporate-wide'
        }]
      };
    }
  };
}

export function authLogsCommand() {
  return {
    name: 'auth-logs',
    usage: 'auth-logs',
    run(state) {
      if (!state.authLogs || state.authLogs.length === 0) {
        return { lines: ['No auth telemetry records.'] };
      }
      const lines = ['TIME     USER          IP               EVENT                   STATUS'];
      state.authLogs.forEach((l) => {
        lines.push(`${l.time.padEnd(8)} ${l.user.padEnd(13)} ${l.ip.padEnd(16)} ${l.action.padEnd(23)} ${l.status}`);
      });
      return { lines };
    }
  };
}

export function resetPasswordCommand() {
  return {
    name: 'reset-password',
    usage: 'reset-password <user>',
    run(state, args) {
      const user = (args[0] || '').toLowerCase();
      if (!user) return { lines: ['Usage: reset-password <user>'] };
      if (user === 'jdoe' || user.includes('doe')) {
        state.userPasswordReset = true;
        return {
          lines: [
            `[SUCCESS] Password expired and active session revoked for "${user}".`,
            `Temporary one-time unlock credential dispatched to hardware token.`
          ],
          evidence: [{
            id: `pwd-reset-${user}`,
            kind: 'Credential rotated',
            label: user,
            detail: 'Session tokens revoked'
          }]
        };
      }
      return {
        mistake: `Reset password for uninvolved account ${user}`,
        lines: [`User ${user} had no suspicious auth logs.`]
      };
    }
  };
}
