import React, { useEffect, useState, useCallback } from 'react';
import { History, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { History, Search, ShieldAlert, Activity } from 'lucide-react';
import { adminAuthHeaders } from './AdminLayout';
import { TableSkeleton, EmptyState, PaginationBar } from '../../components/admin/AdminUI';

const ACTIVITY_TYPES = [
  { id: 'all', label: 'All Events' },
  { id: 'security', label: 'Security Events' },
  { id: 'admin', label: 'Admin Actions' },
  { id: 'payment', label: 'Payments' },
  { id: 'signup', label: 'Registrations' },
  { id: 'enrollment', label: 'Enrollments' },
  { id: 'session', label: 'Simulations' },
  { id: 'feedback', label: 'Feedback' },
];

export default function AdminAuditLogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState(searchParams.get('tab') || 'audit');

  // Admin Audit Log state
  const [logs, setLogs] = useState([]);
  const [adminFilter, setAdminFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingAudit, setLoadingAudit] = useState(true);

  // Unified Activity & Security Monitor state
  const [events, setEvents] = useState([]);
  const [eventType, setEventType] = useState(searchParams.get('type') || 'all');
  const [severity, setSeverity] = useState('all');
  const [userSearch, setUserSearch] = useState('');
  const [actPage, setActPage] = useState(1);
  const [actTotal, setActTotal] = useState(0);
  const [actTotalPages, setActTotalPages] = useState(1);
  const [loadingAct, setLoadingAct] = useState(true);

  useEffect(() => {
    const t = searchParams.get('tab');
    const tp = searchParams.get('type');
    if (t === 'activity' || t === 'audit') setTab(t);
    if (tp) {
      setEventType(tp);
      setActPage(1);
    }
  }, [searchParams]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setLoadingAudit(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (adminFilter.trim()) params.set('admin', adminFilter.trim());
      if (actionFilter.trim()) params.set('action', actionFilter.trim());
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);

      const res = await fetch(`/api/admin/audit-log?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.success) {
        setLogs(data.logs);
        setTotal(data.total ?? data.logs.length);
        setTotalPages(data.totalPages || 1);
      }
    } catch {
      // keep empty
    } finally {
      setLoading(false);
      setLoadingAudit(false);
    }
  }, [adminFilter, actionFilter, dateFrom, dateTo, page]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);
  const fetchActivity = useCallback(async () => {
    setLoadingAct(true);
    try {
      const params = new URLSearchParams({
        type: eventType,
        severity,
        page: String(actPage),
        limit: '25',
      });
      if (userSearch.trim()) params.set('user', userSearch.trim());
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);

      const res = await fetch(`/api/admin/activity?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' });
      const data = await res.json();
      if (res.ok && data.success) {
        setEvents(data.events || []);
        setActTotal(data.total ?? 0);
        setActTotalPages(data.totalPages || 1);
      }
    } catch {
      // keep empty
    } finally {
      setLoadingAct(false);
    }
  }, [eventType, severity, userSearch, dateFrom, dateTo, actPage]);

  useEffect(() => {
    if (tab === 'audit') fetchLogs();
    else fetchActivity();
  }, [tab, fetchLogs, fetchActivity]);

  const switchTab = (next) => {
    setTab(next);
    setSearchParams(next === 'activity' ? { tab: 'activity', type: eventType } : { tab: 'audit' });
  };

  const badgeClass = (type, sev) => {
    if (type === 'security' || sev === 'high') return 'bg-rose-500/15 text-rose-300 border-rose-500/35';
    if (type === 'admin' || sev === 'medium') return 'bg-purple-500/15 text-purple-300 border-purple-400/30';
    if (type === 'payment') return 'bg-[#00ff9c]/10 text-[#00ff9c] border-[#00ff9c]/25';
    if (type === 'signup') return 'bg-[#00e5ff]/10 text-[#00e5ff] border-[#00e5ff]/25';
    return 'bg-amber-400/10 text-amber-300 border-amber-400/25';
  };

  return (
    <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
      <div className="p-4 border-b border-white/[0.07] flex flex-wrap gap-2.5 items-center">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-2.5" />
          <input
            type="text"
            value={adminFilter}
            onChange={(e) => { setAdminFilter(e.target.value); setPage(1); }}
            placeholder="Filter by admin username..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
    <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => switchTab('audit')}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition ${tab === 'audit'
                    ? 'bg-[#00e5ff]/10 border-[#00e5ff]/35 text-[#00e5ff]'
                    : 'bg-[#0B1221] border-white/[0.08] text-[#94A3B8] hover:text-white'
                  }`}
              >
                <History className="w-3.5 h-3.5" /> Admin Audit Log
              </button>
              <button
                type="button"
                onClick={() => switchTab('activity')}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition ${tab === 'activity'
                    ? 'bg-rose-500/10 border-rose-500/35 text-rose-300'
                    : 'bg-[#0B1221] border-white/[0.08] text-[#94A3B8] hover:text-white'
                  }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" /> Activity &amp; Security Events
              </button>
            </div>

            {tab === 'audit' ? (
        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="p-4 border-b border-white/[0.07] flex flex-wrap gap-2.5 items-center">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-2.5" />
              <input
                type="text"
                value={adminFilter}
                onChange={(e) => { setAdminFilter(e.target.value); setPage(1); }}
                placeholder="Filter by admin username..."
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
              />
            </div>
            <input
              type="text"
              value={actionFilter}
              onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
              placeholder="Filter by action (e.g. suspend)..."
              className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
            />
            <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white" />
            <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(1); }} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white" />
          </div>

          {loadingAudit && logs.length === 0 ? (
            <TableSkeleton rows={6} cols={5} />
          ) : logs.length === 0 ? (
            <EmptyState
              icon={History}
              title="No audit log records match filters"
              description="Immutable administrative actions appear here automatically."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#060A14]/70 border-b border-white/[0.07] text-[#94A3B8] text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4 font-medium">Timestamp</th>
                    <th className="py-3 px-4 font-medium">Admin</th>
                    <th className="py-3 px-4 font-medium">Action</th>
                    <th className="py-3 px-4 font-medium">Target</th>
                    <th className="py-3 px-4 font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {logs.map((log, idx) => (
                    <tr key={log.id || idx} className="hover:bg-white/[0.025] transition">
                      <td className="py-2.5 px-4 font-mono text-[#94A3B8] whitespace-nowrap">{(log.timestamp || '').slice(0, 19).replace('T', ' ')}</td>
                      <td className="py-2.5 px-4 font-mono text-purple-300">@{log.adminUsername}</td>
                      <td className="py-2.5 px-4 font-mono text-[#00e5ff]">{log.action}</td>
                      <td className="py-2.5 px-4 text-white">{log.targetType ? `${log.targetType}: ` : ''}{log.targetId}</td>
                      <td className="py-2.5 px-4 text-[#CBD5E1]">{log.reason || '—'}</td>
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
            showing={logs.length}
            itemLabel="audit events"
            onPrev={() => setPage((p) => p - 1)}
            onNext={() => setPage((p) => p + 1)}
          />
        </div>
        <input
          type="text"
          value={actionFilter}
          onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
          placeholder="Filter by action (e.g. suspend)..."
          className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
        />
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white"
        />
      </div>

          {loading && logs.length === 0 ? (
            <TableSkeleton rows={6} cols={5} />
          ) : logs.length === 0 ? (
            <EmptyState
              icon={History}
              title="No audit log records match filters"
              description="Immutable administrative actions appear here automatically."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#060A14]/70 border-b border-white/[0.07] text-[#94A3B8] text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4 font-medium">Timestamp</th>
                    <th className="py-3 px-4 font-medium">Admin</th>
                    <th className="py-3 px-4 font-medium">Action</th>
                    <th className="py-3 px-4 font-medium">Target</th>
                    <th className="py-3 px-4 font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {logs.map((log, idx) => (
                <tr key={log.id || idx} className="hover:bg-white/[0.025] transition">
                  <td className="py-2.5 px-4 font-mono text-[#94A3B8] whitespace-nowrap">{(log.timestamp || '').slice(0, 19).replace('T', ' ')}</td>
                  <td className="py-2.5 px-4 font-mono text-purple-300">@{log.adminUsername}</td>
                  <td className="py-2.5 px-4 font-mono text-[#00e5ff]">{log.action}</td>
                  <td className="py-2.5 px-4 text-white">{log.targetType ? `${log.targetType}: ` : ''}{log.targetId}</td>
                  <td className="py-2.5 px-4 text-[#CBD5E1]">{log.reason || '—'}</td>
                </tr>
        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="p-4 border-b border-white/[0.07] space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {ACTIVITY_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => { setEventType(t.id); setActPage(1); }}
                  className={`px-2.5 py-1 rounded-lg text-xs border transition ${
                    eventType === t.id
                      ? 'bg-[#00e5ff]/10 border-[#00e5ff]/35 text-[#00e5ff] font-medium'
                      : 'bg-white/[0.02] border-white/[0.07] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </tbody>
          </table>
            </div>
            <div className="flex flex-wrap gap-2.5 items-center">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => { setUserSearch(e.target.value); setActPage(1); }}
                  placeholder="Filter by username or summary..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
                />
              </div>
              <select
                value={severity}
                onChange={(e) => { setSeverity(e.target.value); setActPage(1); }}
                className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white"
              >
                <option value="all">All Severities</option>
                <option value="high">High Severity</option>
                <option value="medium">Medium</option>
                <option value="warning">Warning</option>
                <option value="info">Info</option>
                <option value="low">Low</option>
              </select>
              <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setActPage(1); }} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white" />
              <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setActPage(1); }} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-xs text-white" />
            </div>
          </div>

                {loadingAct && events.length === 0 ? (
                  <TableSkeleton rows={6} cols={4} />
                ) : events.length === 0 ? (
                  <EmptyState
                    icon={Activity}
                    title="No matching activity or security events"
                    description="Registrations, Razorpay payments, enrollments, feedback, admin actions, and security telemetry appear here."
                  />
                ) : (
                  <div className="divide-y divide-white/[0.05]">
                    {events.map((ev, idx) => (
                      <div key={idx} className="p-3.5 px-4 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-white/[0.025] transition">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`px-2 py-0.5 rounded border text-[10px] font-mono uppercase font-semibold ${badgeClass(ev.type, ev.severity)}`}>
                              {ev.type}
                            </span>
                            {ev.severity && (
                              <span className="text-[10px] font-mono text-[#64748B] uppercase">[{ev.severity}]</span>
                            )}
                            <span className="text-white font-medium">{ev.title}</span>
                          </div>
                          {ev.subtitle && <div className="text-[#94A3B8] mt-1 truncate">{ev.subtitle}</div>}
                        </div>
                        <span className="font-mono text-[11px] text-[#64748B] shrink-0">
                          {(ev.timestamp || '').slice(0, 19).replace('T', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <PaginationBar
                  page={actPage}
                  totalPages={actTotalPages}
                  total={actTotal}
                  showing={events.length}
                  itemLabel="events"
                  onPrev={() => setActPage((p) => p - 1)}
                  onNext={() => setActPage((p) => p + 1)}
                />
            </div>
          )}

          <PaginationBar
            page={page}
            totalPages={totalPages}
            total={total}
            showing={logs.length}
            itemLabel="audit events"
            onPrev={() => setPage((p) => p - 1)}
            onNext={() => setPage((p) => p + 1)}
          />
        </div>
        );
}
