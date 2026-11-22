/**
 * ==============================================================================
 * CYBER MALWARE SIMULATOR - ALL STARTER COURSES SEED (server/seed/allCourses.js)
 * Defines complete curriculum for all 5 starter courses.
 *
 * SAFETY RULES:
 * - "Sandbox: nothing here affects your computer."
 * - Closed in-browser sandbox simulations only.
 * - Correct answers stored on server only.
 * ==============================================================================
 */

const { malwareFundamentalsCourse } = require('./malwareFundamentals');

const ransomwareDefenseCourse = {
  slug: 'ransomware-defense',
  title: 'Ransomware Defense',
  description: 'Deep-dive into cryptographic locker worms, lateral spread over SMB shares, memory killswitches, and air-gapped backup snapshot restoration.',
  level: 'Intermediate',
  order: 2,
  estimatedMinutes: 60,
  badgeName: 'Ransomware Defender',
  chapters: [
    {
      id: 'rd-ch1-anatomy',
      slug: 'ransomware-anatomy',
      title: 'Anatomy of a Ransomware Attack',
      order: 1,
      parTimeSeconds: 180,
      lesson: {
        title: 'Cryptographic Lockers and Double Extortion',
        content: `Ransomware encrypts target data and demands extortion fees. Modern variants employ double extortion (exfiltrating proprietary data before encryption) and target shadow copies to prevent local rollback.`,
        diagramType: 'ransomware-flow',
        realWorldExample: 'WannaCry in 2017 exploited MS17-010 to propagate automatically across 150+ countries, encrypting unpatched Windows systems in minutes.',
        keyTakeaways: [
          'Ransomware targets high-value shared storage and database servers.',
          'Local shadow copies (VSS) are routinely deleted by attackers during infection.',
          'Decryption keys should never be purchased; air-gapped backups are the primary recovery method.'
        ]
      },
      exercises: [
        {
          id: 'rd-ch1-ex1',
          order: 1,
          question: 'What is the primary technical objective of modern ransomware?',
          type: 'multiple-choice',
          options: ['Steal electricity', 'Encrypt critical files and demand ransom', 'Overheat CPU hardware', 'Send spam email'],
          correctOption: 1,
          explanation: 'Ransomware uses strong asymmetric/symmetric encryption to hold data hostage until extortion demands are met.'
        },
        {
          id: 'rd-ch1-ex2',
          order: 2,
          question: 'What is "double extortion" in ransomware operations?',
          type: 'multiple-choice',
          options: ['Charging double on weekends', 'Exfiltrating data before encrypting it', 'Encrypting twice with different keys', 'Targeting two users at once'],
          correctOption: 1,
          explanation: 'Attackers steal confidential data prior to encryption, threatening public release if the ransom is not paid.'
        },
        {
          id: 'rd-ch1-ex3',
          order: 3,
          question: 'Which Windows command do attackers commonly use to delete local recovery points?',
          type: 'multiple-choice',
          options: ['dir /s', 'vssadmin delete shadows /all /quiet', 'ipconfig /flushdns', 'ping 127.0.0.1'],
          correctOption: 1,
          explanation: 'vssadmin delete shadows purges Volume Shadow Copies, preventing instant file restoration.'
        },
        {
          id: 'rd-ch1-ex4',
          order: 4,
          question: 'What is the safest defense against ransomware data loss?',
          type: 'multiple-choice',
          options: ['Paying the ransom in Bitcoin', 'Air-gapped and immutable offline backups', 'Installing two antivirus programs', 'Renaming all files'],
          correctOption: 1,
          explanation: 'Immutable air-gapped backups cannot be encrypted or deleted by attackers traversing the local network.'
        },
        {
          id: 'rd-ch1-ex5',
          order: 5,
          question: 'When ransomware is detected actively encrypting a machine, the immediate first step is...',
          type: 'multiple-choice',
          options: ['Reboot the machine immediately', 'Isolate the machine from the network', 'Email the attacker', 'Empty the recycle bin'],
          correctOption: 1,
          explanation: 'Immediately disconnecting or isolating the host prevents lateral spread to network shares and adjacent servers.'
        }
      ],
      practicalQuestions: [
        {
          id: 'rd-ch1-pq1',
          order: 1,
          prompt: 'Review the process telemetry below. Which process is actively encrypting files?',
          evidenceContext: {
            type: 'processes',
            data: {
              procs: [
                { pid: 480, name: 'services.sim', cpu: 1, io: 'Low' },
                { pid: 3912, name: 'locker_payload.sim', cpu: 94, io: 'High (Write/Rename)' },
                { pid: 1104, name: 'explorer.sim', cpu: 2, io: 'Low' }
              ]
            }
          },
          choices: [
            'services.sim (PID 480)',
            'locker_payload.sim (PID 3912) due to 94% CPU and massive disk write/rename operations',
            'explorer.sim (PID 1104)',
            'None of the above'
          ],
          correctChoice: 1,
          explanation: 'PID 3912 exhibits typical cryptographic activity with peak CPU utilization and intense disk writes.'
        },
        {
          id: 'rd-ch1-pq2',
          order: 2,
          prompt: 'Which file extension signature indicates active file tampering?',
          evidenceContext: {
            type: 'filesystem',
            data: { files: ['financials_2024.xlsx.locked', 'system32.dll', 'readme_decrypt.txt'] }
          },
          choices: [
            'financials_2024.xlsx.locked (appended .locked extension)',
            'system32.dll',
            'All extensions are normal',
            'None'
          ],
          correctChoice: 0,
          explanation: 'Ransomware typically appends unique extensions (.locked, .encrypted) to affected user documents.'
        }
      ],
      simulator: {
        scenarioId: 'ransomware-outbreak',
        title: 'Ransomware Outbreak & Recovery',
        story: 'Files on the accounting file server are rapidly receiving .locked extensions. Isolate the server, terminate the encryption process, block attacker IPs, and restore from air-gapped snapshots.',
        objectives: ['Isolate infected server', 'Terminate rogue encryption process', 'Restore from clean snapshot'],
        tools: ['hosts', 'ps', 'kill', 'isolate', 'restore', 'report'],
        skills: ['Ransomware Containment', 'Air-gapped Recovery', 'Incident Reporting'],
        defaultDifficulty: 'medium'
      }
    }
  ]
};

