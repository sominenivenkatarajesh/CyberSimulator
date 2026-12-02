import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Trash2, EyeOff, Eye, Star } from 'lucide-react';
import { adminAuthHeaders } from './AdminLayout';
import { TableSkeleton, EmptyState, PaginationBar } from '../../components/admin/AdminUI';

export default function AdminRatingsPage() {
  const [ratings, setRatings] = useState([]);
  const [targetType, setTargetType] = useState('all');
  const [stars, setStars] = useState('all');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modTarget, setModTarget] = useState(null);
  const [modReason, setModReason] = useState('');
  const [banner, setBanner] = useState({ type: '', text: '' });

  const showBanner = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner({ type: '', text: '' }), 4000);
  };

  const fetchRatings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ targetType, stars, page: String(page), limit: '15' });
      if (q.trim()) params.set('q', q.trim());
      const res = await fetch(`/api/admin/ratings?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.success) {
        setRatings(data.ratings);
        setTotal(data.total ?? data.ratings.length);
        setTotalPages(data.totalPages || 1);
      }
    } catch {
      showBanner('err', 'Failed to load ratings.');
    } finally {
      setLoading(false);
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
        <div className={`px-4 py-2.5 rounded-lg border text-xs ${banner.type === 'ok' ? 'bg-[#00ff9c]/10 border-[#00ff9c]/30 text-[#00ff9c]' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'}`}>
          {banner.text}
        </div>
      )}

      <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="p-4 border-b border-white/[0.07] flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
            <input
              type="text"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Search comment or user..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
            />
          </div>
          <select value={targetType} onChange={(e) => { setTargetType(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white">
            <option value="all">All Targets</option>
            <option value="course">Courses</option>
            <option value="chapter">Chapters</option>
            <option value="simulator">Simulators</option>
          </select>
          <select value={stars} onChange={(e) => { setStars(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white">
            <option value="all">All Stars</option>
            {[5, 4, 3, 2, 1].map((s) => <option key={s} value={String(s)}>{s} Stars</option>)}
          </select>
        </div>

        {loading && ratings.length === 0 ? (
          <TableSkeleton rows={5} cols={6} />
        ) : ratings.length === 0 ? (
          <EmptyState
            icon={Star}
            title="No reviews match your filters"
            description="Adjust the star filter, target type, or search text."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#060A14]/70 border-b border-white/[0.07] text-[#94A3B8] text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 font-medium">Target</th>
                  <th className="py-3 px-4 font-medium">Type</th>
                  <th className="py-3 px-4 font-medium">User</th>
                  <th className="py-3 px-4 font-medium">Stars</th>
                  <th className="py-3 px-4 font-medium">Comment</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {ratings.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.025] transition">
                    <td className="py-3 px-4 text-white font-medium">{r.targetName || r.targetId}</td>
                    <td className="py-3 px-4 font-mono text-[#00e5ff] uppercase text-[11px]">{r.targetType}</td>
                    <td className="py-3 px-4">
                      <Link to={`/admin/users?detail=${encodeURIComponent(r.username)}`} className="font-mono text-purple-300 hover:underline">
                        @{r.username}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-amber-400 whitespace-nowrap">{'★'.repeat(r.stars || 0)}</td>
                    <td className="py-3 px-4 text-[#CBD5E1] max-w-xs">
                      {r.comment || <span className="text-[#64748B] italic">No comment</span>}
                      {r.hidden && <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 text-[10px]">HIDDEN</span>}
                    </td>
                    <td className="py-3 px-4 font-mono text-[#64748B] whitespace-nowrap">{(r.updatedAt || r.createdAt || '').slice(0, 10)}</td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      {r.hidden ? (
                        <button onClick={() => handleRestore(r.id)} className="px-2.5 py-1 rounded-md border border-[#00ff9c]/25 text-[#00ff9c] hover:bg-[#00ff9c]/10 inline-flex items-center gap-1 transition">
                          <Eye className="w-3.5 h-3.5" /> Restore
                        </button>
                      ) : (
                        <button onClick={() => { setModTarget({ id: r.id, action: 'hide' }); setModReason(''); }} className="px-2.5 py-1 rounded-md border border-white/10 text-amber-300 hover:bg-white/[0.04] inline-flex items-center gap-1 transition">
                          <EyeOff className="w-3.5 h-3.5" /> Hide
                        </button>
                      )}
                      <button onClick={() => { setModTarget({ id: r.id, action: 'delete' }); setModReason(''); }} className="px-2.5 py-1 rounded-md border border-rose-500/25 text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-1 transition">
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <PaginationBar
          page={page}
          totalPages={totalPages}
          total={total}
          showing={ratings.length}
          itemLabel="reviews"
          onPrev={() => setPage((p) => p - 1)}
          onNext={() => setPage((p) => p + 1)}
        />
      </div>

      {modTarget && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={submitModeration} className="w-full max-w-md rounded-2xl border border-rose-500/35 bg-[#090F1D] p-5 space-y-4 shadow-2xl">
            <h3 className="text-sm font-semibold text-white capitalize">Confirm Review {modTarget.action}</h3>
            <p className="text-xs text-[#94A3B8]">A moderation reason is required (logged in the immutable audit log):</p>
            <textarea
              required
              rows={3}
              value={modReason}
              onChange={(e) => setModReason(e.target.value)}
              placeholder="Reason for removing/hiding this review..."
              className="w-full px-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-rose-400"
            />
            <div className="flex justify-end gap-2 text-xs">
              <button type="button" onClick={() => setModTarget(null)} className="px-3 py-1.5 rounded-lg border border-white/15 text-[#94A3B8] hover:text-white">Cancel</button>
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-rose-500 text-white font-semibold hover:brightness-110">Confirm</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
