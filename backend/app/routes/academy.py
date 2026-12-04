import copy
import datetime
import secrets
import uuid
from flask import Blueprint, request, jsonify
from app.middleware.auth import get_current_user_from_req, require_auth
from database.connection import get_db, get_in_memory_store
from database.seed.academy_data import VICTIM_ENVIRONMENT_TEMPLATE, KILL_CHAIN_STAGES, TECHNIQUE_CARDS
from database.seed.academy_modules import ATTACK_MODULES, DEFENSE_MODULES
from database.seed.academy_topics_data import ACADEMY_METADATA, RANSOMWARE_TOPICS
from database.seed.cyber_courses_catalog import ALL_40_METADATA, ALL_40_TOPICS
from app.routes.payments import get_user_course_access_map, has_active_level_access

academy_bp = Blueprint('academy', __name__)

CHALLENGE_PRESETS = [
    {
        'id': 'preset_wannacry',
        'name': 'Rapid SMB Worm Outbreak',
        'sequence': {
            'initial_access': 'ia_smb_vuln',
            'execution': 'ex_lolbin',
            'privilege_escalation': 'pe_token',
            'discovery': 'di_shares',
            'lateral_movement': 'lm_smb',
            'exfiltration': 'ef_skip',
            'encryption': 'en_fast',
            'ransom_note': 'rn_readme'
        }
    },
    {
        'id': 'preset_double_extort',
        'name': 'Targeted Double-Extortion Intrusion',
        'sequence': {
            'initial_access': 'ia_phishing',
            'execution': 'ex_ps',
            'privilege_escalation': 'pe_creds',
            'discovery': 'di_backup',
            'lateral_movement': 'lm_psexec',
            'exfiltration': 'ef_https',
            'encryption': 'en_hybrid',
            'ransom_note': 'rn_leak'
        }
    }
]


def _get_cards_map():
    return {c['id']: c for c in TECHNIQUE_CARDS}


def _build_range_state(sequence_dict):
    cards_map = _get_cards_map()
    env = copy.deepcopy(VICTIM_ENVIRONMENT_TEMPLATE)
    chosen_cards = []
    for stage in KILL_CHAIN_STAGES:
        cid = sequence_dict.get(stage['id'])
        if not cid or cid not in cards_map or cards_map[cid]['stage'] != stage['id']:
            return None, None, f"Invalid or missing card for stage {stage['label']}"
        chosen_cards.append(cards_map[cid])

    # Deterministic entry host based on Initial Access card
    ia_card = chosen_cards[0]
    if ia_card['id'] == 'ia_phishing':
        entry_host_id = 'ws-b'
        entry_label = 'Phishing email attachment'
        entry_detail = 'A user on WS-HR-02 opened an invoice attachment delivered via MAIL-01.'
    elif ia_card['id'] == 'ia_rdp':
        entry_host_id = 'ws-a'
        entry_label = 'Exposed RDP brute-force'
        entry_detail = 'An attacker guessed weak RDP credentials on WS-FIN-01.'
    else:
        entry_host_id = 'ws-c'
        entry_label = 'Exploited SMBv1 service'
        entry_detail = 'Unpatched SMBv1 port 445 on WS-ENG-03 was exploited remotely.'

    for h in env['hosts']:
        h['infected'] = (h['id'] == entry_host_id)
        h['isolated'] = False
        h['cleaned'] = False

    c2_ip = '198.51.100.44'
    proc_name = 'vaultlock.sim' if any(c['id'] == 'en_hybrid' for c in chosen_cards) else 'cryptfast.sim'

    # Pattern matching for Impact Analysis
    tags = [c.get('patternTag') for c in chosen_cards]
    if 'wannacry' in tags and sequence_dict.get('lateral_movement') == 'lm_smb':
        pattern_match = 'WannaCry-style self-propagating pattern (Exploit SMB + worm lateral spread)'
    elif sequence_dict.get('exfiltration') in ('ef_https', 'ef_dns') or sequence_dict.get('ransom_note') == 'rn_leak':
        pattern_match = 'Modern Double-Extortion RaaS pattern (Data exfiltration + encryption + leak threat)'
    else:
        pattern_match = 'Opportunistic Workstation Crypto-Ransomware pattern'

    vss_wiped = (sequence_dict.get('encryption') == 'en_hybrid')
    exfil_mb = 48 if sequence_dict.get('exfiltration') == 'ef_https' else (12 if sequence_dict.get('exfiltration') == 'ef_dns' else 0)

    timeline_events = [
        {'t': 0, 'stage': 'Initial Access', 'text': entry_detail},
        {'t': 2, 'stage': 'Execution', 'text': f"{chosen_cards[1]['title']} spawned {proc_name} on {entry_host_id.upper()}."},
        {'t': 4, 'stage': 'Privilege Escalation', 'text': f"{chosen_cards[2]['title']} elevated privileges."},
        {'t': 6, 'stage': 'Discovery', 'text': f"{chosen_cards[3]['title']} mapped internal shares and servers."},
        {'t': 8, 'stage': 'Lateral Movement', 'text': f"{chosen_cards[4]['title']} queued lateral propagation across subnet."},
        {'t': 10, 'stage': 'Exfiltration', 'text': f"{chosen_cards[5]['title']} ({exfil_mb} MB staged)." if exfil_mb else 'Skipped exfiltration.'},
        {'t': 12, 'stage': 'Encryption', 'text': f"{chosen_cards[6]['title']} started encrypting target files."},
        {'t': 14, 'stage': 'Ransom Note', 'text': f"{chosen_cards[7]['title']} dropped simulated ransom banner."}
    ]

    ransom_note = (
        "=== SIMULATED TRAINING BANNER (NOT REAL RANSOMWARE) ===\n"
        f"Pattern: {pattern_match}\n"
        "All files on compromised hosts have been simulated as locked (.locked).\n"
        "In a real incident: disconnect infected hosts immediately and restore from offline immutable backups."
    )

    state = {
        'hosts': env['hosts'],
        'links': env['links'],
        'shares': env['shares'],
        'entryHostId': entry_host_id,
        'entryLabel': entry_label,
        'entryDetail': entry_detail,
        'procName': proc_name,
        'badIps': [c2_ip],
        'c2': c2_ip,
        'vssWiped': vss_wiped,
        'exfilMb': exfil_mb,
        'patternMatch': pattern_match,
        'ransomNote': ransom_note,
        'timelineEvents': timeline_events,
        'sequence': sequence_dict,
        'cards': [{'id': c['id'], 'stage': c['stage'], 'title': c['title'], 'mitre': c['mitre']} for c in chosen_cards],
        'processes': [
            {'pid': 4210, 'name': proc_name, 'host': entry_host_id, 'cpu': 68, 'alive': True, 'malicious': True},
            {'pid': 1104, 'name': 'mail-client', 'host': 'ws-b', 'cpu': 2, 'alive': True, 'malicious': False},
            {'pid': 1288, 'name': 'backup-agent', 'host': 'backup', 'cpu': 4, 'alive': True, 'malicious': False}
        ],
        'connections': [
            {'proto': 'TCP', 'host': entry_host_id, 'pid': 4210, 'remote': c2_ip, 'state': 'ESTAB', 'malicious': True, 'active': True}
        ],
        'firewall': {'blocked': []}
    }
    return state, pattern_match, None