const phishingCourse = {
  slug: 'phishing-and-social-engineering',
  title: 'Phishing and Social Engineering',
  description: 'Dissect homograph domains, deceptive email headers, credential harvesting portals, session hijacking, and out-of-band verification procedures.',
  level: 'Beginner',
  order: 3,
  estimatedMinutes: 40,
  badgeName: 'Phishing Sleuth',
  chapters: [
    {
      id: 'ph-ch1-lures',
      slug: 'identifying-phishing',
      title: 'Identifying Phishing Lures & Header Analysis',
      order: 1,
      parTimeSeconds: 180,
      lesson: {
        title: 'Social Engineering & Header Telemetry',
        content: `Phishing attacks use psychological deception (urgency, authority, fear) to trick users into revealing credentials or launching malicious attachments. Examining Return-Path, SPF, DKIM, and DMARC headers reveals spoofed origin servers.`,
        diagramType: 'phishing-headers',
        realWorldExample: 'An email claiming to be from "IT Support" urges immediate password resets via a spoofed link (portal-login-secure.xyz) to harvest corporate SSO credentials.',
        keyTakeaways: [
          'Display names can be easily spoofed; inspect actual sender domains and Return-Path.',
          'Look for urgency triggers ("Action required within 1 hour").',
          'Never verify password requests using the links provided in the email itself.'
        ]
      },
      exercises: [
        {
          id: 'ph-ch1-ex1',
          order: 1,
          question: 'What is a "homograph attack" in phishing?',
          type: 'multiple-choice',
          options: ['Sending two emails at once', 'Using lookalike characters from other alphabets to mimic legitimate domains', 'Attacking using pictures only', 'Phishing phone calls'],
          correctOption: 1,
          explanation: 'Homograph attacks substitute visually identical glyphs (e.g. Cyrillic "а" for Latin "a") to spoof URLs.'
        },
        {
          id: 'ph-ch1-ex2',
          order: 2,
          question: 'Which email authentication mechanism verifies that the sender IP is authorized by the domain?',
          type: 'multiple-choice',
          options: ['HTML', 'SPF (Sender Policy Framework)', 'JPEG', 'SMTP'],
          correctOption: 1,
          explanation: 'SPF publishes a DNS TXT record listing all IP addresses authorized to send email for that domain.'
        },
        {
          id: 'ph-ch1-ex3',
          order: 3,
          question: 'Which header indicates where replies and non-delivery reports are truly sent?',
          type: 'multiple-choice',
          options: ['Subject', 'Return-Path', 'Font-Family', 'Date'],
          correctOption: 1,
          explanation: 'Return-Path (or envelope sender) defines where bounces and verification feedback are routed.'
        },
        {
          id: 'ph-ch1-ex4',
          order: 4,
          question: 'What is the immediate action when an employee submits their password to a phishing page?',
          type: 'multiple-choice',
          options: ['Wait 24 hours to see if anything happens', 'Immediately reset the password and revoke active session tokens', 'Delete the browser history', 'Forward the email to coworkers'],
          correctOption: 1,
          explanation: 'Immediate credential reset and session revocation cuts the attacker access window.'
        },
        {
          id: 'ph-ch1-ex5',
          order: 5,
          question: 'What makes "spear phishing" different from generic phishing?',
          type: 'multiple-choice',
          options: ['It uses spears as attachments', 'It is tailored to a specific person or role with personalized context', 'It is sent only on Mondays', 'It has no links'],
          correctOption: 1,
          explanation: 'Spear phishing uses targeted OSINT intelligence about the victim to enhance believability.'
        }
      ],
      practicalQuestions: [
        {
          id: 'ph-ch1-pq1',
          order: 1,
          prompt: 'Inspect the email headers below. Why is this email spoofed?',
          evidenceContext: {
            type: 'headers',
            data: {
              from: 'Payroll Support <admin@payroll-update.com>',
              returnPath: 'bounce@bad-relay-server.ru',
              spf: 'SoftFail (IP 198.51.100.89 not authorized)'
            }
          },
          choices: [
            'From address and Return-Path do not match, and SPF failed',
            'The subject contains numbers',
            'The date is in UTC',
            'None'
          ],
          correctChoice: 0,
          explanation: 'A mismatch between sender and Return-Path combined with an SPF SoftFail indicates unauthorized spoofing.'
        },
        {
          id: 'ph-ch1-pq2',
          order: 2,
          prompt: 'The email lures the user to: "http://login.micro-soft-sso.xyz". Is this domain legitimate?',
          evidenceContext: {
            type: 'network',
            data: { targetUrl: 'http://login.micro-soft-sso.xyz' }
          },
          choices: [
            'Yes, it mentions microsoft',
            'No, it uses hyphenated keywords under an untrusted .xyz TLD to harvest credentials',
            'Yes, HTTP is safe',
            'None'
          ],
          correctChoice: 1,
          explanation: 'Phishing operators register keyword-stuffed lookalike domains on cheap TLDs to impersonate authentic SSO portals.'
        }
      ],
      simulator: {
        scenarioId: 'phishing-attack',
        title: 'Phishing Attack Investigation',
        story: 'An executive reported receiving an urgent payroll update request. Inspect the email headers, trace the harvesting portal IP, block the malicious gateway, and reset compromised credentials.',
        objectives: ['Inspect mail headers', 'Identify rogue domain and IP', 'Block phishing server', 'Reset credentials'],
        tools: ['inbox', 'headers', 'block', 'reset-password', 'report'],
        skills: ['Header Deobfuscation', 'Credential Rotation', 'Perimeter Blocking'],
        defaultDifficulty: 'easy'
      }
    }
  ]
};

