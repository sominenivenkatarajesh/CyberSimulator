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
  Bug
} from 'lucide-react';
import { sound } from '../../utils/sound';
import PromoHeroBanner from '../shared/PromoHeroBanner';

export default function OverviewView({ user, onNavigate, onUnauthorized }) {
  const [stats, setStats] = useState(null);
  const [favorites, setFavorites] = useState({ malwareTopics: [], simulators: [] });
  const [inProgress, setInProgress] = useState([]);
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const displayName = user?.fullname || user?.username || 'User';
  const displayHandle = user?.username ? `@${user.username}` : '@user';

  const fetchDashboardData = useCallback(async () => {
    try {
      const clientTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const token = sessionStorage.getItem('cyber_token') || localStorage.getItem('cyber_token');
      const headers = { 'X-Timezone': clientTz };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const [statsRes, favRes, progRes, promoRes] = await Promise.all([
        fetch(`/api/me/stats?tz=${encodeURIComponent(clientTz)}`, { headers, credentials: 'include' }),
        fetch('/api/me/favorites', { headers, credentials: 'include' }),
        fetch('/api/me/learning-progress', { headers, credentials: 'include' }),
        fetch('/api/payments/promotions', { headers, credentials: 'include' })
      ]);

      if (statsRes.status === 401) {
        if (onUnauthorized) {
          onUnauthorized();
          return;
        }
        throw new Error('Session expired. Please log in again.');
      }

      if (!statsRes.ok) {
        throw new Error(`Server returned status ${statsRes.status}`);
      }

      const statsData = await statsRes.json();
      if (statsData.success && statsData.stats) {
        setStats(statsData.stats);
        setError(null);
      }

      if (favRes.ok) {
        const favData = await favRes.json();
        if (favData.success) {
          setFavorites({
            malwareTopics: favData.malwareTopics || [],
            simulators: favData.simulators || []
          });
        }
      }

      if (progRes.ok) {
        const progData = await progRes.json();
        if (progData.success) {
          setInProgress(progData.inProgress || []);
        }
      }
      if (promoRes?.ok) {
        const promoData = await promoRes.json();
        if (promoData.success) {
          setPromos(promoData.promotions || []);
        }
      }
    } catch (err) {
      console.warn('[OVERVIEW] Error loading dashboard:', err);
      setError(err.message || 'Unable to connect to telemetry service');
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    fetchDashboardData();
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
          onClick={() => { sound.click(); fetchDashboardData(); }}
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

      {/* 2. 4 STATS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-[#00F0FF]/10 text-[#00F0FF] border border-[#00F0FF]/30">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider block">Threats Contained</span>
            <span className="text-2xl font-orbitron font-extrabold text-white">{threatsContained}</span>
            <span className="text-[10px] text-[#8899A6] block">
              {threatsContained === 1 ? '1 breach contained' : `${threatsContained} breaches contained`}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-emerald-500/20 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider block">Simulations Completed</span>
            <span className="text-2xl font-orbitron font-extrabold text-white">{simulationsCompleted}</span>
            <span className="text-[10px] text-emerald-400/80 block">
              {simulationsCompleted === 0 ? 'Range ready for initial run' : `${simulationsCompleted} total sessions`}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-purple-500/20 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/30">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider block">Detection Accuracy</span>
            <span className="text-2xl font-orbitron font-extrabold text-white">{detectionAccuracy}</span>
            <span className="text-[10px] text-[#8899A6] block">
              {detectionAccuracy === '—' ? 'Calculated upon 1st lab' : 'Mean precision score'}
            </span>
          </div>
        </div>

        <div className={`p-4 rounded-xl bg-[#0A121E]/80 border transition-colors flex items-center gap-4 ${
          streakDays > 0 ? 'border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.15)]' : 'border-white/10'
        }`}>
          <div className={`p-3 rounded-lg border ${
            streakDays > 0 ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' : 'bg-white/5 text-[#8899A6] border-white/10'
          }`}>
            <Flame className={`w-6 h-6 ${streakDays > 0 ? 'animate-pulse text-amber-400' : ''}`} />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider block">Login Streak</span>
            <span className="text-2xl font-orbitron font-extrabold text-white">
              {streakDays} {streakDays === 1 ? 'DAY' : 'DAYS'}
            </span>
            <span className="text-[10px] text-[#8899A6] block truncate">
              {stats?.streakMessage || (streakDays > 0 ? `Best: ${longestStreak}d` : 'Log in daily to build your streak')}
            </span>
          </div>
        </div>
      </div>

      {/* 3. CONTINUE LEARNING & FAVORITES GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* CONTINUE LEARNING SECTION */}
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
                All Courses →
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
                {inProgress.map((item) => (
                  <div
                    key={`${item.courseSlug}:${item.chapterId}`}
                    className="p-4 rounded-lg bg-[#070C18] border border-[#00F0FF]/20 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="text-sm font-orbitron font-bold text-white truncate">{item.courseTitle}</h4>
                        <p className="text-[11px] text-[#8899A6] truncate">
                          {item.chapterTitle} • Step {item.lastStepIndex} of {item.totalSteps}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => { sound.click(); onNavigate(item.resumeUrl); }}
                        className="px-3 py-1.5 rounded bg-[#00ff9c] hover:bg-[#22ff6a] text-[#050810] text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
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

        {/* FAVORITES SECTION */}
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
    </div>
  );
}
