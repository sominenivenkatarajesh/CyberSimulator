/**
 * ==============================================================================
 * SCENARIO: PHISHING & SOCIAL ENGINEERING (scenarios/phishing.js)
 * Closed browser sandbox. Plain JavaScript objects only. Nothing executed.
 * SAFETY BADGE: "Sandbox: nothing here affects your computer."
 * ==============================================================================
 */

import {
  pick, makeSubnet, docIp, ensureFlags, isolateCommand, blockCommand, hostsCommand,
  inboxCommand, inspectCommand, headersCommand, reportCommand, authLogsCommand, resetPasswordCommand
} from './helpers.js';

const PHISHING_INBOX = [
  {
    id: 'msg-101',
    from: 'it-support@internal-corp.net',
    subject: 'Scheduled Server Maintenance Notice',
    body: 'The directory server will be restarted tonight at 02:00 UTC. No action required.',
    headers: {
      from: 'IT Support <it-support@internal-corp.net>',
      returnPath: '<it-support@internal-corp.net>',
      spf: 'PASS',
      dkim: 'PASS',
      sourceIp: '10.8.0.10'
    },
    malicious: false
  },
  {
    id: 'msg-102',
    from: 'security@paypa1-verification.com',
    subject: 'URGENT: Re-authenticate your corporate SSO account immediately',
    body: 'Your Single Sign-On credentials have expired. Click here to confirm identity: http://login-verify-sso.top/auth',
    headers: {
      from: 'Corporate Security <security@paypa1-verification.com>',
      returnPath: '<bounce@smtp-spammer.ru>',
      spf: 'FAIL (Sender IP 198.51.100.99 not in SPF record)',
      dkim: 'FAIL (Signature invalid)',
      sourceIp: '198.51.100.99'
    },
    malicious: true,
    targetedUser: 'jdoe',
    attackerIp: '198.51.100.99'
  },
  {
    id: 'msg-103',
    from: 'newsletter@cyber-monthly.org',
    subject: 'October Cyber Defense Digest',
    body: 'Read this month’s latest cybersecurity insights and vulnerability analysis.',
    headers: {
      from: 'Cyber Digest <newsletter@cyber-monthly.org>',
      returnPath: '<newsletter@cyber-monthly.org>',
      spf: 'PASS',
      dkim: 'PASS',
      sourceIp: '104.22.14.9'
    },
    malicious: false
  },
  {
    id: 'msg-104',
    from: 'hr@internal-corp.net',
    subject: 'Holiday Schedule & Timesheet Approval',
    body: 'Please make sure all timesheets are approved prior to Friday close-of-business.',
    headers: {
      from: 'HR Department <hr@internal-corp.net>',
      returnPath: '<hr@internal-corp.net>',
      spf: 'PASS',
      dkim: 'PASS',
      sourceIp: '10.8.0.12'
    },
    malicious: false
  }
];

