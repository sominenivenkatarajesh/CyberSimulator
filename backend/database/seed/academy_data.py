import datetime
from database.connection import get_db

VICTIM_ENVIRONMENT_TEMPLATE = {
    'id': 'corp-net-v1',
    'name': 'Apex Logistics Corporate Network',
    'description': '8-host enterprise subnet with mail gateway, domain controller, file server, backup vault, and 3 engineering workstations.',
    'hosts': [
        {'id': 'gw', 'name': 'GW-EDGE', 'ip': '10.0.4.1', 'role': 'gateway', 'os': 'pfSense / Linux', 'services': ['NAT', 'Firewall'], 'infected': False, 'isolated': False},
        {'id': 'mail', 'name': 'MAIL-01', 'ip': '10.0.4.5', 'role': 'mail', 'os': 'Ubuntu 22.04', 'services': ['SMTP', 'IMAP'], 'infected': False, 'isolated': False},
        {'id': 'dc', 'name': 'DC-01', 'ip': '10.0.4.10', 'role': 'directory', 'os': 'Windows Server 2019', 'services': ['AD-DS', 'DNS', 'SMB'], 'infected': False, 'isolated': False},
        {'id': 'files', 'name': 'FILES-01', 'ip': '10.0.4.20', 'role': 'files', 'os': 'Windows Server 2019', 'services': ['SMB-Share', 'DFS'], 'infected': False, 'isolated': False},
        {'id': 'backup', 'name': 'BACKUP-01', 'ip': '10.0.4.30', 'role': 'backup', 'os': 'Windows Server 2022', 'services': ['VSS', 'Veeam-Repo'], 'infected': False, 'isolated': False},
        {'id': 'ws-a', 'name': 'WS-FIN-01', 'ip': '10.0.4.41', 'role': 'workstation', 'os': 'Windows 11', 'services': ['Office', 'RDP'], 'infected': False, 'isolated': False},
        {'id': 'ws-b', 'name': 'WS-HR-02', 'ip': '10.0.4.42', 'role': 'workstation', 'os': 'Windows 11', 'services': ['Mail-Client', 'SMB'], 'infected': False, 'isolated': False},
        {'id': 'ws-c', 'name': 'WS-ENG-03', 'ip': '10.0.4.43', 'role': 'workstation', 'os': 'Windows 11', 'services': ['Git', 'SMB'], 'infected': False, 'isolated': False}
    ],
    'links': [
        ['gw', 'mail'], ['gw', 'dc'], ['gw', 'files'], ['gw', 'backup'],
        ['mail', 'ws-b'], ['dc', 'ws-a'], ['dc', 'ws-b'], ['dc', 'files'],
        ['files', 'ws-c'], ['files', 'backup']
    ],
    'shares': [
        {'host': 'files', 'name': '\\\\FILES-01\\Finance', 'writable': True, 'filesCount': 1420},
        {'host': 'files', 'name': '\\\\FILES-01\\Public', 'writable': True, 'filesCount': 680},
        {'host': 'backup', 'name': '\\\\BACKUP-01\\Snapshots', 'writable': False, 'vssIntact': True}
    ],
    'accounts': [
        {'username': 'a.patel', 'role': 'Finance Analyst', 'host': 'ws-a', 'admin': False},
        {'username': 'm.chen', 'role': 'HR Coordinator', 'host': 'ws-b', 'admin': False},
        {'username': 'svc_backup', 'role': 'Backup Service', 'host': 'backup', 'admin': True}
    ]
}

KILL_CHAIN_STAGES = [
    {'id': 'initial_access', 'label': '1. Initial Access', 'mitre': 'TA0001'},
    {'id': 'execution', 'label': '2. Execution', 'mitre': 'TA0002'},
    {'id': 'privilege_escalation', 'label': '3. Privilege Escalation', 'mitre': 'TA0004'},
    {'id': 'discovery', 'label': '4. Discovery', 'mitre': 'TA0007'},
    {'id': 'lateral_movement', 'label': '5. Lateral Movement', 'mitre': 'TA0008'},
    {'id': 'exfiltration', 'label': '6. Exfiltration', 'mitre': 'TA0010'},
    {'id': 'encryption', 'label': '7. Encryption', 'mitre': 'TA0040'},
    {'id': 'ransom_note', 'label': '8. Ransom Note', 'mitre': 'TA0040'}
]

