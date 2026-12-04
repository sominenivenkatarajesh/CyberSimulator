import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Medal, Award, ArrowRight, Trophy } from 'lucide-react';
import { peekCache, revalidateCache } from '../../utils/apiCache';

function authHeaders() {
  const token = sessionStorage.getItem('cyber_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export default function ContestedBadgesCard({ compact = false, title = 'Detection Lab Contested Badges' }) {
  const navigate = useNavigate();
  const cached = peekCache('dl-badges:me', { ttlMs: 15000, staleMs: 120000 })?.data;
  const [badges, setBadges] = useState(() => cached?.badges || []);
  const [loading, setLoading] = useState(() => !cached);

  useEffect(() => {
    let active = true;
    revalidateCache(
      'dl-badges:me',
      async () => {
        const res = await fetch('/api/detection-lab/badges/me', {
          headers: authHeaders(),
          credentials: 'include',
        });
        return res.json();
      },
      { ttlMs: 0 }
    )
      .then(({ data }) => {
        if (active && data?.success) setBadges(data.badges || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const top10Count = badges.filter((b) => b.tier === 'top10').length;
  const top50Count = badges.filter((b) => b.tier === 'top50').length;

  return (
    <div className="rounded-xl bg-[#0A121E]/85 border border-[#00F0FF]/25 p-5 space-y-3 font-mono text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-[#00F0FF]" />
          <h4 className="text-sm font-orbitron font-bold text-white uppercase tracking-wider">
            {title}
          </h4>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="px-2 py-0.5 rounded bg-[#00ff9c]/15 border border-[#00ff9c]/35 text-[#00ff9c] font-bold">
            {top10Count} Top 10
          </span>
          <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-400/35 text-purple-300 font-bold">
            {top50Count} Top 50
          </span>
        </div>
      </div>

      {loading && badges.length === 0 ? (
        <div className="py-3 text-[#8899A6]">Checking earned course rankings...</div>
      ) : badges.length === 0 ? (
        <div className="p-3.5 rounded-lg bg-[#050810] border border-white/10 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[#8899A6]">
            No active Top 10 or Top 50 course badges yet. Place in the Top 50 on any Detection Lab exam to claim one.
          </span>
          <button
            type="button"
            onClick={() => navigate('/detection-lab')}
            className="px-3 py-1.5 rounded-lg bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF] hover:text-[#050810] font-bold inline-flex items-center gap-1 transition"
          >
            Enter Detection Lab <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className={compact ? 'grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5' : 'grid sm:grid-cols-2 lg:grid-cols-3 gap-3'}>
          {badges.map((b) => {
            const isTop10 = b.tier === 'top10';
            return (
              <button
                key={`${b.courseId}:${b.level}:${b.mode}`}
                type="button"
                onClick={() =>
                  navigate(`/detection-lab?course=${encodeURIComponent(b.courseId)}&level=${encodeURIComponent(b.level)}&mode=${encodeURIComponent(b.mode)}`)
                }
                className={`text-left p-3 rounded-xl border transition group ${
                  isTop10
                    ? 'bg-emerald-950/20 border-[#00ff9c]/40 hover:border-[#00ff9c]'
                    : 'bg-purple-950/20 border-purple-400/35 hover:border-purple-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      isTop10 ? 'bg-[#00ff9c]/20 text-[#00ff9c]' : 'bg-purple-500/20 text-purple-300'
                    }`}
                  >
                    {isTop10 ? <Medal className="w-3 h-3" /> : <Award className="w-3 h-3" />}
                    {b.badgeLabel}
                  </span>
                  <span className="font-orbitron font-bold text-white">Rank #{b.rank}</span>
                </div>
                <div className="font-bold text-white truncate group-hover:text-[#00F0FF] transition-colors">
                  {b.courseTitle}
                </div>
                <div className="text-[11px] text-[#8899A6] mt-0.5 uppercase">
                  {b.level} · {b.mode} · {b.score}%
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