export function createPhishing() {
  return {
    id: 'phishing-attack',
    title: 'Phishing & Credential Theft Response',
    icon: '🎣',
    blurb: 'A deceptive credential-harvesting email bypassed perimeter filtering. Inspect headers, report the lure, isolate compromised endpoints, and rotate user credentials.',
    defaultDifficulty: 'medium',
    estimatedMinutes: 5,
    baseSeconds: 240,
    story: 'Employees reported a suspicious urgency email impersonating Corporate Security. Analyze message headers for spoofing, purge the lure, trace the compromised user account in authentication logs, reset the compromised password, and block the attacker IP.',
    hints: [
      'Use "inbox" to view the mail queue, then "inspect <msg-id>" or "headers <msg-id>" to examine SPF/DKIM verification.',
      'A spoofed sender will show SPF: FAIL and an anomalous Return-Path.',
      'Use "report <msg-id>" to quarantine the email.',
      'Use "auth-logs" to see which user clicked the phishing link, then run "reset-password <user>" and "block <ip>".'
    ],
    explanation: 'Phishing attacks rely on social engineering and deceptive email headers (typosquatted domains, failing SPF/DKIM). Once credentials are leaked, incident responders must invalidate active sessions and block the adversary egress IP.',
    prevention: 'Deploy strict DMARC enforcement (p=reject), train staff to inspect full email headers, and enforce FIDO2 WebAuthn hardware security keys resistant to AitM proxy attacks.',
    intro() {
      return [
        '[SANDBOX ACTIVE] Mail Gateway & Authentication Sandbox initialized.',
        'Suspicious credential harvesting emails have landed in employee inboxes.',
        'Primary Objectives: (1) Find and report phishing lure, (2) Reset compromised credentials, (3) Block attacker IP.',
        'Commands available: inbox, inspect <id>, headers <id>, report <id>, auth-logs, reset-password <user>, block <ip>, hint, help.'
      ];
    },
    openingAlerts() {
      return [
        'MAIL GATEWAY: High volume of inbound emails with mismatched Return-Path.',
        'AUTH TELEMETRY: Anomalous login attempt detected from external IP 198.51.100.99.'
      ];
    },
    setup(ctx) {
      const ip = makeSubnet(ctx.rng);
      const attackerIp = '198.51.100.99';

      const state = ensureFlags({
        badIps: [attackerIp],
        reportedMsg: null,
        userPasswordReset: false,
        links: [
          ['gw', 'mail'], ['mail', 'ws-a'], ['mail', 'ws-b']
        ],
        hosts: [
          { id: 'gw', name: 'GW', ip: ip(1), role: 'gateway', infected: false, isolated: false },
          { id: 'mail', name: 'MAIL-EXCH', ip: ip(15), role: 'mail', infected: false, isolated: false },
          { id: 'ws-a', name: 'WS-JDOE', ip: ip(41), role: 'workstation', infected: true, isolated: false },
          { id: 'ws-b', name: 'WS-FINANCE', ip: ip(42), role: 'workstation', infected: false, isolated: false }
        ],
        inbox: PHISHING_INBOX.map((m) => ({ ...m, quarantined: false })),
        authLogs: [
          { time: '14:22:10', user: 'jdoe', ip: '10.8.0.41', action: 'LOGIN_SUCCESS', status: 'OK' },
          { time: '14:31:05', user: 'jdoe', ip: attackerIp, action: 'SESSION_HIJACK_ATTEMPT', status: 'ANOMALOUS_LOCATION' },
          { time: '14:35:40', user: 'finance_lead', ip: '10.8.0.42', action: 'LOGIN_SUCCESS', status: 'OK' }
        ]
      });

      return state;
    },
    tick(state, ctx) {
      const messages = [];
      state.unauthorizedAccess = state.unauthorizedAccess || 0;

      const attackerBlocked = state.firewall.blocked.includes('198.51.100.99');
      const pwdReset = state.userPasswordReset;

      if (!attackerBlocked && !pwdReset) {
        state.unauthorizedAccess += (ctx.difficulty === 'hard' ? 5 : 2);
        if (state.unauthorizedAccess >= 100) {
          state.failed = true;
          messages.push('CRITICAL FAILURE: Attacker accessed executive payroll files using stolen session.');
        } else if (state.unauthorizedAccess === 60) {
          messages.push('ALERT: Attacker authenticated to customer CRM database.');
        }
      }

      return { messages, failed: state.failed };
    },
    checkDone(state) {
      const lureQuarantined = state.inbox.some((m) => m.malicious && m.quarantined);
      const attackerBlocked = state.badIps.every((ip) => state.firewall.blocked.includes(ip));
      const passwordReset = state.userPasswordReset === true;

      return lureQuarantined && attackerBlocked && passwordReset;
    },
    commands() {
      return [
        hostsCommand(),
        inboxCommand(),
        inspectCommand(),
        headersCommand(),
        reportCommand(),
        authLogsCommand(),
        resetPasswordCommand(),
        blockCommand(),
        isolateCommand()
      ];
    },
    items() {
      return [
        { id: 'lure', label: 'Inspect headers and report phishing message', done: (s) => s.inbox.some((m) => m.malicious && m.quarantined) },
        { id: 'pwd', label: 'Identify compromised user in auth logs and reset password', done: (s) => s.userPasswordReset === true },
        { id: 'block', label: 'Block attacker harvest IP on perimeter firewall', done: (s) => s.badIps.every((ip) => s.firewall.blocked.includes(ip)) }
      ];
    }
  };
}