TECHNIQUE_CARDS = [
    # Stage 1: Initial Access
    {'id': 'ia_phishing', 'stage': 'initial_access', 'title': 'Phishing Email Attachment', 'mitre': 'T1566.001', 'description': 'Delivers a macro-laced invoice PDF/DOCX via MAIL-01 to a workstation user.', 'effectId': 'entry_macro', 'patternTag': 'phishing'},
    {'id': 'ia_rdp', 'stage': 'initial_access', 'title': 'Exposed RDP Brute-Force', 'mitre': 'T1133', 'description': 'Guesses weak remote-desktop credentials on an internet-exposed workstation.', 'effectId': 'entry_rdp', 'patternTag': 'rdp'},
    {'id': 'ia_smb_vuln', 'stage': 'initial_access', 'title': 'Exploit Unpatched SMB Service', 'mitre': 'T1190', 'description': 'Exploits an unpatched SMBv1 port 445 listener directly without user clicks.', 'effectId': 'entry_smb', 'patternTag': 'wannacry'},

    # Stage 2: Execution
    {'id': 'ex_macro', 'stage': 'execution', 'title': 'Malicious Office Macro', 'mitre': 'T1059.005', 'description': 'VBScript macro spawns a background payload binary inside user context.', 'effectId': 'exec_macro', 'patternTag': 'phishing'},
    {'id': 'ex_ps', 'stage': 'execution', 'title': 'Encoded PowerShell Loader', 'mitre': 'T1059.001', 'description': 'Runs an obfuscated PowerShell stage-2 downloader in memory.', 'effectId': 'exec_ps', 'patternTag': 'stealth'},
    {'id': 'ex_lolbin', 'stage': 'execution', 'title': 'Signed Binary Proxy (LOLBin)', 'mitre': 'T1218', 'description': 'Abuses a built-in signed OS utility to launch the encryptor daemon.', 'effectId': 'exec_lolbin', 'patternTag': 'stealth'},

    # Stage 3: Privilege Escalation
    {'id': 'pe_token', 'stage': 'privilege_escalation', 'title': 'Access Token Impersonation', 'mitre': 'T1134', 'description': 'Duplicates a local administrator token to elevate process privileges.', 'effectId': 'priv_token', 'patternTag': 'stealth'},
    {'id': 'pe_svc', 'stage': 'privilege_escalation', 'title': 'Unquoted Service Path', 'mitre': 'T1574.009', 'description': 'Hijacks a misconfigured Windows service path to run as SYSTEM.', 'effectId': 'priv_svc', 'patternTag': 'noisy'},
    {'id': 'pe_creds', 'stage': 'privilege_escalation', 'title': 'Cached Service Account Reuse', 'mitre': 'T1078', 'description': 'Reuses cached svc_backup credentials found in workstation memory.', 'effectId': 'priv_admin', 'patternTag': 'double_extort'},

    # Stage 4: Discovery
    {'id': 'di_shares', 'stage': 'discovery', 'title': 'Network Share Enumeration', 'mitre': 'T1135', 'description': 'Scans SMB shares across FILES-01 to map high-value department folders.', 'effectId': 'disc_shares', 'patternTag': 'wannacry'},
    {'id': 'di_ad', 'stage': 'discovery', 'title': 'Active Directory Recon', 'mitre': 'T1087', 'description': 'Queries DC-01 for domain hosts, admins, and reachable workstations.', 'effectId': 'disc_ad', 'patternTag': 'double_extort'},
    {'id': 'di_backup', 'stage': 'discovery', 'title': 'Backup Server Discovery', 'mitre': 'T1046', 'description': 'Probes BACKUP-01 and Volume Shadow Copy status before locking files.', 'effectId': 'disc_backup', 'patternTag': 'double_extort'},

    # Stage 5: Lateral Movement
    {'id': 'lm_smb', 'stage': 'lateral_movement', 'title': 'SMBv1 Worm Self-Propagation', 'mitre': 'T1210', 'description': 'Rapidly spreads to all reachable hosts over port 445 (WannaCry-style).', 'effectId': 'lat_smb_worm', 'patternTag': 'wannacry'},
    {'id': 'lm_psexec', 'stage': 'lateral_movement', 'title': 'PsExec Remote Execution', 'mitre': 'T1569.002', 'description': 'Uses stolen admin credentials to deploy the encryptor to FILES-01.', 'effectId': 'lat_psexec', 'patternTag': 'double_extort'},
    {'id': 'lm_share', 'stage': 'lateral_movement', 'title': 'Open Writable Share Copy', 'mitre': 'T1080', 'description': 'Copies payload into \\\\FILES-01\\Public so other hosts execute it.', 'effectId': 'lat_share', 'patternTag': 'phishing'},

    # Stage 6: Exfiltration
    {'id': 'ef_https', 'stage': 'exfiltration', 'title': 'HTTPS Staging & Exfiltration', 'mitre': 'T1041', 'description': 'Uploads sensitive Finance documents to external C2 before encrypting.', 'effectId': 'exfil_https', 'patternTag': 'double_extort'},
    {'id': 'ef_dns', 'stage': 'exfiltration', 'title': 'Slow DNS Tunnel Exfil', 'mitre': 'T1048.003', 'description': 'Leaks small credential archives over DNS queries to evade firewalls.', 'effectId': 'exfil_dns', 'patternTag': 'stealth'},
    {'id': 'ef_skip', 'stage': 'exfiltration', 'title': 'Skip Exfiltration (Encrypt Only)', 'mitre': 'None', 'description': 'Skips data theft and moves straight to mass file encryption.', 'effectId': 'exfil_skip', 'patternTag': 'wannacry'},

    # Stage 7: Encryption
    {'id': 'en_hybrid', 'stage': 'encryption', 'title': 'AES-256 + RSA Hybrid + VSS Wipe', 'mitre': 'T1486+T1490', 'description': 'Encrypts host files with hybrid keys and attempts to delete Shadow Copies.', 'effectId': 'enc_hybrid_vss', 'patternTag': 'double_extort'},
    {'id': 'en_fast', 'stage': 'encryption', 'title': 'Fast Header Encryption', 'mitre': 'T1486', 'description': 'Rapidly encrypts file headers across shares for maximum speed.', 'effectId': 'enc_fast', 'patternTag': 'wannacry'},
    {'id': 'en_locker', 'stage': 'encryption', 'title': 'Full-Volume Locker', 'mitre': 'T1486', 'description': 'Locks user profiles and shared directories with .locked extension.', 'effectId': 'enc_locker', 'patternTag': 'noisy'},

    # Stage 8: Ransom Note
    {'id': 'rn_readme', 'stage': 'ransom_note', 'title': 'Drop README_DECRYPT.txt', 'mitre': 'T1491', 'description': 'Writes templated recovery instructions into every affected directory.', 'effectId': 'note_readme', 'patternTag': 'wannacry'},
    {'id': 'rn_wall', 'stage': 'ransom_note', 'title': 'Desktop Banner + Countdown', 'mitre': 'T1491.001', 'description': 'Displays a simulated lock-screen banner with a 72-hour countdown.', 'effectId': 'note_banner', 'patternTag': 'noisy'},
    {'id': 'rn_leak', 'stage': 'ransom_note', 'title': 'Double-Extortion Leak Notice', 'mitre': 'T1657', 'description': 'Warns that exfiltrated Finance files will be published unless paid.', 'effectId': 'note_leak', 'patternTag': 'double_extort'}
]


def seed_academy_data():
    db = get_db()
    if db is None:
        return

    try:
        db.victim_environments.update_one(
            {'id': VICTIM_ENVIRONMENT_TEMPLATE['id']},
            {'$set': VICTIM_ENVIRONMENT_TEMPLATE},
            upsert=True
        )
        for card in TECHNIQUE_CARDS:
            db.technique_cards.update_one(
                {'id': card['id']},
                {'$set': card},
                upsert=True
            )
        print(f"[SEED] Seeded victim_environments (1) and technique_cards ({len(TECHNIQUE_CARDS)}).")
    except Exception as e:
        print(f"[SEED] Notice seeding academy data: {e}")
