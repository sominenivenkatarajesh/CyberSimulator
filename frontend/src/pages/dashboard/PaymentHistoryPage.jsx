import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Receipt, CreditCard, CheckCircle2, XCircle, Clock, ArrowRight, RefreshCw, RotateCcw } from 'lucide-react';

function authHeaders() {
  const token = sessionStorage.getItem('cyber_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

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

function StatusBadge({ status }) {
  const s = (status || '').toLowerCase();
  if (s === 'paid' || s === 'success') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#00ff9c]/10 text-[#00ff9c] border border-[#00ff9c]/30">
        <CheckCircle2 className="w-3 h-3" /> Success
      </span>
    );
  }
  if (s === 'processing') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-400/10 text-amber-300 border border-amber-400/30">
        <Clock className="w-3 h-3" /> Processing (On Hold)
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
  if (s === 'refunded') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-purple-500/15 text-purple-300 border border-purple-400/30">
        <RotateCcw className="w-3 h-3" /> Refunded
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/10 text-cyan-300 border border-cyan-400/30">
      <Clock className="w-3 h-3" /> Awaiting (&lt;5m)
    </span>
  );
}

export default function PaymentHistoryPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [payments, setPayments] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchHistory = () => {
    setLoading(true);
    setError('');
    fetch('/api/payments/history', {
      headers: authHeaders(),
      credentials: 'include',
    })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (ok && d.success) {
          setPayments(d.payments || []);
          setPurchases(d.purchases || []);
        } else {
          setError(d.error || 'Failed to load payment history.');
        }
      })
      .catch(() => setError('Network error while loading payment history.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const filteredPayments = statusFilter === 'all'
    ? payments
    : payments.filter((p) => (p.status || 'created').toLowerCase() === statusFilter);

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6 font-mono">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0B1221] p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/30 flex items-center justify-center text-[#00e5ff]">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-white">Payment History &amp; Course Access</h1>
            <p className="text-xs text-[#8899A6]">
              Your Razorpay transactions and active 120-day course level unlocks
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchHistory}
            className="px-3 py-2 rounded-lg border border-white/10 bg-[#070B14] text-xs text-[#8899A6] hover:text-white flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => navigate('/courses')}
            className="px-3.5 py-2 rounded-lg bg-[#00e5ff] text-[#050810] text-xs font-bold hover:brightness-110 flex items-center gap-1.5"
          >
            Browse Courses <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Active Subscriptions */}
      <div className="space-y-3">
        <h2 className="text-xs uppercase tracking-wider text-[#8899A6] font-bold">
          Unlocked Course Levels ({purchases.length})
        </h2>
        {loading ? (
          <div className="rounded-xl border border-white/10 bg-[#0B1221] p-6 text-xs text-[#8899A6]">
            Loading active course subscriptions...
          </div>
        ) : purchases.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#0B1221] p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-[#8899A6]">
              No course levels unlocked yet. Purchase Beginner, Intermediate, or Advanced access from any course page.
            </div>
            <button
              onClick={() => navigate('/courses')}
              className="px-3.5 py-2 rounded-lg border border-[#00e5ff]/40 bg-[#00e5ff]/10 text-[#00e5ff] text-xs font-bold hover:bg-[#00e5ff]/20"
            >
              Explore Learning Path
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {purchases.map((p, idx) => {
              const exp = p.expiryDate ? new Date(p.expiryDate) : null;
              const isRefunded = (p.status || '').toLowerCase() === 'refunded';
              const isExpired = isRefunded || (exp ? exp.getTime() <= Date.now() : false);
              const daysLeft = isExpired || !exp ? 0 : Math.max(0, Math.ceil((exp.getTime() - Date.now()) / 86400000));
              const validPct = Math.min(100, Math.max(0, Math.round((daysLeft / 120) * 100)));
              return (
                <div
                  key={`${p.courseSlug}-${p.level}-${idx}`}
                  onClick={() => navigate(`/courses/${p.courseSlug}?level=${p.level}`)}
                  className="cursor-pointer rounded-xl border border-white/10 bg-[#0B1221] hover:border-[#00e5ff]/50 p-4 space-y-2.5 transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-bold text-white truncate">
                      {p.courseTitle || p.courseSlug}
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded uppercase font-bold ${
                        isExpired
                          ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                          : 'bg-[#00ff9c]/10 text-[#00ff9c] border border-[#00ff9c]/30'
                      }`}
                    >
                      {p.level}
                    </span>
                  </div>
                  <div className="text-xs text-[#8899A6]">
                    {isRefunded ? (
                      <span className="text-purple-300">Refunded · Access Revoked</span>
                    ) : isExpired ? (
                      <span className="text-rose-400">Expired on {formatDate(p.expiryDate)}</span>
                    ) : (
                      <span>
                        Active &middot; <strong className="text-[#00ff9c]">{daysLeft} / 120 days</strong> left
                      </span>
                    )}
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isExpired ? 'bg-rose-500' : daysLeft <= 7 ? 'bg-amber-400' : 'bg-[#00ff9c]'}`}
                      style={{ width: `${validPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-[#8899A6]">
                    <span>Purchased: {p.purchaseDate ? formatDate(p.purchaseDate).split(',')[0] : '—'}</span>
                    <span>Exp: {p.expiryDate ? formatDate(p.expiryDate).split(',')[0] : '—'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Payment Transactions */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs uppercase tracking-wider text-[#8899A6] font-bold">
            Transaction History ({filteredPayments.length})
          </h2>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {[
              { key: 'all', label: 'All' },
              { key: 'paid', label: 'Success' },
              { key: 'processing', label: 'Processing (Hold)' },
              { key: 'failed', label: 'Failed' },
              { key: 'refunded', label: 'Refunded' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-2.5 py-1 rounded-md border transition ${
                  statusFilter === tab.key
                    ? 'bg-[#00e5ff]/15 border-[#00e5ff]/40 text-[#00e5ff] font-bold'
                    : 'bg-[#0B1221] border-white/10 text-[#8899A6] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        {loading ? (
          <div className="rounded-xl border border-white/10 bg-[#0B1221] p-6 text-xs text-[#8899A6]">
            Loading payment transactions...
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#0B1221] p-8 text-center space-y-2">
            <CreditCard className="w-8 h-8 text-[#8899A6] mx-auto opacity-60" />
            <div className="text-sm text-white font-semibold">No transactions recorded</div>
            <p className="text-xs text-[#8899A6]">
              Your Razorpay orders and verified payments will appear here.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-white/10 bg-[#0B1221] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#070B14] border-b border-white/10 text-[#8899A6] uppercase text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Course &amp; Level</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Order ID</th>
                    <th className="py-3 px-4">Payment ID</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredPayments.map((pay, idx) => {
                    const amountInr = pay.priceInr ?? pay.amountInr ?? Math.round((pay.amountPaise || 0) / 100);
                    return (
                      <tr key={pay.orderId || idx} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4 text-[#8899A6] whitespace-nowrap">
                          {formatDate(pay.createdAt)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-white font-semibold">
                            {pay.courseTitle || pay.courseSlug}
                          </div>
                          <div className="text-[11px] text-[#00e5ff] uppercase">
                            {pay.level} (120 Days)
                          </div>
                        </td>
                        <td className="py-3 px-4 text-white font-bold whitespace-nowrap tabular-nums">
                          ₹{amountInr} {pay.currency || 'INR'}
                        </td>
                        <td className="py-3 px-4 text-[#8899A6]">{pay.orderId || '—'}</td>
                        <td className="py-3 px-4 text-[#8899A6]">{pay.razorpayPaymentId || '—'}</td>
                        <td className="py-3 px-4">
                          <StatusBadge status={pay.status} />
                          {pay.failureReason && (
                            <div className="text-[10px] text-rose-400 mt-1 max-w-[180px] truncate" title={pay.failureReason}>
                              {pay.failureReason}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
