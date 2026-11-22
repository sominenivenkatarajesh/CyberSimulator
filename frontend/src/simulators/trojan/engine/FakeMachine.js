/**
 * FakeMachine.js
 * Safe in-memory simulated workstation (JavaScript objects only).
 * Operates strictly in browser memory. Never touches host system or real network.
 */

import { createSeededRandom, seededChoice, seededInt } from '../../../shared/seededRandom.js';

export class FakeMachine {
  constructor(seed = 133742, difficulty = 'medium') {
    this.seed = seed;
    this.difficulty = difficulty;
    this.rng = createSeededRandom(seed);

    // Host Identity
    this.hostname = 'WS-ENG-04';
    this.localIp = '10.0.4.18';
    this.gatewayIp = '10.0.4.1';
    this.dnsIp = '10.0.4.2';

    // Randomized Threat Parameters
    const c2Subnets = ['194.26.29', '185.193.125', '198.51.100', '203.0.113'];
    const c2Octet = seededInt(10, 240, this.rng);
    const chosenSubnet = seededChoice(c2Subnets, this.rng);
    this.c2Ip = `${chosenSubnet}.${c2Octet}`;
    this.c2Port = 8443;
    this.c2Full = `${this.c2Ip}:${this.c2Port}`;
    this.c2Domain = `c2-relay-${c2Octet}.secure-cloud-srv.cc`;

    // Dropper & Payload
    this.dropperName = 'CompressPro_v2.exe';
    this.dropperPid = 4120;
    this.dropperPath = 'C:\\Users\\analyst\\Downloads\\CompressPro_v2.exe';
    this.dropperHash = 'a7f3e829bc0192837465abc123456789def01928374650192837465abcde9988';

    this.payloadName = 'beacon_daemon.dll';
    this.payloadPid = 8841;
    this.payloadPath = 'C:\\ProgramData\\SystemServices\\beacon_daemon.dll';
    this.payloadHash = '3f92b7c194a821e8471029384756102938475610293847561029384756102938';

    // Persistence
    this.taskName = 'CompressPro_Sync';
    this.taskExists = true;
    this.registryKey = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
    this.registryValue = 'CompressProUpdater';
    this.registryExists = true;

    // Simulation State
    this.damage = 15; // Exfiltration percentage
    this.exfiltratedBytes = 148200;
    this.exfiltrationCap = 1000000;
    this.c2Blocked = false;
    this.beaconInterval = 25; // seconds
    this.lastBeaconTick = 0;
    this.respawnTimer = null;
    this.mistakesCount = 0;
    this.mistakeAlerts = [];
    this.evidenceFlags = new Set();

    // Critical system processes (killing these costs points and triggers warning)
    this.criticalPids = new Set([4, 360, 512, 610, 720, 740, 1042, 2190]);

    // Initial Process Table
    this.processes = [
      { pid: 4, name: 'System', user: 'SYSTEM', parent: 0, cpu: 0.1, path: 'C:\\Windows\\System32\\ntoskrnl.exe' },
      { pid: 360, name: 'smss.exe', user: 'SYSTEM', parent: 4, cpu: 0.0, path: 'C:\\Windows\\System32\\smss.exe' },
      { pid: 512, name: 'csrss.exe', user: 'SYSTEM', parent: 360, cpu: 0.2, path: 'C:\\Windows\\System32\\csrss.exe' },
      { pid: 610, name: 'wininit.exe', user: 'SYSTEM', parent: 360, cpu: 0.0, path: 'C:\\Windows\\System32\\wininit.exe' },
      { pid: 720, name: 'services.exe', user: 'SYSTEM', parent: 610, cpu: 0.3, path: 'C:\\Windows\\System32\\services.exe' },
      { pid: 740, name: 'lsass.exe', user: 'SYSTEM', parent: 610, cpu: 0.1, path: 'C:\\Windows\\System32\\lsass.exe' },
      { pid: 1042, name: 'svchost.exe', user: 'SYSTEM', parent: 720, cpu: 0.4, path: 'C:\\Windows\\System32\\svchost.exe' },
      { pid: 2190, name: 'explorer.exe', user: 'analyst', parent: 610, cpu: 1.1, path: 'C:\\Windows\\explorer.exe' },
      { pid: 3104, name: 'chrome.exe', user: 'analyst', parent: 2190, cpu: 2.4, path: 'C:\\Program Files\\Google\\Chrome\\chrome.exe' },
      { pid: 3520, name: 'slack.exe', user: 'analyst', parent: 2190, cpu: 0.8, path: 'C:\\Users\\analyst\\AppData\\Local\\Slack\\slack.exe' },
      { pid: this.dropperPid, name: this.dropperName, user: 'analyst', parent: 2190, cpu: 0.2, path: this.dropperPath },
      { pid: this.payloadPid, name: this.payloadName, user: 'LOCAL SERVICE', parent: this.dropperPid, cpu: 3.5, path: this.payloadPath }
    ];

    // Initial Active Network Connections
    this.connections = [
      { proto: 'TCP', local: `${this.localIp}:50221`, remote: this.c2Full, state: 'ESTABLISHED', process: `${this.payloadName}:${this.payloadPid}`, bytes: this.exfiltratedBytes },
      { proto: 'TCP', local: `${this.localIp}:49811`, remote: '20.190.159.0:443', state: 'ESTABLISHED', process: 'svchost.exe:1042', bytes: 48920 },
      { proto: 'TCP', local: `${this.localIp}:50119`, remote: '142.250.190.46:443', state: 'ESTABLISHED', process: 'chrome.exe:3104', bytes: 894100 },
      { proto: 'TCP', local: `${this.localIp}:50344`, remote: '52.114.158.9:443', state: 'ESTABLISHED', process: 'slack.exe:3520', bytes: 120400 }
    ];

    if (this.difficulty === 'hard') {
      // Add decoy connection with frequent irregular telemetry
      this.connections.push({
        proto: 'TCP',
        local: `${this.localIp}:50490`,
        remote: '52.167.24.11:8080',
        state: 'ESTABLISHED',
        process: 'telemetry_host.exe:3890',
        bytes: 65400
      });
    }

    // Historical Flows for past 300 seconds (5 mins)
    this.flows = [];
    this._generateHistoricalFlows();

    // Virtual File System
    this.files = {
      'C:\\Users\\analyst\\Downloads\\CompressPro_v2.exe': {
        type: 'file',
        size: '1.4 MB',
        hash: this.dropperHash,
        content: `Binary MZ header. Compressor Utility v2.1.\nDropper staging script detected.\nPayload embedded: ${this.payloadName}\nTarget directory: C:\\ProgramData\\SystemServices\\\nSpawn C2 beacon socket.\nRelay: ${this.c2Full}`,
        quarantined: false
      },
      'C:\\ProgramData\\SystemServices\\beacon_daemon.dll': {
        type: 'file',
        size: '480 KB',
        hash: this.payloadHash,
        content: `DLL Export: StartBeaconService\nC2 Gateway: ${this.c2Full}\nHeartbeat: ${this.beaconInterval}s\nExfiltration Channel: AES-256 TCP Stream\nTarget File Cache: Chrome, Outlook, StickyNotes`,
        quarantined: false
      },
      'C:\\Windows\\System32\\drivers\\etc\\hosts': {
        type: 'file',
        size: '824 B',
        hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        content: `127.0.0.1   localhost\n::1         localhost\n10.0.4.1    router.local\n10.0.4.2    dns.local`,
        quarantined: false
      },
      'C:\\Windows\\System32\\winevt\\Logs\\Security.evtx': {
        type: 'file',
        size: '4.2 MB',
        hash: 'b5d4045c3f466fa91fe2cc6abe79232a1a57cdf104f7a26e716e0a1e2789df78',
        content: `Event 4688: A new process has been created. Process Name: ${this.dropperPath}\nEvent 4688: Process Name: ${this.payloadPath}, Creator: ${this.dropperPath}\nEvent 4697: A service was installed in the system: ${this.taskName}`,
        quarantined: false
      }
    };

    // Scheduled Tasks Table
    this.tasks = [
      { name: 'GoogleUpdateTaskMachineUA', nextRun: 'Tomorrow 06:00', status: 'Ready', action: 'C:\\Program Files\\Google\\Update\\GoogleUpdate.exe /ua' },
      { name: this.taskName, nextRun: 'In 8 minutes', status: 'Ready', action: this.payloadPath }
    ];

    // Startup Registry Entries
    this.startup = [
      { location: this.registryKey, name: 'SecurityHealth', value: '%windir%\\system32\\SecurityHealthSystray.exe' },
      { location: this.registryKey, name: this.registryValue, value: this.payloadPath }
    ];

    // Firewall Rules
    this.firewallRules = [
      { id: 1, action: 'ALLOW', dir: 'OUT', ip: '*', port: '*', proto: 'ANY', note: 'Default Egress Rule' }
    ];

    // Telemetry Alerts
    this.alerts = [
      { id: 1, time: '00:00', type: 'info', text: `[SYSTEM] Workstation ${this.hostname} online. IP: ${this.localIp}` },
      { id: 2, time: '00:01', type: 'warn', text: `[EDR] Anomalous child process execution: ${this.dropperName} -> ${this.payloadName}` },
      { id: 3, time: '00:02', type: 'attack', text: `[NETWORK] Outbound TCP session established to ${this.c2Full}` }
    ];
  }

