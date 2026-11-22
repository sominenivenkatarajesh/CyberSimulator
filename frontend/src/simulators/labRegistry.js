import { Bug, Shield, AlertTriangle, Wifi, Terminal, Zap } from 'lucide-react';

export const LAB_REGISTRY = {
  'trojan': {
    id: 'trojan',
    title: 'Trojan Ingress & C2 Beaconing',
    subtitle: 'Process Injection, Scheduled Tasks & Covert Network Exfiltration',
    icon: Bug,
    color: 'text-amber-400',
    borderColor: 'border-amber-400/40',
    bgGlow: 'shadow-[0_0_25px_rgba(251,191,36,0.2)]',
    timeLimit: { easy: 360, medium: 300, hard: 240 },
    story: 'A user downloaded what appeared to be a genuine PDF compression utility ("CompressPro_v2.1.exe"). Endpoint detection telemetry reported anomalous outbound TCP handshakes to an unauthorized external IP.',
    objectives: [
      { id: 't1', text: 'Locate beaconing network connection and identify foreign C2 address' },
      { id: 't2', text: 'Terminate malicious disguised process and associated injection threads' },
      { id: 't3', text: 'Quarantine executable payload and remove scheduled persistence task' },
      { id: 't4', text: 'Revoke firewall tunnel authorization and verify host isolation' }
    ],
    tools: [
      { name: 'System Monitor', desc: 'Process tree, CPU/memory telemetry, thread hierarchy' },
      { name: 'Scheduled Tasks Manager', desc: 'Task scheduler, startup persistence entries' },
      { name: 'Network Connections', desc: 'Active sockets, port telemetry, C2 beacon intervals' },
      { name: 'File Explorer', desc: 'Quarantine quarantine zone, file hashes, hash verification' }
    ],
    damageLabel: 'Data Exfiltration',
    realWorldContext: 'Real-world trojans such as Emotet or Qakbot leverage legitimate-looking utilities to establish persistent Command-and-Control (C2) beacons over HTTPS or custom TCP channels before staging secondary ransomware.',
    preventionTips: [
      'Enforce Application Whitelisting (AppLocker / WDAC) on end-user endpoints.',
      'Block outbound connections on non-standard ports at perimeter firewalls.',
      'Regularly audit scheduled tasks and auto-run registry run keys.'
    ]
  },

  'ransomware': {
    id: 'ransomware',
    title: 'Ransomware Canary & VSS Protection',
    subtitle: 'High-Velocity Encryption Defense & Shadow Copy Preservation',
    icon: Shield,
    color: 'text-red-400',
    borderColor: 'border-red-500/40',
    bgGlow: 'shadow-[0_0_25px_rgba(255,46,99,0.2)]',
    timeLimit: { easy: 480, medium: 420, hard: 300 },
    story: 'An unverified process on the corporate file server has begun recursively renaming and encrypting shared directory files with high entropy. Decoy canary traps have been triggered.',
    objectives: [
      { id: 'r1', text: 'Identify canary file alerts and pinpoint source host IP' },
      { id: 'r2', text: 'Isolate compromised SMB network share to halt propagation' },
      { id: 'r3', text: 'Kill ransomware locker process and preserve Volume Shadow Copies' },
      { id: 'r4', text: 'Restore clean shadow snapshot backups before threshold breach' }
    ],
    tools: [
      { name: 'File Explorer & Canaries', desc: 'Canary traps, encrypted file telemetry, entropy scanner' },
      { name: 'Live File Change Monitor', desc: 'Real-time rename and IOPS activity rate graph' },
      { name: 'Shadow Copy (VSS) Manager', desc: 'Snapshot health, volume lock state, point-in-time recovery' },
      { name: 'SMB Share Manager', desc: 'Client session kill, share isolation, access control' }
    ],
    damageLabel: 'Volume Encryption',
    realWorldContext: 'Modern ransomware families like LockBit and BlackCat target Volume Shadow Copies (vssadmin delete shadows) and SMB network shares first to prevent offline restore.',
    preventionTips: [
      'Deploy canary file traps in shared directories to detect early bulk rename patterns.',
      'Protect VSS administration commands with strict privilege-access controls.',
      'Maintain immutable, air-gapped 3-2-1 backup copies off-site.'
    ]
  },

  'phishing': {
    id: 'phishing',
    title: 'Credential Harvesting & Social Engineering',
    subtitle: 'Email Header Analysis, Domain Spoofing & Session Revocation',
    icon: AlertTriangle,
    color: 'text-[#00F0FF]',
    borderColor: 'border-[#00F0FF]/40',
    bgGlow: 'shadow-[0_0_25px_rgba(0,240,255,0.2)]',
    timeLimit: { easy: 300, medium: 240, hard: 180 },
    story: 'Multiple executive staff received high-urgency notifications claiming immediate SSO verification is required. One user appears to have entered credentials on a typo-squatted portal.',
    objectives: [
      { id: 'p1', text: 'Inspect spoofed SMTP sender relays, SPF/DKIM flags, and reverse DNS' },
      { id: 'p2', text: 'Hover and inspect deceptive payload hyperlink without detonating' },
      { id: 'p3', text: 'Quarantine malicious email and purge from organization inboxes' },
      { id: 'p4', text: 'Identify affected user, trigger password reset, and revoke active sessions' }
    ],
    tools: [
      { name: 'Corporate Email Client', desc: 'Inbox viewer, message body, raw header viewer, link inspector' },
      { name: 'DNS & Sender Lookup', desc: 'SPF / DKIM / DMARC verification, WHOIS domain age lookup' },
      { name: 'Login Telemetry Viewer', desc: 'User authentication logs, geo-IP anomalies, session IDs' },
      { name: 'Account Admin Console', desc: 'Session termination, MFA reset, emergency credential rotation' }
    ],
    damageLabel: 'Compromised Accounts',
    realWorldContext: 'Adversary-in-the-Middle (AiTM) phishing proxies intercept session tokens to bypass conventional SMS or App-based multi-factor authentication.',
    preventionTips: [
      'Implement FIDO2 / WebAuthn phishing-resistant hardware security keys.',
      'Enforce strict DMARC p=reject policies on all corporate domains.',
      'Provide regular simulated phishing training with immediate reporting workflows.'
    ]
  },

  'worm': {
    id: 'worm',
    title: 'SMB Lateral Spread & Network Worm',
    subtitle: 'Automated Port 445 Exploit Containment & Subnet Microsegmentation',
    icon: Wifi,
    color: 'text-purple-400',
    borderColor: 'border-purple-400/40',
    bgGlow: 'shadow-[0_0_25px_rgba(192,132,252,0.2)]',
    timeLimit: { easy: 480, medium: 400, hard: 300 },
    story: 'A self-replicating worm exploiting legacy SMBv1 protocols has penetrated an unpatched host in Subnet-A and is rapidly probing adjacent hosts across the corporate LAN.',
    objectives: [
      { id: 'w1', text: 'Analyze network topology map and monitor infected host beacon hops' },
      { id: 'w2', text: 'Enforce firewall boundary rule blocking port 445 between subnets' },
      { id: 'w3', text: 'Deploy security patch update to vulnerable uninfected machines' },
      { id: 'w4', text: 'Isolate and clean infected nodes to achieve 100% network containment' }
    ],
    tools: [
      { name: 'Network Topology Map', desc: '8 hosts across 2 subnets, live infection propagation pulses' },
      { name: 'Vulnerability Scanner', desc: 'Port 445 SMB vulnerability checks, patch version verification' },
      { name: 'Firewall Rule Editor', desc: 'Subnet ACLs, port blocking rules, interface filtering' },
      { name: 'Host Isolation Panel', desc: 'VLAN quarantine, remediation scripts, reboot dispatch' }
    ],
    damageLabel: 'Infected Host Ratio',
    realWorldContext: 'Network worms like WannaCry and NotPetya leveraged the EternalBlue SMB exploit to compromise thousands of workstations in under an hour without user interaction.',
    preventionTips: [
      'Disable SMBv1 globally across all domain endpoints and file servers.',
      'Isolate user subnets and segment server networks with Zero Trust network access.',
      'Automate critical security patch deployment within 48 hours of release.'
    ]
  },

  'botnet': {
    id: 'botnet',
    title: 'Botnet Swarm Command & Control',
    subtitle: 'Fleet Egress Analysis, Fast-Flux Sinkholing & Swarm Dismantling',
    icon: Terminal,
    color: 'text-emerald-400',
    borderColor: 'border-emerald-400/40',
    bgGlow: 'shadow-[0_0_25px_rgba(0,255,156,0.2)]',
    timeLimit: { easy: 450, medium: 360, hard: 280 },
    story: 'A cluster of fleet endpoints has begun transmitting synchronized periodic heartbeats to an adversary fast-flux DNS controller, preparing to launch a coordinated distributed denial-of-service attack.',
    objectives: [
      { id: 'b1', text: 'Identify recurring heartbeat telemetry in outbound connections graph' },
      { id: 'b2', text: 'Sinkhole adversary C2 domains to neutralize remote command dispatch' },
      { id: 'b3', text: 'Block outbound egress ports utilized by botnet communications' },
      { id: 'b4', text: 'Terminate bot agent processes across all 12 fleet machines' }
    ],
    tools: [
      { name: 'Fleet Console', desc: '12-node host status matrix, CPU/Network telemetry' },
      { name: 'Outbound Traffic Graph', desc: 'Egress spikes, periodic heartbeat intervals, DNS queries' },
      { name: 'DNS Sinkhole Manager', desc: 'Domain hijacking, redirect to null-route loopback' },
      { name: 'Firewall Egress Editor', desc: 'Outbound port blocking, threat intelligence feed sync' }
    ],
    damageLabel: 'Swarm Readiness',
    realWorldContext: 'Botnets like Mirai and Mozi enslave internet-connected devices via weak credentials or unpatched vulnerabilities to perform massive volumetric DDoS campaigns.',
    preventionTips: [
      'Enforce DNS-over-HTTPS or internal DNS firewalls with threat intelligence feeds.',
      'Restrict server egress to whitelisted destination ports and IPs only.',
      'Deploy behavioral process monitoring to identify unauthorized child daemons.'
    ]
  },

  'incident-response': {
    id: 'incident-response',
    title: 'Enterprise Incident Command (Full IR Lifecycle)',
    subtitle: 'Identify, Contain, Eradicate, Recover & Post-Incident Review',
    icon: Zap,
    color: 'text-[#00FFA3]',
    borderColor: 'border-[#00FFA3]/40',
    bgGlow: 'shadow-[0_0_25px_rgba(0,255,163,0.2)]',
    timeLimit: { easy: 600, medium: 500, hard: 400 },
    story: 'The SOC SIEM raised multiple high-severity correlation alerts indicating an advanced persistent threat (APT) actor has established foothold, dumped memory credentials, and staged data staging.',
    objectives: [
      { id: 'ir1', text: 'Stage 1 (Identify): Triage alert queue and establish incident severity' },
      { id: 'ir2', text: 'Stage 2 (Contain): Isolate affected hosts and sever adversary pivot routes' },
      { id: 'ir3', text: 'Stage 3 (Eradicate): Purge persistence keys and revoke compromised tokens' },
      { id: 'ir4', text: 'Stage 4 & 5 (Recover & Review): Restore verified services and complete root cause report' }
    ],
    tools: [
      { name: 'SOC Alert Queue', desc: 'Correlated SIEM alerts, MITRE ATT&CK tactics, priority filters' },
      { name: 'Host Inventory & Telemetry', desc: 'Endpoint inspection, memory artifacts, event log queries' },
      { name: 'Incident Timeline Builder', desc: 'Chronological attacker pivot sequence reconstruction' },
      { name: 'Post-Incident Report Form', desc: 'Root cause analysis, business impact assessment, remediation actions' }
    ],
    damageLabel: 'Breach Severity',
    realWorldContext: 'Industry frameworks such as NIST SP 800-61 and SANS require a structured, phased response to manage critical enterprise breaches without destroying forensics.',
    preventionTips: [
      'Maintain an updated, tested incident response playbook with predefined roles.',
      'Implement centralized immutable log ingestion with automated alert escalation.',
      'Conduct regular purple team tabletop exercises simulating multi-stage APT attacks.'
    ]
  }
};
