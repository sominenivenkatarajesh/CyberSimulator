from database.connection import get_db, get_in_memory_store
from database.seed.academy_modules import ATTACK_MODULES, DEFENSE_MODULES

ACADEMY_METADATA = {
    'ransomware': {
        'academyId': 'ransomware',
        'title': 'Ransomware Academy',
        'subtitle': 'Unified Red-Team & Blue-Team Ransomware Training on One Shared Virtual Victim',
        'levels': [
            {
                'id': 'beginner',
                'title': 'Beginner',
                'outcome': 'Understand a basic ransomware attack and perform a simple defense and recovery exercise.'
            },
            {
                'id': 'intermediate',
                'title': 'Intermediate',
                'outcome': 'Investigate a simulated ransomware incident and apply appropriate defensive controls.'
            },
            {
                'id': 'advanced',
                'title': 'Advanced',
                'outcome': 'Analyze complex ransomware scenarios, investigate evidence, and develop an enterprise defense and recovery strategy.'
            },
        ],
        'modes': [
            {
                'id': 'attack',
                'title': 'Attack Mode',
                'description': 'Select and sequence pre-built kill-chain technique cards to observe how ransomware compromises the virtual victim.'
            },
            {
                'id': 'defense',
                'title': 'Defense Mode',
                'description': 'Investigate telemetry, isolate infected hosts, stop malicious processes, and restore clean backups on the virtual victim.'
            },
        ],
    }
}


def _slugify(text):
    return ''.join(ch if ch.isalnum() else '-' for ch in text.lower()).strip('-')


def _make_topic(academy_id, level, mode, order, title, lesson, exercises, practical, simulator_ref=None):
    slug = _slugify(title)
    tid = f"{academy_id}-{level}-{mode}-{order}-{slug}"[:64]
    formatted_exercises = []
    for idx, q in enumerate(exercises):
        formatted_exercises.append({
            'id': f"{tid}-q{idx + 1}",
            'question': q['q'],
            'options': q['options'],
            'correctOption': q['answer'],
            'explanation': q.get('explanation', f"Correct answer: {q['options'][q['answer']]}"),
        })
    return {
        'id': tid,
        'academyId': academy_id,
        'level': level,
        'mode': mode,
        'order': order,
        'title': title,
        'summary': lesson[:140] + ('...' if len(lesson) > 140 else ''),
        'lesson': lesson,
        'exercises': formatted_exercises,
        'practical': practical,
        'simulatorRef': simulator_ref or {'mode': mode, 'preset': 'preset_wannacry' if level == 'beginner' else 'preset_double_extort'},
    }


