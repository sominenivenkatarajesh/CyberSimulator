ATTACK_MODULES = [
    {
        'id': 'atk-1', 'order': 1, 'path': 'attack',
        'title': '1. Ransomware Fundamentals',
        'summary': 'Extortion economics, encryption vs. locking, and why backups decide outcomes.',
        'lesson': 'Ransomware is financially motivated malware that denies access to systems or data until a ransom is paid. Modern crews operate like businesses (Ransomware-as-a-Service) and pair encryption with data theft.',
        'quiz': [
            {'q': 'What is the primary goal of modern ransomware?', 'options': ['Hardware destruction', 'Financial extortion via data denial/theft', 'CPU overclocking', 'Router firmware updates'], 'answer': 1},
            {'q': 'What defeats the encryption extortion model without paying?', 'options': ['Disabling monitors', 'Offline immutable backups', 'Renaming extensions', 'Rebooting'], 'answer': 1},
            {'q': 'In RaaS (Ransomware-as-a-Service), who conducts the intrusion?', 'options': ['Affiliates', 'ISPs', 'Certificate authorities', 'BIOS vendors'], 'answer': 0},
            {'q': 'Why do espionage groups avoid ransomware?', 'options': ['It is too cheap', 'Encrypting files immediately alerts defenders', 'It requires USBs', 'It only runs on printers'], 'answer': 1},
            {'q': 'Which recovery step should happen BEFORE reconnecting an infected host?', 'options': ['Pay ransom', 'Containment & isolation', 'Delete logs', 'Disable firewall'], 'answer': 1}
        ],
        'practical': {'prompt': 'Name one reason paying a ransom is risky even if you receive a decryptor.', 'keywords': ['guarantee', 'again', 'data', 'leak', 'fund', 'corrupt', 'broken']}
    },
    {
        'id': 'atk-2', 'order': 2, 'path': 'attack',
        'title': '2. Attack Types & Extortion Models',
        'summary': 'Crypto-ransomware, screen lockers, double extortion, and wiper-disguised strains.',
        'lesson': 'Crypto-ransomware scrambles files with symmetric+asymmetric keys. Double extortion steals sensitive files BEFORE encrypting so victims face public leak threats even if they have backups.',
        'quiz': [
            {'q': 'What defines "Double Extortion"?', 'options': ['Encrypting twice', 'Stealing data AND encrypting it', 'Attacking two companies', 'Using two passwords'], 'answer': 1},
            {'q': 'Which malware pretends to be ransomware to destroy data permanently?', 'options': ['Wiper (e.g. NotPetya)', 'Adware', 'Keylogger', 'Cookie'], 'answer': 0},
            {'q': 'Why do crypto strains use AES + RSA together?', 'options': ['AES is fast for files; RSA protects the AES key', 'RSA is faster for gigabytes', 'AES is public', 'To avoid TCP'], 'answer': 0},
            {'q': 'A screen locker primarily blocks:', 'options': ['DNS only', 'UI/OS access without encrypting all user files', 'GPU fans', 'NTP sync'], 'answer': 1},
            {'q': 'Triple extortion adds:', 'options': ['DDoS or harassing customers/partners', 'Free tech support', 'Hardware replacement', 'Patching'], 'answer': 0}
        ],
        'practical': {'prompt': 'Why do offline backups alone not stop the leak risk in double extortion?', 'keywords': ['stolen', 'exfiltrat', 'leak', 'copy', 'theft', 'already']}
    },
    {
        'id': 'atk-3', 'order': 3, 'path': 'attack',
        'title': '3. Initial Access Vectors',
        'summary': 'How operators enter: phishing macros, exposed RDP, and unpatched internet services.',
        'lesson': 'Most ransomware incidents begin with a simple human or configuration weakness: a malicious email attachment, brute-forced RDP on port 3389, or an unpatched perimeter vulnerability.',
        'quiz': [
            {'q': 'Which port is associated with exposed Windows RDP?', 'options': ['22', '80', '3389', '53'], 'answer': 2},
            {'q': 'Phishing attachments rely on:', 'options': ['User interaction / social engineering', 'Zero-click SMB', 'Hardware faults', 'ARP poisoning'], 'answer': 0},
            {'q': 'An unpatched SMBv1 service allows:', 'options': ['Zero-click remote exploitation', 'Faster Wi-Fi', 'Auto backups', 'MFA enforcement'], 'answer': 0},
            {'q': 'Which MITRE ATT&CK tactic covers Initial Access?', 'options': ['TA0001', 'TA0040', 'TA0010', 'TA0007'], 'answer': 0},
            {'q': 'What stops exposed RDP brute-force immediately?', 'options': ['VPN + MFA + closing 3389 to internet', 'Renaming Administrator', 'Disabling TLS', 'Using HTTP'], 'answer': 0}
        ],
        'practical': {'prompt': 'What control prevents an internet-exposed RDP brute-force entry?', 'keywords': ['vpn', 'mfa', 'firewall', '3389', 'close', 'lockout', 'disable']}
    },
    {
        'id': 'atk-4', 'order': 4, 'path': 'attack',
        'title': '4. Execution & Defense Evasion',
        'summary': 'Macros, encoded PowerShell, and Living-off-the-Land binaries (LOLBins).',
        'lesson': 'Once inside, attackers avoid dropping obvious unknown executables by chaining Office macros into PowerShell or built-in signed OS utilities (LOLBins) to blend with normal admin activity.',
        'quiz': [
            {'q': 'What is a LOLBin?', 'options': ['A built-in signed OS binary abused by attackers', 'A Linux kernel bug', 'A firewall rule', 'A backup tape'], 'answer': 0},
            {'q': 'Why do attackers encode PowerShell commands?', 'options': ['To evade simple string/signature detection', 'To compress JPEGs', 'To speed up DNS', 'To fix syntax'], 'answer': 0},
            {'q': 'Unexpected parent-child process trees (e.g. winword.exe -> powershell.exe) indicate:', 'options': ['Normal printing', 'Likely macro/script execution', 'Healthy patching', 'Disk defrag'], 'answer': 1},
            {'q': 'Which defense blocks untrusted Office macros?', 'options': ['Mark-of-the-Web macro blocking', 'Opening port 445', 'Disabling AV', 'Using SMBv1'], 'answer': 0},
            {'q': 'PowerShell Script Block Logging helps defenders:', 'options': ['See decoded commands actually executed', 'Encrypt files', 'Delete shadows', 'Bypass MFA'], 'answer': 0}
        ],
        'practical': {'prompt': 'Give an example of a suspicious parent-child process pair.', 'keywords': ['word', 'excel', 'outlook', 'powershell', 'cmd', 'winword', 'pdf']}
    },
    {
        'id': 'atk-5', 'order': 5, 'path': 'attack',
        'title': '5. Reconnaissance & Lateral Movement',
        'summary': 'Active Directory discovery, SMB share mapping, and spreading to FILES & BACKUP.',
        'lesson': 'Before triggering encryption, operators map the domain, locate file servers and backup repositories, and move laterally using SMB, PsExec, or writable network shares.',
        'quiz': [
            {'q': 'Why do attackers scan for BACKUP-01 before encrypting?', 'options': ['To disable/encrypt backups so victims cannot recover', 'To verify backup health', 'To install patches', 'To save bandwidth'], 'answer': 0},
            {'q': 'Which protocol/port is used for Windows SMB lateral movement?', 'options': ['TCP 445', 'UDP 53', 'TCP 25', 'TCP 110'], 'answer': 0},
            {'q': 'Network segmentation slows lateral movement by:', 'options': ['Blocking direct workstation-to-backup/server paths', 'Increasing CPU', 'Disabling DNS', 'Encrypting RAM'], 'answer': 0},
            {'q': 'Writable public shares allow malware to:', 'options': ['Copy payloads for other hosts to execute', 'Patch the OS', 'Rotate keys', 'Verify hashes'], 'answer': 0},
            {'q': 'Service account credential reuse is mitigated by:', 'options': ['Least privilege & tiered admin separation', 'Sharing one password', 'Disabling logs', 'Open shares'], 'answer': 0}
        ],
        'practical': {'prompt': 'Why should workstations never have direct admin/SMB access to the backup server?', 'keywords': ['lateral', 'spread', 'isolat', 'segment', 'encrypt', 'protect', 'backup']}
    },
    {
        'id': 'atk-6', 'order': 6, 'path': 'attack',
        'title': '6. Encryption & Shadow Copy Tampering',
        'summary': 'Hybrid cryptography, fast header encryption, and pre-encryption VSS deletion.',
        'lesson': 'Ransomware maximizes speed by encrypting files with a fast symmetric key (AES-256) and protecting that key with the attacker’s RSA public key. Deleting Volume Shadow Copies (vssadmin) blocks local rollback.',
        'quiz': [
            {'q': 'Why does ransomware delete Volume Shadow Copies?', 'options': ['To prevent free point-in-time file restoration', 'To free RAM', 'To speed up Wi-Fi', 'To update Windows'], 'answer': 0},
            {'q': 'Why is RSA alone not used to encrypt millions of files?', 'options': ['Asymmetric crypto is far slower than symmetric AES', 'RSA cannot encrypt text', 'AES is insecure', 'RSA requires DNS'], 'answer': 0},
            {'q': 'What does fast header encryption do?', 'options': ['Scrambles just the start of files for maximum speed', 'Deletes the BIOS', 'Patches SMB', 'Restores backups'], 'answer': 0},
            {'q': 'Which command is commonly monitored for VSS deletion?', 'options': ['vssadmin delete shadows', 'ipconfig /all', 'ping 127.0.0.1', 'whoami'], 'answer': 0},
            {'q': 'Canary files detect encryption by:', 'options': ['Alerting the moment decoy files are renamed/modified', 'Blocking HTTP', 'Hashing passwords', 'Scanning USBs'], 'answer': 0}
        ],
        'practical': {'prompt': 'What Windows feature do attackers commonly delete right before mass encryption?', 'keywords': ['shadow', 'vss', 'snapshot', 'restore', 'backup']}
    },
    {
        'id': 'atk-7', 'order': 7, 'path': 'attack',
        'title': '7. Attack Simulation (Kill-Chain Builder)',
        'summary': 'Select and order 8 pre-built technique cards and watch the attack unfold on the virtual network.',
        'lesson': 'Use the visual Kill-Chain Builder to assemble an 8-stage ransomware sequence from pre-built technique cards, launch it against a fresh copy of the Apex Logistics network, and observe the live Attack Monitor.',
        'isBuilder': True,
        'quiz': [],
        'practical': None
    },
    {
        'id': 'atk-8', 'order': 8, 'path': 'attack',
        'title': '8. Impact Analysis',
        'summary': 'Blast radius, operational downtime, data exposure, and pattern attribution.',
        'lesson': 'Evaluating an attack requires measuring blast radius (infected workstations vs. critical FILES/BACKUP servers), downtime hours, data exfiltrated, and which historical campaign pattern the kill-chain matches.',
        'quiz': [
            {'q': 'Which host compromise causes the highest recovery downtime?', 'options': ['A single guest laptop', 'Both FILES-01 and BACKUP-01', 'A printer', 'A test VM'], 'answer': 1},
            {'q': 'If exfiltration occurred before encryption, what additional impact applies?', 'options': ['Regulatory breach notification & extortion leak risk', 'Faster reboot', 'Lower CPU', 'No impact'], 'answer': 0},
            {'q': 'Which combination matches a WannaCry-style pattern?', 'options': ['SMBv1 exploit + worm self-propagation + no exfil', 'Phishing + DNS tunnel', 'USB + screen lock', 'Insider + DLP'], 'answer': 0},
            {'q': 'Why is MTTR (Mean Time to Recover) measured in hours/days?', 'options': ['Rebuilding servers and restoring terabytes takes time', 'CPUs run slower', 'DNS caches expire', 'Keyboards lock'], 'answer': 0},
            {'q': 'What reduces blast radius most effectively?', 'options': ['Network segmentation & immutable offline backups', 'Longer passwords only', 'Turning off logs', 'Paying quickly'], 'answer': 0}
        ],
        'practical': {'prompt': 'What makes an attack have a "critical" blast radius vs. "contained"?', 'keywords': ['backup', 'files', 'server', 'spread', 'isolat', 'lateral']}
    },
    {
        'id': 'atk-9', 'order': 9, 'path': 'attack',
        'title': '9. Real-World Case Studies',
        'summary': 'WannaCry (2017), NotPetya (2017), and Colonial Pipeline (2021).',
        'lesson': 'WannaCry exploited unpatched SMBv1 (EternalBlue) across flat networks. Colonial Pipeline began with a single compromised legacy VPN password lacking MFA — proving basic hygiene prevents catastrophic outages.',
        'quiz': [
            {'q': 'WannaCry spread rapidly in 2017 by exploiting:', 'options': ['SMBv1 EternalBlue (MS17-010)', 'Log4j', 'Heartbleed', 'Bluetooth'], 'answer': 0},
            {'q': 'Colonial Pipeline (2021) initial access came from:', 'options': ['A compromised VPN account without MFA', 'A malicious USB', 'SMBv1', 'BGP hijacking'], 'answer': 0},
            {'q': 'NotPetya was technically a:', 'options': ['Destructive wiper disguised as ransomware', 'Helpful patch', 'Browser extension', 'Hardware firewall'], 'answer': 0},
            {'q': 'Why did WannaCry stop spreading?', 'options': ['A researcher registered its kill-switch domain', 'Everyone paid', 'TCP was turned off', 'Microsoft deleted SMB'], 'answer': 0},
            {'q': 'Main lesson from Colonial Pipeline:', 'options': ['Enforce MFA on all remote access & retire legacy accounts', 'Never use VPNs', 'Disable logging', 'Pay immediately'], 'answer': 0}
        ],
        'practical': {'prompt': 'What single control would have blocked the Colonial Pipeline initial access?', 'keywords': ['mfa', 'multi-factor', '2fa', 'legacy', 'vpn', 'disable']}
    },
    {
        'id': 'atk-10', 'order': 10, 'path': 'attack',
        'title': '10. Attack Assessment',
        'summary': 'Identify kill-chain stages from forensic log excerpts and analyze defensive choke points.',
        'lesson': 'Final Attack-Path Assessment: read realistic telemetry log excerpts, map each event to its MITRE kill-chain stage, and explain what defensive control would have broken the chain at each stage.',
        'isAssessment': True,
        'quiz': [
            {'q': 'Log: "winword.exe spawned powershell.exe -enc JAB..." — which stage is this?', 'options': ['Execution', 'Ransom Note', 'Exfiltration', 'Impact'], 'answer': 0},
            {'q': 'Log: "TCP 445 SYN burst from 10.0.4.41 to 10.0.4.20" — which stage?', 'options': ['Initial Access', 'Lateral Movement', 'Ransom Note', 'Privilege Escalation'], 'answer': 1},
            {'q': 'Log: "vssadmin.exe delete shadows /all /quiet" — which stage?', 'options': ['Discovery', 'Encryption / Impact Prep', 'Initial Access', 'Exfiltration'], 'answer': 1},
            {'q': 'Log: "HTTPS POST 48MB to 198.51.100.44:8443" — which stage?', 'options': ['Exfiltration', 'Execution', 'Privilege Escalation', 'Discovery'], 'answer': 0},
            {'q': 'Log: "README_DECRYPT.txt written to 1,420 files" — which stage?', 'options': ['Discovery', 'Ransom Note / Impact', 'Initial Access', 'Persistence'], 'answer': 1}
        ],
        'practical': {'prompt': 'Reflection: Describe one control that could have stopped the kill-chain at Initial Access, Lateral Movement, and Encryption.', 'keywords': ['mfa', 'patch', 'macro', 'segment', '445', 'firewall', 'backup', 'whitelist', 'canary']}
    }
]

