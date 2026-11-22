from database.connection import get_db

DEMO_LEADERBOARD = [
    { 'rank': 1, 'username': 'admin', 'operator': 'System Administrator', 'clearance': 'Principal Security Architect', 'score': 5420, 'accuracy': '99.4%', 'sims': 24, 'isSelf': False },
    { 'rank': 2, 'username': 'valkyrie', 'operator': 'Agent Valkyrie', 'clearance': 'Senior Incident Responder', 'score': 4890, 'accuracy': '98.1%', 'sims': 21, 'isSelf': False },
    { 'rank': 3, 'username': 'cipher', 'operator': 'Cipher_Zero', 'clearance': 'SOC Lead', 'score': 4210, 'accuracy': '96.8%', 'sims': 19, 'isSelf': False },
    { 'rank': 4, 'username': 'srajesh', 'operator': 'rajesh', 'clearance': 'Senior Analyst', 'score': 3650, 'accuracy': '96.4%', 'sims': 18, 'isSelf': False },
    { 'rank': 5, 'username': 'ghost_byte', 'operator': 'GhostByte', 'clearance': 'Malware Analyst', 'score': 3120, 'accuracy': '95.0%', 'sims': 15, 'isSelf': False },
    { 'rank': 6, 'username': 'net_watch', 'operator': 'NetWatch', 'clearance': 'Threat Hunter', 'score': 2780, 'accuracy': '93.5%', 'sims': 12, 'isSelf': False },
    { 'rank': 7, 'username': 'byte_warden', 'operator': 'ByteWarden', 'clearance': 'Cyber Defender', 'score': 2340, 'accuracy': '92.0%', 'sims': 10, 'isSelf': False }
]

def seed_leaderboard():
    db = get_db()
    if db is not None:
        try:
            for item in DEMO_LEADERBOARD:
                db.leaderboard.update_one({'username': item['username']}, {'$set': item}, upsert=True)
            print(f"[SEED] Seeded demo leaderboard entries into MongoDB Atlas.")
        except Exception as e:
            print(f"[SEED] Notice during leaderboard seed: {e}")
    return DEMO_LEADERBOARD