  // Prepopulate 5 minutes of historical traffic
  _generateHistoricalFlows() {
    const startT = -300;
    // 1. C2 periodic beacon flows (roughly every 25 seconds)
    for (let t = startT; t < 0; t += this.beaconInterval) {
      const jitter = this.difficulty === 'hard' ? seededInt(-3, 3, this.rng) : seededInt(-1, 1, this.rng);
      const actualT = Math.max(startT, t + jitter);
      this.flows.push({
        t: actualT,
        src: `${this.localIp}:50221`,
        dst: this.c2Full,
        remote: this.c2Full,
        bytes: seededInt(1024, 4096, this.rng),
        proto: 'TCP'
      });
    }

    // 2. Benign decoy flows (irregular intervals: bursts and pauses)
    const decoyRemotes = ['20.190.159.0:443', '142.250.190.46:443'];
    if (this.difficulty === 'hard') decoyRemotes.push('52.167.24.11:8080');

    decoyRemotes.forEach(remote => {
      let curT = startT + seededInt(5, 30, this.rng);
      while (curT < 0) {
        this.flows.push({
          t: curT,
          src: `${this.localIp}:${seededInt(49000, 52000, this.rng)}`,
          dst: remote,
          remote: remote,
          bytes: seededInt(500, 15000, this.rng),
          proto: 'TCP'
        });
        // Non-constant irregular gaps
        curT += seededChoice([4, 12, 19, 45, 62, 85, 110], this.rng);
      }
    });

    // Sort flows chronologically
    this.flows.sort((a, b) => a.t - b.t);
  }

