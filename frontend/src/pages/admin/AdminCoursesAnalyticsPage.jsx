import React, { useEffect, useState } from 'react';
import { GraduationCap, Search, TrendingUp, TrendingDown, Eye, X, BookOpen, IndianRupee } from 'lucide-react';
import { adminAuthHeaders } from './AdminLayout';
import { TableSkeleton, EmptyState } from '../../components/admin/AdminUI';

export default function AdminCoursesAnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('popular');
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [prices, setPrices] = useState({ beginner: 199, intermediate: 399, advanced: 599 });
  const [priceMsg, setPriceMsg] = useState('');

  useEffect(() => {
    setLoading(true);
    fetch('/api/admin/analytics/courses', { headers: adminAuthHeaders(), credentials: 'include' })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) setData(d);
        else setError(d.error || 'Failed to load course analytics.');
      })
      .catch(() => setError('Network error loading course analytics.'))
      .finally(() => setLoading(false));

    fetch('/api/admin/pricing', { headers: adminAuthHeaders(), credentials: 'include' })
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.pricing)) {
          const next = { beginner: 199, intermediate: 399, advanced: 599 };
          d.pricing.forEach((p) => {
            if (p.level in next && p.priceInr) next[p.level] = p.priceInr;
          });
          setPrices(next);
        }
      })
      .catch(() => {});
  }, []);

  const handleSavePrice = async (lvl) => {
    const res = await fetch('/api/admin/pricing', {
      method: 'PATCH',
      headers: adminAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ courseSlug: 'all', level: lvl, priceInr: Number(prices[lvl]) }),
    });
    const d = await res.json();
    if (res.ok && d.success) {
      setPriceMsg(`Updated all 40 courses "${lvl}" base price to ₹${d.priceInr}.`);
      setTimeout(() => setPriceMsg(''), 3500);
    }
  };

  const openCourseDetail = async (slug) => {
    setDetailLoading(true);
    setDetailData(null);
    try {
      const res = await fetch(`/api/admin/analytics/courses/${encodeURIComponent(slug)}`, {
        headers: adminAuthHeaders(),
        credentials: 'include',
      });
      const d = await res.json();
      if (res.ok && d.success) setDetailData(d);
    } catch {
      // ignore
    } finally {
      setDetailLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#0B1221] overflow-hidden">
        <TableSkeleton rows={8} cols={7} />
      </div>
    );
  }
  if (error) return <div className="text-xs text-rose-400 py-8">{error}</div>;

  const courses = data?.courses || [];
  const categories = ['ALL', ...Array.from(new Set(courses.map((c) => c.category)))];

  const filtered = courses
    .filter((c) => {
      const catOk = categoryFilter === 'ALL' || c.category === categoryFilter;
      const q = search.trim().toLowerCase();
      const qOk = !q || `${c.title} ${c.category} ${c.slug}`.toLowerCase().includes(q);
      return catOk && qOk;
    })
    .sort((a, b) => {
      if (sortBy === 'least') return a.enrollments - b.enrollments || a.completionPercent - b.completionPercent;
      if (sortBy === 'revenue') return b.revenueInr - a.revenueInr || b.enrollments - a.enrollments;
      if (sortBy === 'completion') return b.completionPercent - a.completionPercent;
      return b.enrollments - a.enrollments || b.revenueInr - a.revenueInr;
    });

  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 space-y-3 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <TrendingUp className="w-4 h-4 text-[#00ff9c]" />
            <span>Most Popular Courses (Top 5)</span>
          </div>
          <div className="space-y-2">
            {(data?.mostPopular || []).map((c) => (
              <div
                key={c.slug}
                onClick={() => openCourseDetail(c.slug)}
                className="cursor-pointer rounded-lg border border-white/[0.06] bg-[#050810]/80 p-2.5 flex items-center justify-between gap-3 hover:border-[#00ff9c]/35 transition"
              >
                <div className="min-w-0">
                  <div className="text-white font-medium truncate">{c.title}</div>
                  <div className="text-[11px] text-[#64748B]">{c.category} &middot; Completion {c.completionPercent}%</div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="text-[#00ff9c] font-semibold">{c.enrollments} enrolled</div>
                  <div className="text-[11px] font-mono text-[#00e5ff]">₹{c.revenueInr}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 space-y-3 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <TrendingDown className="w-4 h-4 text-amber-300" />
            <span>Least Popular / Low Adoption Courses</span>
          </div>
          <div className="space-y-2">
            {(data?.leastPopular || []).map((c) => (
              <div
                key={c.slug}
                onClick={() => openCourseDetail(c.slug)}
                className="cursor-pointer rounded-lg border border-white/[0.06] bg-[#050810]/80 p-2.5 flex items-center justify-between gap-3 hover:border-amber-400/35 transition"
              >
                <div className="min-w-0">
                  <div className="text-white font-medium truncate">{c.title}</div>
                  <div className="text-[11px] text-[#64748B]">{c.category} &middot; Rating {c.ratingCount ? `${c.ratingAvg}★` : 'Unrated'}</div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <div className="text-amber-300 font-semibold">{c.enrollments} enrolled</div>
                  <div className="text-[11px] font-mono text-[#64748B]">{c.completionPercent}% comp</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Global Level Pricing Control */}
      <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 space-y-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="flex items-center gap-2 text-xs font-semibold text-white uppercase tracking-wider">
          <IndianRupee className="w-4 h-4 text-[#00e5ff]" />
          Global Base Level Pricing (INR &middot; 120 Days Access)
        </div>
        {priceMsg && <div className="text-xs text-[#00ff9c]">{priceMsg}</div>}
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          {['beginner', 'intermediate', 'advanced'].map((lvl) => (
            <div key={lvl} className="flex items-center gap-2 rounded-lg bg-[#050810] border border-white/[0.08] p-3">
              <span className="uppercase text-[#94A3B8] font-medium flex-1">{lvl} (₹)</span>
              <input
                type="number"
                min={1}
                value={prices[lvl]}
                onChange={(e) => setPrices((prev) => ({ ...prev, [lvl]: e.target.value }))}
                className="w-20 px-2 py-1 rounded bg-[#090F1D] border border-white/15 text-white tabular-nums"
              />
              <button
                onClick={() => handleSavePrice(lvl)}
                className="px-3 py-1 rounded-md bg-[#00e5ff]/10 border border-[#00e5ff]/30 text-[#00e5ff] font-medium hover:bg-[#00e5ff]/20 transition"
              >
                Save
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* All 40 Courses Table */}
      <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="p-4 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <GraduationCap className="w-4 h-4 text-[#00e5ff]" />
            <span>All 40 Cybersecurity Courses ({filtered.length})</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search 40 courses..."
                className="pl-8 pr-3 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
              />
            </div>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="px-3 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-white">
              {categories.map((cat) => (
                <option key={cat} value={cat}>{cat === 'ALL' ? 'All Categories' : cat}</option>
              ))}
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-3 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-white">
              <option value="popular">Sort: Most Popular</option>
              <option value="least">Sort: Least Popular</option>
              <option value="revenue">Sort: Highest Revenue</option>
              <option value="completion">Sort: Completion Rate</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={BookOpen} title="No courses match search filters" description="Try clearing the category or search term." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#060A14]/70 border-b border-white/[0.07] text-[#94A3B8] text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 font-medium">Course</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Enrolled</th>
                  <th className="py-3 px-4 font-medium">Paid</th>
                  <th className="py-3 px-4 font-medium">Revenue</th>
                  <th className="py-3 px-4 font-medium">Avg Completion</th>
                  <th className="py-3 px-4 font-medium">Quiz Acc</th>
                  <th className="py-3 px-4 font-medium">Rating</th>
                  <th className="py-3 px-4 text-right font-medium">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filtered.map((c) => (
                  <tr key={c.slug} className="hover:bg-white/[0.025] transition">
                    <td className="py-2.5 px-4">
                      <div className="text-white font-medium">{c.title}</div>
                      <div className="text-[10px] font-mono text-[#64748B]">{c.topicsCount} topics</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#00e5ff] text-[11px]">{c.category}</td>
                    <td className="py-2.5 px-4 text-white font-semibold tabular-nums">{c.enrollments}</td>
                    <td className="py-2.5 px-4 text-[#94A3B8] tabular-nums">{c.paidLevelsCount}</td>
                    <td className="py-2.5 px-4 text-[#00ff9c] font-semibold tabular-nums">₹{c.revenueInr}</td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                          <div className="h-full bg-[#00ff9c]" style={{ width: `${Math.min(100, c.completionPercent)}%` }} />
                        </div>
                        <span className="text-white font-mono tabular-nums">{c.completionPercent}%</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-purple-300 tabular-nums">{c.quizAttempts > 0 ? `${c.quizAccuracy}%` : '—'}</td>
                    <td className="py-2.5 px-4 font-mono text-amber-400">{c.ratingCount > 0 ? `${c.ratingAvg.toFixed(1)}★ (${c.ratingCount})` : '—'}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        onClick={() => openCourseDetail(c.slug)}
                        className="px-2.5 py-1 rounded-md bg-[#00e5ff]/10 border border-[#00e5ff]/30 text-[#00e5ff] text-[11px] font-medium inline-flex items-center gap-1 hover:bg-[#00e5ff]/20 transition"
                      >
                        <Eye className="w-3 h-3" /> Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Individual Course Analytics Modal */}
      {(detailLoading || detailData) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl border border-white/15 bg-[#090F1D] shadow-2xl overflow-hidden text-xs">
            <div className="p-4 border-b border-white/[0.08] flex items-center justify-between bg-[#060A14]">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#00e5ff]" />
                <h3 className="text-sm font-semibold text-white">
                  {detailLoading ? 'Loading Course Analytics...' : `${detailData?.course?.title} — Deep Analytics`}
                </h3>
              </div>
              <button onClick={() => { setDetailData(null); setDetailLoading(false); }} className="p-1.5 rounded-lg border border-white/10 text-[#94A3B8] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailLoading ? (
              <div className="p-6"><TableSkeleton rows={5} cols={4} /></div>
            ) : (
              <div className="p-5 overflow-y-auto space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                  <div className="p-3 rounded-lg bg-[#050810] border border-white/[0.08]">
                    <div className="text-[10px] text-[#94A3B8] uppercase">Enrollments</div>
                    <div className="text-lg font-semibold text-[#00e5ff]">{detailData.course.enrollments}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#050810] border border-white/[0.08]">
                    <div className="text-[10px] text-[#94A3B8] uppercase">Revenue</div>
                    <div className="text-lg font-semibold text-[#00ff9c]">₹{detailData.course.totalRevenueInr}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#050810] border border-white/[0.08]">
                    <div className="text-[10px] text-[#94A3B8] uppercase">Quiz Accuracy</div>
                    <div className="text-lg font-semibold text-purple-300">
                      {detailData.course.quizAttempts > 0 ? `${detailData.course.quizAccuracy}%` : '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#050810] border border-white/[0.08]">
                    <div className="text-[10px] text-[#94A3B8] uppercase">Topics</div>
                    <div className="text-lg font-semibold text-white">{detailData.course.topicsCount}</div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-3 tabular-nums">
                  {(detailData.levelsSummary || []).map((ls) => (
                    <div key={ls.level} className="p-3 rounded-lg bg-[#050810] border border-white/[0.08] space-y-1">
                      <div className="text-xs font-semibold uppercase text-[#00e5ff]">{ls.level}</div>
                      <div className="text-white">{ls.purchases} unlocks &middot; <span className="text-[#00ff9c]">₹{ls.revenueInr}</span></div>
                      <div className="text-[#94A3B8]">Avg Completion: {ls.avgCompletionPercent}%</div>
                    </div>
                  ))}
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase text-white tracking-wider">Topic-by-Topic Progress &amp; Drop-Off Rates</h4>
                  <div className="max-h-60 overflow-y-auto rounded-lg border border-white/[0.08] bg-[#050810]">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-[#060A14] text-[#94A3B8] border-b border-white/[0.07]">
                        <tr>
                          <th className="py-2 px-3">Topic</th>
                          <th className="py-2 px-3">Level / Mode</th>
                          <th className="py-2 px-3">Started</th>
                          <th className="py-2 px-3">Completed</th>
                          <th className="py-2 px-3">Drop-Off</th>
                          <th className="py-2 px-3">Quiz Acc</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {(detailData.topics || []).map((t) => (
                          <tr key={t.id}>
                            <td className="py-2 px-3 text-white">{t.title}</td>
                            <td className="py-2 px-3 font-mono text-[#00e5ff] uppercase">{t.level} · {t.mode}</td>
                            <td className="py-2 px-3 text-[#94A3B8] tabular-nums">{t.startedCount}</td>
                            <td className="py-2 px-3 text-[#00ff9c] tabular-nums">{t.completedCount}</td>
                            <td className="py-2 px-3 text-amber-300 tabular-nums">{t.dropOffRate}%</td>
                            <td className="py-2 px-3 text-purple-300 tabular-nums">{t.quizAttempts > 0 ? `${t.quizAccuracy}%` : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
