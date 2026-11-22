import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Shield, 
  Activity, 
  Clock, 
  Flame, 
  ArrowRight, 
  AlertTriangle, 
  RotateCcw, 
  Terminal, 
  BarChart3,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { sound } from '../../utils/sound';

export default function OverviewView({ user, onNavigate }) {
  const chartCanvasRef = useRef(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const displayName = user?.fullname || user?.username || 'Operator';
  const displayHandle = user?.username ? `@${user.username}` : '@operator';

  // Fetch /api/me/stats from server with user timezone
  const fetchStats = useCallback(async () => {
    try {
      const clientTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      const res = await fetch(`/api/me/stats?tz=${encodeURIComponent(clientTz)}`, {
        headers: {
          'X-Timezone': clientTz
        }
      });

      if (!res.ok) {
        throw new Error(`Server returned status ${res.status}`);
      }

      const data = await res.json();
      if (data.success && data.stats) {
        setStats(data.stats);
        setError(null);
      } else {
        throw new Error(data.error || 'Failed to parse telemetry data');
      }
    } catch (err) {
      console.warn('[OVERVIEW] Error loading stats:', err);
      setError(err.message || 'Unable to connect to telemetry service');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();

    // Refetch when returning to tab or window focus
    const handleFocus = () => fetchStats();
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchStats]);

  // Render 14-Day Activity Chart when data is present
  useEffect(() => {
    const canvas = chartCanvasRef.current;
    if (!canvas || !stats || stats.total14DayActivity === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const activity = stats.activity || [];
    if (!activity.length) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const paddingX = 35;
    const paddingBottom = 28;
    const paddingTop = 20;
    const chartW = w - paddingX * 2;
    const chartH = h - paddingTop - paddingBottom;

    // Determine max value for vertical scaling
    const maxVal = Math.max(3, ...activity.map(d => d.count));

    // 1. Draw subtle horizontal gridlines
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const y = paddingTop + (chartH / 3) * i;
      ctx.beginPath();
      ctx.moveTo(paddingX, y);
      ctx.lineTo(w - paddingX, y);
      ctx.stroke();

      // Grid label
      const val = Math.round(maxVal - (maxVal / 3) * i);
      ctx.fillStyle = '#8899A6';
      ctx.font = '9px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(String(val), paddingX - 8, y + 3);
    }

    // 2. Draw daily bars
    const barSpacing = chartW / activity.length;
    const barWidth = Math.min(22, barSpacing * 0.58);

    activity.forEach((item, i) => {
      const x = paddingX + i * barSpacing + (barSpacing - barWidth) / 2;
      const barH = (item.count / maxVal) * chartH;
      const y = paddingTop + chartH - barH;

      if (item.count > 0) {
        // Glowing cyan/green bar
        const gradient = ctx.createLinearGradient(0, y, 0, paddingTop + chartH);
        gradient.addColorStop(0, '#00F0FF');
        gradient.addColorStop(1, 'rgba(0, 255, 163, 0.2)');
        ctx.fillStyle = gradient;
        ctx.shadowColor = '#00F0FF';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, Math.max(3, barH), [4, 4, 0, 0]);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Count above bar
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(item.count), x + barWidth / 2, y - 5);
      } else {
        // Zero marker baseline dot
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.fillRect(x + barWidth / 2 - 2, paddingTop + chartH - 2, 4, 2);
      }

      // X-axis date labels (show every other day or first/last to avoid clutter)
      if (i % 2 === 0 || i === activity.length - 1) {
        ctx.fillStyle = item.count > 0 ? '#00FFA3' : '#8899A6';
        ctx.font = '9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(item.label || item.day, x + barWidth / 2, h - 8);
      }
    });

  }, [stats]);

  // Loading skeleton placeholder
  if (loading) {
    return (
      <div className="space-y-6 animate-pulse select-none font-mono">
        {/* Banner Skeleton */}
        <div className="h-28 rounded-xl bg-[#0A121E]/60 border border-[#00F0FF]/15 p-6 flex flex-col justify-between">
          <div className="h-6 w-1/3 bg-white/10 rounded"></div>
          <div className="h-4 w-1/2 bg-white/5 rounded"></div>
        </div>

        {/* 4 Cards Skeleton */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-[#0A121E]/60 border border-[#00F0FF]/15 p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-lg bg-white/10 shrink-0"></div>
              <div className="space-y-2 flex-1">
                <div className="h-3 w-3/4 bg-white/10 rounded"></div>
                <div className="h-6 w-1/2 bg-white/15 rounded"></div>
              </div>
            </div>
          ))}
        </div>

        {/* Chart and Incidents Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-64 rounded-xl bg-[#0A121E]/60 border border-[#00F0FF]/15 p-5">
            <div className="h-4 w-1/4 bg-white/10 rounded mb-4"></div>
            <div className="h-44 bg-[#070C18] rounded border border-white/5"></div>
          </div>
          <div className="h-64 rounded-xl bg-[#0A121E]/60 border border-[#00F0FF]/15 p-5 space-y-3">
            <div className="h-4 w-1/3 bg-white/10 rounded mb-4"></div>
            <div className="h-14 bg-[#070C18] rounded"></div>
            <div className="h-14 bg-[#070C18] rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  // Error recovery state
  if (error && !stats) {
    return (
      <div className="p-8 rounded-xl bg-red-950/20 border border-red-500/40 text-center font-mono space-y-4">
        <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500 text-red-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-orbitron font-bold text-white">TELEMETRY LINK OFFLINE</h3>
        <p className="text-xs text-[#8899A6] max-w-md mx-auto">{error}</p>
        <button
          onClick={() => { sound.click(); fetchStats(); }}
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
  const todayCompleted = stats?.todayCompleted ?? false;
  const recentIncidents = stats?.recentIncidents || [];
  const total14DayActivity = stats?.total14DayActivity ?? 0;
  const isBrandNewUser = simulationsCompleted === 0;

  return (
    <div className="space-y-6 font-mono select-none">
      {/* ==================================================================== */}
      {/* 1. WELCOME HERO BANNER */}
      {/* ==================================================================== */}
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

        {isBrandNewUser ? (
          <button
            onClick={() => { sound.click(); onNavigate('simulations'); }}
            className="px-5 py-2.5 rounded-lg bg-[#00ff9c] hover:bg-[#22ff6a] text-[#050810] font-orbitron text-xs font-bold flex items-center gap-2 transition-all shrink-0 shadow-[0_0_20px_rgba(0,255,156,0.35)]"
          >
            <Terminal className="w-4 h-4" />
            <span>START YOUR FIRST LAB</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={() => { sound.click(); onNavigate('simulations'); }}
            className="px-4 py-2 rounded-lg bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF] hover:text-[#050810] text-xs font-bold flex items-center gap-2 transition-all shrink-0 shadow-[0_0_12px_rgba(0,240,255,0.25)]"
          >
            <span>Enter Simulation Range</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* ==================================================================== */}
      {/* 2. STATS CARDS (ALL COMPUTED FROM MONGODB) */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Threats Contained */}
        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-[#00F0FF]/10 text-[#00F0FF] border border-[#00F0FF]/30">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider block">
              Threats Contained
            </span>
            <span className="text-2xl font-orbitron font-extrabold text-white">
              {threatsContained}
            </span>
            <span className="text-[10px] text-[#8899A6] block truncate">
              {threatsContained === 1 ? '1 breach contained' : `${threatsContained} breaches contained`}
            </span>
          </div>
        </div>

        {/* Card 2: Simulations Completed */}
        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-emerald-500/20 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider block">
              Simulations Completed
            </span>
            <span className="text-2xl font-orbitron font-extrabold text-white">
              {simulationsCompleted}
            </span>
            <span className="text-[10px] text-emerald-400/80 block">
              {simulationsCompleted === 0 ? 'Range ready for initial run' : `${simulationsCompleted} total sessions`}
            </span>
          </div>
        </div>

        {/* Card 3: Detection Accuracy */}
        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-purple-500/20 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/30">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider block">
              Detection Accuracy
            </span>
            <span className="text-2xl font-orbitron font-extrabold text-white">
              {detectionAccuracy}
            </span>
            <span className="text-[10px] text-[#8899A6] block">
              {detectionAccuracy === '—' ? 'Calculated upon 1st lab' : 'Mean precision score'}
            </span>
          </div>
        </div>

        {/* Card 4: Streak Card */}
        <div className={`p-4 rounded-xl bg-[#0A121E]/80 border transition-colors flex items-center gap-4 ${
          streakDays > 0 ? 'border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.15)]' : 'border-white/10'
        }`}>
          <div className={`p-3 rounded-lg border ${
            streakDays > 0 ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' : 'bg-white/5 text-[#8899A6] border-white/10'
          }`}>
            <Flame className={`w-6 h-6 ${streakDays > 0 ? 'animate-pulse text-amber-400' : ''}`} />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider block">
              Current Streak
            </span>
            <span className="text-2xl font-orbitron font-extrabold text-white">
              {streakDays} {streakDays === 1 ? 'DAY' : 'DAYS'}
            </span>
            <span className="text-[10px] text-[#8899A6] block truncate">
              {streakDays === 0 ? (
                'Complete a simulation today to start your streak'
              ) : todayCompleted ? (
                `Active today! Record: ${longestStreak}d`
              ) : (
                `Complete an activity today to keep it going (Max: ${longestStreak}d)`
              )}
            </span>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 3. TELEMETRY CHART & RECENT INCIDENTS GRID */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart Column (14 Days Real Activity) */}
        <div className="lg:col-span-2 p-5 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-3 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#00F0FF]" />
              <h3 className="text-xs font-orbitron font-bold text-white tracking-wider uppercase">
                Threat Activity Telemetry (14-Day Range Log)
              </h3>
            </div>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
              total14DayActivity > 0 ? 'text-emerald-400 bg-emerald-950/60 border-emerald-500/40' : 'text-[#8899A6] bg-white/5 border-white/10'
            }`}>
              {total14DayActivity > 0 ? `${total14DayActivity} SESSIONS LOGGED` : 'NO LIVE DATA'}
            </span>
          </div>

          <div className="w-full h-52 bg-[#070C18] rounded-lg border border-[#00F0FF]/15 overflow-hidden flex items-center justify-center relative">
            {total14DayActivity === 0 ? (
              <div className="text-center p-6 space-y-3">
                <div className="w-10 h-10 rounded-full bg-[#00F0FF]/10 border border-[#00F0FF]/30 text-[#00F0FF] flex items-center justify-center mx-auto">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">No activity yet. Run your first simulation</p>
                  <p className="text-[11px] text-[#8899A6] mt-0.5">
                    Your real 14-day mission cadence and breach containment sessions will graph here.
                  </p>
                </div>
                <button
                  onClick={() => { sound.click(); onNavigate('simulations'); }}
                  className="px-3 py-1.5 rounded bg-[#00F0FF]/20 hover:bg-[#00F0FF] hover:text-[#050810] border border-[#00F0FF]/40 text-[#00F0FF] text-[11px] font-bold transition-all"
                >
                  Launch Simulator →
                </button>
              </div>
            ) : (
              <canvas ref={chartCanvasRef} width={640} height={208} className="w-full h-full block" />
            )}
          </div>
        </div>

        {/* Incidents Column (Real User Incidents) */}
        <div className="p-5 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-[#00F0FF]/15">
              <h3 className="text-xs font-orbitron font-bold text-white tracking-wider uppercase">
                Recent Incidents
              </h3>
              <span className="text-[10px] text-[#8899A6]">
                {recentIncidents.length > 0 ? `Last ${recentIncidents.length}` : 'Empty'}
              </span>
            </div>

            <div className="mt-3 space-y-2.5 text-xs">
              {recentIncidents.length === 0 ? (
                <div className="p-6 text-center text-[#8899A6] space-y-2">
                  <Terminal className="w-8 h-8 mx-auto text-[#8899A6]/40" />
                  <p className="text-xs font-semibold text-white/80">
                    No incidents logged yet.
                  </p>
                  <p className="text-[11px] text-[#8899A6]">
                    Launch a simulation to initiate telemetry recording and threat forensics.
                  </p>
                </div>
              ) : (
                recentIncidents.map((inc, i) => {
                  const isWon = inc.result === 'won';
                  const dateFormatted = inc.date ? new Date(inc.date).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  }) : 'Recent';

                  return (
                    <div
                      key={inc.sessionId || i}
                      className={`p-2.5 rounded bg-[#070C18] border-l-2 transition-all ${
                        isWon ? 'border-emerald-400 bg-emerald-950/10' : 'border-red-500 bg-red-950/10'
                      }`}
                    >
                      <div className="flex items-center justify-between text-white font-semibold">
                        <span className="truncate pr-2">{inc.title}</span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0 ${
                          isWon 
                            ? 'text-[#00ff9c] bg-[#00ff9c]/10 border border-[#00ff9c]/30' 
                            : 'text-red-400 bg-red-950/60 border border-red-500/40'
                        }`}>
                          {isWon ? 'CONTAINED' : 'BREACH'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#8899A6] mt-1">
                        <span>Score: <strong className="text-amber-400">{inc.score} XP</strong></span>
                        <span>{inc.accuracy}% Acc</span>
                        <span>{inc.timeTaken}s</span>
                      </div>
                      <div className="text-[10px] text-[#8899A6]/70 mt-0.5 text-right">
                        {dateFormatted}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {recentIncidents.length > 0 && (
            <button
              onClick={() => { sound.click(); onNavigate('simulations'); }}
              className="w-full py-2 rounded bg-[#0A121E] hover:bg-[#00F0FF]/15 border border-[#00F0FF]/30 text-[#00F0FF] text-[11px] font-bold transition-all text-center"
            >
              Simulate Next Vector →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
