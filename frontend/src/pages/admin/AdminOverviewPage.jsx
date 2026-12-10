import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  TrendingDown,
  HelpCircle,
  MessageSquare,
  Users,
  UserCheck,
  UserMinus,
  Ban,
  Star,
  Terminal,
  BookOpen,
  GraduationCap,
  IndianRupee,
  CheckCircle2,
  Clock,
  XCircle,
  Eye,
  X,
  Search,
  Calendar,
  RefreshCw,
  Megaphone,
  Radio,
  ShieldAlert,
  RotateCcw,
  Percent,
  Layers,
  Info,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminAuthHeaders } from './AdminLayout';
import { KpiCard } from '../../components/admin/AdminUI';
import {
  TrendLineChart,
  RevenueBarChart,
  HorizontalRankChart,
  PaymentDonutCard,
} from '../../components/admin/AdminCharts';

const RANGE_OPTIONS = [
  { id: '7d', label: 'Last 7d' },
  { id: '30d', label: 'Last 30d' },
  { id: '90d', label: 'Last 90d' },
  { id: 'year', label: 'This Year' },
  { id: 'custom', label: 'Custom' },
];

const FEED_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'security', label: 'Security' },
  { id: 'payment', label: 'Payments' },
  { id: 'signup', label: 'Signups' },
  { id: 'enrollment', label: 'Enrolls' },
  { id: 'admin', label: 'Admin' },
];

