import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, AlertTriangle, CheckCircle2, Users, Flame, TrendingUp, Search, GraduationCap, Calendar } from 'lucide-react';
import { adminAuthHeaders } from './AdminLayout';
import { HorizontalRankChart } from '../../components/admin/AdminCharts';
import { KpiCard, TableSkeleton, EmptyState, PaginationBar } from '../../components/admin/AdminUI';

export default function AdminLearningAnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [rangeKey, setRangeKey] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [courseFilter, setCourseFilter] = useState('all');
  const [userFilter, setUserFilter] = useState('');
  const [page, setPage] = useState(1);

  const fetchLearning = useCallback(() => {
    setLoading((prev) => (data ? prev : true));
    const params = new URLSearchParams({
      range: rangeKey,
      course: courseFilter,
      page: String(page),
      limit: '15',
    });
    if (rangeKey === 'custom' && customStart) {
      params.set('start', customStart);
      if (customEnd) params.set('end', customEnd);
    }
    if (userFilter.trim()) params.set('user', userFilter.trim());

    fetch(`/api/admin/analytics/learning?${params.toString()}`, { headers: adminAuthHeaders(), credentials: 'include' })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setData(d);
          setError('');
        } else {
          setError(d.error || 'Failed to load learning analytics.');
        }
      })
      .catch(() => setError('Network error loading learning analytics.'))
      .finally(() => setLoading(false));
  }, [rangeKey, customStart, customEnd, courseFilter, userFilter, page]);

  useEffect(() => {
    if (rangeKey === 'custom' && !customStart) return;
    fetchLearning();
  }, [fetchLearning, rangeKey, customStart, customEnd]);

  if (loading && !data) {
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#0B1221] overflow-hidden">
        <TableSkeleton rows={6} cols={4} />
      </div>
    );
  }
  if (error && !data) return <div className="text-xs text-rose-400 py-8">{error}</div>;

  const s = data?.summary || {};
  const hardest = data?.hardestQuestions || [];
  const dropoffs = data?.topicDropoffs || [];
  const categories = data?.categoryMastery || [];
  const students = data?.studentProgress || [];
  const pag = data?.studentPagination || { page: 1, totalPages: 1, total: students.length };
  const courseOptions = data?.filters?.courses || [];

  return (
    <div className="space-y-6">
      {/* Learning Filter Bar */}
      <div className="rounded-xl border border-white/[0.08] bg-[#090F1D] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-[#00e5ff] mr-1" />
          {[
            { id: 'all', label: 'All Time' },
            { id: '7d', label: '7d' },
            { id: '30d', label: '30d' },
            { id: '90d', label: '90d' },
            { id: 'custom', label: 'Custom' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => { setRangeKey(opt.id); setPage(1); }}
              className={`px-2.5 py-1 rounded-lg border transition ${
                rangeKey === opt.id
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
            value={courseFilter}
            onChange={(e) => { setCourseFilter(e.target.value); setPage(1); }}
            className="px-2.5 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-white text-[11px] max-w-[200px]"
          >
            <option value="all">All 40 Courses</option>
            {courseOptions.map((c) => (
              <option key={c.slug} value={c.slug}>{c.title}</option>
            ))}
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={userFilter}
              onChange={(e) => { setUserFilter(e.target.value); setPage(1); }}
              placeholder="Filter student username..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-[#050810] border border-white/10 text-xs text-white focus:outline-none focus:border-[#00e5ff]"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard label="Quiz Submissions" value={s.totalQuizAttempts || 0} icon={TrendingUp} tone="cyan" sub="Evaluated exercise answers" />
        <KpiCard label="Overall Quiz Accuracy" value={`${s.overallQuizAccuracy || 0}%`} icon={CheckCircle2} tone="emerald" sub="Correct vs total attempts" />
        <KpiCard label="Tracked Students" value={s.uniqueTrackedLearners || 0} trend={`${s.activeTopicLearners || 0} course starts`} icon={Users} tone="purple" sub="Enrolled or started courses" />
        <KpiCard label="Max / Avg Streak" value={`${s.maxStreakDays || 0}d`} trend={`${s.avgStreakDays || 0}d avg`} icon={Flame} tone="amber" sub="Daily learning consistency" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <HorizontalRankChart
          title="Category Completion Mastery"
          subtitle="Average completion % per cybersecurity domain"
          items={categories}
          labelKey="category"
          valueKey="avgCompletionPercent"
          suffix="%"
          accentColor="#a855f7"
        />
        <HorizontalRankChart
          title="Active Learners by Category"
          subtitle="Learner progress across curriculum domains"
          items={categories}
          labelKey="category"
          valueKey="learners"
          accentColor="#00e5ff"
        />
      </div>

      {/* Student Learning Progress Table */}
      <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="p-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <GraduationCap className="w-4 h-4 text-[#00e5ff]" />
            <span>Student Learning Progress ({pag.total})</span>
          </div>
          <Link to="/admin/courses" className="text-xs text-[#00e5ff] hover:underline">
            Course Popularity &rarr;
          </Link>
        </div>

        {students.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No student progress records match filters"
            description="Paid course enrollments and topic completions from learners appear here automatically."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#060A14]/70 border-b border-white/[0.07] text-[#94A3B8] text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 font-medium">Student</th>
                  <th className="py-3 px-4 font-medium">Paid Courses</th>
                  <th className="py-3 px-4 font-medium">Started / Done</th>
                  <th className="py-3 px-4 font-medium">Topics Done</th>
                  <th className="py-3 px-4 font-medium">Avg Progress</th>
                  <th className="py-3 px-4 font-medium">Quiz Accuracy</th>
                  <th className="py-3 px-4 font-medium">Last Active</th>
                  <th className="py-3 px-4 text-right font-medium">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {students.map((st) => (
                  <tr key={st.username} className="hover:bg-white/[0.025] transition">
                    <td className="py-2.5 px-4">
                      <div className="text-white font-medium">{st.fullname}</div>
                      <div className="text-[11px] font-mono text-[#64748B]">@{st.username}{st.topCourse ? ` · ${st.topCourse}` : ''}</div>
                    </td>
                    <td className="py-2.5 px-4 text-white tabular-nums">{st.enrolledCourses}</td>
                    <td className="py-2.5 px-4 text-[#94A3B8] tabular-nums">
                      {st.startedCourses} / <span className="text-[#00ff9c] font-semibold">{st.completedCourses}</span>
                    </td>
                    <td className="py-2.5 px-4 text-white font-mono tabular-nums">{st.completedTopics}</td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                          <div className="h-full bg-[#00ff9c]" style={{ width: `${Math.min(100, st.avgCompletionPercent)}%` }} />
                        </div>
                        <span className="text-white font-mono tabular-nums">{st.avgCompletionPercent}%</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-purple-300 tabular-nums">
                      {st.quizAttempts > 0 ? `${st.quizAccuracy}% (${st.quizAttempts})` : '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[#94A3B8] whitespace-nowrap">
                      {(st.lastActivity || '').slice(0, 10) || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <Link
                        to={`/admin/users?detail=${encodeURIComponent(st.username)}`}
                        className="px-2.5 py-1 rounded-md border border-[#00e5ff]/30 bg-[#00e5ff]/10 text-[#00e5ff] text-[11px] hover:bg-[#00e5ff]/20 transition"
                      >
                        Inspect
                      </Link>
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
          showing={students.length}
          itemLabel="students"
          onPrev={() => setPage((p) => p - 1)}
          onNext={() => setPage((p) => p + 1)}
        />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 space-y-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span>Topic &amp; Chapter Drop-Off Funnel</span>
          </div>
          {dropoffs.length === 0 ? (
            <EmptyState icon={AlertTriangle} title="No drop-off metrics yet" description="Learner starts vs completions will chart automatically." />
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {dropoffs.map((d) => (
                <div key={d.topicId} className="rounded-lg border border-white/[0.06] bg-[#050810]/80 p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-white font-medium truncate">{d.topicTitle}</span>
                    <span className="font-mono text-amber-300 font-semibold shrink-0">{d.dropOffRate}% drop</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                    <span>{d.courseTitle || 'Academy'}</span>
                    <span className="font-mono">{d.completed}/{d.started} completed</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
                    <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, d.dropOffRate)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 space-y-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <HelpCircle className="w-4 h-4 text-rose-400" />
            <span>Hardest / Most Missed Quiz Questions</span>
          </div>
          {hardest.length === 0 ? (
            <EmptyState icon={HelpCircle} title="No quiz submissions recorded" description="Quiz miss rates across all 40 courses will appear here." />
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {hardest.map((q) => (
                <div key={`${q.topicId}-${q.questionId}`} className="rounded-lg border border-white/[0.06] bg-[#050810]/80 p-3 space-y-1 text-xs">
                  <div className="text-white font-medium">{q.questionText}</div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#94A3B8] truncate">{q.topicTitle}</span>
                    <span className="font-mono text-rose-400 font-semibold shrink-0">
                      {q.accuracyPercent}% correct ({q.correct}/{q.attempts})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
