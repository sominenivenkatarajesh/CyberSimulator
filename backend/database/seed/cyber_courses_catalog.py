import pymongo
from database.connection import get_db, get_in_memory_store
from database.seed.academy_topics_data import RANSOMWARE_TOPICS

# Exact 40 Cybersecurity Courses
COURSE_SPECS_40 = [
    # Malware & Endpoint (10)
    ('ransomware', 'Ransomware', 'Malware', 'Intermediate', 90, 'Study ransomware encryption, kill-chain delivery, containment, and virtual backup recovery.'),
    ('trojan-horse', 'Trojan Horse', 'Malware', 'Beginner', 50, 'Understand deceptive trojan droppers, persistence mechanisms, and host eradication.'),
    ('computer-virus', 'Computer Virus', 'Malware', 'Beginner', 45, 'Learn how file-infecting viruses replicate, hook binaries, and get quarantined.'),
    ('computer-worm', 'Computer Worm', 'Malware', 'Intermediate', 55, 'Analyze self-propagating network worms, SMB/port scanning, and lateral containment.'),
    ('spyware', 'Spyware', 'Malware', 'Beginner', 45, 'Explore covert data-harvesting spyware, browser hooks, and endpoint telemetry cleanup.'),
    ('rootkit', 'Rootkit', 'Malware', 'Advanced', 70, 'Investigate kernel/user-mode rootkits, hidden processes, and integrity verification.'),
    ('keylogger', 'Keylogger', 'Malware', 'Beginner', 40, 'Examine keystroke capture hooks, credential theft logs, and process-level detection.'),
    ('adware', 'Adware', 'Malware', 'Beginner', 35, 'Identify aggressive adware injectors, malicious extensions, and browser hardening.'),
    ('cryptojacking', 'Cryptojacking', 'Malware', 'Intermediate', 50, 'Detect unauthorized CPU/GPU mining scripts, stratum traffic, and resource throttling.'),
    ('botnet', 'Botnet', 'Malware', 'Intermediate', 60, 'Trace C2 botnet beacons, DGA domains, sinkholing, and infected fleet isolation.'),

    # Network & Protocol Attacks (9)
    ('ddos-attack', 'DDoS Attack', 'Network', 'Intermediate', 60, 'Analyze volumetric/application DDoS floods, amplification vectors, and rate-limiting defense.'),
    ('dos-attack', 'DoS Attack', 'Network', 'Beginner', 45, 'Understand single-source SYN/HTTP exhaustion attacks and traffic filtering controls.'),
    ('man-in-the-middle-mitm', 'Man-in-the-Middle (MITM)', 'Network', 'Intermediate', 60, 'Simulate traffic interception, TLS downgrade risks, and mutual authentication defenses.'),
    ('arp-spoofing', 'ARP Spoofing', 'Network', 'Intermediate', 50, 'Inspect gratuitous ARP poisoning on local subnets and Dynamic ARP Inspection (DAI).'),
    ('dns-spoofing', 'DNS Spoofing', 'Network', 'Intermediate', 50, 'Explore cache poisoning, rogue DNS responses, and DNSSEC validation.'),
    ('ip-spoofing', 'IP Spoofing', 'Network', 'Intermediate', 45, 'Study forged source IP packets, reflection risks, and ingress/egress BCP38 filtering.'),
    ('packet-sniffing', 'Packet Sniffing', 'Network', 'Beginner', 45, 'Capture cleartext vs encrypted synthetic packets and enforce TLS/segmentation.'),
    ('dns-tunneling', 'DNS Tunneling', 'Network', 'Advanced', 65, 'Detect covert C2 and data exfiltration hidden inside TXT/A DNS queries.'),
    ('lateral-movement', 'Lateral Movement', 'Enterprise', 'Advanced', 65, 'Track east-west SMB/WMI pivoting and enforce tiered admin segmentation.'),

    # Web Application Attacks (8)
    ('sql-injection', 'SQL Injection', 'Web App', 'Intermediate', 60, 'Test union/boolean SQLi payloads in a mock DB and implement parameterized queries.'),
    ('cross-site-scripting-xss', 'Cross-Site Scripting (XSS)', 'Web App', 'Beginner', 50, 'Examine reflected/stored XSS vectors, DOM sinks, and Content Security Policy (CSP).'),
    ('cross-site-request-forgery-csrf', 'Cross-Site Request Forgery (CSRF)', 'Web App', 'Intermediate', 50, 'Simulate forged state-changing requests and enforce SameSite + anti-CSRF tokens.'),
    ('directory-traversal', 'Directory Traversal', 'Web App', 'Beginner', 45, 'Analyze ../ path traversal leaks in mock filesystems and canonical path validation.'),
    ('remote-code-execution-rce', 'Remote Code Execution (RCE)', 'Web App', 'Advanced', 75, 'Investigate deserialization/command injection RCE chains and sandboxing controls.'),
    ('server-side-request-forgery-ssrf', 'Server-Side Request Forgery (SSRF)', 'Web App', 'Advanced', 65, 'Trace internal metadata SSRF pivots and implement allowlist egress filtering.'),
    ('session-hijacking', 'Session Hijacking', 'Web App', 'Intermediate', 55, 'Understand stolen session tokens, replay indicators, and HttpOnly/epoch binding.'),
    ('session-fixation', 'Session Fixation', 'Web App', 'Intermediate', 50, 'Analyze pre-auth session ID forcing and mandatory session regeneration on login.'),
    ('clickjacking', 'Clickjacking', 'Web App', 'Beginner', 40, 'Inspect transparent iframe UI redressing and X-Frame-Options / frame-ancestors headers.'),

    # Identity, Social & Enterprise Threats (12)
    ('phishing', 'Phishing', 'Identity & Social', 'Beginner', 45, 'Inspect spoofed SMTP headers, credential lures, SPF/DKIM/DMARC, and user reporting.'),
    ('brute-force-attack', 'Brute Force Attack', 'Identity & Social', 'Beginner', 40, 'Analyze high-rate login guessing logs and configure lockout + rate limiting.'),
    ('password-spraying', 'Password Spraying', 'Identity & Social', 'Intermediate', 50, 'Detect low-and-slow common password attempts across many accounts without lockouts.'),
    ('credential-stuffing', 'Credential Stuffing', 'Identity & Social', 'Intermediate', 50, 'Spot automated breached-credential replays and enforce MFA + anomaly detection.'),
    ('privilege-escalation', 'Privilege Escalation', 'Enterprise', 'Advanced', 65, 'Trace local/domain privilege elevation paths and enforce least-privilege controls.'),
    ('data-exfiltration', 'Data Exfiltration', 'Enterprise', 'Advanced', 65, 'Investigate staged HTTPS/cloud data theft and DLP egress monitoring.'),
    ('zero-day-exploitation', 'Zero-Day Exploitation', 'Enterprise', 'Advanced', 75, 'Analyze unknown vulnerability exploitation, virtual patching, and behavioral EDR.'),
    ('advanced-persistent-threat-apt', 'Advanced Persistent Threat (APT)', 'Enterprise', 'Advanced', 80, 'Study multi-stage stealth campaigns, threat hunting, and long-term eradication.'),
    ('supply-chain-attack', 'Supply Chain Attack', 'Enterprise', 'Advanced', 70, 'Examine compromised build/package dependencies, SBOM verification, and signing.'),
    ('insider-threat', 'Insider Threat', 'Enterprise', 'Intermediate', 55, 'Detect anomalous privileged access, bulk exports, and separation-of-duties controls.'),
    ('social-engineering', 'Social Engineering', 'Identity & Social', 'Beginner', 45, 'Recognize pretexting, baiting, vishing, and verification-first security culture.'),
    ('business-email-compromise-bec', 'Business Email Compromise (BEC)', 'Identity & Social', 'Intermediate', 55, 'Investigate executive impersonation, inbox forwarding rules, and payment verification.'),
]

