import React from 'react';
import { CheckCircle2, Lock, ArrowRight, Play } from 'lucide-react';
import { sound } from '../../../utils/sound';

export default function ObjectivesFooter({
  challenges,
  activeChallengeId,
  completedChallenges = new Set(),
  onSelectChallenge
}) {
  return (
    <div className="w-full bg-[#070C18] border-t border-[#00e5ff]/20 px-4 py-2.5 flex items-center justify-between gap-4 shrink-0 font-mono text-xs">
      {/* Title */}
      <div className="hidden md:flex items-center gap-2 shrink-0">
        <span className="font-orbitron font-bold text-xs text-white">MISSION OBJECTIVES:</span>
        <span className="text-[10px] text-[#00ff9c]">
          {completedChallenges.size} / {challenges.length} SOLVED
        </span>
      </div>

      {/* Badges List */}
      <div className="flex-1 flex items-center gap-2 overflow-x-auto py-1">
        {challenges.map((c, idx) => {
          const isCompleted = completedChallenges.has(c.id);
          const isActive = c.id === activeChallengeId;
          const isUnlocked = idx === 0 || completedChallenges.has(challenges[idx - 1].id) || isCompleted;

          return (
            <button
              key={c.id}
              disabled={!isUnlocked}
              onClick={() => {
                if (isUnlocked) {
                  sound.click();
                  onSelectChallenge(c.id);
                }
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-mono transition-all shrink-0 ${
                isCompleted
                  ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300'
                  : isActive
                  ? 'bg-[#00e5ff]/20 border-[#00e5ff] text-white shadow-[0_0_12px_rgba(0,229,255,0.3)]'
                  : isUnlocked
                  ? 'bg-[#0A121E] border-white/10 text-[#8899A6] hover:border-white/30'
                  : 'bg-black/40 border-white/5 text-[#8899A6]/30 cursor-not-allowed'
              }`}
            >
              {isCompleted ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#00ff9c]" />
              ) : isUnlocked ? (
                <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-[#00e5ff] animate-ping' : 'bg-[#8899A6]'}`} />
              ) : (
                <Lock className="w-3 h-3 text-[#8899A6]/40" />
              )}
              <span className="font-bold">{c.code}</span>
              <span className="hidden lg:inline text-[11px] truncate max-w-[120px]">{c.title}</span>
              <span className="text-[10px] text-amber-400 font-bold">+{c.points}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
