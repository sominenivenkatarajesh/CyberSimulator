import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Download, Ban, CheckCircle, ArrowUpCircle, ArrowDownCircle, X, BookOpen, CreditCard, Terminal, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminAuthHeaders } from './AdminLayout';
import { TableSkeleton, EmptyState, PaginationBar } from '../../components/admin/AdminUI';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState(searchParams.get('status') || 'all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [detailData, setDetailData] = useState(null);

  const showBanner = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner({ type: '', text: '' }), 4000);
  };

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    if (paramStatus && ['all', 'active', 'inactive', 'suspended'].includes(paramStatus)) {
      setStatus(paramStatus);
      setPage(1);
    }
  }, [searchParams]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (q.trim()) params.set('q', q.trim());
      if (role !== 'all') params.set('role', role);
      if (status !== 'all') params.set('status', status);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const res = await fetch(`/api/admin/users?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.success) {
        setUsers(data.users);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
      }
    } catch {
      showBanner('err', 'Failed to load user directory.');
    } finally {
      setLoading(false);
    }
  }, [q, role, status, dateFrom, dateTo, page]);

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
      if (detailData?.user?.username === suspendTarget) openUserDetail(suspendTarget);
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
      if (detailData?.user?.username === username) openUserDetail(username);
    } else showBanner('err', data.error || 'Reactivate failed.');
  };

  const handleExportCsv = async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (role !== 'all') params.set('role', role);
    if (status !== 'all') params.set('status', status);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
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

  const statusBadge = (st) => {
    if (st === 'suspended') return <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/25 text-rose-300 text-[10px] font-medium">Suspended</span>;
    if (st === 'inactive') return <span className="px-2 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/25 text-amber-300 text-[10px] font-medium">Inactive</span>;
    return <span className="px-2 py-0.5 rounded-full bg-[#00ff9c]/10 border border-[#00ff9c]/25 text-[#00ff9c] text-[10px] font-medium">Active</span>;
  };

  return (
    <div className="space-y-4">
      {banner.text && (
        <div className={`px-4 py-2.5 rounded-lg border text-xs ${banner.type === 'ok' ? 'bg-[#00ff9c]/10 border-[#00ff9c]/30 text-[#00ff9c]' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'}`}>
          {banner.text}
        </div>
      )}

      <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="p-4 border-b border-white/[0.07] flex flex-wrap gap-2.5 items-center justify-between">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-2.5" />
            <input
              type="text"
              value={q}
              onChange={(e) => { setQ(e.target.value); setPage(1); }}
              placeholder="Search by name, username, or email..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
            />
          </div>
          <select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white">
            <option value="all">All Roles</option>
            <option value="admin">Admins</option>
            <option value="learner">Learners</option>
          </select>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white">
            <option value="all">All Status</option>
            <option value="active">Active (7d)</option>
            <option value="inactive">Inactive (&gt;7d)</option>
            <option value="suspended">Suspended</option>
          </select>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#94A3B8]">
            <span>Joined:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              className="px-2 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-xs text-white"
            />
            <span>to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              className="px-2 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-xs text-white"
            />
          </div>
          <button onClick={handleExportCsv} className="px-3 py-2 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/30 text-[#00e5ff] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#00e5ff]/20 transition">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>

        {loading && users.length === 0 ? (
          <TableSkeleton rows={6} cols={8} />
        ) : users.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No users match current filters"
            description="Try clearing your search query, status pill, or date range."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#060A14]/70 border-b border-white/[0.07] text-[#94A3B8] text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 font-medium">User</th>
                  <th className="py-3 px-4 font-medium">Email</th>
                  <th className="py-3 px-4 font-medium">Joined</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium">Courses</th>
                  <th className="py-3 px-4 font-medium">Sims</th>
                  <th className="py-3 px-4 font-medium">Spent</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {users.map((u) => {
                  const isSelf = (u.username || '').toLowerCase() === (currentUser?.username || '').toLowerCase();
                  return (
                    <tr key={u.username} className="hover:bg-white/[0.025] transition">
                      <td className="py-3 px-4">
                        <button onClick={() => openUserDetail(u.username)} className="text-left group">
                          <div className="text-white font-medium group-hover:text-[#00e5ff] transition">{u.fullname}</div>
                          <div className="font-mono text-[11px] text-[#64748B]">@{u.username}</div>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-[#94A3B8]">{u.email}</td>
                      <td className="py-3 px-4 font-mono text-[#94A3B8] whitespace-nowrap">{(u.createdAt || '').slice(0, 10)}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase ${u.role === 'admin' ? 'bg-purple-500/15 text-purple-300 border border-purple-400/25' : 'bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/25'}`}>
                          {u.role || 'learner'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-white tabular-nums">{u.enrolledCoursesCount ?? 0}</td>
                      <td className="py-3 px-4 text-[#00ff9c] tabular-nums">{u.simulationsCompleted ?? 0}</td>
                      <td className="py-3 px-4 text-[#00ff9c] font-semibold tabular-nums">₹{u.totalSpentInr ?? 0}</td>
                      <td className="py-3 px-4">{statusBadge(u.status)}</td>
                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button onClick={() => openUserDetail(u.username)} className="px-2.5 py-1 rounded-md border border-[#00e5ff]/30 bg-[#00e5ff]/10 text-[#00e5ff] text-[11px] font-medium hover:bg-[#00e5ff]/20 transition">
                          Profile
                        </button>
                        {!isSelf && (
                          <>
                            {u.role === 'admin' ? (
                              <button onClick={() => handleRoleChange(u.username, 'learner')} className="px-2 py-1 rounded-md border border-white/10 text-amber-300 hover:bg-white/[0.04] inline-flex items-center gap-1 transition">
                                <ArrowDownCircle className="w-3.5 h-3.5" /> Demote
                              </button>
                            ) : (
                              <button onClick={() => handleRoleChange(u.username, 'admin')} className="px-2 py-1 rounded-md border border-white/10 text-purple-300 hover:bg-white/[0.04] inline-flex items-center gap-1 transition">
                                <ArrowUpCircle className="w-3.5 h-3.5" /> Promote
                              </button>
                            )}
                            {u.disabled ? (
                              <button onClick={() => handleReactivate(u.username)} className="px-2 py-1 rounded-md border border-[#00ff9c]/25 text-[#00ff9c] hover:bg-[#00ff9c]/10 inline-flex items-center gap-1 transition">
                                <CheckCircle className="w-3.5 h-3.5" /> Reactivate
                              </button>
                            ) : (
                              <button onClick={() => { setSuspendTarget(u.username); setSuspendReason(''); }} className="px-2 py-1 rounded-md border border-rose-500/25 text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-1 transition">
                                <Ban className="w-3.5 h-3.5" /> Suspend
                              </button>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <PaginationBar
          page={page}
          totalPages={totalPages}
          total={total}
          showing={users.length}
          itemLabel="users"
          onPrev={() => setPage((p) => p - 1)}
          onNext={() => setPage((p) => p + 1)}
        />
      </div>

      {/* Suspend Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form onSubmit={handleSuspendSubmit} className="w-full max-w-md rounded-2xl border border-rose-500/35 bg-[#090F1D] p-5 space-y-4 shadow-2xl">
            <h3 className="text-sm font-semibold text-white">Suspend @{suspendTarget}</h3>
            <p className="text-xs text-[#94A3B8]">Enter a required reason (recorded in the immutable audit log):</p>
            <textarea
              required
              rows={3}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Reason for suspension..."
              className="w-full px-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-rose-400"
            />
            <div className="flex justify-end gap-2 text-xs">
              <button type="button" onClick={() => setSuspendTarget(null)} className="px-3 py-1.5 rounded-lg border border-white/15 text-[#94A3B8] hover:text-white">Cancel</button>
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-rose-500 text-white font-semibold hover:brightness-110">Confirm Suspend</button>
            </div>
          </form>
        </div>
      )}

      {/* Full User Profile Inspector Modal */}
      {detailData && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#090F1D] p-6 space-y-5 text-xs shadow-2xl">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {detailData.user.fullname} <span className="font-mono text-[#00e5ff] text-sm">(@{detailData.user.username})</span>
                </h3>
                <p className="text-[#94A3B8] mt-0.5">
                  {detailData.user.email} &middot; Role: <strong className="text-white uppercase">{detailData.user.role}</strong> &middot; Joined {(detailData.user.createdAt || '').slice(0, 10)}
                </p>
                <div className="flex flex-wrap gap-2 mt-2.5 text-[11px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-[#00ff9c]/10 border border-[#00ff9c]/25 text-[#00ff9c]">
                    Total Spent: ₹{detailData.summary?.totalSpentInr ?? 0}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#00e5ff]/10 border border-[#00e5ff]/25 text-[#00e5ff]">
                    Enrolled Courses: {detailData.summary?.enrolledCoursesCount ?? 0}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-400/10 border border-amber-400/25 text-amber-300">
                    Streak: {detailData.user.streakDays ?? 0}d &middot; Score: {detailData.user.score ?? 0}
                  </span>
                </div>
              </div>
              <button onClick={() => { setDetailData(null); if (searchParams.get('detail')) setSearchParams({}); }} className="p-1.5 rounded-lg border border-white/10 text-[#94A3B8] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <h4 className="font-semibold text-[#00e5ff] uppercase flex items-center gap-1.5 text-[11px] tracking-wider">
                <BookOpen className="w-3.5 h-3.5" /> Enrolled Courses &amp; Progress ({(detailData.purchases || []).length} Paid Levels · {(detailData.academyProgress || []).length} Started)
              </h4>
              {(detailData.purchases || []).length > 0 && (
                <div className="grid sm:grid-cols-2 gap-2">
                  {detailData.purchases.map((p, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-[#050810] border border-[#00ff9c]/20 flex justify-between items-center gap-2">
                      <div className="min-w-0">
                        <div className="text-white font-medium truncate">{p.courseTitle || p.courseSlug}</div>
                        <div className="text-[10px] font-mono text-[#64748B] uppercase">{p.level} · Exp {(p.expiryDate || '').slice(0, 10)}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-[#00ff9c]/10 text-[#00ff9c] text-[10px] uppercase shrink-0">{p.status || 'active'}</span>
                    </div>
                  ))}
                </div>
              )}
              {(detailData.academyProgress || []).length > 0 ? (
                <div className="space-y-1.5">
                  {detailData.academyProgress.map((ap, i) => (
                    <div key={i} className="p-2.5 rounded-lg bg-[#050810] border border-white/[0.06] flex justify-between items-center gap-3">
                      <span className="text-white truncate">{ap.courseTitle || ap.courseSlug}</span>
                      <span className="font-mono text-[#00ff9c] shrink-0">{ap.completedTopics}/{ap.totalTopics} topics ({ap.percent}%)</span>
                    </div>
                  ))}
                </div>
              ) : (detailData.purchases || []).length === 0 ? (
                <p className="text-[#64748B]">No course enrollments or progress recorded yet.</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <h4 className="font-semibold text-[#00e5ff] uppercase flex items-center gap-1.5 text-[11px] tracking-wider">
                <CreditCard className="w-3.5 h-3.5" /> Payment History ({(detailData.payments || []).length})
              </h4>
              {(detailData.payments || []).length > 0 ? (
                <div className="space-y-1.5">
                  {detailData.payments.map((pay, i) => (
                    <div key={pay.orderId || i} className="p-2.5 rounded-lg bg-[#050810] border border-white/[0.06] flex flex-wrap justify-between items-center gap-2">
                      <div>
                        <span className="text-white font-medium">{pay.courseTitle || pay.courseSlug}</span>{' '}
                        <span className="font-mono text-[#00e5ff] uppercase">({pay.level})</span>
                        <div className="text-[10px] font-mono text-[#64748B]">{pay.orderId} · {(pay.createdAt || '').slice(0, 10)}</div>
                      </div>
                      <div className="text-right tabular-nums">
                        <span className="text-white font-semibold mr-2">₹{pay.priceInr ?? Math.round((pay.amountPaise || 0) / 100)}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] uppercase ${
                          pay.status === 'paid'
                            ? 'bg-[#00ff9c]/10 text-[#00ff9c]'
                            : pay.status === 'failed'
                              ? 'bg-rose-500/15 text-rose-400'
                              : pay.status === 'refunded'
                                ? 'bg-purple-500/15 text-purple-300'
                                : pay.status === 'processing'
                                  ? 'bg-amber-400/10 text-amber-300'
                                  : 'bg-cyan-500/10 text-cyan-300'
                        }`}>
                          {pay.status === 'paid'
                            ? 'Success'
                            : pay.status === 'processing'
                              ? 'Processing (On Hold)'
                              : pay.status === 'created'
                                ? 'Awaiting (<5m)'
                                : pay.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : <p className="text-[#64748B]">No Razorpay transactions.</p>}
            </div>

            <div className="space-y-2">
              <h4 className="font-semibold text-[#00e5ff] uppercase flex items-center gap-1.5 text-[11px] tracking-wider">
                <Terminal className="w-3.5 h-3.5" /> Simulation History ({(detailData.sessions || []).length})
              </h4>
              {(detailData.sessions || []).length > 0 ? detailData.sessions.map((s, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-[#050810] border border-white/[0.06] flex justify-between">
                  <span className="text-white">{s.simulatorId}</span>
                  <span className="font-mono text-[#94A3B8]">Score: {s.score ?? 0} &middot; {(s.startedAt || '').slice(0, 10)}</span>
                </div>
              )) : <p className="text-[#64748B]">No simulation sessions recorded.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
