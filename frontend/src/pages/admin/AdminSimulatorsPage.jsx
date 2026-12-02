import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Terminal,
  Star,
  Users,
  CheckCircle2,
  BookOpen,
  Search,
  Calendar,
  TrendingUp,
  TrendingDown,
  Shield,
  Award,
  Activity,
} from 'lucide-react';
import { adminAuthHeaders } from './AdminLayout';
import { HorizontalRankChart, TrendLineChart, RevenueBarChart } from '../../components/admin/AdminCharts';
import { KpiCard, TableSkeleton, EmptyState, PaginationBar } from '../../components/admin/AdminUI';

export default function AdminSimulatorsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [rangeKey, setRangeKey] = useState('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [simulatorFilter, setSimulatorFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [userFilter, setUserFilter] = useState('');
  const [page, setPage] = useState(1);

  const fetchSims = useCallback(() => {
    setLoading((prev) => (data ? prev : true));
    const params = new URLSearchParams({
      range: rangeKey,
      simulator: simulatorFilter,
      category: categoryFilter,
      page: String(page),
      limit: '15',
    });
    if (rangeKey === 'custom' && customStart) {
      params.set('start', customStart);
      if (customEnd) params.set('end', customEnd);
    }
    if (userFilter.trim()) params.set('user', userFilter.trim());

    fetch(`/api/admin/analytics/simulations?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setData(d);
          setError('');
        } else {
          setError(d.error || 'Failed to load simulation analytics.');
        }
      })
      .catch(() => setError('Network error loading simulation analytics.'))
      .finally(() => setLoading(false));
  }, [rangeKey, customStart, customEnd, simulatorFilter, categoryFilter, userFilter, page]);

  useEffect(() => {
    if (rangeKey === 'custom' && !customStart) return;
    fetchSims();
  }, [fetchSims, rangeKey, customStart, customEnd]);

  if (loading && !data) {
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#0B1221] overflow-hidden">
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }
  if (error && !data) return <div className="text-xs text-rose-400 py-8">{error}</div>;

  const sm = data?.summary || {};
  const sims = data?.simulations || [];
  const mostUsed = data?.mostUsed || [];
  const leastUsed = data?.leastUsed || [];
  const attackCats = data?.attackCategories || [];
  const charts = data?.charts || {};
  const recent = data?.recentSessions || [];
  const pag = data?.pagination || { page: 1, totalPages: 1, total: recent.length };
  const simOptions = data?.filters?.simulators || [];
  const catOptions = data?.filters?.categories || [];

  return (
    <div className="space-y-6">
      {/* Simulation Filter Bar */}
      <div className="rounded-xl border border-white/[0.08] bg-[#090F1D] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-[#00e5ff] mr-1" />
          {[
            { id: '7d', label: '7d' },
            { id: '30d', label: '30d' },
            { id: '90d', label: '90d' },
            { id: 'year', label: 'Year' },
            { id: 'all', label: 'All Time' },
            { id: 'custom', label: 'Custom' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => { setRangeKey(opt.id); setPage(1); }}
              className={`px-2.5 py-1 rounded-lg border transition ${rangeKey === opt.id
                ? 'bg-[#00e5ff]/10 border-[#00e5ff]/35 text-[#00e5ff] font-medium'
                : 'bg-white/[0.02] border-white/[0.07] text-[#94A3B8] hover:text-white'
                }`}
            >
              {opt.label}
            </button>
          ))}
          {rangeKey === 'custom' && (
            <div className="flex items-center gap-1.5 ml-1">
              <input type="date" value={customStart} onChange={(e) => { setCustomStart(e.target.value); setPage(1); }} className="px-2 py-1 rounded bg-[#050810] border border-white/15 text-white text-[11px]" />
              <span className="text-[#64748B]">to</span>
              <input type="date" value={customEnd} onChange={(e) => { setCustomEnd(e.target.value); setPage(1); }} className="px-2 py-1 rounded bg-[#050810] border border-white/15 text-white text-[11px]" />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-white text-[11px]"
          >
            <option value="all">All Attack Categories</option>
            {catOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={simulatorFilter}
            onChange={(e) => { setSimulatorFilter(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-white text-[11px]"
          >
            <option value="all">All Simulators</option>
            {simOptions.map((s) => (
              <option key={s.id} value={s.id}>{s.title}</option>
            ))}
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={userFilter}
              onChange={(e) => { setUserFilter(e.target.value); setPage(1); }}
              placeholder="Filter username..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
            />
          </div>
          <Link to="/admin/content" className="px-2.5 py-1.5 rounded-lg bg-purple-500/15 border border-purple-400/30 text-purple-200 text-[11px] font-medium inline-flex items-center gap-1 hover:bg-purple-500/25 transition">
            <BookOpen className="w-3.5 h-3.5" /> Matrix
          </Link>
        </div>
      </div>

      {/* Simulation KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <KpiCard label="Simulators" value={sm.totalCatalogSimulations ?? sm.totalSimulations ?? 0} icon={Terminal} tone="cyan" sub="Tracked range labs" />
        <KpiCard label="Total Runs" value={sm.totalRuns || 0} icon={Activity} tone="purple" sub={`${sm.inProgressSessions || 0} in-progress`} />
        <KpiCard label="Completed Runs" value={sm.totalCompletedSessions || 0} icon={CheckCircle2} tone="emerald" sub={`${sm.uniqueLearners || 0} unique learners`} />
        <KpiCard label="Completion Rate" value={`${sm.overallCompletionRate || 0}%`} icon={TrendingUp} tone="cyan" sub="Finished vs started" />
        <KpiCard label="Defense Win Rate" value={`${sm.overallWinRate || 0}%`} icon={Shield} tone="emerald" sub={`${sm.wonSessions || 0} won · ${sm.lostSessions || 0} lost`} />
        <KpiCard label="Avg Score" value={sm.avgScore || 0} icon={Award} tone="amber" sub="Completed missions" />
      </div>

      {/* Daily & Monthly Usage Trends */}
      <div className="grid lg:grid-cols-2 gap-4">
        <TrendLineChart
          title="Daily Simulation Usage"
          subtitle="Sessions recorded per day in selected window"
          data={charts.dailyUsage || []}
          color="#00e5ff"
          unitLabel="runs"
        />
        <RevenueBarChart
          title="Monthly Simulation Usage"
          subtitle="Started vs completed cyber range sessions (6m)"
          data={charts.monthlyUsage || []}
          valueKey="started"
          valuePrefix=""
          countKey="completed"
          countLabel="completed"
          summaryLabel="6-month launches"
        />
      </div>

      {/* Most-Used vs Least-Used Highlights */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 space-y-3 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <TrendingUp className="w-4 h-4 text-[#00ff9c]" />
            <span>Most-Used Simulators</span>
          </div>
          <div className="space-y-2">
            {mostUsed.map((sim) => (
              <div key={`m-${sim.id}`} className="rounded-lg border border-white/[0.06] bg-[#050810]/80 p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-white font-medium truncate">{sim.title}</div>
                  <div className="text-[11px] text-[#64748B]">{sim.category} &middot; {sim.completionRate}% completion</div>
                </div>
                <div className="text-right shrink-0 tabular-nums font-mono">
                  <div className="text-[#00ff9c] font-semibold">{sim.totalRuns} runs</div>
                  <div className="text-[11px] text-[#00e5ff]">{sim.winRate}% win</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 space-y-3 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <TrendingDown className="w-4 h-4 text-amber-300" />
            <span>Least-Used Simulators</span>
          </div>
          <div className="space-y-2">
            {leastUsed.map((sim) => (
              <div key={`l-${sim.id}`} className="rounded-lg border border-white/[0.06] bg-[#050810]/80 p-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-white font-medium truncate">{sim.title}</div>
                  <div className="text-[11px] text-[#64748B]">{sim.category} &middot; Avg score {sim.avgScore}</div>
                </div>
                <div className="text-right shrink-0 tabular-nums font-mono">
                  <div className="text-amber-300 font-semibold">{sim.totalRuns} runs</div>
                  <div className="text-[11px] text-[#64748B]">{sim.completedRuns} done</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Attack Category Statistics */}
      <div className="grid lg:grid-cols-2 gap-4">
        <HorizontalRankChart
          title="Attack Category Usage"
          subtitle="Total simulation launches grouped by attack family"
          items={attackCats}
          labelKey="category"
          valueKey="totalRuns"
          accentColor="#a855f7"
        />
        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="p-4 border-b border-white/[0.07] text-sm font-semibold text-white">
            Attack Category Performance
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#060A14]/70 border-b border-white/[0.07] text-[#94A3B8] text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Category</th>
                  <th className="py-2.5 px-4 font-medium">Runs</th>
                  <th className="py-2.5 px-4 font-medium">Completion</th>
                  <th className="py-2.5 px-4 font-medium">Win Rate</th>
                  <th className="py-2.5 px-4 font-medium">Avg Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {attackCats.map((c) => (
                  <tr key={c.category} className="hover:bg-white/[0.025] transition">
                    <td className="py-2.5 px-4 text-white font-medium">{c.category}</td>
                    <td className="py-2.5 px-4 text-[#00e5ff] font-semibold tabular-nums">{c.totalRuns}</td>
                    <td className="py-2.5 px-4 text-[#94A3B8] tabular-nums">{c.completionRate}%</td>
                    <td className="py-2.5 px-4 text-[#00ff9c] tabular-nums">{c.winRate}%</td>
                    <td className="py-2.5 px-4 text-white tabular-nums">{c.avgScore}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Per-Simulator Breakdown */}
      <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="p-4 border-b border-white/[0.07] flex items-center gap-2 text-sm font-semibold text-white">
          <Terminal className="w-4 h-4 text-[#00e5ff]" />
          <span>Cyber Range Simulator Breakdown</span>
        </div>

        {sims.length === 0 ? (
          <EmptyState icon={Terminal} title="No simulation metrics match filters" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#060A14]/70 border-b border-white/[0.07] text-[#94A3B8] text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 font-medium">Simulator</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Runs</th>
                  <th className="py-3 px-4 font-medium">Completion</th>
                  <th className="py-3 px-4 font-medium">Win Rate</th>
                  <th className="py-3 px-4 font-medium">Learners</th>
                  <th className="py-3 px-4 font-medium">Avg / Best</th>
                  <th className="py-3 px-4 font-medium">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {sims.map((sim) => (
                  <tr key={sim.id} className="hover:bg-white/[0.025] transition">
                    <td className="py-3 px-4">
                      <div className="text-white font-medium">{sim.title}</div>
                      <div className="text-[10px] font-mono text-[#64748B]">{sim.id}</div>
                    </td>
                    <td className="py-3 px-4 text-[#94A3B8]">{sim.category}</td>
                    <td className="py-3 px-4 text-[#00e5ff] font-semibold tabular-nums">{sim.totalRuns}</td>
                    <td className="py-3 px-4 text-[#00ff9c] tabular-nums">
                      {sim.completedRuns} ({sim.completionRate}%)
                    </td>
                    <td className="py-3 px-4 text-purple-300 tabular-nums">{sim.winRate}%</td>
                    <td className="py-3 px-4 text-white tabular-nums">
                      <span className="inline-flex items-center gap-1"><Users className="w-3 h-3 text-[#64748B]" /> {sim.uniqueLearners}</span>
                    </td>
                    <td className="py-3 px-4 text-white tabular-nums font-mono">
                      {sim.avgScore} <span className="text-[#64748B]">/ {sim.bestScore}</span>
                    </td>
                    <td className="py-3 px-4 font-mono text-amber-400">
                      {sim.ratingCount > 0 ? (
                        <span className="inline-flex items-center gap-1"><Star className="w-3 h-3" /> {sim.ratingAvg.toFixed(2)} ({sim.ratingCount})</span>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Paginated Recent Simulation Sessions */}
      <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="p-4 border-b border-white/[0.07] text-sm font-semibold text-white">
          Simulation Session Logs ({pag.total})
        </div>
        {recent.length === 0 ? (
          <EmptyState icon={Activity} title="No simulation sessions in selected filter window" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#060A14]/70 border-b border-white/[0.07] text-[#94A3B8] text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Started</th>
                  <th className="py-2.5 px-4 font-medium">Operator</th>
                  <th className="py-2.5 px-4 font-medium">Simulator</th>
                  <th className="py-2.5 px-4 font-medium">Difficulty / Mode</th>
                  <th className="py-2.5 px-4 font-medium">Score</th>
                  <th className="py-2.5 px-4 font-medium">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {recent.map((sess, i) => (
                  <tr key={sess.sessionId || i} className="hover:bg-white/[0.025] transition">
                    <td className="py-2.5 px-4 font-mono text-[#94A3B8] whitespace-nowrap">{(sess.startedAt || '').slice(0, 16).replace('T', ' ')}</td>
                    <td className="py-2.5 px-4 font-mono text-[#00e5ff]">@{sess.username || 'guest'}</td>
                    <td className="py-2.5 px-4 text-white font-medium">{sess.title}</td>
                    <td className="py-2.5 px-4 font-mono text-[#94A3B8] uppercase">{sess.difficulty} · {sess.mode}</td>
                    <td className="py-2.5 px-4 font-mono text-white tabular-nums">{sess.score}</td>
                    <td className="py-2.5 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase ${sess.result === 'won'
                        ? 'bg-[#00ff9c]/10 text-[#00ff9c] border border-[#00ff9c]/25'
                        : sess.result === 'lost'
                          ? 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                          : 'bg-amber-400/10 text-amber-300 border border-amber-400/25'
                        }`}>
                        {sess.result}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <PaginationBar
          page={pag.page}
          totalPages={pag.totalPages}
          total={pag.total}
          showing={recent.length}
          itemLabel="sessions"
          onPrev={() => setPage((p) => p - 1)}
          onNext={() => setPage((p) => p + 1)}
        />
      </div>
    </div>
  );
}