@academy_bp.route('/overview', methods=['GET'])
@require_auth
def get_academy_overview():
    user = get_current_user_from_req()
    username = user.get('username')
    db = get_db()

    attack_done = []
    defense_done = []
    challenge_wins = 0

    if db is not None:
        prog = db.progress.find_one({'username': username, 'courseId': 'ransomware-academy'})
        if prog:
            attack_done = list(prog.get('attackModulesDone') or [])
            defense_done = list(prog.get('defenseModulesDone') or [])
        challenge_wins = db.sessions.count_documents({'username': username, 'mode': 'challenge', 'result': 'won'})

    attack_pct = round((len(attack_done) / 10) * 100)
    defense_pct = round((len(defense_done) / 10) * 100)
    combined_pct = round(((len(attack_done) + len(defense_done)) / 20) * 100)

    return jsonify({
        'success': True,
        'overview': {
            'attackModulesDone': attack_done,
            'defenseModulesDone': defense_done,
            'attackPercent': attack_pct,
            'defensePercent': defense_pct,
            'combinedPercent': combined_pct,
            'challengeWins': challenge_wins
        }
    })


@academy_bp.route('/environment', methods=['GET'])
@require_auth
def get_victim_environment():
    db = get_db()
    env_doc = db.victim_environments.find_one({'id': 'corp-net-v1'}, {'_id': 0}) if db is not None else None
    if not env_doc:
        env_doc = dict(VICTIM_ENVIRONMENT_TEMPLATE)
    return jsonify({'success': True, 'environment': env_doc})


@academy_bp.route('/techniques', methods=['GET'])
@require_auth
def get_technique_cards():
    db = get_db()
    cards = list(db.technique_cards.find({}, {'_id': 0})) if db is not None else []
    if not cards:
        cards = list(TECHNIQUE_CARDS)
    return jsonify({'success': True, 'stages': KILL_CHAIN_STAGES, 'cards': cards})


@academy_bp.route('/modules/<path_name>', methods=['GET'])
@require_auth
def get_path_modules(path_name):
    user = get_current_user_from_req()
    username = user.get('username')
    if path_name not in ('attack', 'defense'):
        return jsonify({'success': False, 'error': 'Invalid path'}), 400

    raw_mods = ATTACK_MODULES if path_name == 'attack' else DEFENSE_MODULES
    clean_mods = []
    for m in raw_mods:
        mc = dict(m)
        mc['quiz'] = [{'q': q['q'], 'options': q['options']} for q in m.get('quiz', [])]
        if m.get('practical'):
            mc['practical'] = {'prompt': m['practical']['prompt']}
        clean_mods.append(mc)

    done_ids = []
    db = get_db()
    if db is not None:
        prog = db.progress.find_one({'username': username, 'courseId': 'ransomware-academy'})
        if prog:
            field = 'attackModulesDone' if path_name == 'attack' else 'defenseModulesDone'
            done_ids = list(prog.get(field) or [])

    return jsonify({'success': True, 'modules': clean_mods, 'completedIds': done_ids})