def _build_ransomware_topics():
    atk_map = {m['id']: m for m in ATTACK_MODULES}
    def_map = {m['id']: m for m in DEFENSE_MODULES}

    # Exact 6 combinations x 8 topics = 48 topics
    specs = [
        # ---------------- BEGINNER - ATTACK ----------------
        ('beginner', 'attack', [
            ('What is ransomware?', atk_map['atk-1']['lesson'], atk_map['atk-1']['quiz'], atk_map['atk-1']['practical']),
            ('Types of ransomware', atk_map['atk-2']['lesson'], atk_map['atk-2']['quiz'], atk_map['atk-2']['practical']),
            ('How ransomware works',
             'Ransomware executes in stages: initial entry, payload execution, local file discovery, encryption of user/server shares, and dropping a ransom note demanding payment.',
             atk_map['atk-1']['quiz'][:3],
             {'prompt': 'List two stages of how ransomware operates after reaching a host.', 'keywords': ['discover', 'encrypt', 'note', 'shadow', 'execut', 'persist']}),
            ('Basic attack lifecycle',
             'A basic ransomware lifecycle moves from Initial Access -> Execution -> Discovery -> Encryption -> Impact/Ransom Note. Breaking any early stage prevents encryption.',
             atk_map['atk-3']['quiz'][:3],
             {'prompt': 'Which stage occurs right before dropping the ransom note?', 'keywords': ['encrypt', 'lock', 'impact', 'shadow']}),
            ('Phishing concepts', atk_map['atk-3']['lesson'], atk_map['atk-3']['quiz'], atk_map['atk-3']['practical']),
            ('Encryption basics', atk_map['atk-6']['lesson'], atk_map['atk-6']['quiz'], atk_map['atk-6']['practical']),
            ('Safe file-locking simulation',
             'In our closed virtual victim sandbox, file locking renames simulated documents (e.g. Q4_Ledger.xlsx -> Q4_Ledger.xlsx.locked) without touching any real host files.',
             [{'q': 'What does the safe file-locking simulation modify?', 'options': ['Simulated JavaScript/DB victim objects only', 'Your real OS files', 'Router firmware', 'BIOS'], 'answer': 0},
              {'q': 'Why are canary files useful during file locking?', 'options': ['They trigger immediate alerts when touched', 'They speed up encryption', 'They disable backups', 'They unlock RDP'], 'answer': 0}],
             {'prompt': 'Why is a sandboxed simulation safe to run?', 'keywords': ['virtual', 'sandbox', 'real', 'browser', 'object', 'affect']}),
            ('Simulated ransom note',
             'The final stage writes a simulated README_DECRYPT.txt notice instructing the victim how to pay. Defenders use ransom note filenames and hashes to identify the strain.',
             [{'q': 'What intelligence can defenders extract from a ransom note?', 'options': ['Malware family/strain and payment/leak portal indicators', 'CPU temperature', 'Monitor resolution', 'RAM speed'], 'answer': 0},
              {'q': 'Should an organization immediately pay the ransom note demand?', 'options': ['No — isolate, investigate, and recover from clean backups first', 'Yes, always', 'Delete all logs', 'Reboot domain controller'], 'answer': 0}],
             {'prompt': 'What should responders do instead of paying a ransom note?', 'keywords': ['isolat', 'contain', 'backup', 'restore', 'investigat']}),
        ]),

        # ---------------- BEGINNER - DEFENSE ----------------
        ('beginner', 'defense', [
            ('What is ransomware detection?', def_map['def-1']['lesson'], def_map['def-1']['quiz'][:3], def_map['def-1']['practical']),
            ('Recognizing suspicious activity',
             'Early indicators include sudden CPU/disk spikes, rapid file renaming, unexpected PowerShell spawns from Word/Excel, and outbound connections to unknown IPs.',
             def_map['def-2']['quiz'][:3],
             {'prompt': 'Name two suspicious behaviors that indicate possible ransomware activity.', 'keywords': ['rename', 'spike', 'powershell', 'shadow', 'outbound', 'c2', 'encrypt']}),
            ('Understanding security alerts',
             'Security alerts correlate process trees, file-modification rates, and network beacons. Triaging high-severity alerts first stops lateral spread.',
             def_map['def-3']['quiz'][:3],
             {'prompt': 'Why do analysts correlate process creation with file-rename alerts?', 'keywords': ['pid', 'process', 'identif', 'root', 'source', 'stop', 'kill']}),
            ('Antivirus fundamentals',
             'Modern antivirus combines signature matching (known hashes) with behavioral heuristics (blocking rapid encryption or shadow-copy deletion).',
             [{'q': 'Why are signatures alone insufficient against new ransomware?', 'options': ['Attackers recompile or pack binaries to change hashes', 'Signatures use too much Wi-Fi', 'Hashes never change', 'AV deletes backups'], 'answer': 0},
              {'q': 'Behavioral detection catches ransomware by:', 'options': ['Monitoring suspicious actions like mass file encryption', 'Checking wallpaper color', 'Turning off DNS', 'Opening port 445'], 'answer': 0}],
             {'prompt': 'Why do defenders need behavioral detection in addition to hash signatures?', 'keywords': ['new', 'variant', 'hash', 'behavior', 'chang', 'unknown', 'pack']}),
            ('Firewall fundamentals',
             'Host and perimeter firewalls block unauthorized inbound ports (like exposed RDP 3389 and SMB 445) and restrict outbound C2 egress.',
             [{'q': 'Which inbound port should never be exposed directly to the internet?', 'options': ['RDP 3389 / SMB 445', 'HTTPS 443 for public web', 'None', 'All ports open'], 'answer': 0}],
             {'prompt': 'How does blocking outbound C2 traffic help contain an infection?', 'keywords': ['c2', 'exfiltrat', 'command', 'control', 'key', 'communicat', 'stop']}),
            ('Backup fundamentals',
             'The 3-2-1 backup rule (3 copies, 2 media types, 1 offsite/immutable) ensures attackers cannot encrypt or delete recovery snapshots.',
             def_map['def-8']['quiz'][:3],
             {'prompt': 'What makes an immutable or offline backup effective against ransomware?', 'keywords': ['delete', 'encrypt', 'modify', 'air-gap', 'offline', 'immutable', 'cannot']}),
            ('Basic incident containment', def_map['def-6']['lesson'], def_map['def-6']['quiz'], def_map['def-6']['practical']),
            ('Virtual file recovery',
             'After isolating the infected host and terminating the encryptor process, verify host cleanliness and restore encrypted files from the clean BACKUP-01 snapshot.',
             def_map['def-8']['quiz'],
             {'prompt': 'What must happen BEFORE restoring clean files to an infected workstation?', 'keywords': ['isolat', 'kill', 'terminat', 'clean', 'eradicat', 'contain']}),
        ]),

        # ---------------- INTERMEDIATE - ATTACK ----------------
        ('intermediate', 'attack', [
            ('Initial access techniques', atk_map['atk-3']['lesson'], atk_map['atk-3']['quiz'], atk_map['atk-3']['practical']),
            ('Phishing attack scenarios',
             'Targeted spear-phishing lures finance or HR staff with spoofed invoices containing macro-enabled documents or malicious LNK/ISO payloads.',
             atk_map['atk-3']['quiz'][:3],
             {'prompt': 'Why do spear-phishing campaigns target Finance or HR workstations?', 'keywords': ['access', 'share', 'invoice', 'data', 'payroll', 'open', 'trust']}),
            ('Vulnerability exploitation concepts',
             'Unpatched internet-facing services (VPN appliances, Exchange, SMBv1) let attackers gain remote code execution without user interaction.',
             atk_map['atk-9']['quiz'][:3],
             {'prompt': 'How does unpatched vulnerability exploitation differ from phishing?', 'keywords': ['user', 'click', 'zero-click', 'patch', 'remote', 'service']}),
            ('Execution and persistence concepts', atk_map['atk-4']['lesson'], atk_map['atk-4']['quiz'], atk_map['atk-4']['practical']),
            ('Privilege escalation concepts',
             'Attackers elevate from standard user to local/domain admin by abusing cached service credentials, token impersonation, or misconfigured services.',
             [{'q': 'Why do attackers seek administrative privileges before mass encryption?', 'options': ['To disable security tools, delete VSS, and access network shares', 'To change desktop theme', 'To speed up mouse', 'To reduce disk space'], 'answer': 0}],
             {'prompt': 'What can an attacker do with cached admin credentials that a standard user cannot?', 'keywords': ['shadow', 'vss', 'lateral', 'share', 'backup', 'disable', 'admin']}),
            ('AES and RSA analysis', atk_map['atk-6']['lesson'], atk_map['atk-6']['quiz'], atk_map['atk-6']['practical']),
            ('Ransomware behavior simulation', atk_map['atk-7']['lesson'], atk_map['atk-6']['quiz'][:3], {'prompt': 'Which kill-chain stages precede encryption in a typical intrusion?', 'keywords': ['initial', 'execut', 'privilege', 'discover', 'lateral']}),
            ('Double extortion concepts', atk_map['atk-2']['lesson'], atk_map['atk-2']['quiz'], atk_map['atk-2']['practical']),
        ]),

        # ---------------- INTERMEDIATE - DEFENSE ----------------
        ('intermediate', 'defense', [
            ('Behavioral detection', def_map['def-2']['lesson'], def_map['def-2']['quiz'], def_map['def-2']['practical']),
            ('Security log analysis', def_map['def-3']['lesson'], def_map['def-3']['quiz'], def_map['def-3']['practical']),
            ('Endpoint detection',
             'EDR sensors continuously record process trees, command-line arguments, file renames, and registry persistence to spot Living-off-the-Land activity.',
             def_map['def-4']['quiz'][:3],
             {'prompt': 'What telemetry does an EDR provide that basic AV lacks?', 'keywords': ['process', 'tree', 'command', 'telemetry', 'timeline', 'memory']}),
            ('Incident investigation', def_map['def-4']['lesson'], def_map['def-4']['quiz'], def_map['def-4']['practical']),
            ('Threat containment', def_map['def-6']['lesson'], def_map['def-6']['quiz'], def_map['def-6']['practical']),
            ('Backup restoration', def_map['def-8']['lesson'], def_map['def-8']['quiz'], def_map['def-8']['practical']),
            ('Network segmentation',
             'Segmentation separates user workstations, file servers, and backup infrastructure with strict firewall rules so a workstation compromise cannot reach BACKUP-01.',
             atk_map['atk-5']['quiz'][:3],
             {'prompt': 'How does network segmentation limit ransomware blast radius?', 'keywords': ['lateral', 'smb', '445', 'isolat', 'backup', 'spread', 'zone']}),
            ('Incident response', def_map['def-5']['lesson'], def_map['def-5']['quiz'], def_map['def-5']['practical']),
        ]),

        # ---------------- ADVANCED - ATTACK ----------------
        ('advanced', 'attack', [
            ('Advanced ransomware architecture',
             'Enterprise ransomware separates loader, privilege-escalation, lateral-spread, exfiltration, and multi-threaded encryptor modules to evade static rules.',
             atk_map['atk-4']['quiz'],
             {'prompt': 'Why do modern strains modularize exfiltration and encryption?', 'keywords': ['evad', 'stealth', 'speed', 'detect', 'separat', 'tool']}),
            ('Persistence mechanisms',
             'To survive reboots and continue spreading, operators establish persistence via Registry Run keys, scheduled tasks, or rogue Windows services.',
             atk_map['atk-4']['quiz'][:3],
             {'prompt': 'Name two Windows persistence mechanisms used during multi-day intrusions.', 'keywords': ['registry', 'run', 'scheduled', 'task', 'service', 'wmi']}),
            ('Lateral movement concepts', atk_map['atk-5']['lesson'], atk_map['atk-5']['quiz'], atk_map['atk-5']['practical']),
            ('Ransomware-as-a-Service analysis',
             'RaaS splits roles between core malware developers (maintaining encryptors and leak sites) and affiliates (conducting intrusions for a 70–80% ransom cut).',
             atk_map['atk-1']['quiz'],
             {'prompt': 'How does the RaaS affiliate model increase attack volume?', 'keywords': ['affiliat', 'scale', 'outsource', 'profit', 'tool', 'service']}),
            ('Advanced encryption analysis',
             'High-speed strains use intermittent/header encryption (encrypting every Nth block or file headers) with ChaCha20/AES + Curve25519/RSA to encrypt terabytes before detection.',
             atk_map['atk-6']['quiz'],
             {'prompt': 'Why does intermittent encryption evade some I/O-based detectors?', 'keywords': ['fast', 'header', 'partial', 'less', 'speed', 'time']}),
            ('Attack-chain analysis', atk_map['atk-8']['lesson'], atk_map['atk-8']['quiz'], atk_map['atk-8']['practical']),
            ('Controlled attack scenarios', atk_map['atk-9']['lesson'], atk_map['atk-9']['quiz'], atk_map['atk-9']['practical']),
            ('Advanced attack assessment', atk_map['atk-10']['lesson'], atk_map['atk-10']['quiz'], atk_map['atk-10']['practical']),
        ]),

        # ---------------- ADVANCED - DEFENSE ----------------
        ('advanced', 'defense', [
            ('Advanced threat hunting',
             'Proactive threat hunting searches SIEM/EDR telemetry for pre-encryption TTPs: AD enumeration, PsExec usage, VSS queries, and anomalous outbound HTTPS transfers.',
             def_map['def-2']['quiz'],
             {'prompt': 'Why is hunting for pre-encryption discovery/lateral movement better than waiting for canary alerts?', 'keywords': ['early', 'before', 'encrypt', 'exfil', 'stop', 'prevent']}),
            ('EDR investigation', def_map['def-4']['lesson'], def_map['def-4']['quiz'], def_map['def-4']['practical']),
            ('Digital forensics',
             'Forensic triage preserves volatile process memory, event logs (4624/4688/7045), and timeline artifacts to determine patient zero and scope of data theft.',
             def_map['def-3']['quiz'],
             {'prompt': 'Which forensic artifacts help determine whether data was exfiltrated before encryption?', 'keywords': ['network', 'proxy', 'firewall', 'https', 'dns', 'netflow', 'log']}),
            ('Enterprise incident response', def_map['def-5']['lesson'], def_map['def-5']['quiz'], def_map['def-5']['practical']),
            ('Recovery planning',
             'Enterprise recovery prioritizes Tier-0 identity (Active Directory), followed by core infrastructure, clean backup validation, and phased business unit restoration.',
             def_map['def-8']['quiz'],
             {'prompt': 'Why must identity/Active Directory be secured before restoring application servers?', 'keywords': ['ad', 'identity', 'credential', 're-infect', 'persist', 'admin', 'domain']}),
            ('Threat intelligence',
             'CTI tracks RaaS affiliate TTPs, C2 infrastructure, and exploit trends so defenders can apply targeted detections and emergency patches before impact.',
             def_map['def-9']['quiz'],
             {'prompt': 'How does MITRE ATT&CK mapping improve ransomware defense?', 'keywords': ['ttp', 'detect', 'gap', 'control', 'map', 'coverage']}),
            ('Security control validation', def_map['def-7']['lesson'], def_map['def-7']['quiz'], def_map['def-7']['practical']),
            ('Incident response assessment', def_map['def-10']['lesson'], def_map['def-10']['quiz'], def_map['def-10']['practical']),
        ]),
    ]

    topics = []
    for level, mode, items in specs:
        for idx, (title, lesson, quiz, practical) in enumerate(items, start=1):
            topics.append(_make_topic('ransomware', level, mode, idx, title, lesson, quiz, practical))
    return topics


RANSOMWARE_TOPICS = _build_ransomware_topics()


def seed_academy_topics():
    db = get_db()
    if db is not None:
        try:
            for t in RANSOMWARE_TOPICS:
                db.academy_topics.update_one({'id': t['id']}, {'$set': t}, upsert=True)
            print(f"[SEED] Seeded {len(RANSOMWARE_TOPICS)} academy_topics into MongoDB.")
        except Exception as e:
            print(f"[SEED] Notice seeding academy_topics: {e}")
    else:
        store = get_in_memory_store()
        store['academy_topics'] = [dict(t) for t in RANSOMWARE_TOPICS]