  // Real-time tick (called every 1s from game loop)
  tick(elapsedSeconds) {
    const events = [];

    // Check if C2 beacon process is running and not blocked
    const hasBeaconProc = this.processes.some(p => p.pid === this.payloadPid || p.name === this.payloadName);
    const hasDropper = this.processes.some(p => p.pid === this.dropperPid || p.name === this.dropperName);

    // 1. Beacon Exfiltration loop
    if (hasBeaconProc && !this.c2Blocked) {
      if (elapsedSeconds - this.lastBeaconTick >= this.beaconInterval) {
        this.lastBeaconTick = elapsedSeconds;
        const exfilBytes = seededInt(12000, 28000, this.rng);
        this.exfiltratedBytes += exfilBytes;
        this.damage = Math.min(100, Math.round((this.exfiltratedBytes / this.exfiltrationCap) * 100));

        // Add flow record
        const newFlow = {
          t: elapsedSeconds,
          src: `${this.localIp}:50221`,
          dst: this.c2Full,
          remote: this.c2Full,
          bytes: exfilBytes,
          proto: 'TCP'
        };
        this.flows.push(newFlow);

        // Keep flows trimmed to last 200 items
        if (this.flows.length > 200) this.flows.shift();

        // Update connection bytes
        const c2Conn = this.connections.find(c => c.remote === this.c2Full);
        if (c2Conn) c2Conn.bytes = this.exfiltratedBytes;

        const timeStr = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(elapsedSeconds % 60).padStart(2, '0')}`;
        const alertMsg = `[BEACON] Transmitted ${Math.round(exfilBytes / 1024)}KB encrypted payload to ${this.c2Full}`;
        this.alerts.unshift({ id: Date.now(), time: timeStr, type: 'attack', text: alertMsg });
        events.push({ stream: 'attack', action: 'c2_beacon', target: this.c2Full, detail: alertMsg });
      }
    }

    // 2. Respawn logic: If beacon process is dead, but persistence still exists
    if (!hasBeaconProc && (this.taskExists || this.registryExists)) {
      if (this.respawnTimer === null) {
        this.respawnTimer = elapsedSeconds + 18; // Respawns after 18 seconds
      } else if (elapsedSeconds >= this.respawnTimer) {
        this.respawnTimer = null;
        // Re-inject payload process
        this.payloadPid = seededInt(8000, 8999, this.rng);
        this.processes.push({
          pid: this.payloadPid,
          name: this.payloadName,
          user: 'LOCAL SERVICE',
          parent: hasDropper ? this.dropperPid : 720,
          cpu: 3.2,
          path: this.payloadPath
        });

        // Reopen connection if not firewall blocked
        if (!this.c2Blocked) {
          this.connections.unshift({
            proto: 'TCP',
            local: `${this.localIp}:50221`,
            remote: this.c2Full,
            state: 'ESTABLISHED',
            process: `${this.payloadName}:${this.payloadPid}`,
            bytes: this.exfiltratedBytes
          });
        }

        const timeStr = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(elapsedSeconds % 60).padStart(2, '0')}`;
        const alertMsg = `[ALERT] Persistence mechanism triggered: ${this.payloadName} (PID ${this.payloadPid}) respawned from task scheduler!`;
        this.alerts.unshift({ id: Date.now(), time: timeStr, type: 'warn', text: alertMsg });
        events.push({ stream: 'attack', action: 'persistence_respawn', target: this.payloadName, detail: alertMsg });
      }
    }

