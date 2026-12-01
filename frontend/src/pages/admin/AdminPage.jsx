import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck, Users, MessageSquare, Star, BookOpen, History,
  Search, Ban, CheckCircle, ArrowUpCircle, ArrowDownCircle,
  Send, EyeOff, Eye, Trash2, RefreshCw
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

function authHeaders(isJson = false) {
  const token = sessionStorage.getItem('cyber_token');
  const h = {};
  if (token) h['Authorization'] = `Bearer ${token}`;
  if (isJson) h['Content-Type'] = 'application/json';
  return h;
}

export default function AdminPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('users');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [messages, setMessages] = useState([]);
  const [msgFilter, setMsgFilter] = useState('all');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [ratings, setRatings] = useState([]);
  const [content, setContent] = useState({ courses: [], simulators: [] });
  const [auditLogs, setAuditLogs] = useState([]);
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(false);

  const showBanner = (type, text) => {
    setBanner({ type, text });
    setTimeout(() => setBanner({ type: '', text: '' }), 4000);
  };

  const fetchStats = useCallback(async () => {
    const res = await fetch('/api/admin/stats', { headers: authHeaders(), credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.success) setStats(data.stats);
  }, []);

  const fetchUsers = useCallback(async () => {
    const params = new URLSearchParams();
    if (userSearch.trim()) params.set('q', userSearch.trim());
    if (userRoleFilter !== 'all') params.set('role', userRoleFilter);
    const res = await fetch(`/api/admin/users?${params.toString()}`, { headers: authHeaders(), credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.success) setUsers(data.users);
  }, [userSearch, userRoleFilter]);

  const fetchMessages = useCallback(async () => {
    const res = await fetch(`/api/admin/feedback?status=${msgFilter}`, { headers: authHeaders(), credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.success) setMessages(data.messages);
  }, [msgFilter]);

  const fetchRatings = useCallback(async () => {
    const res = await fetch('/api/admin/ratings', { headers: authHeaders(), credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.success) setRatings(data.ratings);
  }, []);

  const fetchContent = useCallback(async () => {
    const res = await fetch('/api/admin/content', { headers: authHeaders(), credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.success) setContent({ courses: data.courses, simulators: data.simulators });
  }, []);

  const fetchAudit = useCallback(async () => {
    const res = await fetch('/api/admin/audit-log', { headers: authHeaders(), credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.success) setAuditLogs(data.logs);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([fetchStats(), fetchUsers(), fetchMessages(), fetchRatings(), fetchContent(), fetchAudit()]);
    } finally {
      setLoading(false);
    }
  }, [fetchStats, fetchUsers, fetchMessages, fetchRatings, fetchContent, fetchAudit]);

  useEffect(() => { refreshAll(); }, [refreshAll]);
  useEffect(() => { fetchUsers(); }, [fetchUsers]);
  useEffect(() => { fetchMessages(); }, [fetchMessages]);

  const handleRoleChange = async (targetUsername, newRole) => {
    const res = await fetch(`/api/admin/users/${encodeURIComponent(targetUsername)}/role`, {
      method: 'PATCH',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ role: newRole, reason: `Admin panel role update to ${newRole}` }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      showBanner('ok', `Updated @${targetUsername} to role "${newRole}".`);
      fetchUsers();
      fetchAudit();
    } else {
      showBanner('err', data.error || 'Failed to update role.');
    }
  };

  const handleToggleSuspend = async (targetUsername, disabled) => {
    const res = await fetch(`/api/admin/users/${encodeURIComponent(targetUsername)}/status`, {
      method: 'PATCH',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ disabled, reason: disabled ? 'Suspended via Admin Console' : 'Reactivated via Admin Console' }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      showBanner('ok', `@${targetUsername} ${disabled ? 'suspended' : 'reactivated'}.`);
      fetchUsers();
      fetchAudit();
    } else {
      showBanner('err', data.error || 'Failed to update status.');
    }
  };

  const handleFeedbackUpdate = async (msgId, status, replyText = '') => {
    const res = await fetch(`/api/admin/feedback/${encodeURIComponent(msgId)}`, {
      method: 'PATCH',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ status, replyText }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      showBanner('ok', replyText ? 'Reply sent and saved.' : `Marked as ${status}.`);
      setReplyDrafts((prev) => ({ ...prev, [msgId]: '' }));
      fetchMessages();
      fetchStats();
      fetchAudit();
    } else {
      showBanner('err', data.error || 'Failed to update feedback.');
    }
  };

  const handleModerateRating = async (ratingId, action) => {
    const reason = window.prompt(`Reason for "${action}" on this review:`, action === 'unhide' ? 'Restored by admin' : 'Violates community guidelines');
    if (reason === null) return;
    const res = await fetch(`/api/admin/ratings/${encodeURIComponent(ratingId)}/moderate`, {
      method: 'PATCH',
      headers: authHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ action, reason }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      showBanner('ok', `Review ${action} action completed.`);
      fetchRatings();
      fetchStats();
      fetchContent();
      fetchAudit();
    } else {
      showBanner('err', data.error || 'Moderation action failed.');
    }
  };

  const tabs = [
    { id: 'users', label: 'Users', icon: Users },
    { id: 'feedback', label: 'Feedback Inbox', icon: MessageSquare, count: stats?.pendingFeedbackCount },
    { id: 'ratings', label: 'Ratings Moderation', icon: Star },
    { id: 'content', label: 'Content Overview', icon: BookOpen },
    { id: 'audit', label: 'Audit Log', icon: History },
  ];

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-purple-500/30 bg-[#0B1221] p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-purple-500/15 border border-purple-400/40 flex items-center justify-center text-purple-400">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-wide">ADMINISTRATION CONSOLE</h1>
            <p className="text-xs text-[#8899A6]">Operator @{user?.username} &middot; All mutating actions are audit-logged</p>
          </div>
        </div>
        <button
          onClick={refreshAll}
          disabled={loading}
          className="px-3 py-2 rounded-lg border border-[#00e5ff]/30 bg-[#00e5ff]/10 text-[#00e5ff] hover:bg-[#00e5ff]/20 text-xs flex items-center gap-2 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {banner.text && (
        <div className={`px-4 py-3 rounded-lg border text-xs ${
          banner.type === 'ok'
            ? 'bg-[#00ff9c]/10 border-[#00ff9c]/40 text-[#00ff9c]'
            : 'bg-red-500/10 border-red-500/40 text-red-400'
        }`}>
          {banner.text}
        </div>
      )}

      {/* Site Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          { label: 'Total Users', value: stats?.totalUsers ?? '—', accent: 'text-[#00e5ff]' },
          { label: 'Sessions Today', value: stats?.sessionsCompletedToday ?? '—', accent: 'text-[#00ff9c]' },
          { label: 'Sessions (7d)', value: stats?.sessionsCompletedWeek ?? '—', accent: 'text-[#00ff9c]' },
          { label: 'Pending Feedback', value: stats?.pendingFeedbackCount ?? '—', accent: 'text-amber-400' },
          { label: 'Active Ratings', value: stats?.totalRatings ?? '—', accent: 'text-purple-400' },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-white/10 bg-[#0B1221] p-4">
            <div className="text-[11px] text-[#8899A6] uppercase tracking-wider">{card.label}</div>
            <div className={`text-2xl font-bold mt-1 ${card.accent}`}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs flex items-center gap-2 border transition ${
                active
                  ? 'bg-purple-500/20 border-purple-400/50 text-white'
                  : 'bg-[#0B1221] border-white/10 text-[#8899A6] hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[10px] font-bold">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: USERS */}
      {activeTab === 'users' && (
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-4">
          <div className="flex flex-wrap gap-3 items-center justify-between">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#8899A6] absolute left-3 top-2.5" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search username, name, or email..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
              />
            </div>
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white"
            >
              <option value="all">All Roles</option>
              <option value="admin">Admins</option>
              <option value="learner">Learners</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#8899A6]">
                  <th className="py-2 pr-4">User</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Score</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {users.map((u) => {
                  const isSelf = (u.username || '').toLowerCase() === (user?.username || '').toLowerCase();
                  return (
                    <tr key={u.username}>
                      <td className="py-3 pr-4">
                        <div className="text-white font-semibold">{u.fullname}</div>
                        <div className="text-[#8899A6]">@{u.username}</div>
                      </td>
                      <td className="py-3 pr-4 text-[#8899A6]">{u.email}</td>
                      <td className="py-3 pr-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          u.role === 'admin' ? 'bg-purple-500/20 text-purple-300' : 'bg-[#00e5ff]/10 text-[#00e5ff]'
                        }`}>
                          {u.role || 'learner'}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-[#00ff9c]">{u.score ?? 0}</td>
                      <td className="py-3 pr-4">
                        {u.disabled ? (
                          <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-400 text-[10px]">Suspended</span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-[#00ff9c]/10 text-[#00ff9c] text-[10px]">Active</span>
                        )}
                      </td>
                      <td className="py-3 text-right space-x-2">
                        {!isSelf && (
                          <>
                            {u.role === 'admin' ? (
                              <button
                                onClick={() => handleRoleChange(u.username, 'learner')}
                                className="px-2 py-1 rounded border border-white/15 hover:border-amber-400/50 text-amber-300 inline-flex items-center gap-1"
                              >
                                <ArrowDownCircle className="w-3.5 h-3.5" /> Demote
                              </button>
                            ) : (
                              <button
                                onClick={() => handleRoleChange(u.username, 'admin')}
                                className="px-2 py-1 rounded border border-white/15 hover:border-purple-400/50 text-purple-300 inline-flex items-center gap-1"
                              >
                                <ArrowUpCircle className="w-3.5 h-3.5" /> Promote
                              </button>
                            )}
                            <button
                              onClick={() => handleToggleSuspend(u.username, !u.disabled)}
                              className={`px-2 py-1 rounded border border-white/15 inline-flex items-center gap-1 ${
                                u.disabled ? 'text-[#00ff9c] hover:border-[#00ff9c]/50' : 'text-red-400 hover:border-red-400/50'
                              }`}
                            >
                              {u.disabled ? <CheckCircle className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                              {u.disabled ? 'Reactivate' : 'Suspend'}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {users.length === 0 && (
                  <tr><td colSpan={6} className="py-6 text-center text-[#8899A6]">No matching users.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: FEEDBACK INBOX */}
      {activeTab === 'feedback' && (
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-4">
          <div className="flex gap-2">
            {['all', 'new', 'read', 'resolved'].map((st) => (
              <button
                key={st}
                onClick={() => setMsgFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs uppercase border ${
                  msgFilter === st ? 'border-[#00e5ff] text-[#00e5ff] bg-[#00e5ff]/10' : 'border-white/10 text-[#8899A6]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {messages.map((m) => (
              <div key={m.id} className="rounded-lg border border-white/10 bg-[#050810] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="px-2 py-0.5 rounded bg-[#00e5ff]/15 text-[#00e5ff] text-[10px] uppercase mr-2">
                      {m.type || 'Contact'}
                    </span>
                    <span className="text-sm font-semibold text-white">{m.subject || 'No Subject'}</span>
                    <div className="text-xs text-[#8899A6] mt-0.5">
                      From {m.name} ({m.email}) &middot; {m.createdAt?.slice(0, 19).replace('T', ' ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] uppercase ${
                      m.status === 'new' ? 'bg-amber-400/20 text-amber-300' :
                      m.status === 'resolved' ? 'bg-[#00ff9c]/15 text-[#00ff9c]' : 'bg-white/10 text-white'
                    }`}>
                      {m.status}
                    </span>
                    {m.status === 'new' && (
                      <button
                        onClick={() => handleFeedbackUpdate(m.id, 'read')}
                        className="px-2 py-1 rounded border border-white/15 text-xs text-[#8899A6] hover:text-white"
                      >
                        Mark Read
                      </button>
                    )}
                    {m.status !== 'resolved' && (
                      <button
                        onClick={() => handleFeedbackUpdate(m.id, 'resolved')}
                        className="px-2 py-1 rounded border border-[#00ff9c]/30 text-xs text-[#00ff9c]"
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-[#E0E6ED] whitespace-pre-wrap">{m.message}</p>
                {m.adminReply && (
                  <div className="rounded bg-purple-500/10 border border-purple-400/20 p-3 text-xs text-purple-200">
                    <strong>Replied by @{m.repliedBy}:</strong> {m.adminReply}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replyDrafts[m.id] || ''}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                    placeholder="Write an email reply..."
                    className="flex-1 px-3 py-1.5 rounded bg-[#0B1221] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
                  />
                  <button
                    onClick={() => replyDrafts[m.id]?.trim() && handleFeedbackUpdate(m.id, 'resolved', replyDrafts[m.id])}
                    className="px-3 py-1.5 rounded bg-[#00e5ff]/15 border border-[#00e5ff]/40 text-[#00e5ff] text-xs inline-flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" /> Reply
                  </button>
                </div>
              </div>
            ))}
            {messages.length === 0 && (
              <div className="py-8 text-center text-xs text-[#8899A6]">No messages in this view.</div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: RATINGS MODERATION */}
      {activeTab === 'ratings' && (
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-3">
          {ratings.map((r) => (
            <div key={r.id} className="rounded-lg border border-white/10 bg-[#050810] p-4 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-[#8899A6]">
                  <span className="text-white font-semibold">@{r.username}</span> rated{' '}
                  <span className="text-[#00e5ff]">{r.targetType}:{r.targetId}</span>{' '}
                  &middot; <span className="text-amber-400">{'★'.repeat(r.stars || 0)}</span>
                  {r.hidden && <span className="ml-2 px-2 py-0.5 rounded bg-red-500/20 text-red-400 text-[10px]">HIDDEN</span>}
                </div>
                {r.comment && <p className="text-xs text-[#E0E6ED]">{r.comment}</p>}
                {r.moderationReason && (
                  <p className="text-[11px] text-amber-300">Moderation note: {r.moderationReason}</p>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  onClick={() => handleModerateRating(r.id, r.hidden ? 'unhide' : 'hide')}
                  className="px-2.5 py-1 rounded border border-white/15 text-[#8899A6] hover:text-white inline-flex items-center gap-1"
                >
                  {r.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {r.hidden ? 'Unhide' : 'Hide'}
                </button>
                <button
                  onClick={() => handleModerateRating(r.id, 'delete')}
                  className="px-2.5 py-1 rounded border border-red-500/30 text-red-400 hover:bg-red-500/10 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          ))}
          {ratings.length === 0 && (
            <div className="py-8 text-center text-xs text-[#8899A6]">No ratings submitted yet.</div>
          )}
        </div>
      )}

      {/* TAB 4: CONTENT OVERVIEW */}
      {activeTab === 'content' && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white">Courses</h2>
            {content.courses.map((c) => (
              <div key={c.id} className="flex items-center justify-between border-b border-white/5 pb-2 text-xs">
                <div>
                  <div className="text-white">{c.title}</div>
                  <div className="text-[#8899A6]">{c.chapters} chapters &middot; {c.completions} completions</div>
                </div>
                <div className="text-amber-400 font-semibold">
                  {c.ratingCount > 0 ? `${c.ratingAvg}★ (${c.ratingCount})` : 'No ratings'}
                </div>
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-3">
            <h2 className="text-sm font-bold text-white">Simulators</h2>
            {content.simulators.map((s) => (
              <div key={s.id} className="flex items-center justify-between border-b border-white/5 pb-2 text-xs">
                <div>
                  <div className="text-white">{s.title}</div>
                  <div className="text-[#8899A6]">{s.completions} completions</div>
                </div>
                <div className="text-amber-400 font-semibold">
                  {s.ratingCount > 0 ? `${s.ratingAvg}★ (${s.ratingCount})` : 'No ratings'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: AUDIT LOG */}
      {activeTab === 'audit' && (
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#8899A6]">
                <th className="py-2 pr-4">Timestamp</th>
                <th className="py-2 pr-4">Admin</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Target</th>
                <th className="py-2">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {auditLogs.map((log, idx) => (
                <tr key={log.id || idx}>
                  <td className="py-2.5 pr-4 text-[#8899A6]">{log.timestamp?.slice(0, 19).replace('T', ' ')}</td>
                  <td className="py-2.5 pr-4 text-purple-300">@{log.adminUsername}</td>
                  <td className="py-2.5 pr-4 text-[#00e5ff]">{log.action}</td>
                  <td className="py-2.5 pr-4 text-white">{log.targetId}</td>
                  <td className="py-2.5 text-[#E0E6ED]">{log.reason}</td>
                </tr>
              ))}
              {auditLogs.length === 0 && (
                <tr><td colSpan={5} className="py-6 text-center text-[#8899A6]">No audit log entries yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
