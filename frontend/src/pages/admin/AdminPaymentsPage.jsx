import React, { useEffect, useState } from 'react';
import { CreditCard, Search, CheckCircle2, XCircle, Clock, RefreshCw } from 'lucide-react';
import { adminAuthHeaders } from './AdminLayout';

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusPill({ status }) {
  const s = (status || '').toLowerCase();
  if (s === 'paid') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#00ff9c]/10 text-[#00ff9c] border border-[#00ff9c]/30">
        <CheckCircle2 className="w-3 h-3" /> Paid
      </span>
    );
  }
  if (s === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30">
        <XCircle className="w-3 h-3" /> Failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-400/10 text-amber-300 border border-amber-400/30">
      <Clock className="w-3 h-3" /> {status || 'Created'}
    </span>
  );
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({
    totalTransactions: 0,
    paidCount: 0,
    failedCount: 0,
    createdCount: 0,
    totalRevenueInr: 0,
  });
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPayments = () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (search.trim()) params.set('search', search.trim());
    fetch(`/api/admin/payments?${params.toString()}`, {
      headers: adminAuthHeaders(),
      credentials: 'include',
    })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (ok && d.success) {
          setPayments(d.payments || []);
          setSummary(d.summary || {});
        } else {
          setError(d.error || 'Failed to load payment transactions.');
        }
      })
      .catch(() => setError('Network error while loading payments.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPayments();
  }, [statusFilter]);

  return (
    <div className="space-y-6 font-mono">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-4">
          <div className="text-[11px] text-[#8899A6] uppercase">Total Revenue</div>
          <div className="text-2xl font-bold text-[#00ff9c] mt-1">₹{summary.totalRevenueInr || 0}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-4">
          <div className="text-[11px] text-[#8899A6] uppercase">Paid Orders</div>
          <div className="text-2xl font-bold text-white mt-1">{summary.paidCount || 0}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-4">
          <div className="text-[11px] text-[#8899A6] uppercase">Failed</div>
          <div className="text-2xl font-bold text-rose-400 mt-1">{summary.failedCount || 0}</div>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-4">
          <div className="text-[11px] text-[#8899A6] uppercase">Pending / Created</div>
          <div className="text-2xl font-bold text-amber-300 mt-1">{summary.createdCount || 0}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B1221] p-4">
        <div className="flex flex-wrap items-center gap-2">
          {['', 'paid', 'failed', 'created'].map((st) => (
            <button
              key={st || 'all'}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs border transition ${
                statusFilter === st
                  ? 'bg-purple-500/20 border-purple-400/50 text-white'
                  : 'bg-[#070B14] border-white/10 text-[#8899A6] hover:text-white'
              }`}
            >
              {st ? st.toUpperCase() : 'ALL'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadPayments()}
              placeholder="Search user, order, course..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-[#070B14] border border-white/10 text-xs text-white focus:outline-none focus:border-purple-400"
            />
          </div>
          <button
            onClick={loadPayments}
            className="px-3 py-1.5 rounded-lg border border-white/10 bg-[#070B14] text-xs text-[#8899A6] hover:text-white flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-[#0B1221] overflow-hidden">
        {loading ? (
          <div className="p-6 text-xs text-[#8899A6]">Loading transactions...</div>
        ) : payments.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <CreditCard className="w-8 h-8 text-[#8899A6] mx-auto opacity-60" />
            <div className="text-xs text-[#8899A6]">No payment transactions match this filter.</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#070B14] border-b border-white/10 text-[#8899A6] uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Course &amp; Level</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Payment ID</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {payments.map((pay, idx) => {
                  const amountInr = pay.amountInr ?? Math.round((pay.amountPaise || 0) / 100);
                  return (
                    <tr key={pay.orderId || idx} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 text-[#8899A6] whitespace-nowrap">{formatDate(pay.createdAt)}</td>
                      <td className="py-3 px-4 text-white font-semibold">@{pay.username}</td>
                      <td className="py-3 px-4">
                        <div className="text-white">{pay.courseSlug}</div>
                        <div className="text-[11px] text-[#00e5ff] uppercase">{pay.level}</div>
                      </td>
                      <td className="py-3 px-4 text-white font-bold">₹{amountInr}</td>
                      <td className="py-3 px-4 text-[#8899A6]">{pay.orderId || '—'}</td>
                      <td className="py-3 px-4 text-[#8899A6]">{pay.razorpayPaymentId || '—'}</td>
                      <td className="py-3 px-4"><StatusPill status={pay.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