    return events;
  }

  // --- Defensive Actions ---

  killProcess(pid) {
    const numPid = parseInt(pid, 10);
    const target = this.processes.find(p => p.pid === numPid);
    if (!target) {
      return { success: false, error: `No process found with PID ${pid}` };
    }

    // Check critical system process
    if (this.criticalPids.has(numPid)) {
      this.mistakesCount += 1;
      const alert = `[CRITICAL WARNING] Terminated system-essential process "${target.name}". System stability degraded! (-100 pts)`;
      this.mistakeAlerts.push(alert);
      return {
        success: false,
        mistake: true,
        error: `SYSTEM DISRUPTION: ${target.name} is a protected OS component. Process termination denied.`
      };
    }

    // Terminate process
    this.processes = this.processes.filter(p => p.pid !== numPid);
    // Remove its connections
    this.connections = this.connections.filter(c => !c.process.includes(`:${numPid}`));

    return {
      success: true,
      message: `Process ${target.name} [PID ${numPid}] terminated.`
    };
  }

  quarantineFile(filePath) {
    const clean = String(filePath).replace(/\\/g, '/').toLowerCase();
    const foundKey = Object.keys(this.files).find(k => {
      const normK = k.replace(/\\/g, '/').toLowerCase();
      return normK === clean || normK.endsWith('/' + clean) || normK.includes(clean);
    });
    if (!foundKey) {
      return { success: false, error: `File not found: ${filePath}` };
    }

    this.files[foundKey].quarantined = true;
    return {
      success: true,
      hash: this.files[foundKey].hash,
      message: `File ${foundKey} moved to secure quarantine vault.`
    };
  }

  deleteTask(taskName) {
    const idx = this.tasks.findIndex(t => t.name.toLowerCase() === taskName.toLowerCase());
    if (idx === -1) {
      return { success: false, error: `Scheduled task "${taskName}" not found.` };
    }
    const removed = this.tasks.splice(idx, 1)[0];
    if (removed.name === this.taskName) {
      this.taskExists = false;
    }
    return { success: true, message: `Scheduled task "${taskName}" successfully deleted.` };
  }

  deleteRegistryValue(keyPath, valueName) {
    const idx = this.startup.findIndex(
      s => s.location.toLowerCase() === keyPath.toLowerCase() && s.name.toLowerCase() === valueName.toLowerCase()
    );
    if (idx === -1) {
      return { success: false, error: `Registry value "${valueName}" in key "${keyPath}" not found.` };
    }
    const removed = this.startup.splice(idx, 1)[0];
    if (removed.name === this.registryValue) {
      this.registryExists = false;
    }
    return { success: true, message: `Registry entry "${valueName}" removed from "${keyPath}".` };
  }

  addFirewallDeny(remoteIp, remotePort) {
    const portNum = parseInt(remotePort, 10);
    this.firewallRules.push({
      id: this.firewallRules.length + 1,
      action: 'DENY',
      dir: 'OUT',
      ip: remoteIp,
      port: portNum || '*',
      proto: 'TCP',
      note: 'Operator Quarantine ACL'
    });

    // Check if C2 is blocked
    const matchesIp = remoteIp === this.c2Ip || remoteIp === '*';
    const matchesPort = !portNum || portNum === this.c2Port || remotePort === '*';

    if (matchesIp && matchesPort) {
      this.c2Blocked = true;
      // Sever C2 connection
      this.connections = this.connections.filter(c => c.remote !== this.c2Full);
      return {
        success: true,
        contained: true,
        message: `Firewall ACL enforced: DENY OUT -> ${remoteIp}:${remotePort}. Outbound beaconing severed.`
      };
    }

    return {
      success: true,
      contained: false,
      message: `Firewall rule appended: DENY OUT -> ${remoteIp}:${remotePort}.`
    };
  }

  flagEvidence(item) {
    const str = String(item).trim();
    this.evidenceFlags.add(str);
    return { success: true, count: this.evidenceFlags.size };
  }
}
