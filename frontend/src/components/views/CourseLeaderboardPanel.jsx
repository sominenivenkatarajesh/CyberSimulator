import React, { useState, useEffect } from 'react';
import { Trophy, Award, Medal, ChevronDown, ChevronUp } from 'lucide-react';
import { peekCache, revalidateCache } from '../../utils/apiCache';

function authHeaders() {
  const token = sessionStorage.getItem('cyber_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function formatSec(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function CourseLeaderboardPanel({ courseId, level, mode, refreshKey = 0 }) {
  const cacheKey = `dl-lb:${courseId}:${level}:${mode}`;
  const cached = peekCache(cacheKey, { ttlMs: 15000, staleMs: 120000 })?.data;
  const [data, setData] = useState(() => cached || null);
  const [loading, setLoading] = useState(() => !cached);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let active = true;
    if (!courseId || !level || !mode) return () => { active = false; };
    if (!cached) setLoading(true);
    revalidateCache(
      cacheKey,
      async () => {
        const qs = new URLSearchParams({ course: courseId, level, mode, limit: '50' }).toString();
        const r = await fetch(`/api/detection-lab/leaderboard?${qs}`, {
          headers: authHeaders(),
          credentials: 'include',
        });
        return r.json();
      },
      { ttlMs: 0, force: refreshKey > 0 }
    )
      .then(({ data: resp }) => {
        if (active && resp?.success) setData(resp);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [courseId, level, mode, refreshKey, cacheKey]);

  if (!courseId || !level || !mode) return null;

  const entries = data?.entries || [];
  const myStanding = data?.myStanding || null;
  const visibleEntries = expanded ? entries : entries.slice(0, 10);

  return (
    <div className="rounded-xl border border-[#00F0FF]/25 bg-[#0A121E]/90 overflow-hidden font-mono text-xs">
      <div className="p-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-black/25">
        <div className="flex items-center gap-2.5">
          <Trophy className="w-4 h-4 text-[#00F0FF]" />
          <div>
            <h4 className="text-sm font-orbitron font-bold text-white uppercase">
              Course Leaderboard ({level} · {mode})
            </h4>
            <p className="text-[11px] text-[#8899A6]">
              Ranks #1–#10 hold <span className="text-[#00ff9c]">Top 10</span> · Ranks #11–#50 hold{' '}
              <span className="text-purple-300">Top 50</span> · Ties broken by fastest time.
            </p>
          </div>
        </div>

        {myStanding ? (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#050810] border border-[#00ff9c]/40">
            <span className="text-slate-300">Your Standing:</span>
            <span className="font-bold text-white">
              #{myStanding.rank}/{myStanding.totalParticipants}
            </span>
            {myStanding.badgeLabel && (
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  myStanding.tier === 'top10'
                    ? 'bg-[#00ff9c]/20 text-[#00ff9c]'
                    : 'bg-purple-500/20 text-purple-300'
                }`}
              >
                {myStanding.badgeLabel}
              </span>
            )}
          </div>
        ) : (
          <span className="text-[11px] text-[#8899A6]">
            {data?.totalParticipants || 0} ranked operatives
          </span>
        )}
      </div>

      {loading && !data ? (
        <div className="p-5 text-center text-[#8899A6]">Loading course rankings...</div>
      ) : entries.length === 0 ? (
        <div className="p-6 text-center text-[#8899A6]">
          No completed attempts yet for this course, level, and mode. Complete an exam to claim Rank #1!
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-white/10 text-[#8899A6] uppercase text-[10px]">
                  <th className="py-2.5 px-4">Rank</th>
                  <th className="py-2.5 px-4">Operator</th>
                  <th className="py-2.5 px-4">Badge Tier</th>
                  <th className="py-2.5 px-4 text-right">Best Score</th>
                  <th className="py-2.5 px-4 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {visibleEntries.map((row) => (
                  <tr
                    key={`${row.rank}:${row.username}`}
                    className={row.isMe ? 'bg-[#00ff9c]/10 border-l-2 border-[#00ff9c]' : 'hover:bg-white/[0.02]'}
                  >
                    <td className="py-2.5 px-4 font-bold text-white tabular-nums">
                      #{row.rank}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-white">
                      @{row.username}{' '}
                      {row.isMe && (
                        <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#00F0FF]/20 text-[#00F0FF]">
                          YOU
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      {row.tier === 'top10' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#00ff9c]/15 border border-[#00ff9c]/40 text-[#00ff9c] text-[10px] font-bold uppercase">
                          <Medal className="w-3 h-3" /> Top 10
                        </span>
                      ) : row.tier === 'top50' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-500/15 border border-purple-400/40 text-purple-300 text-[10px] font-bold uppercase">
                          <Award className="w-3 h-3" /> Top 50
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#8899A6]">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right font-bold text-[#00F0FF] tabular-nums">
                      {row.score}% ({row.correctCount}/{row.totalCount})
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-300 tabular-nums">
                      {formatSec(row.timeSeconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {entries.length > 10 && (
            <div className="p-2.5 border-t border-white/10 text-center">
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="text-[11px] text-[#00F0FF] hover:text-white inline-flex items-center gap-1 font-semibold"
              >
                {expanded ? (
                  <>Show Top 10 Only <ChevronUp className="w-3.5 h-3.5" /></>
                ) : (
                  <>Show All Top {entries.length} Rankings <ChevronDown className="w-3.5 h-3.5" /></>
                )}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
