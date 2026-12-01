import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Download, Ban, CheckCircle, ArrowUpCircle, ArrowDownCircle, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminAuthHeaders } from './AdminLayout';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [detailData, setDetailData] = useState(null);

  const showBanner = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner({ type: '', text: '' }), 4000);
  };

  const fetchUsers = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: '15' });
    if (q.trim()) params.set('q', q.trim());
    if (role !== 'all') params.set('role', role);
    if (status !== 'all') params.set('status', status);
    const res = await fetch(`/api/admin/users?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.success) {
      setUsers(data.users);
      setTotalPages(data.totalPages || 1);
    }
  }, [q, role, status, page]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const openUserDetail = useCallback(async (username) => {
    const res = await fetch(`/api/admin/users/${encodeURIComponent(username)}`, { headers: adminAuthHeaders(), credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.success) setDetailData(data);
  }, []);

  useEffect(() => {
    const detailUser = searchParams.get('detail');
    if (detailUser) openUserDetail(detailUser);
  }, [searchParams, openUserDetail]);

  const handleRoleChange = async (username, newRole) => {
    const res = await fetch(`/api/admin/users/${encodeURIComponent(username)}/role`, {
      method: 'PATCH',
      headers: adminAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ role: newRole, reason: `Role updated to ${newRole}` }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      showBanner('ok', `@${username} is now ${newRole}.`);
      fetchUsers();
    } else showBanner('err', data.error || 'Failed to update role.');
  };

  const handleSuspendSubmit = async (e) => {
    e.preventDefault();
    if (!suspendTarget || !suspendReason.trim()) return;
    const res = await fetch(`/api/admin/users/${encodeURIComponent(suspendTarget)}/status`, {
      method: 'PATCH',
      headers: adminAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ disabled: true, reason: suspendReason.trim() }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      showBanner('ok', `@${suspendTarget} suspended.`);
      setSuspendTarget(null);
      setSuspendReason('');
      fetchUsers();
    } else showBanner('err', data.error || 'Suspend failed.');
  };

  const handleReactivate = async (username) => {
    const res = await fetch(`/api/admin/users/${encodeURIComponent(username)}/status`, {
      method: 'PATCH',
      headers: adminAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ disabled: false, reason: 'Reactivated by admin' }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      showBanner('ok', `@${username} reactivated.`);
      fetchUsers();
    } else showBanner('err', data.error || 'Reactivate failed.');
  };

  const handleExportCsv = async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (role !== 'all') params.set('role', role);
    if (status !== 'all') params.set('status', status);
    const res = await fetch(`/api/admin/users/export?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' });
    if (!res.ok) return showBanner('err', 'Failed to export CSV.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'users-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {banner.text && (
        <div className={`px-4 py-2.5 rounded-lg border text-xs ${banner.type === 'ok' ? 'bg-[#00ff9c]/10 border-[#00ff9c]/40 text-[#00ff9c]' : 'bg-red-500/10 border-red-500/40 text-red-400'}`}>
          {banner.text}
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-4">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#8899A6] absolute left-3 top-2.5" />
            <input
              type="text"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Search by name, username, or email..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
            />
          </div>
          <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white">
            <option value="all">All Roles</option>
            <option value="admin">Admins</option>
            <option value="learner">Learners</option>
          </select>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white">
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <button onClick={handleExportCsv} className="px-3 py-2 rounded-lg bg-[#00e5ff]/15 border border-[#00e5ff]/40 text-[#00e5ff] text-xs inline-flex items-center gap-1.5 hover:bg-[#00e5ff]/25">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#8899A6]">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Join Date</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Sims</th>
                <th className="py-2 pr-4">Last Active</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {users.map((u) => {
                const isSelf = (u.username || '').toLowerCase() === (currentUser?.username || '').toLowerCase();
                return (
                  <tr key={u.username} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4">
                      <button onClick={() => openUserDetail(u.username)} className="text-left group">
                        <div className="text-white font-semibold group-hover:text-[#00e5ff] underline-offset-2 group-hover:underline">{u.fullname}</div>
                        <div className="text-[#8899A6]">@{u.username}</div>
                      </button>
                    </td>
                    <td className="py-3 pr-4 text-[#8899A6]">{u.email}</td>
                    <td className="py-3 pr-4 text-[#8899A6]">{(u.createdAt || '').slice(0, 10)}</td>
                    <td className="py-3 pr-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${u.role === 'admin' ? 'bg-purple-500/20 text-purple-300' : 'bg-[#00e5ff]/10 text-[#00e5ff]'}`}>
                        {u.role || 'learner'}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-[#00ff9c]">{u.simulationsCompleted ?? 0}</td>
                    <td className="py-3 pr-4 text-[#8899A6]">{(u.lastActive || '').slice(0, 10)}</td>
                    <td className="py-3 pr-4">
                      {u.disabled ? (
                        <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-400 text-[10px]">Suspended</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-[#00ff9c]/10 text-[#00ff9c] text-[10px]">Active</span>
                      )}
                    </td>
                    <td className="py-3 text-right space-x-2 whitespace-nowrap">
                      {!isSelf && (
                        <>
                          {u.role === 'admin' ? (
                            <button onClick={() => handleRoleChange(u.username, 'learner')} className="px-2 py-1 rounded border border-white/15 text-amber-300 inline-flex items-center gap-1">
                              <ArrowDownCircle className="w-3.5 h-3.5" /> Demote
                            </button>
                          ) : (
                            <button onClick={() => handleRoleChange(u.username, 'admin')} className="px-2 py-1 rounded border border-white/15 text-purple-300 inline-flex items-center gap-1">
                              <ArrowUpCircle className="w-3.5 h-3.5" /> Promote
                            </button>
                          )}
                          {u.disabled ? (
                            <button onClick={() => handleReactivate(u.username)} className="px-2 py-1 rounded border border-white/15 text-[#00ff9c] inline-flex items-center gap-1">
                              <CheckCircle className="w-3.5 h-3.5" /> Reactivate
                            </button>
                          ) : (
                            <button onClick={() => { setSuspendTarget(u.username); setSuspendReason(''); }} className="px-2 py-1 rounded border border-white/15 text-red-400 inline-flex items-center gap-1">
                              <Ban className="w-3.5 h-3.5" /> Suspend
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
              {users.length === 0 && <tr><td colSpan={8} className="py-6 text-center text-[#8899A6]">No matching users.</td></tr>}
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

      {/* Suspend Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleSuspendSubmit} className="w-full max-w-md rounded-xl border border-red-500/40 bg-[#0B1221] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Suspend @{suspendTarget}</h3>
            <p className="text-xs text-[#8899A6]">Enter a required reason (recorded in the audit log):</p>
            <textarea
              required
              rows={3}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Reason for suspension..."
              className="w-full px-3 py-2 rounded bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-red-400"
            />
            <div className="flex justify-end gap-2 text-xs">
              <button type="button" onClick={() => setSuspendTarget(null)} className="px-3 py-1.5 rounded border border-white/15 text-[#8899A6]">Cancel</button>
              <button type="submit" className="px-3 py-1.5 rounded bg-red-500 text-white font-bold">Confirm Suspend</button>
            </div>
          </form>
        </div>
      )}

      {/* Read-only User Detail Modal */}
      {detailData && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl border border-[#00e5ff]/30 bg-[#0B1221] p-6 space-y-5 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">{detailData.user.fullname} (@{detailData.user.username})</h3>
                <p className="text-[#8899A6]">{detailData.user.email} &middot; Role: {detailData.user.role} &middot; Score: {detailData.user.score ?? 0}</p>
              </div>
              <button onClick={() => { setDetailData(null); if (searchParams.get('detail')) setSearchParams({}); }} className="p-1.5 rounded border border-white/15 text-[#8899A6] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <h4 className="font-bold text-[#00e5ff] uppercase mb-2">Course Progress ({detailData.progress.length})</h4>
              {detailData.progress.length > 0 ? detailData.progress.map((p, i) => (
                <div key={i} className="p-2 rounded bg-[#050810] border border-white/5 mb-1.5 flex justify-between">
                  <span className="text-white">{p.courseId}</span>
                  <span className="text-[#00ff9c]">{(p.completedChapters || []).length} chapters completed</span>
                </div>
              )) : <p className="text-[#8899A6]">No course progress.</p>}
            </div>

            <div>
              <h4 className="font-bold text-[#00e5ff] uppercase mb-2">Recent Sessions ({detailData.sessions.length})</h4>
              {detailData.sessions.length > 0 ? detailData.sessions.map((s, i) => (
                <div key={i} className="p-2 rounded bg-[#050810] border border-white/5 mb-1.5 flex justify-between">
                  <span className="text-white">{s.simulatorId}</span>
                  <span className="text-[#8899A6]">Score: {s.score ?? 0} &middot; {(s.startedAt || '').slice(0, 10)}</span>
                </div>
              )) : <p className="text-[#8899A6]">No simulation sessions.</p>}
            </div>

            <div>
              <h4 className="font-bold text-[#00e5ff] uppercase mb-2">Submitted Ratings ({detailData.ratings.length})</h4>
              {detailData.ratings.length > 0 ? detailData.ratings.map((r, i) => (
                <div key={i} className="p-2 rounded bg-[#050810] border border-white/5 mb-1.5">
                  <div className="flex justify-between">
                    <span className="text-white">{r.targetType}: {r.targetId}</span>
                    <span className="text-amber-400">{'★'.repeat(r.stars || 0)}</span>
                  </div>
                  {r.comment && <p className="text-[#E0E6ED] mt-1">{r.comment}</p>}
                </div>
              )) : <p className="text-[#8899A6]">No ratings submitted.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