CATEGORY_SIM_DEFAULTS = {
    'Malware': {
        'asset': 'WS-FIN-01 (10.0.4.21)',
        'attackCards': [
            ('Delivery / Dropper', 'Delivers disguised payload into user temp directory.', 'T1204'),
            ('Execution & Hook', 'Spawns suspicious background process and establishes persistence.', 'T1059'),
            ('Payload Impact', 'Triggers simulated malicious behavior on mock workstation.', 'T1486'),
        ],
        'defenseCmds': ['ps aux', 'netstat -an', 'isolate host WS-FIN-01', 'kill pid 4182 && restore clean snapshot'],
    },
    'Network': {
        'asset': 'CORE-GW-01 (10.0.1.1)',
        'attackCards': [
            ('Recon & Target Probe', 'Scans synthetic subnet for exposed protocol or cache weakness.', 'T1046'),
            ('Packet Manipulation', 'Injects forged frames/packets into isolated virtual switch.', 'T1557'),
            ('Traffic Interception / Flood', 'Captures or saturates synthetic service traffic.', 'T1498'),
        ],
        'defenseCmds': ['tcpdump -i eth0', 'arp -a / dig +dnssec', 'enable rate-limit & DAI', 'block rogue source & verify flow'],
    },
    'Web App': {
        'asset': 'WEB-APP-01 (mock-portal.local)',
        'attackCards': [
            ('Endpoint Discovery', 'Probes input parameters, headers, or file path handlers.', 'T1190'),
            ('Payload Injection', 'Submits crafted synthetic input against mock web handler.', 'T1059.007'),
            ('Unauthorized Action / Leak', 'Demonstrates simulated data exposure or forged action.', 'T1505'),
        ],
        'defenseCmds': ['tail -n 20 /var/log/waf.log', 'inspect request payload', 'apply parameterized query / CSP / token', 'verify input sanitization'],
    },
    'Identity & Social': {
        'asset': 'IDP-AUTH-01 (sso.apex.local)',
        'attackCards': [
            ('Lure / Credential List Prep', 'Prepares spoofed lure or synthetic credential list.', 'T1566'),
            ('Authentication Probe', 'Sends simulated login or social pretext attempt.', 'T1110'),
            ('Account Takeover Risk', 'Demonstrates unauthorized session or inbox rule creation.', 'T1078'),
        ],
        'defenseCmds': ['auth-logs --failed', 'check SPF/DKIM/DMARC & inbox rules', 'revoke sessions & enforce MFA', 'enable lockout & notify user'],
    },
    'Enterprise': {
        'asset': 'DC-01 & FILES-01 (10.0.4.10)',
        'attackCards': [
            ('Foothold & Discovery', 'Enumerates internal directory, shares, or build pipeline.', 'T1087'),
            ('Privilege / Lateral Pivot', 'Moves across mock segmented tier using stolen token.', 'T1021'),
            ('Staged Exfiltration / Impact', 'Prepares synthetic archive or backdoor persistence.', 'T1041'),
        ],
        'defenseCmds': ['siem-query --tactic lateral', 'audit privileged tokens & egress', 'segment tier & revoke credentials', 'verify clean state & hunt IOCs'],
    },
}


