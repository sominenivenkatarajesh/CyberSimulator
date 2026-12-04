import hashlib
from database.seed.course_books_part1 import CURRICULUM_PART1
from database.seed.course_books_part2 import CURRICULUM_PART2
from database.seed.course_books_part3 import CURRICULUM_PART3
from database.seed.cyber_courses_catalog import COURSES_40_DATA, ALL_40_TOPICS

COMBINED_CURRICULUM = {**CURRICULUM_PART1, **CURRICULUM_PART2, **CURRICULUM_PART3}

LEVEL_CONTEXT = {
    'beginner': {
        'label': 'Tier-1 Triage',
        'frame': 'initial alert classification',
        'scope': 'single endpoint or service entry point',
        'action_focus': 'immediate frontline verification',
    },
    'intermediate': {
        'label': 'Tier-2 SIEM & Protocol Hunt',
        'frame': 'cross-log and protocol correlation',
        'scope': 'multi-host telemetry pipeline',
        'action_focus': 'containment and forensic log confirmation',
    },
    'advanced': {
        'label': 'Tier-3 Incident Command & Architecture',
        'frame': 'evasion analysis and systemic root-cause eradication',
        'scope': 'enterprise control plane',
        'action_focus': 'Zero-Trust architectural remediation',
    },
}

SAFE_EVENTS_BY_CATEGORY = {
    'Malware': [
        'OS vendor signed cumulative security update verified via Authenticode on {asset} during scheduled maintenance window',
        'Endpoint AV/EDR agent reading signed definition databases under System32 without touching user files on {asset}',
        'Approved CI/CD build runner producing reproducible SHA-256 checksum matching release manifest on {asset}',
        'Authorized hardware monitoring driver signed by OEM vendor initialized at boot on {asset}',
    ],
    'Network': [
        'Router BGP/OSPF keepalive packets exchanged at standard 30s intervals between redundant gateway interfaces serving {asset}',
        'Valid internal DNS recursive query answered over authenticated TLS/53 with DNSSEC RRSIG verified for {asset}',
        'Expected DHCP lease renewal (DORA) completed from corporate authoritative DHCP relay subnet for {asset}',
        'TLS 1.3 mutually authenticated service mesh heartbeat completing clean handshake to internal telemetry collector from {asset}',
    ],
    'Web App': [
        'Parameterized prepared statement `$1` bound in database driver cleanly returning zero SQL parser warnings on {asset}',
        'React JSX text node rendering escaped user comment HTML alongside strict Content-Security-Policy nonces on {asset}',
        'Authenticated POST mutation validated against matching Origin header and server-verified CSRF token on {asset}',
        'Valid session identifier regenerated after MFA step-up with `HttpOnly; Secure; SameSite=Lax` flags on {asset}',
    ],
    'Identity & Social': [
        'Inbound partner notification passing SPF, DKIM alignment, and DMARC `p=reject` verification into {asset}',
        'FIDO2/WebAuthn hardware security key signature verified strictly against canonical origin domain before accessing {asset}',
        'User sign-in completing MFA approval from registered corporate device within configured rate thresholds on {asset}',
        'Helpdesk ticket identity change confirmed through out-of-band registered voice callback and dual approval near {asset}',
    ],
    'Enterprise': [
        'Just-in-Time (JIT) PAM elevation approved via ticket ID, logged to SIEM, and automatically expiring after 60 minutes on {asset}',
        'Signed SBOM artifact digest verified in CI pipeline before artifact promotion into staging cluster for {asset}',
        'Scheduled encrypted backup sync transferring expected incremental block deltas to immutable cold vault from {asset}',
        'Approved developer pull request merged only after two peer reviews and passed SAST/SCA gates near {asset}',
    ],
}


def _pick_distinct(candidates, exclude, needed):
    picked = []
    seen = {str(x).strip() for x in exclude}
    for cand in candidates:
        s = str(cand).strip()
        if s and s not in seen:
            seen.add(s)
            picked.append(s)
            if len(picked) >= needed:
                break
    fallbacks = [
        'Normal OS kernel paging heartbeat aligned with baseline telemetry',
        'Approved Read-Only documentation lookup with zero state mutation',
        'Valid DNS lookup for canonical internal CDN endpoint',
        'Scheduled nightly log rotation archiving compressed gz logs cleanly',
    ]
    for fb in fallbacks:
        if len(picked) >= needed:
            break
        if fb not in seen:
            seen.add(fb)
            picked.append(fb)
    return picked