DEFENSE_MODULES = [
    {'id': 'def-1', 'order': 1, 'path': 'defense', 'title': '1. Threat Identification', 'summary': 'Distinguishing ransomware indicators from benign high-I/O tasks.'},
    {'id': 'def-2', 'order': 2, 'path': 'defense', 'title': '2. Detection Engineering', 'summary': 'Canary files, behavioral rules, and rapid file-rename alerts.'},
    {'id': 'def-3', 'order': 3, 'path': 'defense', 'title': '3. Log Analysis', 'summary': 'Correlating process creation, SMB connections, and VSS events.'},
    {'id': 'def-4', 'order': 4, 'path': 'defense', 'title': '4. Threat Investigation', 'summary': 'Tracing patient zero, C2 IPs, and parent-child process chains.'},
    {'id': 'def-5', 'order': 5, 'path': 'defense', 'title': '5. Incident Response Lifecycle', 'summary': 'PICERL: Prepare, Identify, Contain, Eradicate, Recover, Lessons Learned.'},
    {'id': 'def-6', 'order': 6, 'path': 'defense', 'title': '6. Threat Containment', 'summary': 'Host isolation, firewall blocks, and stopping encryptor processes.'},
    {'id': 'def-7', 'order': 7, 'path': 'defense', 'title': '7. System Protection', 'summary': 'Hardening SMB, protecting VSS, and application whitelisting.'},
    {'id': 'def-8', 'order': 8, 'path': 'defense', 'title': '8. Recovery & Restoration', 'summary': 'Validating clean backup snapshots and staged host restoration.'},
    {'id': 'def-9', 'order': 9, 'path': 'defense', 'title': '9. Enterprise Prevention', 'summary': 'Zero-trust segmentation, immutable 3-2-1 backups, and phishing drills.'},
    {'id': 'def-10', 'order': 10, 'path': 'defense', 'title': '10. Defense Assessment', 'summary': 'Final blue-team triage & recovery decision assessment.'}
]