@academy_bp.route('/modules/<module_id>/evaluate', methods=['POST'])
@require_auth
def evaluate_academy_module(module_id):
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}

    mod = next((m for m in ATTACK_MODULES + DEFENSE_MODULES if m['id'] == module_id), None)
    if not mod:
        return jsonify({'success': False, 'error': 'Module not found'}), 404

    quiz = mod.get('quiz', [])
    answers = data.get('answers', {})
    correct_count = 0
    for idx, q in enumerate(quiz):
        if answers.get(str(idx)) == q['answer'] or answers.get(idx) == q['answer']:
            correct_count += 1

    quiz_passed = (correct_count >= max(1, len(quiz) - 1)) if quiz else True

    practical_passed = True
    practical_feedback = ''
    if mod.get('practical'):
        text = str(data.get('practicalAnswer', '')).strip().lower()
        kws = mod['practical'].get('keywords', [])
        hits = [kw for kw in kws if kw in text]
        practical_passed = len(hits) >= (2 if mod.get('isAssessment') else 1)
        practical_feedback = (
            f"Matched key concepts: {', '.join(hits)}" if practical_passed
            else f"Include core defensive/kill-chain concepts (e.g. {', '.join(kws[:3])})."
        )

    passed = quiz_passed and practical_passed
    db = get_db()
    if passed and db is not None:
        field = 'attackModulesDone' if mod['path'] == 'attack' else 'defenseModulesDone'
        now_iso = datetime.datetime.utcnow().isoformat()
        db.progress.update_one(
            {'username': username, 'courseId': 'ransomware-academy'},
            {
                '$addToSet': {field: module_id},
                '$set': {'updatedAt': now_iso, 'lastUpdated': now_iso}
            },
            upsert=True
        )

    return jsonify({
        'success': True,
        'passed': passed,
        'correctCount': correct_count,
        'totalQuestions': len(quiz),
        'practicalPassed': practical_passed,
        'practicalFeedback': practical_feedback
    })


@academy_bp.route('/attack/launch', methods=['POST'])
@require_auth
def launch_attack_simulation():
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}
    sequence = data.get('sequence') or {}
    available_for_defense = bool(data.get('availableForDefense', True))

    state, pattern_match, err = _build_range_state(sequence)
    if err:
        return jsonify({'success': False, 'error': err}), 400

    attack_id = secrets.token_hex(3).upper()
    range_id = str(uuid.uuid4())
    session_id = str(uuid.uuid4())
    now_iso = datetime.datetime.utcnow().isoformat()

    range_doc = {
        'id': range_id,
        'attackId': attack_id,
        'templateId': 'corp-net-v1',
        'state': state,
        'patternMatch': pattern_match,
        'createdBy': username,
        'availableForDefense': available_for_defense,
        'linkedDefenseSessionId': None,
        'mode': 'attack',
        'createdAt': now_iso,
        'updatedAt': now_iso
    }

    session_doc = {
        'sessionId': session_id,
        'userId': str(user.get('_id') or username),
        'username': username,
        'simulatorId': 'ransomware',
        'attackType': 'ransomware',
        'mode': 'attack',
        'linkedRangeInstanceId': range_id,
        'attackId': attack_id,
        'status': 'completed',
        'result': 'won',
        'score': 500,
        'accuracy': 100,
        'timeTaken': 15,
        'startedAt': now_iso,
        'endedAt': now_iso
    }

    db = get_db()
    if db is not None:
        db.range_instances.insert_one(dict(range_doc))
        db.sessions.insert_one(dict(session_doc))
        db.progress.update_one(
            {'username': username, 'courseId': 'ransomware-academy'},
            {
                '$addToSet': {'attackModulesDone': 'atk-7'},
                '$set': {'updatedAt': now_iso, 'lastUpdated': now_iso}
            },
            upsert=True
        )

    range_doc.pop('_id', None)
    return jsonify({
        'success': True,
        'attackId': attack_id,
        'sessionId': session_id,
        'rangeInstance': range_doc
    }), 201


@academy_bp.route('/range/<attack_id>/visibility', methods=['PATCH'])
@require_auth
def update_range_visibility(attack_id):
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}
    available = bool(data.get('availableForDefense', False))

    db = get_db()
    if db is not None:
        res = db.range_instances.update_one(
            {'attackId': attack_id.upper(), 'createdBy': username},
            {'$set': {'availableForDefense': available, 'updatedAt': datetime.datetime.utcnow().isoformat()}}
        )
        if res.matched_count == 0:
            return jsonify({'success': False, 'error': 'Range instance not found or unauthorized'}), 404

    return jsonify({'success': True, 'attackId': attack_id.upper(), 'availableForDefense': available})


@academy_bp.route('/defense/pool', methods=['GET'])
@require_auth
def get_defense_pool():
    user = get_current_user_from_req()
    username = user.get('username')
    db = get_db()
    items = []
    if db is not None:
        cursor = db.range_instances.find({'availableForDefense': True}).sort('createdAt', -1).limit(20)
        for doc in cursor:
            st = doc.get('state') or {}
            items.append({
                'attackId': doc.get('attackId'),
                'patternMatch': doc.get('patternMatch') or st.get('patternMatch'),
                'entryLabel': st.get('entryLabel', 'Unknown vector'),
                'entryHostId': st.get('entryHostId', 'ws-a'),
                'isSelf': doc.get('createdBy') == username,
                'createdAt': doc.get('createdAt')
            })
    return jsonify({'success': True, 'pool': items})


