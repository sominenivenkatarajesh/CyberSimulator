def calculate_chapter_score(correct_answers, total_questions, time_spent_seconds=0, par_time_seconds=180):
    if total_questions <= 0:
        return 0
    base_score = int((correct_answers / total_questions) * 100)
    
    # Par time bonus or penalty
    if par_time_seconds > 0 and time_spent_seconds > 0:
        if time_spent_seconds <= par_time_seconds:
            time_bonus = min(20, int((par_time_seconds - time_spent_seconds) / 10))
            base_score += time_bonus
        else:
            time_penalty = min(20, int((time_spent_seconds - par_time_seconds) / 20))
            base_score = max(10, base_score - time_penalty)
            
    return base_score
