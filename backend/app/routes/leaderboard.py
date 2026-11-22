from flask import Blueprint, jsonify
from app.middleware.auth import get_current_user_from_req

leaderboard_bp = Blueprint('leaderboard', __name__)

DEFAULT_LEADERBOARD = [
    { 'rank': 1, 'username': 'admin', 'operator': 'System Administrator', 'clearance': 'Principal Security Architect', 'score': 5420, 'accuracy': '99.4%', 'sims': 24, 'isSelf': False },
    { 'rank': 2, 'username': 'valkyrie', 'operator': 'Agent Valkyrie', 'clearance': 'Senior Incident Responder', 'score': 4890, 'accuracy': '98.1%', 'sims': 21, 'isSelf': False },
    { 'rank': 3, 'username': 'cipher', 'operator': 'Cipher_Zero', 'clearance': 'SOC Lead', 'score': 4210, 'accuracy': '96.8%', 'sims': 19, 'isSelf': False },
    { 'rank': 4, 'username': 'srajesh', 'operator': 'rajesh', 'clearance': 'Senior Analyst', 'score': 3650, 'accuracy': '96.4%', 'sims': 18, 'isSelf': False },
    { 'rank': 5, 'username': 'ghost_byte', 'operator': 'GhostByte', 'clearance': 'Malware Analyst', 'score': 3120, 'accuracy': '95.0%', 'sims': 15, 'isSelf': False },
    { 'rank': 6, 'username': 'net_watch', 'operator': 'NetWatch', 'clearance': 'Threat Hunter', 'score': 2780, 'accuracy': '93.5%', 'sims': 12, 'isSelf': False },
    { 'rank': 7, 'username': 'byte_warden', 'operator': 'ByteWarden', 'clearance': 'Cyber Defender', 'score': 2340, 'accuracy': '92.0%', 'sims': 10, 'isSelf': False }
]

@leaderboard_bp.route('', methods=['GET'])
@leaderboard_bp.route('/', methods=['GET'])
def get_leaderboard():
    user = get_current_user_from_req()
    current_username = user.get('username', '').lower() if user else ''

    board = []
    for item in DEFAULT_LEADERBOARD:
        entry = dict(item)
        if current_username and entry['username'].lower() == current_username:
            entry['isSelf'] = True
            entry['operator'] = user.get('fullname', entry['operator'])
        board.append(entry)

    return jsonify({
        'success': True,
        'leaderboard': board,
        'totalCount': len(board)
    })

@leaderboard_bp.route('/me/rank', methods=['GET'])
def get_my_rank():
    user = get_current_user_from_req()
    username = user.get('username') if user else 'Operator'
    fullname = user.get('fullname') if user else 'Operator'

    return jsonify({
        'success': True,
        'rank': 4,
        'title': 'Senior Analyst',
        'score': user.get('score', 3650) if user else 3650,
        'accuracy': '96.4%',
        'simulationsCompleted': user.get('simulationsCompleted', 18) if user else 18,
        'threatsContained': 142,
        'currentStreak': '7 DAYS',
        'operator': fullname,
        'username': username
    })

@leaderboard_bp.route('/me/progress', methods=['GET'])
def get_my_progress():
    user = get_current_user_from_req()
    return jsonify({
        'success': True,
        'score': user.get('score', 3650) if user else 3650,
        'simulationsCompleted': user.get('simulationsCompleted', 18) if user else 18,
        'threatsContained': 142,
        'accuracy': '96.4%',
        'currentStreak': '7 DAYS'
    })
