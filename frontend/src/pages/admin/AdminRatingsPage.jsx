import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Trash2, EyeOff, Eye } from 'lucide-react';
import { adminAuthHeaders } from './AdminLayout';

export default function AdminRatingsPage() {
  const [ratings, setRatings] = useState([]);
  const [targetType, setTargetType] = useState('all');
  const [stars, setStars] = useState('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [modTarget, setModTarget] = useState(null);
  const [modReason, setModReason] = useState('');
  const [banner, setBanner] = useState({ type: '', text: '' });

  const showBanner = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner({ type: '', text: '' }), 4000);
  };

  const fetchRatings = useCallback(async () => {
    const params = new URLSearchParams({ targetType, stars, page: String(page), limit: '15' });
    if (q.trim()) params.set('q', q.trim());
    const res = await fetch(`/api/admin/ratings?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.success) {
      setRatings(data.ratings);
      setTotalPages(data.totalPages || 1);
    }
  }, [targetType, stars, q, page]);

  useEffect(() => { fetchRatings(); }, [fetchRatings]);

  const submitModeration = async (e) => {
    e.preventDefault();
    if (!modTarget || !modReason.trim()) return;
    const res = await fetch(`/api/admin/ratings/${encodeURIComponent(modTarget.id)}/moderate`, {
      method: 'PATCH',
      headers: adminAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ action: modTarget.action, reason: modReason.trim() }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      showBanner('ok', `Review ${modTarget.action} completed. New target avg: ${data.ratingAvg}★ (${data.ratingCount}).`);
      setModTarget(null);
      setModReason('');
      fetchRatings();
    } else showBanner('err', data.error || 'Moderation failed.');
  };

  const handleRestore = async (id) => {
    const res = await fetch(`/api/admin/ratings/${encodeURIComponent(id)}/moderate`, {
      method: 'PATCH',
      headers: adminAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ action: 'unhide', reason: 'Restored by admin' }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      showBanner('ok', 'Review restored.');
      fetchRatings();
    }
  };

  return (
    <div className="space-y-4">
      {banner.text && (
        <div className={`px-4 py-2.5 rounded-lg border text-xs ${banner.type === 'ok' ? 'bg-[#00ff9c]/10 border-[#00ff9c]/40 text-[#00ff9c]' : 'bg-red-500/10 border-red-500/40 text-red-400'}`}>
          {banner.text}
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#8899A6] absolute left-3 top-2.5" />
            <input
              type="text"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Search comment or user..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
            />
          </div>
          <select value={targetType} onChange={(e) => { setTargetType(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white">
            <option value="all">All Targets</option>
            <option value="course">Courses</option>
            <option value="chapter">Chapters</option>
            <option value="simulator">Simulators</option>
          </select>
          <select value={stars} onChange={(e) => { setStars(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white">
            <option value="all">All Stars</option>
            {[5, 4, 3, 2, 1].map((s) => <option key={s} value={String(s)}>{s} Stars</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#8899A6]">
                <th className="py-2 pr-4">Target</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">User</th>
                <th className="py-2 pr-4">Stars</th>
                <th className="py-2 pr-4">Comment</th>
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {ratings.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-4 text-white font-semibold">{r.targetName || r.targetId}</td>
                  <td className="py-3 pr-4 text-[#00e5ff] uppercase">{r.targetType}</td>
                  <td className="py-3 pr-4">
                    <Link to={`/admin/users?detail=${encodeURIComponent(r.username)}`} className="text-purple-300 hover:underline">
                      @{r.username}
                    </Link>
                  </td>
                  <td className="py-3 pr-4 text-amber-400">{'★'.repeat(r.stars || 0)}</td>
                  <td className="py-3 pr-4 text-[#E0E6ED] max-w-xs">
                    {r.comment || <span className="text-[#8899A6] italic">No comment</span>}
                    {r.hidden && <span className="ml-2 px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 text-[10px]">HIDDEN</span>}
                  </td>
                  <td className="py-3 pr-4 text-[#8899A6]">{(r.updatedAt || r.createdAt || '').slice(0, 10)}</td>
                  <td className="py-3 text-right space-x-2 whitespace-nowrap">
                    {r.hidden ? (
                      <button onClick={() => handleRestore(r.id)} className="px-2 py-1 rounded border border-white/15 text-[#00ff9c] inline-flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5" /> Restore
                      </button>
                    ) : (
                      <button onClick={() => { setModTarget({ id: r.id, action: 'hide' }); setModReason(''); }} className="px-2 py-1 rounded border border-white/15 text-amber-300 inline-flex items-center gap-1">
                        <EyeOff className="w-3.5 h-3.5" /> Hide
                      </button>
                    )}
                    <button onClick={() => { setModTarget({ id: r.id, action: 'delete' }); setModReason(''); }} className="px-2 py-1 rounded border border-red-500/30 text-red-400 inline-flex items-center gap-1">
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </td>
                </tr>
              ))}
              {ratings.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-[#8899A6]">No ratings found.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-[#8899A6]">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded border border-white/15 disabled:opacity-40">Prev</button>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded border border-white/15 disabled:opacity-40">Next</button>
          </div>
        </div>
      </div>

      {modTarget && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <form onSubmit={submitModeration} className="w-full max-w-md rounded-xl border border-red-500/40 bg-[#0B1221] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white uppercase">Confirm Review {modTarget.action}</h3>
            <p className="text-xs text-[#8899A6]">A moderation reason is required (logged in the audit log):</p>
            <textarea
              required
              rows={3}
              value={modReason}
              onChange={(e) => setModReason(e.target.value)}
              placeholder="Reason for removing/hiding this review..."
              className="w-full px-3 py-2 rounded bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-red-400"
            />
            <div className="flex justify-end gap-2 text-xs">
              <button type="button" onClick={() => setModTarget(null)} className="px-3 py-1.5 rounded border border-white/15 text-[#8899A6]">Cancel</button>
              <button type="submit" className="px-3 py-1.5 rounded bg-red-500 text-white font-bold">Confirm</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