const trojansWormsBotnetsCourse = {
  slug: 'trojans-worms-and-botnets',
  title: 'Trojans, Worms and Botnets',
  description: 'Track rogue droppers, network self-replication, C2 heartbeat beacons, botmaster takedowns, and sinkhole routing techniques.',
  level: 'Intermediate',
  order: 4,
  estimatedMinutes: 55,
  badgeName: 'Swarm Buster',
  chapters: [
    {
      id: 'twb-ch1-network-worms',
      slug: 'worm-containment',
      title: 'Worm Lateral Spread & Port Filtering',
      order: 1,
      parTimeSeconds: 210,
      lesson: {
        title: 'Autonomous Replication Over Networks',
        content: `Worms replicate across networks without human intervention by exploiting protocol vulnerabilities in exposed ports (e.g. SMB port 445, RPC port 135). Immediate network isolation and protocol firewall filtering halts propagation.`,
        diagramType: 'worm-spread',
        realWorldExample: 'Conficker in 2008 infected millions of devices globally by exploiting an MS08-067 buffer overflow in the Server service.',
        keyTakeaways: [
          'Worms require no clicking; unpatched network sockets are their primary attack surface.',
          'Isolating infected subnet nodes is the highest priority.',
          'Closing or firewalling unused management ports prevents spread.'
        ]
      },
      exercises: [
        {
          id: 'twb-ch1-ex1',
          order: 1,
          question: 'How do network worms spread between systems?',
          type: 'multiple-choice',
          options: ['User opens email attachments', 'Autonomous exploitation of network services', 'Physically moving hard drives', 'User reboots the computer'],
          correctOption: 1,
          explanation: 'Worms scan subnets and autonomously send exploit packets to vulnerable network services.'
        },
        {
          id: 'twb-ch1-ex2',
          order: 2,
          question: 'Which port is famously exploited by SMB-based worms like WannaCry and EternalBlue?',
          type: 'multiple-choice',
          options: ['Port 80', 'Port 445', 'Port 53', 'Port 22'],
          correctOption: 1,
          explanation: 'TCP Port 445 is the standard Microsoft Directory Services / SMB network share port.'
        },
        {
          id: 'twb-ch1-ex3',
          order: 3,
          question: 'What is the purpose of sinkholing a botnet C2 domain?',
          type: 'multiple-choice',
          options: ['Throwing servers in the ocean', 'Redirecting bot traffic to a controlled research server to prevent attacks', 'Making bots run faster', 'Deleting all files on the bots'],
          correctOption: 1,
          explanation: 'DNS sinkholing reroutes malicious queries to a safe IP controlled by defenders.'
        },
        {
          id: 'twb-ch1-ex4',
          order: 4,
          question: 'What is a "botmaster" in a botnet architecture?',
          type: 'multiple-choice',
          options: ['The computer manufacturer', 'The threat actor controlling the zombie fleet', 'An antivirus engine', 'A network cable'],
          correctOption: 1,
          explanation: 'The botmaster issues commands to the botnet swarm via C2 servers.'
        },
        {
          id: 'twb-ch1-ex5',
          order: 5,
          question: 'Why do botnets frequently communicate on regular intervals (heartbeats)?',
          type: 'multiple-choice',
          options: ['To measure battery level', 'To check for new instructions from the C2 server', 'To warm up the processor', 'To play music'],
          correctOption: 1,
          explanation: 'Heartbeat beacons allow zombies to notify the C2 that they are online and ready to receive instructions.'
        }
      ],
      practicalQuestions: [
        {
          id: 'twb-ch1-pq1',
          order: 1,
          prompt: 'Examine netstat telemetry below. Which connection indicates SMB worm replication?',
          evidenceContext: {
            type: 'network',
            data: {
              sockets: [
                { local: '192.168.1.101:49152', remote: '192.168.1.20:445', state: 'SYN_SENT' },
                { local: '192.168.1.101:50110', remote: '8.8.8.8:53', state: 'ESTABLISHED' }
              ]
            }
          },
          choices: [
            '192.168.1.101:49152 -> 192.168.1.20:445 (Targeting internal port 445 SMB)',
            '8.8.8.8:53 DNS query',
            'Neither is anomalous',
            'None'
          ],
          correctChoice: 0,
          explanation: 'Outbound SYN_SENT requests targeting adjacent internal hosts on port 445 indicate lateral worm scanning.'
        },
        {
          id: 'twb-ch1-pq2',
          order: 2,
          prompt: 'Two workstations (WS-A and WS-B) share identical outbound TCP sessions to 198.51.100.99:6667. What threat architecture does this represent?',
          evidenceContext: {
            type: 'network',
            data: { c2: '198.51.100.99:6667' }
          },
          choices: [
            'Legitimate web browsing',
            'Centralized Botnet C2 (IRC relay)',
            'Printer sharing',
            'None'
          ],
          correctChoice: 1,
          explanation: 'Coordinated egress connections on port 6667 to external hosts indicate IRC botnet orchestration.'
        }
      ],
      simulator: {
        scenarioId: 'worm-spread',
        title: 'Worm Lateral Spread Containment',
        story: 'A self-replicating worm is probing port 445 across the internal subnet. Isolate infected nodes, terminate the replication process, and apply security patches.',
        objectives: ['Isolate infected workstation', 'Terminate worm daemon', 'Block replication port 445', 'Patch vulnerability'],
        tools: ['hosts', 'ps', 'kill', 'isolate', 'block', 'patch', 'report'],
        skills: ['Worm Containment', 'Lateral Movement Defense', 'Patch Management'],
        defaultDifficulty: 'medium'
      }
    }
  ]
};