def _slug_to_id(slug, mode, level, order):
    return f"{slug}-{mode}-{level}-{order}"


def _build_course_topics(slug, title, category, summary):
    if slug == 'ransomware':
        # Reuse the 48 detailed Ransomware Academy topics (alias academyId='ransomware')
        return list(RANSOMWARE_TOPICS)

    cfg = CATEGORY_SIM_DEFAULTS.get(category, CATEGORY_SIM_DEFAULTS['Enterprise'])
    attack_templates = [
        ('Attack concepts', f'Core mechanics of {title}: how threat actors abuse weaknesses in {cfg["asset"]} and why early visibility matters.'),
        ('Attack lifecycle', f'End-to-end {title} lifecycle from reconnaissance and delivery through execution and impact in a controlled environment.'),
        ('Attack techniques', f'Common {title} TTPs, MITRE ATT&CK patterns, and command-line or protocol indicators observed in telemetry.'),
        ('Attack scenarios', f'Real-world {title} scenarios illustrating how minor misconfigurations escalate into major incidents.'),
        ('Interactive safe attack simulation', f'Launch a safe, synthetic {title} simulation against {cfg["asset"]} using pre-built technique cards.'),
        ('Attack analysis', f'Measure blast radius, affected assets, and telemetry footprints generated during a {title} incident.'),
        ('Assessment', f'Verify your understanding of {title} attack vectors, indicators, and break-points.'),
    ]
    defense_templates = [
        ('Threat detection', f'Behavioral and signature indicators that reveal {title} activity before widespread impact.'),
        ('Attack identification', f'Distinguish true {title} alerts from benign operational noise on {cfg["asset"]}.'),
        ('Security monitoring', f'Configure SIEM, EDR, or network sensors to continuously surface {title} anomalies.'),
        ('Log analysis', f'Correlate authentication, process, or network logs (`{cfg["defenseCmds"][0]}`) to trace {title} root cause.'),
        ('Incident investigation', f'Scope affected hosts/accounts, trace entry point, and preserve forensic evidence during a {title} incident.'),
        ('Attack prevention', f'Apply preventive hardening controls (least privilege, patching, filtering, MFA) to block {title}.'),
        ('Containment and recovery', f'Execute rapid containment (`{cfg["defenseCmds"][2]}`), eradicate persistence, and verify clean recovery.'),
        ('Assessment', f'Complete a blue-team triage and recovery assessment for {title}.'),
    ]

    level_notes = {
        'beginner': 'Focuses on foundational concepts, clear visual flows, and guided introductory exercises.',
        'intermediate': 'Focuses on practical investigation, log correlation, security tooling, and multi-step scenarios.',
        'advanced': 'Focuses on enterprise-scale threat hunting, forensic artifacts, evasion analysis, and resilient architecture.',
    }

    topics = []
    for mode, templates in (('attack', attack_templates), ('defense', defense_templates)):
        for level in ('beginner', 'intermediate', 'advanced'):
            for idx, (t_name, t_desc) in enumerate(templates, start=1):
                tid = _slug_to_id(slug, mode, level, idx)
                lesson = (
                    f"{t_desc}\n\n"
                    f"Skill Focus ({level.title()}): {level_notes[level]}\n\n"
                    f"Simulated Lab Context: Target asset {cfg['asset']}. "
                    f"Key command/telemetry reference: `{cfg['defenseCmds'][idx % len(cfg['defenseCmds'])]}`."
                )
                diagram_steps = [
                    {'step': '1. RECON / ENTRY', 'detail': f'{title} initial trigger on {cfg["asset"]}', 'color': 'cyan'},
                    {'step': '2. EXECUTION', 'detail': f'{cfg["attackCards"][1][0]} ({level})', 'color': 'amber'},
                    {'step': '3. TELEMETRY', 'detail': f'Log alert: {cfg["defenseCmds"][0]}', 'color': 'red'},
                    {'step': '4. CONTROL', 'detail': f'Mitigation: {cfg["defenseCmds"][2]}', 'color': 'emerald'},
                ]
                exercises = [
                    {
                        'id': f'{tid}-q1',
                        'question': f'[{level.title()} - {mode.title()}] Which statement accurately describes {title} ({t_name})?',
                        'options': [
                            f'It targets {cfg["asset"]} and is mitigated through layered detection and containment',
                            'It only affects disconnected hardware',
                            'It requires disabling all logging to fix',
                            'It is unrelated to security monitoring'
                        ],
                        'correctOption': 0,
                        'explanation': f'{title} requires layered visibility and targeted containment on {cfg["asset"]}.',
                    },
                    {
                        'id': f'{tid}-q2',
                        'question': f'Which defender action directly helps investigate or contain {title}?',
                        'options': [
                            f'Run `{cfg["defenseCmds"][0]}` and apply `{cfg["defenseCmds"][2]}`',
                            'Ignore alerts and clear audit logs',
                            'Expose all internal ports publicly',
                            'Disable authentication controls'
                        ],
                        'correctOption': 0,
                        'explanation': f'Inspecting telemetry (`{cfg["defenseCmds"][0]}`) and containing early stops {title} impact.',
                    },
                ]
                practical = {
                    'prompt': f'In the {cfg["asset"]} sandbox, what key action or control addresses {title} during {t_name}?',
                    'keywords': ['contain', 'isolat', 'log', 'monitor', 'patch', 'mfa', 'filter', 'block', 'sanitiz', 'detect', 'restore', 'verify', 'encrypt', 'segment'],
                }
                topics.append({
                    'id': tid,
                    'academyId': slug,
                    'level': level,
                    'mode': mode,
                    'order': idx,
                    'title': t_name,
                    'summary': t_desc,
                    'lesson': lesson,
                    'diagramSteps': diagram_steps,
                    'exercises': exercises,
                    'practical': practical,
                    'simulatorRef': {'courseSlug': slug, 'mode': mode, 'level': level},
                })
    return topics


