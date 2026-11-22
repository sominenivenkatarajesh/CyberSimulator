/**
 * TerminalEngine.js
 * Whitelisted fake terminal executor for WS-ENG-04 workstation.
 * Supports commands, options, and unix pipeline redirection (`|`).
 */

export class TerminalEngine {
  constructor(machine) {
    this.machine = machine;
    this.history = [];
  }

  execute(commandLine) {
    const raw = commandLine.trim();
    if (!raw) return { output: '', clear: false };

    this.history.push(raw);

    if (raw === 'clear' || raw === 'cls') {
      return { output: '', clear: true };
    }

    // Split pipeline by pipe character `|`
    const pipelineSegments = raw.split('|').map(s => s.trim()).filter(Boolean);
    let currentInput = null;

    for (let i = 0; i < pipelineSegments.length; i++) {
      const seg = pipelineSegments[i];
      const tokens = this._tokenize(seg);
      if (tokens.length === 0) continue;

      const cmd = tokens[0].toLowerCase();
      const args = tokens.slice(1);

      currentInput = this._runSingleCommand(cmd, args, currentInput);
      if (currentInput.error) {
        return { output: currentInput.output, clear: false, error: true };
      }
    }

    return { output: currentInput ? currentInput.output : '', clear: false };
  }

  _tokenize(str) {
    const tokens = [];
    let current = '';
    let inQuotes = false;
    let quoteChar = '';

    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if ((ch === '"' || ch === "'") && (!inQuotes || quoteChar === ch)) {
        inQuotes = !inQuotes;
        quoteChar = inQuotes ? ch : '';
      } else if (ch === ' ' && !inQuotes) {
        if (current.length > 0) {
          tokens.push(current);
          current = '';
        }
      } else {
        current += ch;
      }
    }
    if (current.length > 0) tokens.push(current);
    return tokens;
  }

  _runSingleCommand(cmd, args, pipeInput) {
    switch (cmd) {
      case 'help':
        return this._cmdHelp();
      case 'man':
        return this._cmdMan(args);
      case 'ps':
      case 'top':
        return this._cmdPs(args);
      case 'kill':
      case 'taskkill':
        return this._cmdKill(args);
      case 'netstat':
      case 'ss':
      case 'lsof':
        return this._cmdNetstat(cmd, args);
      case 'ls':
      case 'dir':
        return this._cmdLs(args);
      case 'cat':
      case 'type':
        return this._cmdCat(args, pipeInput);
      case 'head':
        return this._cmdHead(args, pipeInput);
      case 'tail':
        return this._cmdTail(args, pipeInput);
      case 'grep':
      case 'findstr':
        return this._cmdGrep(args, pipeInput);
      case 'find':
        return this._cmdFind(args);
      case 'strings':
        return this._cmdStrings(args, pipeInput);
      case 'sha256sum':
      case 'certutil':
        return this._cmdSha256(args);
      case 'schtasks':
        return this._cmdSchtasks(args);
      case 'reg':
        return this._cmdReg(args);
      case 'wmic':
        return this._cmdWmic(args);
      case 'quarantine':
        return this._cmdQuarantine(args);
      case 'firewall':
        return this._cmdFirewall(args);
      case 'dns':
      case 'nslookup':
        return this._cmdDns(args);
      case 'whois':
        return this._cmdWhois(args);
      case 'history':
        return { output: this.history.map((h, i) => `  ${i + 1}  ${h}`).join('\n') };
      case 'sort':
        return this._cmdSort(args, pipeInput);
      case 'uniq':
        return this._cmdUniq(args, pipeInput);
      case 'wc':
        return this._cmdWc(args, pipeInput);
      default:
        return {
          error: true,
          output: `Command not found: "${cmd}". Type "help" for a list of available incident response tools.`
        };
    }
  }

  // --- Specific Command Handlers ---

  _cmdHelp() {
    return {
      output: [
        '=== WORKSTATION INCIDENT INVESTIGATION TOOLKIT ===',
        'Process Telemetry:       ps, ps aux, top, kill <pid>',
        'Network Sockets:         netstat -an, ss -tpn, lsof -i',
        'File & Disk Forensic:    ls <path>, cat <file>, head, tail, strings <file>, sha256sum <file>',
        'Searching & Filtering:   grep <pattern>, find <path> -name <pattern>',
        'Persistence Telemetry:   schtasks /query, schtasks /delete /tn <name>',
        'Registry Telemetry:      reg query <key>, reg delete <key> /v <name>, wmic startup list',
        'Defensive Containment:   quarantine <file>, firewall list, firewall add deny out <ip> <port>',
        'Threat Intelligence:     dns lookup <domain>, whois <ip>',
        'Piping & Shell:          grep, sort, uniq -c, wc -l, history, clear',
        'Tip: Commands can be chained with pipes: netstat -an | grep 8443 | wc -l'
      ].join('\n')
    };
  }

  _cmdMan(args) {
    if (args.length === 0) return { output: 'What manual page do you want? Example: man kill' };
    const target = args[0].toLowerCase();
    const manuals = {
      ps: 'ps - Report a snapshot of the current processes.\nUsage: ps [aux]\nColumns: PID, USER, CPU%, PARENT, PATH',
      kill: 'kill - Terminate a process by PID.\nUsage: kill <pid>\nWARNING: Killing critical OS services (svchost, explorer) causes stability penalties.',
      netstat: 'netstat - Print network connections, routing tables, and interface statistics.\nUsage: netstat -an',
      schtasks: 'schtasks - Query or modify scheduled tasks.\nUsage:\n  schtasks /query\n  schtasks /delete /tn <TaskName>',
      reg: 'reg - Query or delete registry values.\nUsage:\n  reg query <KeyPath>\n  reg delete <KeyPath> /v <ValueName>',
      firewall: 'firewall - Manage simulated host firewall ACLs.\nUsage:\n  firewall list\n  firewall add deny out <remote_ip> <remote_port>',
      quarantine: 'quarantine - Move malicious binary to isolated vault.\nUsage: quarantine <file_path>'
    };
    return { output: manuals[target] || `No manual entry for ${target}. Try running "${target} --help" or "help".` };
  }

  _cmdPs(args) {
    const lines = [
      '  PID  USER          %CPU  PARENT  COMMAND / PATH',
      '--------------------------------------------------------------------------------'
    ];
    this.machine.processes.forEach(p => {
      const pidStr = String(p.pid).padStart(5, ' ');
      const userStr = p.user.padEnd(12, ' ');
      const cpuStr = p.cpu.toFixed(1).padStart(5, ' ');
      const parentStr = String(p.parent).padStart(7, ' ');
      lines.push(`${pidStr}  ${userStr} ${cpuStr} ${parentStr}  ${p.name} (${p.path})`);
    });
    return { output: lines.join('\n') };
  }

  _cmdKill(args) {
    if (args.length === 0) return { output: 'kill: missing operand. Usage: kill <pid>', error: true };
    const pid = args[0];
    const res = this.machine.killProcess(pid);
    if (!res.success) {
      return { output: `[KILL ERROR]: ${res.error}`, error: true };
    }
    return { output: `[KILL OK]: ${res.message}` };
  }

  _cmdNetstat(cmd, args) {
    const lines = [
      'Active Internet connections (servers and established)',
      'Proto  Local Address          Foreign Address        State        PID/Program',
      '---------------------------------------------------------------------------------'
    ];
    this.machine.connections.forEach(c => {
      const proto = c.proto.padEnd(5, ' ');
      const local = c.local.padEnd(21, ' ');
      const remote = c.remote.padEnd(22, ' ');
      const state = c.state.padEnd(12, ' ');
      lines.push(`${proto}  ${local} ${remote} ${state} ${c.process}`);
    });
    return { output: lines.join('\n') };
  }

  _cmdLs(args) {
    const targetDir = args[0] || 'C:\\Users\\analyst';
    const keys = Object.keys(this.machine.files);
    const matching = keys.filter(k => k.toLowerCase().startsWith(targetDir.toLowerCase()));
    if (matching.length === 0) {
      // List root virtual drives
      return { output: 'C:\\\n  Users\\\n  ProgramData\\\n  Windows\\' };
    }
    const lines = matching.map(k => {
      const f = this.machine.files[k];
      return `${f.size.padStart(10, ' ')}  ${f.quarantined ? '[QUARANTINED] ' : ''}${k}`;
    });
    return { output: lines.join('\n') };
  }

  _cmdCat(args, pipeInput) {
    if (args.length === 0 && pipeInput) return { output: pipeInput.output };
    if (args.length === 0) return { output: 'cat: missing file operand', error: true };

    const filePath = args[0];
    const norm = filePath.replace(/\\/g, '/').toLowerCase();
    const foundKey = Object.keys(this.machine.files).find(k => k.replace(/\\/g, '/').toLowerCase() === norm);
    if (!foundKey) return { output: `cat: ${filePath}: No such file or directory`, error: true };

    const file = this.machine.files[foundKey];
    if (file.quarantined) return { output: `[SECURITY LOCK]: ${foundKey} is in Quarantine and cannot be read.` };
    return { output: file.content };
  }

  _cmdHead(args, pipeInput) {
    const lines = pipeInput ? pipeInput.output.split('\n') : [];
    const count = parseInt(args[0] || '10', 10) || 10;
    return { output: lines.slice(0, count).join('\n') };
  }

  _cmdTail(args, pipeInput) {
    const lines = pipeInput ? pipeInput.output.split('\n') : [];
    const count = parseInt(args[0] || '10', 10) || 10;
    return { output: lines.slice(-count).join('\n') };
  }

  _cmdGrep(args, pipeInput) {
    if (args.length === 0) return { output: 'grep: missing pattern', error: true };
    const pattern = args[0];
    const text = pipeInput ? pipeInput.output : '';
    const lines = text.split('\n');
    const matched = lines.filter(l => l.toLowerCase().includes(pattern.toLowerCase()));
    return { output: matched.join('\n') };
  }

  _cmdFind(args) {
    const nameIdx = args.indexOf('-name');
    const pattern = nameIdx !== -1 ? args[nameIdx + 1] : '';
    const keys = Object.keys(this.machine.files);
    const matched = pattern
      ? keys.filter(k => k.toLowerCase().includes(pattern.replace(/\*/g, '').toLowerCase()))
      : keys;
    return { output: matched.join('\n') };
  }

  _cmdStrings(args, pipeInput) {
    if (args.length === 0 && !pipeInput) return { output: 'strings: missing operand', error: true };
    const catRes = this._cmdCat(args, pipeInput);
    if (catRes.error) return catRes;
    const lines = catRes.output.split('\n').filter(l => l.trim().length >= 4);
    return { output: lines.join('\n') };
  }

  _cmdSha256(args) {
    if (args.length === 0) return { output: 'sha256sum: missing file operand', error: true };
    const filePath = args[0];
    const norm = filePath.replace(/\\/g, '/').toLowerCase();
    const foundKey = Object.keys(this.machine.files).find(k => k.replace(/\\/g, '/').toLowerCase() === norm);
    if (!foundKey) return { output: `sha256sum: ${filePath}: No such file or directory`, error: true };

    const file = this.machine.files[foundKey];
    return { output: `${file.hash}  ${foundKey}` };
  }

  _cmdSchtasks(args) {
    const sub = (args[0] || '').toLowerCase();
    if (sub === '/query' || args.length === 0) {
      const lines = [
        'Folder: \\',
        'TaskName                                  Next Run Time          Status',
        '========================================  =====================  =============='
      ];
      this.machine.tasks.forEach(t => {
        lines.push(`${t.name.padEnd(40, ' ')}  ${t.nextRun.padEnd(21, ' ')}  ${t.status}`);
      });
      return { output: lines.join('\n') };
    }

    if (sub === '/delete') {
      const tnIdx = args.indexOf('/tn');
      if (tnIdx === -1 || !args[tnIdx + 1]) {
        return { output: 'schtasks /delete: missing /tn <TaskName> parameter.', error: true };
      }
      const taskName = args[tnIdx + 1];
      const res = this.machine.deleteTask(taskName);
      if (!res.success) return { output: `ERROR: ${res.error}`, error: true };
      return { output: `SUCCESS: The scheduled task "${taskName}" was successfully deleted.` };
    }

    return { output: `schtasks: unsupported option "${sub}". Supported: /query, /delete /tn <name>` };
  }

  _cmdReg(args) {
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'query') {
      const key = args[1] || this.machine.registryKey;
      const matching = this.machine.startup.filter(s => s.location.toLowerCase() === key.toLowerCase());
      if (matching.length === 0) {
        return { output: `ERROR: The system was unable to find the specified registry key or value.` };
      }
      const lines = [key];
      matching.forEach(s => {
        lines.push(`    ${s.name.padEnd(24, ' ')} REG_SZ    ${s.value}`);
      });
      return { output: lines.join('\n') };
    }

    if (sub === 'delete') {
      const key = args[1] || '';
      const vIdx = args.indexOf('/v');
      if (vIdx === -1 || !args[vIdx + 1]) {
        return { output: 'reg delete: missing /v <ValueName> parameter.', error: true };
      }
      const valName = args[vIdx + 1];
      const res = this.machine.deleteRegistryValue(key, valName);
      if (!res.success) return { output: `ERROR: ${res.error}`, error: true };
      return { output: `The operation completed successfully.` };
    }

    return { output: `reg: unsupported option "${sub}". Supported: query <key>, delete <key> /v <name>` };
  }

  _cmdWmic(args) {
    const lines = [
      'Caption              Command                                                        Location',
      '-------------------  -------------------------------------------------------------  -------------------------------------------------------'
    ];
    this.machine.startup.forEach(s => {
      lines.push(`${s.name.padEnd(19, ' ')}  ${s.value.padEnd(61, ' ')}  ${s.location}`);
    });
    return { output: lines.join('\n') };
  }

  _cmdQuarantine(args) {
    if (args.length === 0) return { output: 'quarantine: missing file path operand.', error: true };
    const filePath = args[0];
    const res = this.machine.quarantineFile(filePath);
    if (!res.success) return { output: `ERROR: ${res.error}`, error: true };
    return { output: `SUCCESS: ${res.message}\nSHA256: ${res.hash}` };
  }

  _cmdFirewall(args) {
    const sub = (args[0] || '').toLowerCase();
    if (sub === 'list' || args.length === 0) {
      const lines = [
        'ID  ACTION  DIRECTION  REMOTE IP        REMOTE PORT  PROTO  DESCRIPTION',
        '--  ------  ---------  ---------------  -----------  -----  ----------------------'
      ];
      this.machine.firewallRules.forEach(r => {
        const id = String(r.id).padStart(2, ' ');
        const act = r.action.padEnd(6, ' ');
        const dir = r.dir.padEnd(9, ' ');
        const ip = r.ip.padEnd(15, ' ');
        const port = String(r.port).padEnd(11, ' ');
        const proto = r.proto.padEnd(5, ' ');
        lines.push(`${id}  ${act}  ${dir}  ${ip}  ${port}  ${proto}  ${r.note}`);
      });
      return { output: lines.join('\n') };
    }

    if (sub === 'add') {
      // firewall add deny out <ip> <port>
      const action = (args[1] || 'deny').toUpperCase();
      const dir = (args[2] || 'out').toUpperCase();
      const ip = args[3] || '*';
      const port = args[4] || '*';

      if (action !== 'DENY') return { output: 'firewall: only DENY rules supported in this lab.', error: true };
      const res = this.machine.addFirewallDeny(ip, port);
      return { output: `[FIREWALL]: ${res.message}` };
    }

    return { output: 'firewall: usage: firewall list | firewall add deny out <ip> <port>' };
  }

  _cmdDns(args) {
    const domain = args[1] || args[0] || this.machine.c2Domain;
    return {
      output: [
        `Server:   dns.local`,
        `Address:  ${this.machine.dnsIp}#53`,
        ``,
        `Non-authoritative answer:`,
        `Name:     ${domain}`,
        `Address:  ${this.machine.c2Ip}`,
        `TTL:      120s (Fast-Flux / Dynamic DNS indicator)`
      ].join('\n')
    };
  }

  _cmdWhois(args) {
    const ip = args[0] || this.machine.c2Ip;
    return {
      output: [
        `NetRange:       ${ip.split('.').slice(0, 3).join('.')}.0 - ${ip.split('.').slice(0, 3).join('.')}.255`,
        `CIDR:           ${ip.split('.').slice(0, 3).join('.')}.0/24`,
        `NetName:        BULK-HOSTING-RO`,
        `Country:        NL`,
        `Reputation:     MALICIOUS / BULLETPROOF HOSTING PROVIDER`,
        `Threat Tags:    C2_RELAY, EMOTET_COLLATERAL, UNSANCTIONED_VPN`
      ].join('\n')
    };
  }

  _cmdSort(args, pipeInput) {
    const lines = pipeInput ? pipeInput.output.split('\n') : [];
    const reverse = args.includes('-r');
    const numeric = args.includes('-n');
    lines.sort((a, b) => {
      if (numeric) {
        const numA = parseFloat(a) || 0;
        const numB = parseFloat(b) || 0;
        return reverse ? numB - numA : numA - numB;
      }
      return reverse ? b.localeCompare(a) : a.localeCompare(b);
    });
    return { output: lines.join('\n') };
  }

  _cmdUniq(args, pipeInput) {
    const lines = pipeInput ? pipeInput.output.split('\n') : [];
    const countMode = args.includes('-c');
    const result = [];
    let currentLine = null;
    let count = 0;

    for (const line of lines) {
      if (line === currentLine) {
        count++;
      } else {
        if (currentLine !== null) {
          result.push(countMode ? `   ${count} ${currentLine}` : currentLine);
        }
        currentLine = line;
        count = 1;
      }
    }
    if (currentLine !== null) {
      result.push(countMode ? `   ${count} ${currentLine}` : currentLine);
    }
    return { output: result.join('\n') };
  }

  _cmdWc(args, pipeInput) {
    const text = pipeInput ? pipeInput.output : '';
    const lines = text ? text.split('\n') : [];
    if (args.includes('-l')) {
      return { output: String(lines.length) };
    }
    const words = text ? text.trim().split(/\s+/).length : 0;
    const chars = text.length;
    return { output: `  ${lines.length}  ${words}  ${chars}` };
  }
}
