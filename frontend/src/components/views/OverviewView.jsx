import React, { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  Activity,
  Clock,
  Flame,
  ArrowRight,
  AlertTriangle,
  RotateCcw,
  Terminal,
  Heart,
  GraduationCap,
  Play,
  Bug,
  Award,
  Trophy,
  BookOpen,
  CheckCircle2,
  BarChart3,
  Zap,
  Lock,
  Sparkles,
  HelpCircle,
} from 'lucide-react';
import { sound } from '../../utils/sound';
import PromoHeroBanner from '../shared/PromoHeroBanner';
import { CourseThumbnail } from '../shared/CourseArtwork';
import { LearnerWeeklyBarChart, LearnerMonthlyAreaChart } from '../shared/LearnerCharts';
import { peekCache, revalidateCache } from '../../utils/apiCache';
import ContestedBadgesCard from './ContestedBadgesCard';

function formatShortDate(iso) {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function formatDuration(sec) {
  const s = Number(sec || 0);
  if (s <= 0) return '0m';
  const mins = Math.floor(s / 60);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export default function OverviewView({ user, onNavigate, onUnauthorized }) {
  const cachedStats = peekCache('overview:stats', { ttlMs: 45000 })?.data;
  const cachedIntel = peekCache('overview:intelligence', { ttlMs: 45000 })?.data;
  const cachedFavs = peekCache('me:favorites', { ttlMs: 45000 })?.data;
  const cachedProg = peekCache('overview:learning-progress', { ttlMs: 45000 })?.data;
  const cachedPromos = peekCache('payments:promotions', { ttlMs: 60000 })?.data;

  const [stats, setStats] = useState(() => cachedStats || null);
  const [intel, setIntel] = useState(() => cachedIntel || null);
  const [favorites, setFavorites] = useState(() => ({
    malwareTopics: cachedFavs?.malwareTopics || [],
    simulators: cachedFavs?.simulators || [],
  }));
  const [inProgress, setInProgress] = useState(() => cachedProg?.inProgress || []);
  const [promos, setPromos] = useState(() => cachedPromos?.promotions || []);
  const [hubTab, setHubTab] = useState('analytics');
  const [loading, setLoading] = useState(() => !cachedStats);
  const [error, setError] = useState(null);

  const displayName = user?.fullname || user?.username || 'User';
  const displayHandle = user?.username ? `@${user.username}` : '@user';

  const fetchDashboardData = useCallback(async (force = false) => {
    try {
      const clientTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const token = sessionStorage.getItem('cyber_token') || localStorage.getItem('cyber_token');
      const headers = { 'X-Timezone': clientTz };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const fetchJson = async (url) => {
        const res = await fetch(url, { headers, credentials: 'include' });
        if (res.status === 401) {
          if (onUnauthorized) onUnauthorized();
          const e = new Error('Session expired. Please log in again.');
          e.isUnauthorized = true;
          throw e;
        }
        if (!res.ok) throw new Error(`Server returned status ${res.status}`);
        return res.json();
      };

      const [statsWrap, intelWrap, favWrap, progWrap, promoWrap] = await Promise.all([
        revalidateCache('overview:stats', async () => {
          const d = await fetchJson(`/api/me/stats?tz=${encodeURIComponent(clientTz)}`);
          return d.success && d.stats ? d.stats : null;
        }, { ttlMs: 45000, force }),
        revalidateCache('overview:intelligence', async () => {
          const r = await fetch('/api/me/intelligence', { headers, credentials: 'include' });
          if (!r.ok) return null;
          const d = await r.json();
          return d.success ? d : null;
        }, { ttlMs: 45000, force }).catch(() => ({ data: null })),
        revalidateCache('me:favorites', async () => {
          const r = await fetch('/api/me/favorites', { headers, credentials: 'include' });
          if (!r.ok) return null;
          const d = await r.json();
          return d.success ? d : null;
        }, { ttlMs: 45000, force }).catch(() => ({ data: null })),
        revalidateCache('overview:learning-progress', async () => {
          const r = await fetch('/api/me/learning-progress', { headers, credentials: 'include' });
          if (!r.ok) return null;
          const d = await r.json();
          return d.success ? d : null;
        }, { ttlMs: 45000, force }).catch(() => ({ data: null })),
        revalidateCache('payments:promotions', async () => {
          const r = await fetch('/api/payments/promotions', { headers, credentials: 'include' });
          if (!r.ok) return null;
          const d = await r.json();
          return d.success ? d : null;
        }, { ttlMs: 60000, force }).catch(() => ({ data: null })),
      ]);

      if (statsWrap?.data) {
        setStats(statsWrap.data);
        setError(null);
      }
      if (intelWrap?.data) setIntel(intelWrap.data);
      if (favWrap?.data) {
        setFavorites({
          malwareTopics: favWrap.data.malwareTopics || [],
          simulators: favWrap.data.simulators || [],
        });
      }
      if (progWrap?.data) setInProgress(progWrap.data.inProgress || []);
      if (promoWrap?.data) setPromos(promoWrap.data.promotions || []);
    } catch (err) {
      if (err?.isUnauthorized) return;
      console.warn('[OVERVIEW] Error loading dashboard:', err);
      setError((prev) => prev || err.message || 'Unable to connect to telemetry service');
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    fetchDashboardData(false);
  }, [fetchDashboardData]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse select-none font-mono">
        <div className="h-28 rounded-xl bg-[#0A121E]/60 border border-[#00F0FF]/15 p-6" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-[#0A121E]/60 border border-[#00F0FF]/15 p-4" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-56 rounded-xl bg-[#0A121E]/60 border border-[#00F0FF]/15 p-5" />
          <div className="h-56 rounded-xl bg-[#0A121E]/60 border border-[#00F0FF]/15 p-5" />
        </div>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="p-8 rounded-xl bg-red-950/20 border border-red-500/40 text-center font-mono space-y-4">
        <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500 text-red-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-orbitron font-bold text-white">TELEMETRY LINK OFFLINE</h3>
        <p className="text-xs text-[#8899A6] max-w-md mx-auto">{error}</p>
        <button
          onClick={() => { sound.click(); fetchDashboardData(true); }}
          className="px-4 py-2 rounded-lg bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF] hover:text-[#050810] text-xs font-bold inline-flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          <span>RECONNECT TELEMETRY</span>
        </button>
      </div>
    );
  }

  const simulationsCompleted = stats?.simulationsCompleted ?? 0;
  const threatsContained = stats?.threatsContained ?? 0;
  const detectionAccuracy = stats?.detectionAccuracy != null ? `${stats.detectionAccuracy}%` : '—';
  const streakDays = stats?.streakDays ?? 0;
  const longestStreak = stats?.longestStreak ?? 0;
  const isBrandNewUser = simulationsCompleted === 0;
  const hasAnyFavorites = favorites.malwareTopics.length > 0 || favorites.simulators.length > 0;

  const isum = intel?.summary || {};
  const iana = intel?.analytics || {};
  const achievements = intel?.achievements || [];
  const recentActivity = intel?.recentActivity || [];

  const activityBadgeStyle = (type) => {
    if (type === 'achievement') return 'bg-amber-400/15 text-amber-300 border-amber-400/35';
    if (type === 'simulation') return 'bg-[#00ff9c]/10 text-[#00ff9c] border-[#00ff9c]/30';
    if (type === 'quiz') return 'bg-purple-500/15 text-purple-300 border-purple-400/30';
    if (type === 'enrollment') return 'bg-[#00e5ff]/10 text-[#00e5ff] border-[#00e5ff]/30';
    return 'bg-white/10 text-white border-white/20';
  };

  return (
    <div className="space-y-6 font-mono select-none">
      {/* 1. WELCOME HERO BANNER */}
      <div className="p-6 rounded-xl bg-gradient-to-r from-[#0A121E] via-[#070C18] to-[#0A121E] border border-[#00F0FF]/25 shadow-[0_4px_25px_rgba(0,0,0,0.6)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-orbitron font-extrabold text-white tracking-wide">
            {isBrandNewUser ? 'Welcome,' : 'Welcome back,'}{' '}
            <span className="text-[#00F0FF]">{displayName}</span>{' '}
            <span className="text-sm font-mono text-[#00FFA3] font-normal">{displayHandle}</span>
          </h2>
          <p className="text-xs text-[#8899A6] mt-1">
            {isBrandNewUser ? (
              <span className="text-[#00e5ff] font-semibold">
                Start your first lab — Deploy to an isolated range to begin containment training.
              </span>
            ) : (
              <span>
                All containment protocols online. <strong className="text-white">{threatsContained}</strong> threats neutralized across <strong className="text-white">{simulationsCompleted}</strong> range missions.
              </span>
            )}
          </p>
        </div>

        <button
          onClick={() => { sound.click(); onNavigate('simulations'); }}
          className={`px-5 py-2.5 rounded-lg font-orbitron text-xs font-bold flex items-center gap-2 transition-all shrink-0 ${
            isBrandNewUser
              ? 'bg-[#00ff9c] hover:bg-[#22ff6a] text-[#050810] shadow-[0_0_20px_rgba(0,255,156,0.35)]'
              : 'bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF] hover:text-[#050810] shadow-[0_0_12px_rgba(0,240,255,0.25)]'
          }`}
        >
          <Terminal className="w-4 h-4" />
          <span>{isBrandNewUser ? 'START YOUR FIRST LAB' : 'Enter Simulation Range'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* ADMIN PUBLISHED COURSE DISCOUNT POSTERS */}
      {promos.length > 0 && (
        <div className="space-y-3">
          {promos.slice(0, 2).map((promo) => (
            <PromoHeroBanner
              key={promo.id}
              promo={promo}
              onSelectCourse={(path) => { sound.click(); onNavigate(path); }}
            />
          ))}
        </div>
      )}

      {/* 2. PRESERVED 4 CORE STATS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 hover:border-[#00F0FF]/45 transition-all flex items-center gap-4">
          <div className="p-3 rounded-lg bg-[#00F0FF]/10 text-[#00F0FF] border border-[#00F0FF]/30">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider block">Threats Contained</span>
            <span className="text-2xl font-orbitron font-extrabold text-white tabular-nums">{threatsContained}</span>
            <span className="text-[10px] text-[#8899A6] block">
              {threatsContained === 1 ? '1 breach contained' : `${threatsContained} breaches contained`}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-emerald-500/20 hover:border-emerald-400/45 transition-all flex items-center gap-4">
          <div className="p-3 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider block">Simulations Completed</span>
            <span className="text-2xl font-orbitron font-extrabold text-white tabular-nums">{simulationsCompleted}</span>
            <span className="text-[10px] text-emerald-400/80 block">
              {simulationsCompleted === 0 ? 'Range ready for initial run' : `${simulationsCompleted} total sessions`}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-purple-500/20 hover:border-purple-400/45 transition-all flex items-center gap-4">
          <div className="p-3 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/30">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider block">Detection Accuracy</span>
            <span className="text-2xl font-orbitron font-extrabold text-white tabular-nums">{detectionAccuracy}</span>
            <span className="text-[10px] text-[#8899A6] block">
              {detectionAccuracy === '—' ? 'Calculated upon 1st lab' : 'Mean precision score'}
            </span>
          </div>
        </div>

        <div className={`p-4 rounded-xl bg-[#0A121E]/80 border transition-all flex items-center gap-4 ${
          streakDays > 0 ? 'border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.15)]' : 'border-white/10 hover:border-white/25'
        }`}>
          <div className={`p-3 rounded-lg border ${
            streakDays > 0 ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' : 'bg-white/5 text-[#8899A6] border-white/10'
          }`}>
            <Flame className={`w-6 h-6 ${streakDays > 0 ? 'animate-pulse text-amber-400' : ''}`} />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider block">Login Streak</span>
            <span className="text-2xl font-orbitron font-extrabold text-white tabular-nums">
              {streakDays} {streakDays === 1 ? 'DAY' : 'DAYS'}
            </span>
            <span className="text-[10px] text-[#8899A6] block truncate">
              {stats?.streakMessage || (streakDays > 0 ? `Best: ${longestStreak}d` : 'Log in daily to build your streak')}
            </span>
          </div>
        </div>
      </div>

      {/* 2B. EXTENDED LEARNER INTELLIGENCE STRIP (REAL DB METRICS) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3.5 rounded-xl bg-[#0A121E]/75 border border-[#00F0FF]/15 hover:border-[#00F0FF]/35 transition-all">
          <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
            <span>Courses Enrolled</span>
            <BookOpen className="w-3.5 h-3.5 text-[#00F0FF]" />
          </div>
          <div className="text-xl font-orbitron font-bold text-white mt-1 tabular-nums">{isum.coursesEnrolled ?? 0}</div>
          <div className="text-[10px] text-[#8899A6]">Active / Paid tracks</div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0A121E]/75 border border-emerald-500/15 hover:border-emerald-400/35 transition-all">
          <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
            <span>Completed</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-[#00ff9c]" />
          </div>
          <div className="text-xl font-orbitron font-bold text-[#00ff9c] mt-1 tabular-nums">{isum.coursesCompleted ?? 0}</div>
          <div className="text-[10px] text-[#8899A6]">100% mastered courses</div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0A121E]/75 border border-[#00F0FF]/15 hover:border-[#00F0FF]/35 transition-all">
          <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
            <span>Learning Progress</span>
            <GraduationCap className="w-3.5 h-3.5 text-[#00F0FF]" />
          </div>
          <div className="text-xl font-orbitron font-bold text-white mt-1 tabular-nums">{isum.overallLearningProgress ?? 0}%</div>
          <div className="text-[10px] text-[#8899A6]">Average across tracks</div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0A121E]/75 border border-purple-500/15 hover:border-purple-400/35 transition-all">
          <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
            <span>Quiz Performance</span>
            <HelpCircle className="w-3.5 h-3.5 text-purple-300" />
          </div>
          <div className="text-xl font-orbitron font-bold text-purple-300 mt-1 tabular-nums">
            {isum.quizAccuracy != null ? `${isum.quizAccuracy}%` : '—'}
          </div>
          <div className="text-[10px] text-[#8899A6]">
            {isum.quizTotalAttempts > 0 ? `${isum.quizCorrectCount}/${isum.quizTotalAttempts} correct` : 'No quizzes submitted'}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0A121E]/75 border border-amber-500/20 hover:border-amber-400/40 transition-all">
          <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
            <span>Achievement XP</span>
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-xl font-orbitron font-bold text-amber-300 mt-1 tabular-nums">{isum.xpPoints ?? 0}</div>
          <div className="text-[10px] text-[#8899A6]">
            {isum.achievementsUnlockedCount ?? 0}/{isum.achievementsTotalCount ?? 8} badges · {isum.xpRankTitle || 'Recruit'}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0A121E]/75 border border-white/10 hover:border-[#00F0FF]/30 transition-all">
          <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
            <span>Learning Time</span>
            <Clock className="w-3.5 h-3.5 text-[#00FFA3]" />
          </div>
          <div className="text-xl font-orbitron font-bold text-white mt-1 tabular-nums">
            {formatDuration(isum.totalLearningSeconds)}
          </div>
          <div className="text-[10px] text-[#8899A6]">
            {(isum.totalLearningSeconds || 0) > 0
              ? `Lab ${formatDuration(isum.simulationTimeSeconds)} · Study ${formatDuration(isum.trackedStudySeconds)}`
              : 'Tracked lab + study timer'}
          </div>
        </div>
      </div>

      {/* 3. CONTINUE LEARNING & FAVORITES GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ENHANCED CONTINUE LEARNING SECTION */}
        <section className="p-5 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#00F0FF]/15">
              <h3 className="text-xs font-orbitron font-bold text-white tracking-wider uppercase flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-[#00F0FF]" />
                <span>Continue Learning</span>
              </h3>
              <button
                type="button"
                onClick={() => { sound.click(); onNavigate('courses'); }}
                className="text-[11px] text-[#00F0FF] hover:underline"
              >
                All 40 Courses →
              </button>
            </div>

            {inProgress.length === 0 ? (
              <div className="p-6 text-center space-y-3 bg-[#070C18] rounded-lg border border-white/5">
                <GraduationCap className="w-8 h-8 text-[#8899A6]/50 mx-auto" />
                <p className="text-xs text-[#8899A6]">
                  Nothing in progress. Start a course from Learning Path.
                </p>
                <button
                  type="button"
                  onClick={() => { sound.click(); onNavigate('courses'); }}
                  className="px-4 py-2 rounded-lg bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF] hover:text-[#050810] text-xs font-bold transition-all"
                >
                  Open Learning Path
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {inProgress.slice(0, 4).map((item) => (
                  <div
                    key={`${item.courseSlug}:${item.chapterId}`}
                    className="p-3.5 rounded-lg bg-[#070C18] border border-[#00F0FF]/20 hover:border-[#00F0FF]/45 transition-all space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <CourseThumbnail category={item.category} title={item.courseTitle} compact />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h4 className="text-sm font-orbitron font-bold text-white truncate">{item.courseTitle}</h4>
                            {item.difficulty && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#00F0FF]/10 border border-[#00F0FF]/25 text-[#00F0FF] uppercase font-bold">
                                {item.difficulty}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#CBD5E1] truncate mt-0.5">
                            {item.currentLesson || item.chapterTitle}
                          </p>
                          <p className="text-[10px] text-[#8899A6] truncate">
                            {item.currentChapter || item.chapterTitle} · Step {item.lastStepIndex}/{item.totalSteps}
                            {item.totalTopics ? ` · ${item.completedTopics ?? 0}/${item.totalTopics} topics` : ''}
                            {item.lastAccessedAt ? ` · ${formatShortDate(item.lastAccessedAt)}` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => { sound.click(); onNavigate(item.resumeUrl); }}
                        className="px-3 py-1.5 rounded bg-[#00ff9c] hover:bg-[#22ff6a] text-[#050810] text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition"
                      >
                        <Play className="w-3 h-3" />
                        <span>Resume</span>
                      </button>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-[#8899A6]">
                        <span>Progress</span>
                        <span className="text-[#00F0FF] font-bold">{item.percentage}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#00F0FF] to-[#00FFA3] rounded-full transition-all"
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* FAVORITES SECTION (PRESERVED) */}
        <section className="p-5 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#00F0FF]/15">
            <h3 className="text-xs font-orbitron font-bold text-white tracking-wider uppercase flex items-center gap-2">
              <Heart className="w-4 h-4 text-red-400 fill-red-400" />
              <span>Favorites</span>
            </h3>
            <span className="text-[10px] text-[#8899A6]">
              {favorites.malwareTopics.length + favorites.simulators.length} saved
            </span>
          </div>

          {!hasAnyFavorites ? (
            <div className="p-6 text-center space-y-2 bg-[#070C18] rounded-lg border border-white/5">
              <Heart className="w-8 h-8 text-[#8899A6]/40 mx-auto" />
              <p className="text-xs text-[#8899A6] leading-relaxed">
                No favorites yet. Tap the heart icon on any malware topic or simulator to save it here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Row 1: Favorite Malware Topics */}
              <div className="space-y-2">
                <span className="text-[10px] text-[#00F0FF] font-bold uppercase tracking-wider block">
                  Favorite Malware Topics
                </span>
                {favorites.malwareTopics.length === 0 ? (
                  <p className="text-[11px] text-[#8899A6]">None saved yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {favorites.malwareTopics.map((topic) => (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => { sound.click(); onNavigate(`/courses/${topic.slug}`); }}
                        className="p-3 rounded-lg bg-[#070C18] border border-[#00F0FF]/25 hover:border-[#00F0FF] text-left transition-all flex items-center justify-between gap-2 group"
                      >
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-white group-hover:text-[#00F0FF] block truncate">
                            {topic.title}
                          </span>
                          <span className="text-[10px] text-[#8899A6]">{topic.level}</span>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#00F0FF] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Row 2: Favorite Simulators */}
              <div className="space-y-2 pt-2 border-t border-white/5">
                <span className="text-[10px] text-[#00FFA3] font-bold uppercase tracking-wider block">
                  Favorite Simulators
                </span>
                {favorites.simulators.length === 0 ? (
                  <p className="text-[11px] text-[#8899A6]">None saved yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {favorites.simulators.map((sim) => (
                      <button
                        key={sim.id}
                        type="button"
                        onClick={() => { sound.click(); onNavigate(`/simulators/${sim.id}/briefing`); }}
                        className="p-3 rounded-lg bg-[#070C18] border border-emerald-500/25 hover:border-emerald-400 text-left transition-all flex items-center justify-between gap-2 group"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <Bug className="w-4 h-4 text-[#00FFA3] shrink-0" />
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-white group-hover:text-[#00FFA3] block truncate">
                              {sim.title}
                            </span>
                            <span className="text-[10px] text-[#8899A6]">{sim.difficulty}</span>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#00FFA3] shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      <ContestedBadgesCard compact title="Contested Top 10 / Top 50 Course Badges" />

      {/* 4. LEARNER INTELLIGENCE HUB: ANALYTICS | ACHIEVEMENTS & XP | RECENT ACTIVITY */}
      <section className="p-5 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#00F0FF]/15 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'analytics', label: 'Learning Analytics', icon: BarChart3 },
              { id: 'achievements', label: `Achievements & XP (${isum.achievementsUnlockedCount ?? 0}/${isum.achievementsTotalCount ?? 8})`, icon: Trophy },
              { id: 'activity', label: `Recent Activity (${recentActivity.length})`, icon: Zap },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => { sound.click(); setHubTab(t.id); }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border transition ${
                    hubTab === t.id
                      ? 'bg-[#00F0FF]/15 border-[#00F0FF]/45 text-[#00F0FF]'
                      : 'bg-[#070C18] border-white/10 text-[#8899A6] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
          <div className="text-[11px] text-[#00FFA3] font-bold">
            Level {isum.xpLevel ?? 1} · {isum.xpRankTitle || 'Recruit'} ({isum.xpPoints ?? 0} XP)
          </div>
        </div>

        {hubTab === 'analytics' && (
          <div className="space-y-5">
            <div className="grid lg:grid-cols-2 gap-4">
              <LearnerWeeklyBarChart data={iana.weeklyActivity || []} />
              <LearnerMonthlyAreaChart data={iana.monthlyActivity || []} />
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              {/* Course Completion Progress */}
              <div className="rounded-xl border border-[#00F0FF]/20 bg-[#070C18] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-orbitron font-bold text-white uppercase">Course Completion Progress</h4>
                  <button type="button" onClick={() => onNavigate('courses')} className="text-[11px] text-[#00F0FF] hover:underline">
                    Roadmap &rarr;
                  </button>
                </div>
                {(iana.courseCompletionList || []).length === 0 ? (
                  <p className="text-xs text-[#8899A6] py-4 text-center">Enroll in or open a course to track topic mastery here.</p>
                ) : (
                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {iana.courseCompletionList.slice(0, 8).map((c) => (
                      <div
                        key={c.slug}
                        onClick={() => onNavigate(`/courses/${c.slug}`)}
                        className="cursor-pointer space-y-1 p-2 rounded-lg hover:bg-white/[0.03] transition"
                      >
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="text-white font-semibold truncate">{c.title}</span>
                          <span className="text-[#00ff9c] font-bold shrink-0 tabular-nums">
                            {c.percent}% ({c.completedTopics}/{c.totalTopics})
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-[#00e5ff] to-[#00ff9c]" style={{ width: `${c.percent}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quiz Scores, Simulation Performance & Streak History */}
              <div className="rounded-xl border border-[#00F0FF]/20 bg-[#070C18] p-4 space-y-4 text-xs">
                <h4 className="text-xs font-orbitron font-bold text-white uppercase">Quiz, Sim &amp; Streak Breakdown</h4>
                <div className="grid grid-cols-3 gap-2.5 tabular-nums">
                  <div className="p-2.5 rounded-lg bg-[#050810] border border-white/10">
                    <div className="text-[10px] text-[#8899A6]">Sim Win Rate</div>
                    <div className="text-base font-bold text-[#00ff9c]">{iana.simulationStats?.winRate ?? 0}%</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#050810] border border-white/10">
                    <div className="text-[10px] text-[#8899A6]">Best Streak</div>
                    <div className="text-base font-bold text-amber-300">{iana.streakHistory?.longestStreak ?? longestStreak}d</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#050810] border border-white/10">
                    <div className="text-[10px] text-[#8899A6]">30d Active Days</div>
                    <div className="text-base font-bold text-[#00F0FF]">{iana.streakHistory?.activeDaysLast30 ?? 0}d</div>
                  </div>
                </div>

                {(iana.quizPerformance?.recentTopics || []).length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="text-[10px] text-[#8899A6] uppercase">Recent Quiz Topics</div>
                    {iana.quizPerformance.recentTopics.slice(0, 4).map((qt) => (
                      <div key={qt.topicId} className="flex justify-between items-center py-1 border-b border-white/5">
                        <span className="text-white truncate pr-2">{qt.topicTitle}</span>
                        <span className="text-purple-300 font-bold shrink-0">{qt.accuracy}% ({qt.correct}/{qt.attempts})</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#8899A6]">
                    Complete interactive topic quizzes or Detection Lab exercises to view question accuracy history.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {hubTab === 'achievements' && (
          <div className="space-y-5">
            <div className="rounded-xl border border-amber-400/25 bg-[#070C18] p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-sm font-orbitron font-bold text-white">
                    {isum.xpRankTitle || 'Recruit'} · Level {isum.xpLevel ?? 1}
                  </div>
                  <div className="text-xs text-[#8899A6]">
                    {isum.xpPoints ?? 0} XP total · Next milestone at {isum.nextLevelXp ?? 300} XP
                  </div>
                </div>
              </div>
              <div className="w-full sm:w-64 space-y-1">
                <div className="flex justify-between text-[10px] text-[#8899A6]">
                  <span>Tier Progress</span>
                  <span className="text-amber-300 font-bold">{isum.xpProgressPercent ?? 0}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-amber-400 to-[#00ff9c]" style={{ width: `${isum.xpProgressPercent ?? 0}%` }} />
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {achievements.map((ach) => {
                const pct = Math.min(100, Math.round((ach.progressCurrent / Math.max(1, ach.progressTarget)) * 100));
                return (
                  <div
                    key={ach.id}
                    className={`p-4 rounded-xl border space-y-2.5 transition ${
                      ach.unlocked
                        ? 'bg-[#07151D] border-[#00ff9c]/40 shadow-[0_0_20px_rgba(0,255,156,0.08)]'
                        : 'bg-[#070C18] border-white/10 opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                        ach.unlocked
                          ? 'bg-[#00ff9c]/15 border-[#00ff9c]/40 text-[#00ff9c]'
                          : 'bg-white/5 border-white/15 text-[#8899A6]'
                      }`}>
                        {ach.unlocked ? 'UNLOCKED' : 'LOCKED'}
                      </span>
                      <span className="text-[11px] font-bold text-amber-300">+{ach.xpReward} XP</span>
                    </div>
                    <div className="flex items-start gap-2">
                      {ach.unlocked ? (
                        <Sparkles className="w-4 h-4 text-[#00ff9c] shrink-0 mt-0.5" />
                      ) : (
                        <Lock className="w-4 h-4 text-[#8899A6] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <h4 className="text-xs font-orbitron font-bold text-white">{ach.title}</h4>
                        <p className="text-[11px] text-[#8899A6] mt-0.5 leading-snug">{ach.description}</p>
                      </div>
                    </div>
                    <div className="space-y-1 pt-1">
                      <div className="flex justify-between text-[10px] text-[#8899A6]">
                        <span>{ach.category}</span>
                        <span>{ach.progressCurrent}/{ach.progressTarget}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full ${ach.unlocked ? 'bg-[#00ff9c]' : 'bg-[#00e5ff]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {hubTab === 'activity' && (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {recentActivity.length === 0 ? (
              <div className="p-8 text-center rounded-xl bg-[#070C18] border border-white/5 text-xs text-[#8899A6]">
                No recorded activity yet. Launch a simulator or start any of the 40 cybersecurity courses to build your timeline.
              </div>
            ) : (
              recentActivity.map((ev, i) => (
                <div
                  key={i}
                  onClick={() => ev.url && onNavigate(ev.url)}
                  className={`rounded-lg border border-white/10 bg-[#070C18] p-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
                    ev.url ? 'cursor-pointer hover:border-[#00F0FF]/40 transition' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold uppercase mr-2 ${activityBadgeStyle(ev.type)}`}>
                      {ev.type}
                    </span>
                    <span className="text-white font-semibold">{ev.title}</span>
                    {ev.subtitle && <div className="text-[#8899A6] mt-0.5 truncate">{ev.subtitle}</div>}
                  </div>
                  <span className="text-[11px] text-[#64748B] shrink-0">
                    {formatShortDate(ev.timestamp)}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  );
}
