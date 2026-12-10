import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CreditCard,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Download,
  RotateCcw,
  IndianRupee,
  Info,
} from 'lucide-react';
import { adminAuthHeaders } from './AdminLayout';
import { KpiCard, TableSkeleton, EmptyState, PaginationBar } from '../../components/admin/AdminUI';
import { TrendLineChart, RevenueBarChart } from '../../components/admin/AdminCharts';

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
  if (s === 'paid' || s === 'success') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#00ff9c]/10 text-[#00ff9c] border border-[#00ff9c]/25">
        <CheckCircle2 className="w-3 h-3" /> Success
      </span>
    );
  }
  if (s === 'processing') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-400/10 text-amber-300 border border-amber-400/25">
        <Clock className="w-3 h-3" /> Processing (On Hold)
      </span>
    );
  }
  if (s === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/10 text-rose-400 border border-rose-500/25">
        <XCircle className="w-3 h-3" /> Failed
      </span>
    );
  }
  if (s === 'refunded') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-purple-500/15 text-purple-300 border border-purple-400/25">
        <RotateCcw className="w-3 h-3" /> Refunded
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-cyan-500/10 text-cyan-300 border border-cyan-400/25">
      <Clock className="w-3 h-3" /> Awaiting (&lt;5m)
    </span>
  );
}

