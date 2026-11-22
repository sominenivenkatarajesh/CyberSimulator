import React, { useState, useEffect } from 'react';
import { Award, Trophy, User } from 'lucide-react';

export default function LeaderboardView({ user }) {
  const [board, setBoard] = useState([]);
  const [myRank, setMyRank] = useState(null);

  useEffect(() => {
    fetch('/api/leaderboard')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.leaderboard) setBoard(data.leaderboard);
      })
      .catch(console.warn);

    fetch('/api/me/rank')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setMyRank(data);
      })
      .catch(console.warn);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-orbitron font-extrabold text-white">
          GLOBAL OPERATOR LEADERBOARD
        </h2>
        <p className="text-xs font-mono text-[#8899A6] mt-1">
          Real-time global operator standings based on simulator containment accuracy and par time.
        </p>
      </div>

      {/* User Rank Card */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-[#0A121E] to-[#070C18] border border-[#00F0FF]/30 flex flex-wrap items-center justify-between gap-4 font-mono text-xs">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-lg bg-[#00F0FF]/10 border border-[#00F0FF]/40 text-[#00F0FF]">
            <Trophy className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] text-[#8899A6] uppercase block">Current Standing</span>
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
            <span className="text-[10px] text-[#8899A6] block uppercase">Total Score</span>
            <span className="text-[#00F0FF] font-bold">{(myRank?.score ?? 0).toLocaleString()} XP</span>
          </div>
        </div>
      </div>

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
                <th className="py-3 px-4 text-right">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#00F0FF]/10 text-white">
              {board.map((item) => (
                <tr
                  key={item.rank}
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
                  <td className="py-3 px-4 text-right font-bold text-white">{item.score.toLocaleString()} XP</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