def build_all_40_courses_and_topics():
    courses = []
    all_topics = []
    metadata_map = {}

    for order_idx, (slug, title, category, level, minutes, desc) in enumerate(COURSE_SPECS_40, start=1):
        topics = _build_course_topics(slug, title, category, desc)
        all_topics.extend(topics)
        cfg = CATEGORY_SIM_DEFAULTS.get(category, CATEGORY_SIM_DEFAULTS['Enterprise'])
        courses.append({
            'id': slug,
            'slug': slug,
            'title': title,
            'category': category,
            'level': level,
            'order': order_idx,
            'estimatedMinutes': minutes,
            'description': desc,
            'topicsCount': len(topics),
            'chaptersCount': len(topics),
            'topicsLabel': f'2 Modes × 3 Levels ({len(topics)} Topics)',
            'chapters': [],
        })
        metadata_map[slug] = {
            'academyId': slug,
            'title': title,
            'subtitle': desc,
            'category': category,
            'asset': cfg['asset'],
            'attackCards': cfg['attackCards'],
            'defenseCmds': cfg['defenseCmds'],
            'levels': [
                {'id': 'beginner', 'title': 'Beginner', 'outcome': 'Fundamentals, basic concepts, introductory demonstrations, and simple simulations.'},
                {'id': 'intermediate', 'title': 'Intermediate', 'outcome': 'Detailed attack concepts, practical investigation, security tools, and complex simulations.'},
                {'id': 'advanced', 'title': 'Advanced', 'outcome': 'Advanced techniques, enterprise scenarios, forensic analysis, threat hunting, and complex defense simulations.'},
            ],
            'modes': [
                {'id': 'attack', 'title': 'Attack Mode', 'description': f'Study {title} concepts, lifecycle, techniques, and run a safe card-based simulation.'},
                {'id': 'defense', 'title': 'Defense Mode', 'description': f'Detect {title} indicators, analyze logs, investigate incidents, contain threats, and verify recovery.'},
            ],
        }
    return courses, all_topics, metadata_map


COURSES_40_DATA, ALL_40_TOPICS, ALL_40_METADATA = build_all_40_courses_and_topics()


def seed_40_courses_and_topics():
    db = get_db()
    if db is not None:
        try:
            course_ops = [pymongo.UpdateOne({'id': c['id']}, {'$set': c}, upsert=True) for c in COURSES_40_DATA]
            if course_ops:
                db.courses.bulk_write(course_ops, ordered=False)
            topic_ops = [pymongo.UpdateOne({'id': t['id']}, {'$set': t}, upsert=True) for t in ALL_40_TOPICS]
            if topic_ops:
                db.academy_topics.bulk_write(topic_ops, ordered=False)
            print(f"[SEED] Seeded {len(COURSES_40_DATA)} courses and {len(ALL_40_TOPICS)} academy_topics into MongoDB.")
        except Exception as e:
            print(f"[SEED] Notice seeding 40 courses/topics: {e}")
    else:
        store = get_in_memory_store()
        store['courses'] = [dict(c) for c in COURSES_40_DATA]
        store['academy_topics'] = [dict(t) for t in ALL_40_TOPICS]