const incidentResponseCourse = {
  slug: 'incident-response-basics',
  title: 'Incident Response Basics',
  description: 'Master the 5 core IR phases: Identify anomalous vectors, Contain active spread, Eradicate payloads, Recover clean services, and Review post-mortems.',
  level: 'Advanced',
  order: 5,
  estimatedMinutes: 70,
  badgeName: 'Incident Commander',
  chapters: [
    {
      id: 'ir-ch1-lifecycle',
      slug: 'ir-phases',
      title: 'The 5 Incident Response Phases',
      order: 1,
      parTimeSeconds: 270,
      lesson: {
        title: 'NIST & SANS Incident Response Methodologies',
        content: `Effective incident response follows 5 structured phases: (1) Identify: verify scope and anomalies, (2) Contain: isolate infected endpoints to limit blast radius, (3) Eradicate: purge malware binaries and backdoors, (4) Recover: restore clean operations from immutable backups, (5) Review: document post-incident lessons learned.`,
        diagramType: 'ir-pipeline',
        realWorldExample: 'During the SolarWinds supply-chain breach, responders systematically isolated compromised servers, severed C2 egress, analyzed binary artifacts, and rebuilt directory trust architectures.',
        keyTakeaways: [
          'Never jump straight to eradication before containment is secured.',
          'Preserve volatile evidence (memory, active sockets) before rebooting.',
          'Post-incident review prevents recurrence of the initial root cause.'
        ]
      },
      exercises: [
        {
          id: 'ir-ch1-ex1',
          order: 1,
          question: 'What is the correct sequence of Incident Response phases?',
          type: 'multiple-choice',
          options: [
            'Eradicate -> Review -> Recover -> Identify',
            'Identify -> Contain -> Eradicate -> Recover -> Review',
            'Contain -> Delete -> Reboot -> Forget',
            'Review -> Identify -> Contain -> Ignore'
          ],
          correctOption: 1,
          explanation: 'The standard methodology is: Identify, Contain, Eradicate, Recover, and Review.'
        },
        {
          id: 'ir-ch1-ex2',
          order: 2,
          question: 'Why must containment occur before eradication?',
          type: 'multiple-choice',
          options: [
            'To allow attackers to delete more files',
            'To prevent the attacker from noticing cleanup and launching secondary payloads or deeper persistence',
            'Because eradication is illegal',
            'It does not matter which comes first'
          ],
          correctOption: 1,
          explanation: 'Containment severs attacker control so cleanup can proceed without active adversary interference.'
        },
        {
          id: 'ir-ch1-ex3',
          order: 3,
          question: 'What is the purpose of the "Review / Lessons Learned" phase?',
          type: 'multiple-choice',
          options: [
            'Assign blame to junior staff',
            'Analyze what went wrong, update playbooks, and close security gaps to prevent recurrence',
            'Issue press releases only',
            'Delete all log files'
          ],
          correctOption: 1,
          explanation: 'Post-mortems ensure organizational learning and remediation of root vulnerabilities.'
        },
        {
          id: 'ir-ch1-ex4',
          order: 4,
          question: 'What is volatile data in digital forensics?',
          type: 'multiple-choice',
          options: [
            'Data stored on printed paper',
            'Data in RAM, network connections, and CPU registers that is lost when power is cycled',
            'Files stored on CD-ROM',
            'Data in encrypted emails'
          ],
          correctOption: 1,
          explanation: 'Volatile data resides in active system memory and evaporates upon reboot.'
        },
        {
          id: 'ir-ch1-ex5',
          order: 5,
          question: 'What is a "blast radius" in cyber incident response?',
          type: 'multiple-choice',
          options: [
            'The physical explosion size of a computer',
            'The total extent of systems, data, and users affected by a security breach',
            'The speed of internet traffic',
            'The distance to the firewall'
          ],
          correctOption: 1,
          explanation: 'Blast radius defines the total compromised footprint within an enterprise environment.'
        }
      ],
      practicalQuestions: [
        {
          id: 'ir-ch1-pq1',
          order: 1,
          prompt: 'An ongoing breach shows active C2 beaconing and file encryption on two hosts. What is your immediate priority action?',
          evidenceContext: {
            type: 'logs',
            data: { breachStatus: 'Active Egress & Encryption in Progress' }
          },
          choices: [
            'Phase 2 CONTAIN: Isolate the hosts and block the attacker gateway IP',
            'Format the file servers',
            'Write the post-mortem report',
            'None'
          ],
          correctChoice: 0,
          explanation: 'Active spread must be immediately contained before eradication or recovery can succeed.'
        },
        {
          id: 'ir-ch1-pq2',
          order: 2,
          prompt: 'After killing the malicious processes, files remain encrypted. How should recovery proceed?',
          evidenceContext: {
            type: 'filesystem',
            data: { filesState: 'Encrypted' }
          },
          choices: [
            'Pay the extortion fee',
            'Phase 4 RECOVER: Restore clean, verified immutable backup snapshots',
            'Restart the computer',
            'None'
          ],
          correctChoice: 1,
          explanation: 'Safe recovery relies on verified, untainted immutable backup snapshots.'
        }
      ],
      simulator: {
        scenarioId: 'incident-response',
        title: 'Enterprise Incident Response Operations',
        story: 'Execute all 5 IR stages: Identify compromised nodes, Contain lateral spread and block attacker IPs, Eradicate payloads, Recover clean snapshots, and Review incident findings.',
        objectives: ['Identify threat vectors', 'Contain spread', 'Eradicate malware', 'Restore clean services', 'Submit IR report'],
        tools: ['hosts', 'ps', 'netstat', 'isolate', 'block', 'kill', 'quarantine', 'restore', 'report'],
        skills: ['Incident Command', 'Full IR Lifecycle', 'Disaster Recovery'],
        defaultDifficulty: 'hard'
      }
    }
  ]
};

const ALL_COURSES = [
  malwareFundamentalsCourse,
  ransomwareDefenseCourse,
  phishingCourse,
  trojansWormsBotnetsCourse,
  incidentResponseCourse
];

module.exports = {
  malwareFundamentalsCourse,
  ransomwareDefenseCourse,
  phishingCourse,
  trojansWormsBotnetsCourse,
  incidentResponseCourse,
  ALL_COURSES
};