for dm in DEFENSE_MODULES:
    dm['lesson'] = f"{dm['summary']} In the Apex Logistics environment, blue-team responders inspect host telemetry (`hosts`, `ps`, `netstat`), isolate compromised endpoints before `BACKUP-01` is reached, terminate malicious processes (`kill`), block C2 egress (`block`), and restore clean snapshots (`restore`)."
    dm['quiz'] = [
        {'q': f"[{dm['title']}] What is the FIRST priority when active encryption is detected on WS-FIN-01?", 'options': ['Isolate the infected host from the network', 'Reboot the server', 'Delete backups', 'Format the router'], 'answer': 0},
        {'q': f"[{dm['title']}] Why must BACKUP-01 remain unencrypted?", 'options': ['It is required to restore affected hosts cleanly', 'It hosts the login page', 'It runs DNS', 'It slows CPU'], 'answer': 0},
        {'q': f"[{dm['title']}] Which command reveals outbound C2 connections?", 'options': ['netstat', 'mkdir', 'echo', 'date'], 'answer': 0},
        {'q': f"[{dm['title']}] Which command stops the malicious encryptor process?", 'options': ['kill <pid>', 'ping', 'cd', 'ls'], 'answer': 0},
        {'q': f"[{dm['title']}] After containment and eradication, what proves recovery?", 'options': ['Restoring from clean backup and verifying host health', 'Paying ransom', 'Turning off alerts', 'Leaving hosts isolated forever'], 'answer': 0}
    ]
    dm['practical'] = {'prompt': f'Summarize the key blue-team action for {dm["title"]}.', 'keywords': ['isolate', 'kill', 'block', 'backup', 'restore', 'contain', 'monitor', 'patch', 'segment']}