export default function AdminPaymentsPage() {
  const [searchParams] = useSearchParams();
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({
    totalTransactions: 0,
    paidCount: 0,
    processingCount: 0,
    failedCount: 0,
    createdCount: 0,
    refundedCount: 0,
    totalRevenueInr: 0,
    refundedAmountInr: 0,
  });
  const [revIntel, setRevIntel] = useState(null);
  const rawInitSt = (searchParams.get('status') || '').toLowerCase();
  const [statusFilter, setStatusFilter] = useState(rawInitSt === 'success' ? 'paid' : rawInitSt);
  const [courseFilter, setCourseFilter] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const st = searchParams.get('status');
    if (st !== null) {
      const low = st.toLowerCase();
      setStatusFilter(low === 'success' ? 'paid' : low);
      setPage(1);
    }
  }, [searchParams]);

  const loadRevenueIntel = useCallback(() => {
    const params = new URLSearchParams({ range: dateFrom ? 'custom' : '30d' });
    if (dateFrom) params.set('start', dateFrom);
    if (dateTo) params.set('end', dateTo);
    if (courseFilter) params.set('course', courseFilter);
    if (search.trim()) params.set('user', search.trim());
    if (statusFilter) params.set('status', statusFilter);

    fetch(`/api/admin/analytics/revenue?${params.toString()}`, {
      headers: adminAuthHeaders(),
      credentials: 'include',
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setRevIntel(d);
      })
      .catch(() => {});
  }, [dateFrom, dateTo, courseFilter, search, statusFilter]);

  const loadPayments = useCallback(() => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), limit: '15' });
    if (statusFilter) params.set('status', statusFilter);
    if (courseFilter) params.set('course', courseFilter);
    if (search.trim()) params.set('search', search.trim());
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    fetch(`/api/admin/payments?${params.toString()}`, {
      headers: adminAuthHeaders(),
      credentials: 'include',
    })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (ok && d.success) {
          setPayments(d.payments || []);
          setSummary(d.summary || {});
          setTotal(d.total ?? (d.payments || []).length);
          setTotalPages(d.totalPages || 1);
        } else {
          setError(d.error || 'Failed to load payment transactions.');
        }
      })
      .catch(() => setError('Network error while loading payments.'))
      .finally(() => setLoading(false));
  }, [statusFilter, courseFilter, search, dateFrom, dateTo, page]);

  useEffect(() => {
    loadPayments();
    loadRevenueIntel();
  }, [loadPayments, loadRevenueIntel]);

  const handleExportCsv = async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (courseFilter) params.set('course', courseFilter);
    if (search.trim()) params.set('search', search.trim());
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    const res = await fetch(`/api/admin/payments/export?${params.toString()}`, {
      headers: adminAuthHeaders(),
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'payments-export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const refundAnalytics = revIntel?.refundAnalytics;
  const revCharts = revIntel?.charts || {};
  const coursesOptions = revIntel?.courses || [];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <KpiCard label="Total Revenue" value={`₹${summary.totalRevenueInr || 0}`} icon={IndianRupee} tone="emerald" sub="Verified Razorpay INR" />
        <KpiCard label="Success" value={summary.paidCount || 0} icon={CheckCircle2} tone="cyan" sub="Captured payments" />
        <KpiCard
          label="Processing (On Hold)"
          value={summary.processingCount || 0}
          icon={Clock}
          tone="amber"
          sub={summary.createdCount > 0 ? `${summary.createdCount} awaiting (<5m TTL)` : 'Amount on hold'}
        />
        <KpiCard label="Failed" value={summary.failedCount || 0} icon={XCircle} tone="rose" sub="Declined or >5m timeout" />
        <KpiCard
          label="Refunded"
          value={summary.refundedCount || 0}
          trend={refundAnalytics ? `${refundAnalytics.refundRatePercent}% rate` : undefined}
          icon={RotateCcw}
          tone="purple"
          sub={`₹${summary.refundedAmountInr || refundAnalytics?.refundedAmountInr || 0} refunded`}
        />
      </div>

      {/* Revenue Intelligence Charts: Daily Transactions & Monthly Revenue */}
      <div className="grid lg:grid-cols-2 gap-4">
        <TrendLineChart
          title="Daily Transactions & Revenue"
          subtitle="Daily Razorpay order volume across selected filters"
          data={revCharts.dailyTransactions || []}
          color="#00e5ff"
          unitLabel="orders"
        />
        <RevenueBarChart data={revCharts.monthlyRevenue || []} />
      </div>

      {/* Refund & Revenue Breakdown */}
      {refundAnalytics && (
        <div className="rounded-xl border border-white/[0.08] bg-[#0B1221] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#CBD5E1]">
            <Info className="w-4 h-4 text-purple-300 shrink-0" />
            <span>
              <strong className="text-purple-300">Refund Analytics:</strong> {refundAnalytics.note}
            </span>
          </div>
          <span className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] border ${
            refundAnalytics.webhookConfigured
              ? 'bg-[#00ff9c]/10 border-[#00ff9c]/25 text-[#00ff9c]'
              : 'bg-amber-400/10 border-amber-400/25 text-amber-300'
          }`}>
            Webhook: {refundAnalytics.webhookConfigured ? 'ACTIVE' : 'NOT CONFIGURED'}
          </span>
        </div>
      )}

      <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="p-4 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: '', label: 'All' },
              { key: 'paid', label: 'Success' },
              { key: 'processing', label: 'Processing (Hold)' },
              { key: 'failed', label: 'Failed' },
              { key: 'refunded', label: 'Refunded' },
            ].map((tab) => (
              <button
                key={tab.key || 'all'}
                onClick={() => { setStatusFilter(tab.key); setPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs border transition ${statusFilter === tab.key
                  ? 'bg-[#00e5ff]/10 border-[#00e5ff]/35 text-[#00e5ff] font-medium'
                  : 'bg-white/[0.02] border-white/[0.07] text-[#94A3B8] hover:text-white hover:bg-white/[0.05]'
                  }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={courseFilter}
              onChange={(e) => { setCourseFilter(e.target.value); setPage(1); }}
              className="px-2.5 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-white max-w-[180px]"
            >
              <option value="">All Courses</option>
              {coursesOptions.map((c) => (
                <option key={c.slug} value={c.slug}>{c.title}</option>
              ))}
            </select>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              className="px-2.5 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-white"
              title="From date"
            />
            <span className="text-[#64748B]">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              className="px-2.5 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-white"
              title="To date"
            />
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="User, email, order..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
              />
            </div>
            <button
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/30 text-[#00e5ff] font-medium inline-flex items-center gap-1.5 hover:bg-[#00e5ff]/20 transition"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            <button
              onClick={() => { loadPayments(); loadRevenueIntel(); }}
              className="p-1.5 rounded-lg border border-white/10 bg-[#050810] text-[#94A3B8] hover:text-white transition"
              title="Refresh"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#00e5ff]' : ''}`} />
            </button>
          </div>
        </div>

        {error && (
          <div className="m-4 rounded-lg border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        {loading && payments.length === 0 ? (
          <TableSkeleton rows={6} cols={6} />
        ) : payments.length === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No payment transactions found"
            description="Try adjusting your course, date range, status tab, or search query."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#060A14]/70 border-b border-white/[0.07] text-[#94A3B8] text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Course &amp; Access</th>
                  <th className="py-3 px-4 font-medium">Amount</th>
                  <th className="py-3 px-4 font-medium">Order / Payment ID</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {payments.map((pay, idx) => {
                  const amountInr = pay.priceInr ?? Math.round((pay.amountPaise || 0) / 100);
                  return (
                    <tr key={pay.orderId || idx} className="hover:bg-white/[0.025] transition">
                      <td className="py-3 px-4 text-[#94A3B8] font-mono whitespace-nowrap">{formatDate(pay.createdAt)}</td>
                      <td className="py-3 px-4">
                        <div className="text-white font-medium">{pay.customerName || pay.username}</div>
                        <div className="text-[11px] font-mono text-[#64748B]">@{pay.username}{pay.customerEmail ? ` · ${pay.customerEmail}` : ''}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-white font-medium">{pay.courseTitle || pay.courseSlug}</div>
                        <div className="text-[11px] font-mono text-[#00e5ff] uppercase">{pay.level} · {pay.accessDays || 120}d</div>
                      </td>
                      <td className="py-3 px-4 text-white font-semibold tabular-nums whitespace-nowrap">
                        ₹{amountInr}
                        {pay.discountPercent > 0 && (
                          <span className="ml-1.5 text-[10px] font-mono text-[#00ff9c]">(-{pay.discountPercent}%)</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#94A3B8]">
                        <div>{pay.orderId || '—'}</div>
                        {pay.razorpayPaymentId && <div className="text-[#64748B]">{pay.razorpayPaymentId}</div>}
                        {pay.refundId && <div className="text-purple-300">Refund: {pay.refundId}</div>}
                      </td>
                      <td className="py-3 px-4">
                        <StatusPill status={pay.status} />
                        {(pay.failureReason || pay.statusReason) && (
                          <div
                            className={`text-[10px] mt-1 max-w-[200px] truncate ${
                              (pay.status || '').toLowerCase() === 'failed' ? 'text-rose-400/90' : 'text-amber-300/85'
                            }`}
                            title={pay.failureReason || pay.statusReason}
                          >
                            {pay.failureReason || pay.statusReason}
                          </div>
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
          showing={payments.length}
          itemLabel="transactions"
          onPrev={() => setPage((p) => p - 1)}
          onNext={() => setPage((p) => p + 1)}
        />
      </div>
    </div>
  );
}