def _build_option_list(correct, distractors, seed_key):
    opts = [str(correct).strip()] + _pick_distinct(distractors, [correct], 3)
    # Deterministic stable shuffle per question ID
    scored = sorted(
        opts,
        key=lambda val: hashlib.sha256(f"{seed_key}::{val}".encode('utf-8')).hexdigest(),
    )
    return scored


def _q_dict(qid, cid, level, mode, topic, qtype, prompt, options, correct, explanation):
    assert correct in options, f"Missing correctAnswer in {qid}"
    assert len(set(options)) == len(options), f"Duplicate option in {qid}"
    return {
        'id': qid,
        'courseId': cid,
        'level': level,
        'mode': mode,
        'topic': topic,
        'type': qtype,
        'prompt': prompt,
        'options': list(options),
        'correctAnswer': correct,
        'explanation': explanation,
    }


def _short(text, limit=135):
    s = ' '.join(str(text or '').split()).strip()
    if len(s) <= limit:
        return s
    cut = s[:limit].rsplit(' ', 1)[0]
    return f"{cut}..."


def build_remaining_39_courses_questions():
    """
    Generate 26 unique, topic-grounded detection/judgment questions per (course, level, mode)
    for all 39 non-ransomware courses (39 * 6 * 26 = 6,084 items), cleanly distinct from
    academy_topics.exercises quizzes.
    """
    topics_by_combo = {}
    for t in ALL_40_TOPICS:
        topics_by_combo.setdefault((t['academyId'], t['level'], t['mode']), []).append(t)

    # Precompute cross-course sibling pools for authentic distractor generation
    course_ids = [c['id'] for c in COURSES_40_DATA]
    sib_telemetries = {c['id']: COMBINED_CURRICULUM[c['id']].get('telemetry', '') for c in COURSES_40_DATA}
    sib_mechanisms = {c['id']: COMBINED_CURRICULUM[c['id']].get('mechanism', '') for c in COURSES_40_DATA}
    sib_def_cmds = {c['id']: COMBINED_CURRICULUM[c['id']].get('defenseCmds', []) for c in COURSES_40_DATA}
    sib_cards = {c['id']: COMBINED_CURRICULUM[c['id']].get('attackCards', []) for c in COURSES_40_DATA}

    out = []
    for c_idx, course in enumerate(COURSES_40_DATA):
        cid = course['id']
        if cid == 'ransomware':
            continue

        title = course['title']
        category = course.get('category', 'Enterprise')
        cur = COMBINED_CURRICULUM[cid]
        asset = cur.get('asset', 'CORE-SRV-01')
        mechanism = cur.get('mechanism', course.get('description', ''))
        telemetry = cur.get('telemetry', f'Anomalous telemetry observed involving {title}')
        books = cur.get('books', ['NIST Cybersecurity Reference'])
        primary_book = books[0] if books else 'Official Security Guidance'
        cards = cur.get('attackCards', [])
        def_cmds = cur.get('defenseCmds', [])
        keywords = cur.get('practicalKeywords', [])

        safe_pool = [s.format(asset=asset) for s in SAFE_EVENTS_BY_CATEGORY.get(category, SAFE_EVENTS_BY_CATEGORY['Enterprise'])]

        # Pick 8 deterministic sibling courses for plausible wrong options
        siblings = []
        for step in range(1, len(course_ids)):
            scid = course_ids[(c_idx + step * 7) % len(course_ids)]
            if scid != cid and scid not in siblings:
                siblings.append(scid)
            if len(siblings) >= 8:
                break

        sib_tels = [_short(sib_telemetries[s], 125) for s in siblings if sib_telemetries.get(s)]
        sib_mechs = [_short(sib_mechanisms[s], 125) for s in siblings if sib_mechanisms.get(s)]
        sib_cmds = [_short(sib_def_cmds[s][0], 115) for s in siblings if sib_def_cmds.get(s)]
        sib_card_descs = [_short(f"{sib_cards[s][0][0]}: {sib_cards[s][0][1]}", 125) for s in siblings if sib_cards.get(s)]

        for level in ('beginner', 'intermediate', 'advanced'):
            lctx = LEVEL_CONTEXT[level]
            for mode in ('attack', 'defense'):
                mode_topics_raw = topics_by_combo.get((cid, level, mode), [])
                raw_book_topics = cur.get('attackTopics' if mode == 'attack' else 'defenseTopics', [])
                # Normalize pairs (title, summary)
                topic_pairs = [
                    (t['title'], t.get('summary') or '') for t in mode_topics_raw
                ] or [(bt[0], bt[1]) for bt in raw_book_topics]
                book_notes = {bt[0]: (bt[2] if len(bt) > 2 else bt[1]) for bt in raw_book_topics}

                c_prefix = f"dq-{cid}-{level}-{mode}"
                combo_qs = []

                def add_q(qtype, topic, prompt, correct, distractors, explanation):
                    n = len(combo_qs) + 1
                    qid = f"{c_prefix}-{n:02d}"
                    if qtype == 'safe_or_malicious':
                        opts = ['Malicious', 'Safe'] if correct == 'Malicious' else ['Safe', 'Malicious']
                    else:
                        opts = _build_option_list(correct, distractors, qid)
                    combo_qs.append(_q_dict(qid, cid, level, mode, topic, qtype, prompt, opts, correct, explanation))

                t0 = topic_pairs[0][0]
                t1 = topic_pairs[1 % len(topic_pairs)][0]
                t2 = topic_pairs[2 % len(topic_pairs)][0]
                t3 = topic_pairs[3 % len(topic_pairs)][0]
                t4 = topic_pairs[4 % len(topic_pairs)][0]
                t5 = topic_pairs[5 % len(topic_pairs)][0]
                t6 = topic_pairs[min(6, len(topic_pairs) - 1)][0]

                c0 = cards[0] if len(cards) > 0 else (f'{title} Stage 1', mechanism, 'T1190')
                c1 = cards[1] if len(cards) > 1 else (f'{title} Stage 2', telemetry, 'T1059')
                c2 = cards[2] if len(cards) > 2 else (f'{title} Stage 3', mechanism, 'T1078')

                d0 = def_cmds[0] if len(def_cmds) > 0 else f'inspect logs and processes on {asset}'
                d1 = def_cmds[1] if len(def_cmds) > 1 else f'audit configuration telemetry on {asset}'
                d2 = def_cmds[2] if len(def_cmds) > 2 else f'contain impacted component on {asset}'
                d3 = def_cmds[3] if len(def_cmds) > 3 else f'harden preventive control policy on {asset}'

                # ---- 8 safe_or_malicious questions ----
                add_q(
                    'safe_or_malicious', t0,
                    f"[{lctx['label']}] Telemetry spike on {asset} during {mode} monitoring: {telemetry}. Classify this observation.",
                    'Malicious', [],
                    f"In {title} telemetry analysis ({primary_book}), these exact log/network indicators signal active exploitation on {asset}."
                )
                add_q(
                    'safe_or_malicious', t0,
                    f"[{lctx['label']}] Routine check on {asset}: {safe_pool[0]}. Classify this observation.",
                    'Safe', [],
                    f"This verified operational baseline on {asset} conforms to change-controlled {category} operations and lacks malicious IOCs."
                )
                add_q(
                    'safe_or_malicious', t1,
                    f"[{lctx['label']}] Alert raised ({c0[2]} · {c0[0]}) on {asset}: {c0[1]} Classify whether this activity is Safe or Malicious.",
                    'Malicious', [],
                    f"{c0[0]} ({c0[2]}) represents a core attack vector for {title} impacting {asset}."
                )
                add_q(
                    'safe_or_malicious', t1,
                    f"[{lctx['label']}] {lctx['action_focus'].capitalize()} audit on {asset}: {safe_pool[1]}. Is this Safe or Malicious?",
                    'Safe', [],
                    f"Expected system/security agent behavior operating strictly within signed enterprise boundaries is benign."
                )
                add_q(
                    'safe_or_malicious', t2,
                    f"[{lctx['label']}] Sensor flagged ({c1[2]} · {c1[0]}) targeting {asset}: {c1[1]} Classify this behavior.",
                    'Malicious', [],
                    f"{c1[0]} matches known {title} progression ({c1[2]}) and requires immediate {mode} validation."
                )
                add_q(
                    'safe_or_malicious', t2,
                    f"[{lctx['label']}] Baseline review on {asset}: {safe_pool[2]}. Classify this activity.",
                    'Safe', [],
                    f"Authenticated, integrity-verified service workflow matching gold baseline on {asset} is normal legitimate operation."
                )
                add_q(
                    'safe_or_malicious', t3,
                    f"[{lctx['label']}] Behavioral rule triggered ({c2[2]} · {c2[0]}) on {asset}: {c2[1]} Safe or Malicious?",
                    'Malicious', [],
                    f"{c2[0]} ({c2[2]}) indicates advanced/subsequent execution behavior associated with {title}."
                )
                add_q(
                    'safe_or_malicious', t4,
                    f"[{lctx['label']}] Hardening audit confirms {asset} operating under: {safe_pool[3]}. Safe or Malicious?",
                    'Safe', [],
                    f"Properly authenticated and policy-compliant {category} behavior confirms safe expected baseline."
                )

                # ---- 10 identify_indicator questions ----
                add_q(
                    'identify_indicator', t0,
                    f"[{lctx['label']}] Which observable telemetry on {asset} specifically alerts SOC teams to active {title}?",
                    _short(telemetry, 130),
                    safe_pool[:2] + sib_tels[:2],
                    f"Only that telemetry pattern reflects {title} activity on {asset}; the remaining choices depict benign baseline or unrelated threats."
                )
                add_q(
                    'identify_indicator', t1,
                    f"[{lctx['label']}] Which technical mechanism explains how attackers succeed in {title} against {asset}?",
                    _short(mechanism, 130),
                    sib_mechs[:4],
                    f"As documented in {primary_book}, {title} abuses this exact mechanism against {asset}."
                )
                add_q(
                    'identify_indicator', t2,
                    f"[{lctx['label']}] In `{t0}`, which technique/indicator directly aligns with MITRE {c0[2]} ({c0[0]})?",
                    _short(f"{c0[0]}: {c0[1]}", 130),
                    sib_card_descs[:4],
                    f"{c0[0]} ({c0[2]}) maps directly to {title} operations against {asset}."
                )
                add_q(
                    'identify_indicator', t3,
                    f"[{lctx['label']}] During {lctx['frame']} for `{t1}`, which forensic clue confirms stage `{c1[0]}` ({c1[2]})?",
                    _short(f"{c1[1]}", 130),
                    [safe_pool[0]] + sib_tels[1:4],
                    f"{c1[0]} ({c1[2]}) surfaces directly through this specific forensic signature on {asset}."
                )
                add_q(
                    'identify_indicator', t4,
                    f"[{lctx['label']}] Which diagnostic command/action is purpose-built to investigate {title} indicators on {asset}?",
                    _short(d0, 125),
                    sib_cmds[:4],
                    f"Running `{_short(d0, 80)}` directly inspects the artifacts impacted during {title} triage."
                )
                add_q(
                    'identify_indicator', t4,
                    f"[{lctx['label']}] Which verification/mitigation command directly enforces containment or defense validation for {title}?",
                    _short(d2, 125),
                    sib_cmds[1:5] or sib_cmds[:4],
                    f"`{_short(d2, 80)}` addresses the active threat surface highlighted across {title} response workflows."
                )
                add_q(
                    'identify_indicator', t5,
                    f"[{lctx['label']}] Which statement accurately captures the focus of `{t2}` in {title}?",
                    _short(topic_pairs[2 % len(topic_pairs)][1], 130),
                    [s for s in sib_mechs[2:6]] + [safe_pool[1]],
                    f"{t2}: {book_notes.get(t2, topic_pairs[2 % len(topic_pairs)][1])}"
                )
                add_q(
                    'identify_indicator', t5,
                    f"[{lctx['label']}] Which indicator best distinguishes `{c2[0]}` ({c2[2]}) from normal {asset} traffic?",
                    _short(c2[1], 130),
                    safe_pool[1:4] + sib_tels[:1],
                    f"While benign operations preserve expected signatures, `{c2[0]}` exhibits this anomalous {c2[2]} marker."
                )
                kw_pair = ', '.join(keywords[:3]) if len(keywords) >= 3 else title
                add_q(
                    'identify_indicator', t6,
                    f"[{lctx['label']}] Auditing {asset} for `{t3}`, which keyword cluster points directly to {title} investigation artifacts?",
                    f"Telemetry & defense checks centered on: {kw_pair}",
                    [
                        f"Telemetry centered on: unrelated printer spooler, monitor EDID, font cache",
                        f"Telemetry centered on: GPU shader cache, audio mixer bitdepth, BIOS date",
                        f"Telemetry centered on: NTP drift offset <= 2ms, mouse polling rate, wallpaper",
                    ],
                    f"Key investigation terms ({kw_pair}) directly correspond to the protocols and logs involved in {title}."
                )
                add_q(
                    'identify_indicator', t6,
                    f"[{lctx['label']}] Which additional operational check validates hardening against {title} on {asset}?",
                    _short(d3, 125),
                    [
                        f"Disable all authentication logging and audit trails on {asset}",
                        f"Expose management ports globally on 0.0.0.0/0 for remote troubleshooting",
                        f"Bypass signature/input validation to reduce latency on {asset}",
                    ],
                    f"Executing `{_short(d3, 80)}` locks down the root weakness exploited by {title}."
                )

                # ---- 8 scenario questions ----
                add_q(
                    'scenario', t0,
                    f"[{lctx['label']} Scenario] A sensor on {asset} raises an alert during {lctx['frame']}: `{_short(telemetry, 110)}`. Which threat class explains these artifacts?",
                    f"{title} exploiting {category} exposure ({c0[2]})",
                    [f"{COURSES_40_DATA[(c_idx + k * 5) % len(COURSES_40_DATA)]['title']} (non-matching telemetry)" for k in (1, 2, 3)],
                    f"Those exact artifacts on {asset} identify {title} ({primary_book})."
                )
                add_q(
                    'scenario', t1,
                    f"[{lctx['label']} Scenario] During {mode} analysis on {lctx['scope']} ({asset}), defenders discover `{c0[0]}` ({c0[2]}). What is the attacker trying to accomplish at this stage?",
                    _short(c0[1], 130),
                    sib_card_descs[1:4] or safe_pool[:3],
                    f"Stage `{c0[0]}` ({c0[2]}) executes: {c0[1]}"
                )
                add_q(
                    'scenario', t2,
                    f"[{lctx['label']} Scenario] Responders observe `{c1[0]}` ({c1[2]}) on {asset} after missed initial detection. Which immediate investigative step aligns with best practice?",
                    _short(d1, 125),
                    [
                        'Reboot host immediately deleting volatile forensic evidence without triage',
                        'Ignore telemetry logs because firewall port 80 remained open',
                        'Whitelist every outbound destination IP across enterprise routers',
                    ],
                    f"`{_short(d1, 80)}` captures authoritative evidence on {asset} without blind destructive resets."
                )
                add_q(
                    'scenario', t3,
                    f"[{lctx['label']} Scenario] Inside module `{t4}`, a team traces how {title} scales across {lctx['scope']}. What core insight guides {mode} decisions here?",
                    _short(topic_pairs[4 % len(topic_pairs)][1], 130),
                    sib_mechs[3:6] + safe_pool[:1],
                    f"`{t4}` highlights: {book_notes.get(t4, topic_pairs[4 % len(topic_pairs)][1])}"
                )
                add_q(
                    'scenario', t4,
                    f"[{lctx['label']} Scenario] Reviewing `{t5}` for {asset}, analysts must distinguish a false positive from genuine {title}. Which condition proves a benign false positive?",
                    safe_pool[0],
                    [_short(telemetry, 125), _short(c0[1], 125), _short(c2[1], 125)],
                    f"Signed, ticket-approved baseline activity lacks the malicious indicators seen in {title}."
                )
                add_q(
                    'scenario', t5,
                    f"[{lctx['label']} Scenario] A post-mortem finds legacy signature filtering missed `{c2[0]}` ({c2[2]}) against {asset}. What architectural lesson from {primary_book} closes this gap?",
                    _short(d3, 125),
                    [
                        'Rely purely on static regex keyword blocklists without structural enforcement',
                        'Ask end users to verify cryptographic hashes manually in chat',
                        'Turn off security telemetry to conserve disk I/O',
                    ],
                    f"Proactive structural control (`{_short(d3, 80)}`) prevents evasion patterns described in {primary_book}."
                )
                add_q(
                    'scenario', t5,
                    f"[{lctx['label']} Scenario] Why does `{t1}` matter critically when securing {asset} against {title}?",
                    _short(topic_pairs[1 % len(topic_pairs)][1], 130),
                    sib_card_descs[:3],
                    f"`{t1}` clarifies: {book_notes.get(t1, topic_pairs[1 % len(topic_pairs)][1])}"
                )
                add_q(
                    'scenario', t6,
                    f"[{lctx['label']} Scenario] Management asks how the SOC confirms {asset} is fully hardened against `{title}` during {lctx['action_focus']}. Which combined proof is strongest?",
                    f"Verify `{_short(d0, 55)}` clean telemetry + enforce `{_short(d3, 60)}` on {asset}",
                    [
                        'Only check that desktop wallpaper looks clean',
                        'Skip validation logs and rely on a single static antivirus scan from last month',
                        'Temporarily disable firewall alerting so dashboards appear green',
                    ],
                    f"Combining forensic verification (`{_short(d0, 55)}`) with durable root hardening (`{_short(d3, 60)}`) ensures genuine containment on {asset}."
                )

                assert len(combo_qs) == 26, f"Expected 26 questions for {c_prefix}, got {len(combo_qs)}"
                out.extend(combo_qs)

    return out
