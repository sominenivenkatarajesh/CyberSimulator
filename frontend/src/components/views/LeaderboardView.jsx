import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Trophy, BookOpen, CheckCircle2, Shield, Award, HelpCircle, Crosshair } from 'lucide-react';
import DetectionLabReportsTab from './DetectionLabReportsTab';

function authHeaders() {
  const token = sessionStorage.getItem('cyber_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export default function LeaderboardView({ user }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'detection' ? 'detection' : 'standings';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [board, setBoard] = useState([]);
  const [myRank, setMyRank] = useState(null);
  const [intel, setIntel] = useState(null);

  useEffect(() => {
    const t = searchParams.get('tab') === 'detection' ? 'detection' : 'standings';
    setActiveTab(t);
  }, [searchParams]);

  const switchTab = (nextTab) => {
    setActiveTab(nextTab);
    if (nextTab === 'detection') {
      setSearchParams({ tab: 'detection' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  useEffect(() => {
    const headers = authHeaders();
    fetch('/api/leaderboard', { headers, credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.leaderboard) setBoard(data.leaderboard);
      })
      .catch(console.warn);

    fetch('/api/me/rank', { headers, credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setMyRank(data);
      })
      .catch(console.warn);

    fetch('/api/me/intelligence', { headers, credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setIntel(data);
      })
      .catch(() => {});
  }, []);

  const s = intel?.summary || {};
  const simStats = intel?.analytics?.simulationStats || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-orbitron font-extrabold text-white">
            OPERATOR REPORTS &amp; GLOBAL RANKINGS
          </h2>
          <p className="text-xs font-mono text-[#8899A6] mt-1">
            Personal performance report &amp; real-time MongoDB standings across all active cyber defenders.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#070C18] border border-white/10 font-mono text-xs">
          <button
            type="button"
            onClick={() => switchTab('standings')}
            className={`px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 transition-all ${
              activeTab === 'standings'
                ? 'bg-[#00F0FF]/15 text-[#00F0FF] border border-[#00F0FF]/40 font-bold'
                : 'text-[#8899A6] hover:text-white border border-transparent'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" /> Standings &amp; Metrics
          </button>
          <button
            type="button"
            onClick={() => switchTab('detection')}
            className={`px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 transition-all ${
              activeTab === 'detection'
                ? 'bg-[#00ff9c]/15 text-[#00ff9c] border border-[#00ff9c]/40 font-bold'
                : 'text-[#8899A6] hover:text-white border border-transparent'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" /> Detection Lab Attempts
          </button>
        </div>
      </div>

      {activeTab === 'detection' ? (
        <DetectionLabReportsTab />
      ) : (
        <>
          {/* User Rank Card */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-[#0A121E] to-[#070C18] border border-[#00F0FF]/30 flex flex-wrap items-center justify-between gap-4 font-mono text-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-lg bg-[#00F0FF]/10 border border-[#00F0FF]/40 text-[#00F0FF]">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] text-[#8899A6] uppercase block">Current Standing · {myRank?.title || s.xpRankTitle || 'Recruit'}</span>
            <span className="text-lg font-orbitron font-bold text-white">
              Rank #{myRank?.rank ?? 1} of {myRank?.totalOperators || board.length || 1} Operators
            </span>
          </div>
        </div>

        <div className="flex items-center gap-6 text-right">
          <div>
            <span className="text-[10px] text-[#8899A6] block uppercase">Percentile</span>
            <span className="text-emerald-400 font-bold">{myRank?.percentile || 'Active Operative'}</span>
          </div>
          <div>
            <span className="text-[10px] text-[#8899A6] block uppercase">Total XP</span>
            <span className="text-[#00F0FF] font-bold">{(myRank?.score ?? s.xpPoints ?? 0).toLocaleString()} XP</span>
          </div>
        </div>
      </div>

      {/* Personal Telemetry Report Grid */}
      {intel && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 font-mono text-xs">
          <div className="p-3.5 rounded-xl bg-[#0A121E]/80 border border-white/10">
            <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
              <span>Enrolled Courses</span>
              <BookOpen className="w-3.5 h-3.5 text-[#00F0FF]" />
            </div>
            <div className="text-xl font-orbitron font-bold text-white mt-1 tabular-nums">{s.coursesEnrolled ?? 0}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0A121E]/80 border border-white/10">
            <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
              <span>Courses Completed</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-[#00ff9c]" />
            </div>
            <div className="text-xl font-orbitron font-bold text-[#00ff9c] mt-1 tabular-nums">{s.coursesCompleted ?? 0}</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0A121E]/80 border border-white/10">
            <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
              <span>Sim Win Rate</span>
              <Shield className="w-3.5 h-3.5 text-[#00ff9c]" />
            </div>
            <div className="text-xl font-orbitron font-bold text-white mt-1 tabular-nums">{simStats.winRate ?? 0}%</div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0A121E]/80 border border-white/10">
            <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
              <span>Quiz Accuracy</span>
              <HelpCircle className="w-3.5 h-3.5 text-purple-300" />
            </div>
            <div className="text-xl font-orbitron font-bold text-purple-300 mt-1 tabular-nums">
              {s.quizAccuracy != null ? `${s.quizAccuracy}%` : '—'}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#0A121E]/80 border border-white/10 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between text-[10px] text-[#8899A6] uppercase">
              <span>Achievements</span>
              <Award className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="text-xl font-orbitron font-bold text-amber-300 mt-1 tabular-nums">
              {s.achievementsUnlockedCount ?? 0}/{s.achievementsTotalCount ?? 8}
            </div>
          </div>
        </div>
      )}

      {/* Leaderboard Table */}
      <div className="rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 overflow-hidden font-mono text-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-[#070C18] text-[#8899A6] text-[11px] uppercase border-b border-[#00F0FF]/15">
              <tr>
                <th className="py-3 px-4">Rank</th>
                <th className="py-3 px-4">Operator Callsign</th>
                <th className="py-3 px-4">Clearance</th>
                <th className="py-3 px-4">Sims</th>
                <th className="py-3 px-4">Accuracy</th>
                <th className="py-3 px-4 text-right">XP Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#00F0FF]/10 text-white">
              {board.map((item) => (
                <tr
                  key={item.username || item.rank}
                  className={`hover:bg-[#00F0FF]/5 transition-colors ${
                    item.isSelf ? 'bg-[#00F0FF]/10 border-l-2 border-[#00F0FF]' : ''
                  }`}
                >
                  <td className="py-3 px-4 font-bold font-orbitron">
                    {item.rank === 1 ? '🥇 #1' : item.rank === 2 ? '🥈 #2' : item.rank === 3 ? '🥉 #3' : `#${item.rank}`}
                  </td>
                  <td className="py-3 px-4 font-semibold">
                    <span>{item.operator}</span>
                    <span className="text-[10px] text-[#8899A6] ml-2">@{item.username}</span>
                  </td>
                  <td className="py-3 px-4 text-[#8899A6]">{item.clearance}</td>
                  <td className="py-3 px-4 text-[#00FFA3] font-bold">{item.sims}</td>
                  <td className="py-3 px-4 text-[#00F0FF]">{item.accuracy}</td>
                  <td className="py-3 px-4 text-right font-bold text-white">{(item.score || 0).toLocaleString()} XP</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
