import React, { useEffect, useState, useCallback } from 'react';
import { Star, Send } from 'lucide-react';
import { peekCache, revalidateCache, invalidateCache } from '../../utils/apiCache';

export default function RatingSection({ targetType, targetId, title = 'Learner Ratings & Reviews' }) {
  const cacheKey = `ratings:${targetType}:${targetId}`;
  const initialCached = targetType && targetId ? peekCache(cacheKey, { ttlMs: 60000 })?.data : null;

  const [ratingAvg, setRatingAvg] = useState(() => initialCached?.ratingAvg || 0);
  const [ratingCount, setRatingCount] = useState(() => initialCached?.ratingCount || 0);
  const [reviews, setReviews] = useState(() => initialCached?.reviews || []);
  const [canRate, setCanRate] = useState(() => Boolean(initialCached?.canRate));
  const [stars, setStars] = useState(() => initialCached?.myRating?.stars || 5);
  const [comment, setComment] = useState(() => initialCached?.myRating?.comment || '');
  const [hadExisting, setHadExisting] = useState(() => Boolean(initialCached?.myRating));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const applyRatingsData = useCallback((data) => {
    if (!data?.success) return;
    setRatingAvg(data.ratingAvg || 0);
    setRatingCount(data.ratingCount || 0);
    setReviews(data.reviews || []);
    setCanRate(Boolean(data.canRate));
    if (data.myRating) {
      setStars(data.myRating.stars || 5);
      setComment(data.myRating.comment || '');
      setHadExisting(true);
    }
  }, []);

  const loadRatings = useCallback(async (force = false) => {
    if (!targetType || !targetId) return;
    const cached = !force ? peekCache(cacheKey, { ttlMs: 60000 }) : null;
    if (cached?.data) {
      applyRatingsData(cached.data);
      if (cached.isFresh) return;
    }
    try {
      const token = sessionStorage.getItem('cyber_token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const { data } = await revalidateCache(
        cacheKey,
        async () => {
          const res = await fetch(`/api/ratings/${encodeURIComponent(targetType)}/${encodeURIComponent(targetId)}`, {
            headers,
            credentials: 'include',
          });
          const json = await res.json();
          return res.ok && json.success ? json : null;
        },
        { ttlMs: 60000, force }
      );
      if (data) applyRatingsData(data);
    } catch (e) {}
  }, [targetType, targetId, cacheKey, applyRatingsData]);

  useEffect(() => {
    loadRatings(false);
  }, [loadRatings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      const token = sessionStorage.getItem('cyber_token');
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch('/api/ratings', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ targetType, targetId, stars, comment }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setHadExisting(true);
        setMsg({ type: 'ok', text: hadExisting ? 'Your rating has been updated.' : 'Thank you for your feedback!' });
        invalidateCache(cacheKey);
        invalidateCache('ratings:summary:');
        loadRatings(true);
      } else {
        setMsg({ type: 'err', text: data.error || 'Could not save rating.' });
      }
    } catch (err) {
      setMsg({ type: 'err', text: 'Network error saving rating.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">{title}</h3>
        <div className="flex items-center gap-2 text-xs">
          <div className="flex items-center gap-1 text-amber-400 font-bold">
            <Star className="w-4 h-4 fill-amber-400" />
            <span>{ratingCount > 0 ? ratingAvg.toFixed(1) : '—'}</span>
          </div>
          <span className="text-[#8899A6]">({ratingCount} {ratingCount === 1 ? 'review' : 'reviews'})</span>
        </div>
      </div>

      {canRate ? (
        <form onSubmit={handleSubmit} className="rounded-lg border border-white/10 bg-[#050810] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#8899A6]">
              {hadExisting ? 'Update your rating:' : 'Rate your experience:'}
            </span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setStars(n)}
                  className="p-0.5 transition hover:scale-110"
                  aria-label={`Rate ${n} stars`}
                >
                  <Star className={`w-5 h-5 ${n <= stars ? 'text-amber-400 fill-amber-400' : 'text-white/20'}`} />
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={2}
            maxLength={500}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Optional comment (visible to other learners without your email)..."
            className="w-full px-3 py-2 rounded bg-[#0B1221] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
          />
          {msg.text && (
            <p className={`text-xs ${msg.type === 'ok' ? 'text-[#00ff9c]' : 'text-red-400'}`}>{msg.text}</p>
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-3.5 py-1.5 rounded-lg bg-[#00e5ff] text-[#050810] font-bold text-xs inline-flex items-center gap-1.5 hover:bg-[#00e5ff]/90 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : hadExisting ? 'Update Rating' : 'Submit Rating'}
            </button>
          </div>
        </form>
      ) : (
        <p className="text-xs text-[#8899A6]">Complete this module at least once to leave a rating.</p>
      )}

      {reviews.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-white/10">
          {reviews.map((rev) => (
            <div key={rev.id} className="rounded-lg bg-[#050810] border border-white/5 p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-white font-semibold">@{rev.username}</span>
                <div className="flex items-center gap-2">
                  <span className="text-amber-400">{'★'.repeat(rev.stars || 0)}</span>
                  <span className="text-[#8899A6]">{rev.date}</span>
                </div>
              </div>
              {rev.comment && <p className="text-[#E0E6ED]">{rev.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