@academy_bp.route('/range/<attack_id>', methods=['GET'])
@require_auth
def get_range_by_attack_id(attack_id):
    user = get_current_user_from_req()
    username = user.get('username')
    db = get_db()
    if db is None:
        return jsonify({'success': False, 'error': 'Database unavailable'}), 503

    doc = db.range_instances.find_one({'attackId': attack_id.strip().upper()}, {'_id': 0})
    if not doc:
        return jsonify({'success': False, 'error': f'No range instance found for ATTACK-ID {attack_id}'}), 404

    if not doc.get('availableForDefense') and doc.get('createdBy') != username:
        return jsonify({'success': False, 'error': 'This range instance is private.'}), 403

    # Anonymize creator unless it is the same user
    is_self = (doc.get('createdBy') == username)
    if not is_self:
        doc.pop('createdBy', None)

    return jsonify({'success': True, 'rangeInstance': doc, 'isSelf': is_self})


@academy_bp.route('/challenge/start', methods=['POST'])
@require_auth
def start_challenge_mode():
    user = get_current_user_from_req()
    username = user.get('username')
    preset = CHALLENGE_PRESETS[secrets.randbelow(len(CHALLENGE_PRESETS))]

    state, pattern_match, _ = _build_range_state(preset['sequence'])
    attack_id = f"CH{secrets.token_hex(2).upper()}"
    range_id = str(uuid.uuid4())
    now_iso = datetime.datetime.utcnow().isoformat()

    range_doc = {
        'id': range_id,
        'attackId': attack_id,
        'templateId': 'corp-net-v1',
        'state': state,
        'patternMatch': pattern_match,
        'createdBy': 'system_challenge',
        'availableForDefense': False,
        'mode': 'challenge',
        'createdAt': now_iso,
        'updatedAt': now_iso
    }

    db = get_db()
    if db is not None:
        db.range_instances.insert_one(dict(range_doc))

    range_doc.pop('_id', None)
    return jsonify({'success': True, 'presetName': preset['name'], 'rangeInstance': range_doc}), 201


@academy_bp.route('/defense/report', methods=['POST'])
@require_auth
def submit_defense_incident_report():
    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}

    session_id = data.get('sessionId')
    attack_id = data.get('attackId')
    root_cause = str(data.get('rootCause', '')).strip()
    impact_summary = str(data.get('impactSummary', '')).strip()
    timeline = str(data.get('timeline', '')).strip()
    lessons_learned = str(data.get('lessonsLearned', '')).strip()

    if not root_cause or not impact_summary or not lessons_learned:
        return jsonify({'success': False, 'error': 'Root cause, impact summary, and lessons learned are required.'}), 400

    now_iso = datetime.datetime.utcnow().isoformat()
    db = get_db()
    if db is not None:
        if session_id:
            db.sessions.update_one(
                {'sessionId': session_id, 'username': username},
                {'$set': {
                    'incidentReport': {
                        'rootCause': root_cause,
                        'impactSummary': impact_summary,
                        'timeline': timeline,
                        'lessonsLearned': lessons_learned,
                        'submittedAt': now_iso
                    }
                }}
            )
        if attack_id:
            db.range_instances.update_one(
                {'attackId': attack_id},
                {'$set': {'linkedDefenseSessionId': session_id, 'updatedAt': now_iso}}
            )
        db.progress.update_one(
            {'username': username, 'courseId': 'ransomware-academy'},
            {
                '$addToSet': {'defenseModulesDone': 'def-5'},
                '$set': {'updatedAt': now_iso, 'lastUpdated': now_iso}
            },
            upsert=True
        )

    return jsonify({'success': True, 'message': 'Incident report archived.'})


# ============================================================
# GENERIC TWO-FILTER ACADEMY ENDPOINTS (Level x Mode)
# ============================================================
ACADEMY_STEP_KEYS = ('learn', 'exercises', 'practical', 'simulator')


def _normalize_academy_id(academy_id):
    return 'ransomware' if academy_id == 'ransomware-defense' else academy_id


def _get_academy_meta(academy_id):
    aid = _normalize_academy_id(academy_id)
    return ALL_40_METADATA.get(aid) or ACADEMY_METADATA.get(aid)


TOPIC_LIST_PROJECTION = {
    '_id': 0,
    'id': 1,
    'academyId': 1,
    'level': 1,
    'mode': 1,
    'order': 1,
    'title': 1,
    'summary': 1,
}


def _slim_topic_dict(topic):
    return {
        'id': topic.get('id'),
        'academyId': topic.get('academyId'),
        'level': topic.get('level'),
        'mode': topic.get('mode'),
        'order': topic.get('order', 0),
        'title': topic.get('title', ''),
        'summary': topic.get('summary', ''),
    }


def _get_academy_topics_list(academy_id, level=None, mode=None, slim=False):
    academy_id = _normalize_academy_id(academy_id)
    db = get_db()
    if db is not None:
        query = {'academyId': academy_id}
        if level:
            query['level'] = level
        if mode:
            query['mode'] = mode
        proj = TOPIC_LIST_PROJECTION if slim else None
        topics = list(db.academy_topics.find(query, proj).sort('order', 1))
        if topics:
            return topics
    store = get_in_memory_store()
    source = store.get('academy_topics') or ALL_40_TOPICS
    topics = [
        (_slim_topic_dict(t) if slim else t)
        for t in source
        if t.get('academyId') == academy_id
        and (not level or t.get('level') == level)
        and (not mode or t.get('mode') == mode)
    ]
    topics.sort(key=lambda x: x.get('order', 0))
    return topics


