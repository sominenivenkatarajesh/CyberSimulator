import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Shield,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Filter,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  X,
  RotateCcw,
} from 'lucide-react';
import { peekCache, revalidateCache } from '../../utils/apiCache';

function authHeaders() {
  const token = sessionStorage.getItem('cyber_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatTimestamp(iso) {
  if (!iso) return '—';
  const raw = String(iso).endsWith('Z') ? iso : `${iso}Z`;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function DetectionLabReportsTab() {
  const navigate = useNavigate();

  const [courseFilter, setCourseFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [attempts, setAttempts] = useState([]);
  const [summary, setSummary] = useState({
    totalAttempts: 0,
    passedCount: 0,
    failedCount: 0,
    passRate: 0,
    avgScore: 0,
    bestScore: 0,
    totalTimeSeconds: 0,
  });
  const [courseOptions, setCourseOptions] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalAllAttempts, setTotalAllAttempts] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [reviewModal, setReviewModal] = useState(null);
  const [reviewLoading, setReviewLoading] = useState(false);

  const fetchAttempts = useCallback(async () => {
    const qs = new URLSearchParams({
      course: courseFilter,
      level: levelFilter,
      mode: modeFilter,
      passed: statusFilter,
      page: String(page),
      limit: '15',
    }).toString();

    const cacheKey = `dl-attempts:${qs}`;
    const cached = peekCache(cacheKey, { ttlMs: 15000, staleMs: 120000 });
    if (cached?.data?.success) {
      const d = cached.data;
      setAttempts(d.attempts || []);
      if (d.summary) setSummary(d.summary);
      if (d.courseOptions) setCourseOptions(d.courseOptions);
      setTotal(d.total || 0);
      setTotalAllAttempts(d.totalAllAttempts ?? d.total ?? 0);
      setPages(d.pages || 1);
      setLoading(false);
    } else {
      setLoading(true);
    }

    setError('');
    try {
      const { data } = await revalidateCache(
        cacheKey,
        async () => {
          const r = await fetch(`/api/detection-lab/attempts?${qs}`, {
            headers: authHeaders(),
            credentials: 'include',
          });
          return r.json();
        },
        { ttlMs: 15000 }
      );
      if (!data?.success) {
        setError(data?.error || 'Unable to load detection exam attempts.');
      } else {
        setAttempts(data.attempts || []);
        if (data.summary) setSummary(data.summary);
        if (data.courseOptions) setCourseOptions(data.courseOptions);
        setTotal(data.total || 0);
        setTotalAllAttempts(data.totalAllAttempts ?? data.total ?? 0);
        setPages(data.pages || 1);
      }
    } catch {
      if (!cached) setError('Network error while fetching exam history.');
    } finally {
      setLoading(false);
    }
  }, [courseFilter, levelFilter, modeFilter, statusFilter, page]);

  useEffect(() => {
    fetchAttempts();
  }, [fetchAttempts]);

  const openReview = async (attemptId) => {
    setReviewLoading(true);
    try {
      const res = await fetch(`/api/detection-lab/attempts/${attemptId}`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) {
        setReviewModal(data);
      }
    } catch {
      /* keep UI responsive */
    } finally {
      setReviewLoading(false);
    }
  };

  const resetFilters = () => {
    setCourseFilter('all');
    setLevelFilter('all');
    setModeFilter('all');
    setStatusFilter('all');
    setPage(1);
  };

  const hasActiveFilter =
    courseFilter !== 'all' || levelFilter !== 'all' || modeFilter !== 'all' || statusFilter !== 'all';

  return (
    <div className="space-y-5">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-xs">
        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-white/10">
          <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
            <span>{hasActiveFilter ? 'Matching Exams' : 'Exams Taken'}</span>
            <Shield className="w-3.5 h-3.5 text-[#00F0FF]" />
          </div>
          <div className="text-2xl font-orbitron font-bold text-white mt-1 tabular-nums">
            {summary.totalAttempts}
          </div>
          <div className="text-[11px] text-[#8899A6] mt-0.5">
            {summary.passedCount} passed · {summary.failedCount} below 70%
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-white/10">
          <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
            <span>Pass Rate</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-[#00ff9c]" />
          </div>
          <div className="text-2xl font-orbitron font-bold text-[#00ff9c] mt-1 tabular-nums">
            {summary.passRate}%
          </div>
          <div className="text-[11px] text-[#8899A6] mt-0.5">Threshold: 70% accuracy</div>
        </div>

        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-white/10">
          <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
            <span>Average Score</span>
            <span className="text-[10px] text-[#00F0FF]">Best {summary.bestScore}%</span>
          </div>
          <div className="text-2xl font-orbitron font-bold text-[#00F0FF] mt-1 tabular-nums">
            {summary.avgScore}%
          </div>
          <div className="text-[11px] text-[#8899A6] mt-0.5">Server-verified grading</div>
        </div>

        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-white/10">
          <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
            <span>Total Time</span>
            <Clock className="w-3.5 h-3.5 text-purple-300" />
          </div>
          <div className="text-2xl font-orbitron font-bold text-purple-300 mt-1 tabular-nums">
            {formatDuration(summary.totalTimeSeconds)}
          </div>
          <div className="text-[11px] text-[#8899A6] mt-0.5">Timed detection sessions</div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="p-4 rounded-xl bg-[#0A121E]/90 border border-white/10 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#8899A6] mr-1">
            <Filter className="w-3.5 h-3.5 text-[#00F0FF]" /> Filters:
          </span>

          <select
            aria-label="Filter by course"
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#050810] border border-white/15 text-slate-200 focus:border-[#00F0FF] focus:outline-none"
          >
            <option value="all">All Courses</option>
            {courseOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by level"
            value={levelFilter}
            onChange={(e) => {
              setLevelFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#050810] border border-white/15 text-slate-200 focus:border-[#00F0FF] focus:outline-none"
          >
            <option value="all">All Levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>

          <select
            aria-label="Filter by mode"
            value={modeFilter}
            onChange={(e) => {
              setModeFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#050810] border border-white/15 text-slate-200 focus:border-[#00F0FF] focus:outline-none"
          >
            <option value="all">All Modes</option>
            <option value="attack">Attack Mode</option>
            <option value="defense">Defense Mode</option>
          </select>

          <select
            aria-label="Filter by result"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#050810] border border-white/15 text-slate-200 focus:border-[#00F0FF] focus:outline-none"
          >
            <option value="all">All Results</option>
            <option value="passed">Passed (&ge;70%)</option>
            <option value="failed">Review Needed (&lt;70%)</option>
          </select>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-2.5 py-1.5 rounded-lg border border-white/15 text-[#8899A6] hover:text-white hover:border-white/30 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate('/detection-lab')}
          className="px-3.5 py-1.5 rounded-lg bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF]/25 inline-flex items-center gap-1.5 font-semibold"
        >
          New Exam <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 font-mono text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {/* Attempts Table */}
      <div className="rounded-xl bg-[#0A121E] border border-white/10 overflow-hidden font-mono text-xs">
        <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-black/20">
          <h3 className="text-sm font-orbitron font-bold text-white uppercase tracking-wider">
            Detection Lab Exam Attempts
          </h3>
          <span className="text-[11px] text-[#8899A6]">
            {total} {total === 1 ? 'record' : 'records'}
          </span>
        </div>

        {loading && attempts.length === 0 ? (
          <div className="p-8 text-center text-[#8899A6]">Loading exam attempts...</div>
        ) : attempts.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-slate-300">
              {totalAllAttempts === 0
                ? 'No Detection Lab exam attempts recorded yet.'
                : 'No exam attempts match your current filters.'}
            </p>
            <div>
              {totalAllAttempts === 0 ? (
                <button
                  type="button"
                  onClick={() => navigate('/detection-lab')}
                  className="px-4 py-2 rounded-lg bg-[#00ff9c] text-black font-bold hover:brightness-110"
                >
                  Take Your First Exam
                </button>
              ) : (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-lg border border-white/20 text-white hover:border-[#00F0FF]"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/10 text-[#8899A6] uppercase text-[10px]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Course</th>
                  <th className="py-3 px-4">Level</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4">Score</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Time</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {attempts.map((a) => (
                  <tr key={a.attemptId} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-3 px-4 text-[#8899A6] whitespace-nowrap">
                      {formatTimestamp(a.completedAt)}
                    </td>
                    <td className="py-3 px-4 font-bold text-white">{a.courseTitle}</td>
                    <td className="py-3 px-4 uppercase text-[11px] text-slate-300">{a.level}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] uppercase font-semibold border ${
                          a.mode === 'attack'
                            ? 'bg-red-500/10 border-red-500/30 text-red-300'
                            : 'bg-[#00F0FF]/10 border-[#00F0FF]/30 text-[#00F0FF]'
                        }`}
                      >
                        {a.mode}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-white tabular-nums">
                      {a.correctCount}/{a.totalCount}{' '}
                      <span className={a.passed ? 'text-[#00ff9c]' : 'text-amber-300'}>
                        ({a.score}%)
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold border ${
                          a.passed
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                        }`}
                      >
                        {a.passed ? 'Passed' : 'Below 70%'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-300 tabular-nums">
                      {formatDuration(a.timeSeconds)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openReview(a.attemptId)}
                        disabled={reviewLoading}
                        className="px-2.5 py-1 rounded border border-white/15 hover:border-[#00F0FF]/50 text-[#00F0FF] inline-flex items-center gap-1"
                      >
                        <Eye className="w-3 h-3" /> Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <div className="p-3 border-t border-white/10 flex items-center justify-between text-[11px] text-[#8899A6]">
            <span>
              Page {page} of {pages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-white/15 disabled:opacity-40 hover:border-[#00F0FF]/40 inline-flex items-center gap-1 text-white"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page >= pages}
                onClick={() => setPage((p) => Math.min(pages, p + 1))}
                className="px-2.5 py-1 rounded border border-white/15 disabled:opacity-40 hover:border-[#00F0FF]/40 inline-flex items-center gap-1 text-white"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Review Drawer / Modal */}
      {reviewModal?.attempt && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl bg-[#070C18] border border-[#00F0FF]/40 p-5 space-y-4 font-mono text-xs">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-3">
              <div>
                <h4 className="text-base font-orbitron font-bold text-white">
                  {reviewModal.attempt.courseTitle} · {reviewModal.attempt.level?.toUpperCase()} ·{' '}
                  {reviewModal.attempt.mode?.toUpperCase()}
                </h4>
                <p className="text-[#8899A6] mt-0.5">
                  Score: {reviewModal.attempt.correctCount}/{reviewModal.attempt.totalCount} (
                  {reviewModal.attempt.score}%) · Time: {formatDuration(reviewModal.attempt.timeSeconds)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                className="p-1.5 rounded-lg border border-white/15 text-[#8899A6] hover:text-white"
                aria-label="Close review modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {(reviewModal.review || []).map((item, idx) => (
                <div
                  key={item.id || idx}
                  className={`p-3.5 rounded-xl border ${
                    item.isCorrect
                      ? 'bg-emerald-950/15 border-emerald-500/30'
                      : 'bg-red-950/15 border-red-500/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-white font-semibold">
                      {idx + 1}. {item.prompt}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        item.isCorrect
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-red-500/20 text-red-300'
                      }`}
                    >
                      {item.isCorrect ? 'CORRECT' : 'WRONG'}
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2 text-[11px] mb-2">
                    <div className="p-2 rounded bg-black/30">
                      <span className="text-[#8899A6]">Your Answer: </span>
                      <span className={item.isCorrect ? 'text-emerald-300' : 'text-red-300'}>
                        {item.userAnswer || 'No answer'}
                      </span>
                    </div>
                    <div className="p-2 rounded bg-black/30">
                      <span className="text-[#8899A6]">Correct Answer: </span>
                      <span className="text-[#00ff9c]">{item.correctAnswer}</span>
                    </div>
                  </div>
                  {item.explanation && (
                    <div className="text-[11px] text-slate-300 bg-[#050810] border-l-2 border-[#00F0FF] p-2 rounded">
                      <span className="text-[#00F0FF] font-semibold">Explanation: </span>
                      {item.explanation}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
