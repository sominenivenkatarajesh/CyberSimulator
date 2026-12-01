import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Receipt, CreditCard, CheckCircle2, XCircle, Clock, ArrowRight, RefreshCw } from 'lucide-react';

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

export default function PaymentHistoryPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [payments, setPayments] = useState([]);
  const [purchases, setPurchases] = useState([]);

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

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6 font-mono">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0B1221] p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/30 flex items-center justify-center text-[#00e5ff]">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Payment History &amp; Course Access</h1>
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
              const isExpired = exp ? exp.getTime() <= Date.now() : false;
              const daysLeft = exp ? Math.max(0, Math.ceil((exp.getTime() - Date.now()) / 86400000)) : 0;
              return (
                <div
                  key={`${p.courseSlug}-${p.level}-${idx}`}
                  onClick={() => navigate(`/courses/${p.courseSlug}`)}
                  className="cursor-pointer rounded-xl border border-white/10 bg-[#0B1221] hover:border-[#00e5ff]/50 p-4 space-y-2 transition"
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
                    {isExpired ? (
                      <span className="text-rose-400">Expired on {formatDate(p.expiryDate)}</span>
                    ) : (
                      <span>
                        Active &middot; <strong className="text-[#00ff9c]">{daysLeft} days</strong> remaining
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#8899A6]">
                    Expires: {formatDate(p.expiryDate)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Payment Transactions */}
      <div className="space-y-3">
        <h2 className="text-xs uppercase tracking-wider text-[#8899A6] font-bold">
          Transaction History ({payments.length})
        </h2>
        {loading ? (
          <div className="rounded-xl border border-white/10 bg-[#0B1221] p-6 text-xs text-[#8899A6]">
            Loading payment transactions...
          </div>
        ) : payments.length === 0 ? (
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
                  {payments.map((pay, idx) => {
                    const amountInr = pay.amountInr ?? Math.round((pay.amountPaise || 0) / 100);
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
                        <td className="py-3 px-4 text-white font-bold whitespace-nowrap">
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