def _load_all_academy_topic_stubs():
    """Fetch minimal topic fields across all 40 courses in a single DB query."""
    db = get_db()
    by_course = {}
    if db is not None:
        proj = {'_id': 0, 'id': 1, 'academyId': 1, 'level': 1, 'mode': 1}
        for t in db.academy_topics.find({}, proj):
            aid = t.get('academyId')
            if aid:
                by_course.setdefault(aid, []).append(t)
        if by_course:
            return by_course
    source = get_in_memory_store().get('academy_topics') or ALL_40_TOPICS
    for t in source:
        aid = t.get('academyId')
        if aid:
            by_course.setdefault(aid, []).append({
                'id': t.get('id'),
                'academyId': aid,
                'level': t.get('level'),
                'mode': t.get('mode'),
            })
    return by_course


def _get_academy_progress_doc(username, academy_id):
    academy_id = _normalize_academy_id(academy_id)
    course_id = f'academy:{academy_id}'
    db = get_db()
    if db is not None:
        doc = db.progress.find_one({'username': username, 'courseId': course_id})
        if doc:
            return doc
    for p in get_in_memory_store().get('progress', []):
        if p.get('username') == username and p.get('courseId') == course_id:
            return p
    return {}


def _save_academy_progress_doc(username, academy_id, updates, study_sec=0):
    academy_id = _normalize_academy_id(academy_id)
    course_id = f'academy:{academy_id}'
    now_iso = datetime.datetime.utcnow().isoformat()
    updates['updatedAt'] = now_iso
    updates['lastUpdated'] = now_iso
    updates.setdefault('lastAccessedAt', now_iso)
    clamped_sec = max(0, min(1800, int(study_sec or 0)))
    db = get_db()
    if db is not None:
        op = {'$set': {'username': username, 'courseId': course_id, **updates}}
        if clamped_sec > 0:
            op['$inc'] = {'studySeconds': clamped_sec}
        db.progress.update_one(
            {'username': username, 'courseId': course_id},
            op,
            upsert=True
        )
        return
    store = get_in_memory_store()
    for p in store.get('progress', []):
        if p.get('username') == username and p.get('courseId') == course_id:
            p.update(updates)
            if clamped_sec > 0:
                p['studySeconds'] = int(p.get('studySeconds') or 0) + clamped_sec
            return
    new_doc = {'username': username, 'courseId': course_id, **updates}
    if clamped_sec > 0:
        new_doc['studySeconds'] = clamped_sec
    store.setdefault('progress', []).append(new_doc)


def _compute_academy_aggregates(academy_id, prog_doc, topics=None):
    if topics is None:
        topics = _get_academy_topics_list(academy_id, slim=True)
    chapters_map = prog_doc.get('chapters') if isinstance(prog_doc.get('chapters'), dict) else {}
    completed_topics = set(prog_doc.get('completedTopics') or [])

    combos = {}
    total_steps_all = 0
    done_steps_all = 0

    for lvl in ('beginner', 'intermediate', 'advanced'):
        for md in ('attack', 'defense'):
            key = f'{lvl}:{md}'
            subset = [t for t in topics if t.get('level') == lvl and t.get('mode') == md]
            total_t = len(subset)
            done_t = 0
            done_s = 0
            for t in subset:
                tid = t['id']
                if tid in completed_topics:
                    done_t += 1
                    done_s += 4
                else:
                    ch = chapters_map.get(tid, {})
                    cnt = sum(1 for k in ACADEMY_STEP_KEYS if ch.get(k))
                    done_s += cnt
                    if cnt >= 4:
                        done_t += 1
            total_s = total_t * 4
            total_steps_all += total_s
            done_steps_all += done_s
            combos[key] = {
                'completed': done_t,
                'total': total_t,
                'percent': round((done_s / total_s) * 100) if total_s else 0,
                'badgeEarned': total_t > 0 and done_t >= total_t,
            }

    overall_percent = round((done_steps_all / total_steps_all) * 100) if total_steps_all else 0
    all_six = bool(combos) and all(c['badgeEarned'] for c in combos.values())
    return overall_percent, combos, all_six


def _sanitize_topic(topic):
    t = dict(topic)
    t.pop('_id', None)
    clean_ex = []
    for ex in t.get('exercises', []):
        ec = dict(ex)
        ec.pop('correctOption', None)
        ec.pop('explanation', None)
        clean_ex.append(ec)
    t['exercises'] = clean_ex
    return t


def _format_topic_list(topics, prog_doc, sanitize=True):
    chapters_map = prog_doc.get('chapters') if isinstance(prog_doc.get('chapters'), dict) else {}
    completed_topics = set(prog_doc.get('completedTopics') or [])
    out = []
    for t in topics:
        st = _sanitize_topic(t) if sanitize else _slim_topic_dict(t)
        tid = st['id']
        steps = dict(chapters_map.get(tid, {k: False for k in ACADEMY_STEP_KEYS}))
        if tid in completed_topics:
            steps = {k: True for k in ACADEMY_STEP_KEYS}
        done_steps = sum(1 for k in ACADEMY_STEP_KEYS if steps.get(k))
        st['steps'] = steps
        st['completedSteps'] = done_steps
        st['isCompleted'] = done_steps >= 4
        out.append(st)
    return out