export default function AdminOverviewPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [rangeKey, setRangeKey] = useState('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [feedFilter, setFeedFilter] = useState('all');
  const [livePolling, setLivePolling] = useState(true);
  const [lastSynced, setLastSynced] = useState('');

  const [usageModal, setUsageModal] = useState(null);
  const [usageSearch, setUsageSearch] = useState('');

  const fetchOverview = useCallback(
    async (silent = false) => {
      if (!silent) setLoading((prev) => (data ? prev : true));
      setRefreshing(true);
      try {
        const params = new URLSearchParams({ range: rangeKey });
        if (rangeKey === 'custom' && customStart) {
          params.set('start', customStart);
          if (customEnd) params.set('end', customEnd);
        }
        if (courseFilter) params.set('course', courseFilter);
        if (userFilter.trim()) params.set('user', userFilter.trim());
        const res = await fetch(`/api/admin/overview?${params.toString()}`, {
          headers: adminAuthHeaders(),
          credentials: 'include',
        });
        const json = await res.json();
        if (res.ok && json.success) {
          setData(json);
          setError('');
          setLastSynced(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        } else {
          setError(json.error || 'Failed to load overview.');
        }
      } catch {
        setError('Network error loading overview.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [rangeKey, customStart, customEnd, courseFilter, userFilter]
  );

  useEffect(() => {
    if (rangeKey === 'custom' && !customStart) return;
    fetchOverview(false);
  }, [fetchOverview, rangeKey, customStart, customEnd, courseFilter, userFilter]);

  useEffect(() => {
    if (!livePolling) return undefined;
    const id = setInterval(() => {
      fetchOverview(true);
    }, 20000);
    return () => clearInterval(id);
  }, [livePolling, fetchOverview]);

  if (loading && !data) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-16 rounded-xl bg-[#0B1221] border border-white/[0.07]" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-[#0B1221] border border-white/[0.07]" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-5 text-xs text-rose-300 flex items-center justify-between">
        <span>{error}</span>
        <button onClick={() => fetchOverview(false)} className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-white hover:bg-rose-500/30 transition">
          Retry
        </button>
      </div>
    );
  }

  const s = data?.stats || {};
  const charts = data?.charts || {};
  const feed = data?.activityFeed || [];
  const filteredFeed = feedFilter === 'all' ? feed : feed.filter((item) => item.type === feedFilter);
  const dropoffs = data?.learningInsights?.chapterDropoffs || [];
  const missed = data?.learningInsights?.mostMissedQuestion;
  const pendingTotal = s.pendingFeedbackCount ?? 0;
  const lowestSim = s.lowestRatedSimulator;
  const telemetryGaps = data?.telemetryGaps || [];
  const coursesOptions = data?.filters?.courses || [];

  const mainKpis = [
    { label: 'Total Users', value: s.totalUsers ?? 0, trend: `+${s.newSignupsToday ?? 0} today`, sub: `+${s.newSignupsWeek ?? 0} week · +${s.newSignupsMonth ?? 0} month`, icon: Users, tone: 'cyan', to: '/admin/users' },
    { label: 'Daily Active (DAU)', value: s.dauToday ?? 0, trend: `${s.activeUsers ?? 0} in 7d`, sub: 'Active operators logged today', icon: UserCheck, tone: 'emerald', to: '/admin/users?status=active' },
    { label: 'Weekly Active (WAU)', value: s.weeklyActiveUsers ?? 0, trend: `${s.stickinessPercent ?? 0}% DAU/MAU`, sub: 'Unique learners across last 7d', icon: Activity, tone: 'cyan', to: '/admin/users?status=active' },
    { label: 'Monthly Active (MAU)', value: s.monthlyActiveUsers ?? 0, trend: '30d cohort', sub: `${s.inactive30dUsers ?? 0} inactive >30d`, icon: Layers, tone: 'purple', to: '/admin/users' },

    { label: 'Inactive Users (>7d)', value: s.inactiveUsers ?? 0, sub: 'Registered with no 7d activity', icon: UserMinus, tone: 'amber', to: '/admin/users?status=inactive' },
    { label: 'Suspended Accounts', value: s.suspendedUsers ?? 0, sub: 'Revoked / disabled operators', icon: Ban, tone: 'rose', to: '/admin/users?status=suspended' },
    { label: 'Course Catalog', value: s.totalCourses ?? 40, trend: `${s.coursesUsedCount ?? 0} active`, sub: `${s.coursesNotUsedCount ?? 0} awaiting first learner`, icon: BookOpen, tone: 'slate', to: '/admin/courses' },
    { label: 'Enrollments', value: s.totalEnrollments ?? 0, sub: 'Paid unlocks & active learners', icon: GraduationCap, tone: 'cyan', to: '/admin/courses' },

    { label: 'Total Revenue', value: `₹${s.totalRevenueInr ?? 0}`, trend: `${s.paymentSuccessRate ?? 0}% win`, sub: 'Verified Razorpay INR receipts', icon: IndianRupee, tone: 'emerald', to: '/admin/payments' },
    { label: 'Successful Payments', value: s.successfulPayments ?? 0, sub: 'Captured Razorpay orders', icon: CheckCircle2, tone: 'emerald', to: '/admin/payments?status=paid' },
    { label: 'Processing / Failed', value: `${s.processingPayments ?? s.pendingPayments ?? 0} / ${s.failedPayments ?? 0}`, sub: `${s.processingPayments ?? s.pendingPayments ?? 0} on hold · ${s.failedPayments ?? 0} failed`, icon: XCircle, tone: 'amber', to: '/admin/payments?status=failed' },
    { label: 'Refunds Issued', value: s.refundedPayments ?? 0, trend: `${s.refundRatePercent ?? 0}% rate`, sub: `₹${s.refundedAmountInr ?? 0} refunded`, icon: RotateCcw, tone: 'purple', to: '/admin/payments?status=refunded' },

    { label: 'Simulations Completed', value: s.totalSimulationsCompleted ?? 0, trend: `${s.simulationsCompletionRate ?? 0}% rate`, sub: `+${s.simulationsCompletedToday ?? 0} today · +${s.simulationsCompletedWeek ?? 0} week`, icon: Terminal, tone: 'purple', to: '/admin/simulators' },
    { label: 'Inbox Triage', value: pendingTotal, trend: pendingTotal > 0 ? 'Action needed' : 'Clear', sub: `${s.pendingFeedbackOnlyCount ?? 0} feedback · ${s.pendingContactOnlyCount ?? 0} contact`, icon: MessageSquare, tone: pendingTotal > 0 ? 'amber' : 'slate', to: '/admin/feedback' },
    { label: 'Security Events', value: s.securityEventsCount ?? 0, trend: 'Audit', sub: 'Auth, 2FA & access alerts', icon: ShieldAlert, tone: (s.securityEventsCount ?? 0) > 0 ? 'rose' : 'slate', to: '/admin/audit-log?tab=activity&type=security' },
    { label: 'Window Signups', value: s.newRegistrationsWindow ?? 0, trend: data?.dateWindow?.range || rangeKey, sub: 'Registrations in date filter', icon: Percent, tone: 'cyan', to: '/admin/users' },
  ];

  const feedBadgeClass = (type, status) => {
    if (type === 'security') return 'bg-rose-500/15 text-rose-300 border-rose-500/35';
    if (type === 'signup') return 'bg-[#00ff9c]/10 text-[#00ff9c] border-[#00ff9c]/25';
    if (type === 'payment') {
      if (status === 'failed') return 'bg-rose-500/15 text-rose-400 border-rose-500/30';
      if (status === 'processing' || status === 'created') return 'bg-amber-400/15 text-amber-300 border-amber-400/30';
      if (status === 'refunded') return 'bg-purple-500/15 text-purple-300 border-purple-400/30';
      return 'bg-[#00ff9c]/10 text-[#00ff9c] border-[#00ff9c]/25';
    }
    if (type === 'enrollment') return 'bg-purple-500/15 text-purple-300 border-purple-400/25';
    if (type === 'session') return 'bg-[#00e5ff]/10 text-[#00e5ff] border-[#00e5ff]/25';
    if (type === 'admin') return 'bg-rose-500/10 text-rose-300 border-rose-500/25';
    return 'bg-amber-400/10 text-amber-300 border-amber-400/25';
  };

  return (
    <div className="space-y-6">
      {/* Compact Command & Quick Actions Strip */}
      <div className="rounded-xl border border-white/[0.08] bg-gradient-to-r from-[#0E1629] via-[#0B1325] to-[#0E1629] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div>
          <h2 className="text-base font-semibold text-white">
            Welcome back, {user?.fullname || user?.username || 'Admin'}
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Real-time MongoDB intelligence across users, 40 courses, cyber range simulations, security, and Razorpay billing ({data?.dateWindow?.start} to {data?.dateWindow?.end}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            to="/admin/posters"
            className="px-3 py-1.5 rounded-lg bg-purple-500/15 border border-purple-400/30 text-purple-200 font-medium inline-flex items-center gap-1.5 hover:bg-purple-500/25 transition"
          >
            <Megaphone className="w-3.5 h-3.5" />
            Discount Posters
          </Link>
          <Link
            to="/admin/users"
            className="px-3 py-1.5 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/30 text-[#00e5ff] font-medium inline-flex items-center gap-1.5 hover:bg-[#00e5ff]/20 transition"
          >
            <Users className="w-3.5 h-3.5" />
            Users
          </Link>
          {pendingTotal > 0 && (
            <Link
              to="/admin/feedback"
              className="px-3 py-1.5 rounded-lg bg-amber-400/10 border border-amber-400/30 text-amber-300 font-medium inline-flex items-center gap-1.5 hover:bg-amber-400/20 transition"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Inbox ({pendingTotal})
            </Link>
          )}
        </div>
      </div>

      {/* Advanced Filters & Live Telemetry Bar */}
      <div className="rounded-xl border border-white/[0.08] bg-[#090F1D] p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-[#00e5ff] mr-1" />
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRangeKey(opt.id)}
              className={`px-2.5 py-1 rounded-lg border transition ${rangeKey === opt.id
                ? 'bg-[#00e5ff]/10 border-[#00e5ff]/35 text-[#00e5ff] font-medium'
                : 'bg-white/[0.02] border-white/[0.07] text-[#94A3B8] hover:text-white hover:bg-white/[0.05]'
                }`}
            >
              {opt.label}
            </button>
          ))}
          {rangeKey === 'custom' && (
            <div className="flex flex-wrap items-center gap-1.5 ml-1">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2 py-1 rounded-lg bg-[#050810] border border-white/15 text-white text-[11px]"
              />
              <span className="text-[#64748B]">to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2 py-1 rounded-lg bg-[#050810] border border-white/15 text-white text-[11px]"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            className="px-2.5 py-1 rounded-lg bg-[#050810] border border-white/10 text-white text-[11px] max-w-[180px]"
            aria-label="Filter by course"
          >
            <option value="">All 40 Courses</option>
            {coursesOptions.map((c) => (
              <option key={c.slug} value={c.slug}>{c.title}</option>
            ))}
          </select>
          <div className="relative">
            <Search className="w-3 h-3 text-[#64748B] absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              placeholder="Filter user..."
              className="pl-6 pr-2 py-1 rounded-lg bg-[#050810] border border-white/10 text-white text-[11px] w-28 sm:w-36 focus:outline-none focus:border-[#00e5ff]"
            />
          </div>
          {(courseFilter || userFilter) && (
            <button
              type="button"
              onClick={() => { setCourseFilter(''); setUserFilter(''); }}
              className="px-2 py-1 rounded-lg border border-white/10 text-[#94A3B8] hover:text-white text-[11px]"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            onClick={() => setLivePolling((p) => !p)}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono inline-flex items-center gap-1.5 transition ${livePolling
              ? 'bg-[#00ff9c]/[0.08] border-[#00ff9c]/30 text-[#00ff9c]'
              : 'bg-white/[0.02] border-white/[0.08] text-[#94A3B8]'
              }`}
          >
            <Radio className={`w-3 h-3 ${livePolling ? 'animate-pulse' : ''}`} />
            {livePolling ? 'LIVE 20S' : 'PAUSED'}
          </button>
          <button
            type="button"
            onClick={() => fetchOverview(false)}
            className="px-2.5 py-1 rounded-lg border border-white/[0.08] bg-white/[0.02] text-[#94A3B8] hover:text-white hover:border-white/20 inline-flex items-center gap-1.5 font-mono text-[11px] transition"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin text-[#00e5ff]' : ''}`} />
            <span className="hidden sm:inline">{lastSynced || 'Sync'}</span>
          </button>
        </div>
      </div>

      {/* Honest Data Availability Notes (only displayed when a metric currently has 0 stored events) */}
      {telemetryGaps.length > 0 && (
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.04] px-4 py-3 text-xs space-y-1">
          <div className="flex items-center gap-2 font-medium text-amber-300">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Verified Telemetry Status (Zero Fabricated Data)</span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1 text-[11px] text-[#CBD5E1]">
            {telemetryGaps.map((g) => (
              <div key={g.area} className="rounded-lg bg-[#050810]/70 border border-white/[0.06] px-2.5 py-1.5">
                <strong className="text-amber-300">{g.area}:</strong> {g.message}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 16 Enterprise Intelligence KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {mainKpis.map((c) => (
          <KpiCard key={c.label} {...c} />
        ))}
      </div>

      {/* User Intelligence Charts */}
      <div className="grid lg:grid-cols-3 gap-4">
        <TrendLineChart
          title="User Registration Trends"
          subtitle="Daily new signups across selected window"
          data={charts.registrationTrend || []}
          color="#00e5ff"
          unitLabel="signups"
        />
        <TrendLineChart
          title="Cumulative User Growth"
          subtitle="Running total registered accounts"
          data={charts.userGrowthTrend || []}
          color="#a855f7"
          unitLabel="total users"
          summaryMode="latest"
        />
        <TrendLineChart
          title="Daily Active Users (DAU)"
          subtitle="Unique active operators per day"
          data={charts.dailyActiveUsers || []}
          color="#00ff9c"
          unitLabel="active users"
        />
      </div>

      {/* Revenue & Transaction Intelligence Charts */}
      <div className="grid lg:grid-cols-3 gap-4">
        <TrendLineChart
          title="Daily Transactions"
          subtitle="Daily checkout attempts & captured revenue"
          data={charts.dailyTransactions || []}
          color="#00e5ff"
          unitLabel="transactions"
        />
        <RevenueBarChart data={charts.monthlyRevenue || []} />
        <PaymentDonutCard stats={charts.paymentSuccessRates || {}} />
      </div>

      {/* Course, Simulation & Attack Category Intelligence */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <HorizontalRankChart
          title="Course Popularity"
          subtitle="Top enrolled cyber tracks"
          items={charts.coursePopularity || []}
          valueKey="enrollments"
          accentColor="#a855f7"
        />
        <HorizontalRankChart
          title="Course Completion Rates"
          subtitle="Average learner progress %"
          items={charts.courseCompletionRates || []}
          valueKey="completionRate"
          suffix="%"
          accentColor="#00ff9c"
        />
        <HorizontalRankChart
          title="Simulation Usage"
          subtitle="Cyber range lab launches"
          items={charts.simulationUsage || []}
          valueKey="runs"
          accentColor="#00e5ff"
        />
        <HorizontalRankChart
          title="Attack Category Runs"
          subtitle="Distribution across threat families"
          items={charts.attackCategories || []}
          labelKey="category"
          valueKey="totalRuns"
          accentColor="#f59e0b"
        />
      </div>

      {/* Catalog Utilization + View More Modal + Lowest Rated Sim */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 flex flex-col justify-between gap-3 text-xs">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Terminal className="w-4 h-4 text-[#00e5ff]" />
                <span>Simulations Usage</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUsageSearch('');
                  setUsageModal({
                    title: 'Simulations Usage Breakdown',
                    usedList: s.simulationsUsedList || [],
                    notUsedList: s.simulationsNotUsedList || [],
                  });
                }}
                className="px-2.5 py-1 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/25 text-[#00e5ff] text-[11px] font-medium inline-flex items-center gap-1 hover:bg-[#00e5ff]/20 transition"
              >
                <Eye className="w-3 h-3" />
                View More
              </button>
            </div>
            <div className="flex gap-6 tabular-nums">
              <div>
                <div className="text-[#94A3B8]">Used</div>
                <div className="text-xl font-semibold text-[#00ff9c]">{s.simulationsUsedCount ?? 0}</div>
              </div>
              <div>
                <div className="text-[#94A3B8]">Not Used</div>
                <div className="text-xl font-semibold text-amber-300">{s.simulationsNotUsedCount ?? 0}</div>
              </div>
            </div>
            <div className="text-[11px] text-[#94A3B8] space-y-1">
              <div>
                <strong className="text-[#00ff9c]">Used:</strong>{' '}
                {(s.simulationsUsedList || []).length > 0
                  ? `${(s.simulationsUsedList || []).slice(0, 3).join(', ')}${(s.simulationsUsedList || []).length > 3 ? ` (+${(s.simulationsUsedList || []).length - 3} more)` : ''}`
                  : 'None yet'}
              </div>
              <div>
                <strong className="text-amber-300">Not Used:</strong>{' '}
                {(s.simulationsNotUsedList || []).length > 0
                  ? `${(s.simulationsNotUsedList || []).slice(0, 3).join(', ')}${(s.simulationsNotUsedList || []).length > 3 ? ` (+${(s.simulationsNotUsedList || []).length - 3} more)` : ''}`
                  : 'All used'}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 flex flex-col justify-between gap-3 text-xs">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <BookOpen className="w-4 h-4 text-[#00ff9c]" />
                <span>Courses Usage</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUsageSearch('');
                  setUsageModal({
                    title: 'All 40 Courses Usage Breakdown',
                    usedList: s.coursesUsedList || [],
                    notUsedList: s.coursesNotUsedList || [],
                  });
                }}
                className="px-2.5 py-1 rounded-lg bg-[#00ff9c]/10 border border-[#00ff9c]/25 text-[#00ff9c] text-[11px] font-medium inline-flex items-center gap-1 hover:bg-[#00ff9c]/20 transition"
              >
                <Eye className="w-3 h-3" />
                View More
              </button>
            </div>
            <div className="flex gap-6 tabular-nums">
              <div>
                <div className="text-[#94A3B8]">Used</div>
                <div className="text-xl font-semibold text-[#00ff9c]">{s.coursesUsedCount ?? 0}</div>
              </div>
              <div>
                <div className="text-[#94A3B8]">Not Used</div>
                <div className="text-xl font-semibold text-amber-300">{s.coursesNotUsedCount ?? 0}</div>
              </div>
            </div>
            <div className="text-[11px] text-[#94A3B8] space-y-1">
              <div>
                <strong className="text-[#00ff9c]">Used:</strong>{' '}
                {(s.coursesUsedList || []).length > 0
                  ? `${(s.coursesUsedList || []).slice(0, 4).join(', ')}${(s.coursesUsedList || []).length > 4 ? ` (+${(s.coursesUsedList || []).length - 4} more)` : ''}`
                  : 'None yet'}
              </div>
              <div>
                <strong className="text-amber-300">Not Used:</strong>{' '}
                {(s.coursesNotUsedList || []).length > 0
                  ? `${(s.coursesNotUsedList || []).slice(0, 4).join(', ')}${(s.coursesNotUsedList || []).length > 4 ? ` (+${(s.coursesNotUsedList || []).length - 4} more)` : ''}`
                  : 'All used'}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Star className="w-4 h-4 text-amber-400" />
            <span>Lowest Rated Simulator</span>
          </div>
          {lowestSim ? (
            <div className="space-y-1.5">
              <div className="text-sm font-semibold text-white">{lowestSim.title}</div>
              <div className="text-xl font-semibold text-amber-400 tabular-nums">
                {lowestSim.ratingAvg.toFixed(2)}★{' '}
                <span className="text-xs text-[#94A3B8] font-normal">({lowestSim.ratingCount} {lowestSim.ratingCount === 1 ? 'rating' : 'ratings'})</span>
              </div>
              <Link to="/admin/ratings" className="text-[#00e5ff] hover:underline inline-block pt-0.5">
                Inspect reviews &rarr;
              </Link>
            </div>
          ) : (
            <div className="text-[#64748B] pt-2">No simulator ratings submitted yet.</div>
          )}
        </div>
      </div>

      {/* Real-Time Activity & Security Stream + Learning Insights */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Activity className="w-4 h-4 text-[#00e5ff]" />
              <span>Activity &amp; Security Stream</span>
            </div>
            <Link to="/admin/audit-log?tab=activity" className="text-xs text-[#00e5ff] hover:underline">
              Full Monitor &rarr;
            </Link>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {FEED_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFeedFilter(f.id)}
                className={`px-2 py-1 rounded-md border transition ${
                  feedFilter === f.id
                    ? 'bg-[#00e5ff]/10 border-[#00e5ff]/35 text-[#00e5ff]'
                    : 'bg-white/[0.02] border-white/[0.07] text-[#94A3B8] hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {filteredFeed.map((item, idx) => (
              <div key={idx} className="rounded-lg border border-white/[0.06] bg-[#050810]/80 p-3 flex items-start justify-between gap-3 text-xs hover:border-white/15 transition">
                <div className="min-w-0">
                  <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-mono uppercase mr-2 font-semibold ${feedBadgeClass(item.type, item.status)}`}>
                    {item.type}
                  </span>
                  <span className="text-white font-medium">{item.title}</span>
                  {item.subtitle && <div className="text-[#94A3B8] mt-0.5 truncate">{item.subtitle}</div>}
                </div>
                <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                  {(item.timestamp || '').slice(0, 16).replace('T', ' ')}
                </span>
              </div>
            ))}
            {filteredFeed.length === 0 && (
              <div className="text-xs text-[#64748B] py-8 text-center">No matching activity or security events recorded yet.</div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <TrendingDown className="w-4 h-4 text-amber-400" />
              <span>Learning Insights</span>
            </div>
            <Link to="/admin/learning" className="text-xs text-[#00e5ff] hover:underline">
              Full Analytics &rarr;
            </Link>
          </div>

          <div className="space-y-2.5">
            <div className="text-[11px] font-medium text-[#94A3B8] uppercase tracking-wider">Top Topic / Chapter Drop-offs</div>
            {dropoffs.length > 0 ? dropoffs.slice(0, 6).map((ch) => (
              <div key={ch.chapterId} className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#E2E8F0] truncate pr-2">{ch.chapterTitle}</span>
                  <span className="text-amber-300 font-mono font-semibold shrink-0">{ch.dropOffRate}% ({ch.completed}/{ch.started})</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
                  <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, ch.dropOffRate)}%` }} />
                </div>
              </div>
            )) : (
              <div className="text-xs text-[#64748B]">No chapter or topic progress recorded yet.</div>
            )}
          </div>

          <div className="rounded-lg border border-rose-500/20 bg-[#050810]/80 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-300 uppercase">
              <HelpCircle className="w-4 h-4" />
              <span>Most Missed Quiz Question</span>
            </div>
            {missed ? (
              <>
                <p className="text-xs text-white">{missed.questionText}</p>
                <p className="text-[11px] font-mono text-[#94A3B8]">
                  Accuracy: <span className="text-rose-400 font-bold">{missed.correctRate}%</span> ({missed.totalAttempts} attempts)
                </p>
              </>
            ) : (
              <p className="text-xs text-[#64748B]">No quiz exercise submissions recorded yet.</p>
            )}
          </div>
        </div>
      </div>

      {usageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-white/15 bg-[#090F1D] shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-[#060A14]">
              <div>
                <h3 className="text-sm font-semibold text-white">{usageModal.title}</h3>
                <p className="text-[11px] text-[#94A3B8]">
                  <span className="text-[#00ff9c] font-semibold">{usageModal.usedList.length} Used</span> &middot;{' '}
                  <span className="text-amber-300 font-semibold">{usageModal.notUsedList.length} Not Used</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={usageSearch}
                    onChange={(e) => setUsageSearch(e.target.value)}
                    placeholder="Filter list..."
                    className="pl-8 pr-3 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setUsageModal(null)}
                  className="p-1.5 rounded-lg border border-white/10 text-[#94A3B8] hover:text-white"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#00ff9c]">
                  Used ({usageModal.usedList.filter((x) => x.toLowerCase().includes(usageSearch.trim().toLowerCase())).length})
                </div>
                {usageModal.usedList.filter((x) => x.toLowerCase().includes(usageSearch.trim().toLowerCase())).length > 0 ? (
                  <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {usageModal.usedList
                      .filter((x) => x.toLowerCase().includes(usageSearch.trim().toLowerCase()))
                      .map((name) => (
                        <div
                          key={`u-${name}`}
                          className="rounded-lg border border-[#00ff9c]/25 bg-[#00ff9c]/[0.08] px-3 py-2 text-white font-medium truncate"
                          title={name}
                        >
                          {name}
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="text-[#64748B] italic">None used yet.</div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                  Not Used ({usageModal.notUsedList.filter((x) => x.toLowerCase().includes(usageSearch.trim().toLowerCase())).length})
                </div>
                {usageModal.notUsedList.filter((x) => x.toLowerCase().includes(usageSearch.trim().toLowerCase())).length > 0 ? (
                  <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {usageModal.notUsedList
                      .filter((x) => x.toLowerCase().includes(usageSearch.trim().toLowerCase()))
                      .map((name, i) => (
                        <div
                          key={`n-${name}`}
                          className="rounded-lg border border-white/[0.08] bg-[#050810] px-3 py-2 text-[#CBD5E1] flex items-center gap-2"
                          title={name}
                        >
                          <span className="text-[10px] font-mono text-amber-300/80 shrink-0">{i + 1}.</span>
                          <span className="truncate">{name}</span>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="text-[#64748B] italic">All items used!</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
