import React, { useEffect, useState, useCallback } from 'react';
import { adminAuthHeaders } from './AdminLayout';

export default function AdminAuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [adminFilter, setAdminFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchLogs = useCallback(async () => {
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (adminFilter.trim()) params.set('admin', adminFilter.trim());
    if (actionFilter.trim()) params.set('action', actionFilter.trim());
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);

    const res = await fetch(`/api/admin/audit-log?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.success) {
      setLogs(data.logs);
      setTotalPages(data.totalPages || 1);
    }
  }, [adminFilter, actionFilter, dateFrom, dateTo, page]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  return (
    <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-4">
      <div className="flex flex-wrap gap-3 items-center">
        <input
          type="text"
          value={adminFilter}
          onChange={(e) => { setAdminFilter(e.target.value); setPage(1); }}
          placeholder="Filter by admin username..."
          className="px-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
        />
        <input
          type="text"
          value={actionFilter}
          onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
          placeholder="Filter by action (e.g. suspend)..."
          className="px-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
        />
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[#8899A6]">
              <th className="py-2 pr-4">Timestamp</th>
              <th className="py-2 pr-4">Admin</th>
              <th className="py-2 pr-4">Action</th>
              <th className="py-2 pr-4">Target Type / ID</th>
              <th className="py-2">Reason</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {logs.map((log, idx) => (
              <tr key={log.id || idx}>
                <td className="py-2.5 pr-4 text-[#8899A6] whitespace-nowrap">{(log.timestamp || '').slice(0, 19).replace('T', ' ')}</td>
                <td className="py-2.5 pr-4 text-purple-300">@{log.adminUsername}</td>
                <td className="py-2.5 pr-4 text-[#00e5ff]">{log.action}</td>
                <td className="py-2.5 pr-4 text-white">{log.targetType ? `${log.targetType}: ` : ''}{log.targetId}</td>
                <td className="py-2.5 text-[#E0E6ED]">{log.reason || '—'}</td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-[#8899A6]">No audit log entries match filters.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-[#8899A6]">
        <span>Read-only immutable record &middot; Page {page} of {totalPages}</span>
        <div className="flex gap-2">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded border border-white/15 disabled:opacity-40">Prev</button>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded border border-white/15 disabled:opacity-40">Next</button>
        </div>
      </div>
    </div>
  );
}