@academy_bp.route('/<academy_id>', methods=['GET'])
@require_auth
def get_academy_home(academy_id):
    aid = _normalize_academy_id(academy_id)
    meta = _get_academy_meta(aid)
    if not meta:
        return jsonify({'success': False, 'error': 'Academy not found.'}), 404
    user = get_current_user_from_req()
    prog = _get_academy_progress_doc(user.get('username'), aid)
    topics = _get_academy_topics_list(aid, slim=True)
    overall_pct, combos, all_six = _compute_academy_aggregates(aid, prog, topics=topics)
    attack_pct = round(sum(combos[f'{l}:attack']['percent'] for l in ('beginner', 'intermediate', 'advanced')) / 3)
    defense_pct = round(sum(combos[f'{l}:defense']['percent'] for l in ('beginner', 'intermediate', 'advanced')) / 3)
    level_pcts = {
        l: round((combos[f'{l}:attack']['percent'] + combos[f'{l}:defense']['percent']) / 2)
        for l in ('beginner', 'intermediate', 'advanced')
    }
    access_levels = get_user_course_access_map(user.get('username'), aid, user_role=user.get('role', 'learner'))

    q_mode = (request.args.get('mode') or '').strip().lower()
    q_level = (request.args.get('level') or '').strip().lower()
    eff_mode = q_mode if q_mode in ('attack', 'defense') else prog.get('lastMode')
    eff_level = q_level if q_level in ('beginner', 'intermediate', 'advanced') else prog.get('lastLevel')

    initial_topics = None
    initial_topics_key = None
    if eff_mode in ('attack', 'defense') and eff_level in ('beginner', 'intermediate', 'advanced'):
        if access_levels.get(eff_level, {}).get('unlocked'):
            matching = [t for t in topics if t.get('level') == eff_level and t.get('mode') == eff_mode]
            initial_topics = _format_topic_list(matching, prog, sanitize=False)
            initial_topics_key = f'{eff_level}:{eff_mode}'

    payload = {
        'success': True,
        'metadata': meta,
        'overallPercent': overall_pct,
        'attackPercent': attack_pct,
        'defensePercent': defense_pct,
        'levelPercents': level_pcts,
        'comboProgress': combos,
        'allSixCompleted': all_six,
        'lastLevel': prog.get('lastLevel'),
        'lastMode': prog.get('lastMode'),
        'accessLevels': access_levels,
    }
    if initial_topics is not None:
        payload['initialTopics'] = initial_topics
        payload['initialTopicsKey'] = initial_topics_key
    return jsonify(payload)


@academy_bp.route('/<academy_id>/selection', methods=['POST'])
@require_auth
def save_academy_selection(academy_id):
    aid = _normalize_academy_id(academy_id)
    if not _get_academy_meta(aid):
        return jsonify({'success': False, 'error': 'Academy not found.'}), 404
    user = get_current_user_from_req()
    data = request.get_json() or {}
    level = (data.get('level') or '').strip().lower()
    mode = (data.get('mode') or '').strip().lower()
    updates = {}
    if level in ('beginner', 'intermediate', 'advanced'):
        updates['lastLevel'] = level
    if mode in ('attack', 'defense'):
        updates['lastMode'] = mode
    if updates:
        _save_academy_progress_doc(user.get('username'), aid, updates)
    return jsonify({'success': True})


@academy_bp.route('/<academy_id>/topics', methods=['GET'])
@require_auth
def list_academy_topics(academy_id):
    aid = _normalize_academy_id(academy_id)
    if not _get_academy_meta(aid):
        return jsonify({'success': False, 'error': 'Academy not found.'}), 404
    level = (request.args.get('level') or '').strip().lower() or None
    mode = (request.args.get('mode') or '').strip().lower() or None
    user = get_current_user_from_req()
    if level and not has_active_level_access(user.get('username'), aid, level, user.get('role', 'learner')):
        return jsonify({
            'success': False,
            'error': 'LEVEL_LOCKED',
            'message': f'Purchase or renew the {level} level to access these topics.',
        }), 403
    prog = _get_academy_progress_doc(user.get('username'), aid)
    topics = _get_academy_topics_list(aid, level=level, mode=mode, slim=True)
    out = _format_topic_list(topics, prog, sanitize=False)
    return jsonify({'success': True, 'topics': out})


@academy_bp.route('/<academy_id>/topics/<topic_id>', methods=['GET'])
@require_auth
def get_academy_topic_detail(academy_id, topic_id):
    topics = _get_academy_topics_list(academy_id)
    topic = next((t for t in topics if t.get('id') == topic_id), None)
    if not topic:
        return jsonify({'success': False, 'error': 'Topic not found.'}), 404
    user = get_current_user_from_req()
    aid = _normalize_academy_id(academy_id)
    if not has_active_level_access(user.get('username'), aid, topic.get('level'), user.get('role', 'learner')):
        return jsonify({
            'success': False,
            'error': 'LEVEL_LOCKED',
            'message': f"Purchase or renew the {topic.get('level')} level to access this topic.",
        }), 403
    prog = _get_academy_progress_doc(user.get('username'), academy_id)
    chapters_map = prog.get('chapters') if isinstance(prog.get('chapters'), dict) else {}
    completed_topics = set(prog.get('completedTopics') or [])
    steps = dict(chapters_map.get(topic_id, {k: False for k in ACADEMY_STEP_KEYS}))
    if topic_id in completed_topics:
        steps = {k: True for k in ACADEMY_STEP_KEYS}
    st = _sanitize_topic(topic)
    st['steps'] = steps
    # Persist resume pointer so opening a lesson lets Continue Learning jump right back here
    next_idx = next((idx + 1 for idx, k in enumerate(ACADEMY_STEP_KEYS) if not steps.get(k)), 4)
    _save_academy_progress_doc(user.get('username'), aid, {
        'lastTopicId': topic_id,
        'lastLevel': topic.get('level'),
        'lastMode': topic.get('mode'),
        'lastStepIndex': next_idx,
    })
    return jsonify({'success': True, 'topic': st})


