RANKS = [
    { 'title': 'Recruit', 'minScore': 0, 'nextScore': 500, 'nextTitle': 'Junior Defender' },
    { 'title': 'Junior Defender', 'minScore': 500, 'nextScore': 1500, 'nextTitle': 'Cyber Defender' },
    { 'title': 'Cyber Defender', 'minScore': 1500, 'nextScore': 3000, 'nextTitle': 'Senior Analyst' },
    { 'title': 'Senior Analyst', 'minScore': 3000, 'nextScore': 5000, 'nextTitle': 'Principal Architect' },
    { 'title': 'Principal Architect', 'minScore': 5000, 'nextScore': 10000, 'nextTitle': 'Elite Operative' }
]

def determine_rank(score):
    current = RANKS[0]
    for r in RANKS:
        if score >= r['minScore']:
            current = r
    return {
        'rank': current['title'],
        'nextRank': current['nextTitle'],
        'nextRankScore': current['nextScore'],
        'progressPercent': min(100, int((score / current['nextScore']) * 100)) if current['nextScore'] else 100
    }