def _mark_topic_step(username, academy_id, topic_id, step_name, topic_obj=None, study_sec=0):
    aid = _normalize_academy_id(academy_id)
    prog = _get_academy_progress_doc(username, aid)
    chapters_map = dict(prog.get('chapters', {})) if isinstance(prog.get('chapters'), dict) else {}
    completed_topics = list(prog.get('completedTopics') or [])
    entry = dict(chapters_map.get(topic_id, {k: False for k in ACADEMY_STEP_KEYS}))
    entry[step_name] = True
    chapters_map[topic_id] = entry
    if all(entry.get(k) for k in ACADEMY_STEP_KEYS) and topic_id not in completed_topics:
        completed_topics.append(topic_id)
    next_idx = next((idx + 1 for idx, k in enumerate(ACADEMY_STEP_KEYS) if not entry.get(k)), 4)
    updates = {
        'chapters': chapters_map,
        'completedTopics': completed_topics,
        'lastTopicId': topic_id,
        'lastStepIndex': next_idx,
    }
    if topic_obj:
        if topic_obj.get('level'):
            updates['lastLevel'] = topic_obj['level']
        if topic_obj.get('mode'):
            updates['lastMode'] = topic_obj['mode']
    _save_academy_progress_doc(username, aid, updates, study_sec=study_sec)

    # Backend-validated atomic XP grant (+15 XP per topic step, duplicate-safe)
    from app.services.learner_intelligence import award_xp_once
    award_xp_once(username, f'topic_step:{aid}:{topic_id}:{step_name}', 15, reason=f'{aid} {topic_id} ({step_name})')

    updated_prog = _get_academy_progress_doc(username, aid)
    return entry, updated_prog


@academy_bp.route('/<academy_id>/topics/<topic_id>/step-complete', methods=['POST'])
@require_auth
def complete_academy_topic_step(academy_id, topic_id):
    data = request.get_json() or {}
    step_name = (data.get('step') or '').strip().lower()
    if step_name not in ACADEMY_STEP_KEYS:
        return jsonify({'success': False, 'error': 'Invalid step name.'}), 400
    topics = _get_academy_topics_list(academy_id)
    topic = next((t for t in topics if t.get('id') == topic_id), None)
    if not topic:
        return jsonify({'success': False, 'error': 'Topic not found.'}), 404
    user = get_current_user_from_req()
    aid = _normalize_academy_id(academy_id)
    if not has_active_level_access(user.get('username'), aid, topic.get('level'), user.get('role', 'learner')):
        return jsonify({'success': False, 'error': 'LEVEL_LOCKED', 'message': 'Purchase or renew this level to track progress.'}), 403
    try:
        study_sec = int(data.get('durationSec') or 0)
    except (TypeError, ValueError):
        study_sec = 0
    steps, updated_prog = _mark_topic_step(user.get('username'), aid, topic_id, step_name, topic_obj=topic, study_sec=study_sec)
    overall_pct, combos, all_six = _compute_academy_aggregates(aid, updated_prog)
    return jsonify({
        'success': True,
        'steps': steps,
        'overallPercent': overall_pct,
        'comboProgress': combos,
        'allSixCompleted': all_six,
    })


@academy_bp.route('/<academy_id>/topics/<topic_id>/evaluate-exercises', methods=['POST'])
@require_auth
def evaluate_academy_topic_exercises(academy_id, topic_id):
    topics = _get_academy_topics_list(academy_id)
    topic = next((t for t in topics if t.get('id') == topic_id), None)
    if not topic:
        return jsonify({'success': False, 'error': 'Topic not found.'}), 404

    user = get_current_user_from_req()
    username = user.get('username')
    data = request.get_json() or {}
    answers = data.get('answers') or {}
    exercises = topic.get('exercises', [])
    correct_count = 0
    feedback = []
    now_iso = datetime.datetime.utcnow().isoformat()
    subs = []

    for ex in exercises:
        ex_id = ex['id']
        is_correct = (answers.get(ex_id) == ex.get('correctOption'))
        if is_correct:
            correct_count += 1
        feedback.append({
            'id': ex_id,
            'isCorrect': is_correct,
            'correctOption': ex.get('correctOption'),
            'explanation': ex.get('explanation'),
        })
        subs.append({
            'chapterId': topic_id,
            'questionId': ex_id,
            'questionText': ex.get('question'),
            'isCorrect': bool(is_correct),
            'username': username,
            'createdAt': now_iso,
        })

    if subs:
        db = get_db()
        if db is not None:
            try:
                db.exercise_submissions.insert_many(subs)
            except Exception:
                pass
        else:
            get_in_memory_store().setdefault('exercise_submissions', []).extend(subs)

    passed = (correct_count == len(exercises)) if exercises else True
    if passed:
        _mark_topic_step(username, academy_id, topic_id, 'exercises', topic_obj=topic)

    return jsonify({
        'success': True,
        'passed': passed,
        'correctCount': correct_count,
        'totalCount': len(exercises),
        'feedback': feedback,
    })


@academy_bp.route('/<academy_id>/topics/<topic_id>/evaluate-practical', methods=['POST'])
@require_auth
def evaluate_academy_topic_practical(academy_id, topic_id):
    topics = _get_academy_topics_list(academy_id)
    topic = next((t for t in topics if t.get('id') == topic_id), None)
    if not topic:
        return jsonify({'success': False, 'error': 'Topic not found.'}), 404

    data = request.get_json() or {}
    answer = str(data.get('answer') or '').strip().lower()
    practical = topic.get('practical') or {}
    keywords = [k.lower() for k in practical.get('keywords', [])]
    passed = bool(answer) and (not keywords or any(k in answer for k in keywords))

    if passed:
        user = get_current_user_from_req()
        _mark_topic_step(user.get('username'), academy_id, topic_id, 'practical', topic_obj=topic)

    return jsonify({
        'success': True,
        'passed': passed,
        'message': 'Practical response accepted!' if passed else 'Include key defensive/tactical concepts in your answer and try again.',
    })


@academy_bp.route('/<academy_id>/certificate', methods=['GET'])
@require_auth
def get_academy_certificate(academy_id):
    aid = _normalize_academy_id(academy_id)
    meta = _get_academy_meta(aid)
    if not meta:
        return jsonify({'success': False, 'error': 'Academy not found.'}), 404
    user = get_current_user_from_req()
    prog = _get_academy_progress_doc(user.get('username'), aid)
    overall_pct, combos, all_six = _compute_academy_aggregates(aid, prog)
    if not all_six:
        return jsonify({
            'success': False,
            'error': 'Complete all 6 mode + level combinations to unlock your certificate.',
            'overallPercent': overall_pct,
        }), 403

    return jsonify({
        'success': True,
        'certificate': {
            'fullName': user.get('fullname') or user.get('username'),
            'username': user.get('username'),
            'academyTitle': f"{meta['title']} — Completed",
            'completedAt': datetime.datetime.utcnow().strftime('%Y-%m-%d'),
            'certificateId': f"CERT-{aid.upper()}-{user.get('username', '').upper()}",
        }
    })


@academy_bp.route('/<academy_id>/lab', methods=['GET'])
@require_auth
def get_course_shared_lab(academy_id):
    aid = _normalize_academy_id(academy_id)
    meta = _get_academy_meta(aid)
    if not meta:
        return jsonify({'success': False, 'error': 'Course not found.'}), 404
    cards = [
        {'id': f'card-{i+1}', 'stage': f'Stage {i+1}', 'title': c[0], 'description': c[1], 'mitre': c[2]}
        for i, c in enumerate(meta.get('attackCards', []))
    ]
    return jsonify({
        'success': True,
        'courseSlug': aid,
        'title': meta['title'],
        'asset': meta.get('asset', 'Virtual Lab Host'),
        'cards': cards,
        'defenseCmds': meta.get('defenseCmds', []),
    })


@academy_bp.route('/<academy_id>/lab/attack', methods=['POST'])
@require_auth
def run_course_attack_lab(academy_id):
    aid = _normalize_academy_id(academy_id)
    meta = _get_academy_meta(aid)
    if not meta:
        return jsonify({'success': False, 'error': 'Course not found.'}), 404
    user = get_current_user_from_req()
    data = request.get_json() or {}
    topic_id = data.get('topicId')
    selected = data.get('selectedCards') or [c[0] for c in meta.get('attackCards', [])]
    incident_id = f"INC-{secrets.token_hex(3).upper()}"
    now_iso = datetime.datetime.utcnow().isoformat()

    doc = {
        'incidentId': incident_id,
        'courseSlug': aid,
        'username': user.get('username'),
        'asset': meta.get('asset', 'Virtual Lab Host'),
        'selectedCards': selected,
        'logs': [
            f"[{now_iso[:19]}] ALERT: Synthetic {meta['title']} activity detected on {meta.get('asset')}",
            f"[{now_iso[:19]}] TECHNIQUE: {' -> '.join(selected)}",
            f"[{now_iso[:19]}] STATUS: Awaiting Defense Mode investigation ({incident_id})",
        ],
        'createdAt': now_iso,
        'resolved': False,
    }
    db = get_db()
    if db is not None:
        db.range_instances.insert_one(dict(doc))
    else:
        get_in_memory_store().setdefault('range_instances', []).append(doc)

    if topic_id:
        _mark_topic_step(user.get('username'), aid, topic_id, 'simulator')

    return jsonify({'success': True, 'incident': doc})


@academy_bp.route('/<academy_id>/lab/defense', methods=['POST'])
@require_auth
def run_course_defense_lab(academy_id):
    aid = _normalize_academy_id(academy_id)
    meta = _get_academy_meta(aid)
    if not meta:
        return jsonify({'success': False, 'error': 'Course not found.'}), 404
    user = get_current_user_from_req()
    data = request.get_json() or {}
    topic_id = data.get('topicId')
    incident_id = (data.get('incidentId') or '').strip() or 'SEEDED-LAB-01'

    if topic_id:
        _mark_topic_step(user.get('username'), aid, topic_id, 'simulator')

    return jsonify({
        'success': True,
        'incidentId': incident_id,
        'attackSummary': f"Simulated {meta['title']} triggered synthetic telemetry alerts on {meta.get('asset')}.",
        'defenseReport': f"Executed defense controls ({', '.join(meta.get('defenseCmds', [])[:3])}) and isolated the threat.",
        'recoveryStatus': 'VERIFIED & RESTORED — Synthetic environment returned to healthy baseline.',
    })
