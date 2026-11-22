import React, { useState } from 'react';
import { 
  ArrowLeft, 
  Play, 
  Clock, 
  Award, 
  HelpCircle, 
  ShieldCheck, 
  Terminal, 
  Wrench, 
  FileText, 
  CheckCircle2 
} from 'lucide-react';
import SandboxBadge from '../../shared/SandboxBadge';
import { sound } from '../../utils/sound';

export default function LabBriefing({
  lab,
  onStartLab,
  onBack
}) {
  const [difficulty, setDifficulty] = useState('medium'); // 'easy' | 'medium' | 'hard'

  const Icon = lab.icon;
  const timeSecs = lab.timeLimit[difficulty] || 300;
  const timeMins = Math.floor(timeSecs / 60);

  const difficultyDetails = {
    easy: {
      label: 'Easy Mode',
      desc: 'Suspicious entries highlighted. Free hints. Extended timer (+20%).',
      color: 'border-[#00ff9c] text-[#00ff9c] bg-[#00ff9c]/10'
    },
    medium: {
      label: 'Medium (Standard)',
      desc: 'Balanced realistic signals. Standard timer. Normal hint costs (-50 pts).',
      color: 'border-[#00e5ff] text-[#00e5ff] bg-[#00e5ff]/10'
    },
    hard: {
      label: 'Hard (SOC Analyst)',
      desc: 'Noisy logs & decoy entries. Short timer (-20%). Double hint penalty (-100 pts).',
      color: 'border-red-400 text-red-400 bg-red-950/20'
    }
  };

  const handleStart = () => {
    sound.success();
    onStartLab(difficulty);
  };

  return (
    <div className="min-h-screen bg-[#050810] text-[#E0E6ED] font-mono p-4 sm:p-8 flex flex-col justify-between selection:bg-[#00e5ff] selection:text-[#050810]">
      {/* Top Header Navigation */}
      <div className="max-w-5xl mx-auto w-full flex items-center justify-between pb-6 border-b border-[#00e5ff]/20">
        <button
          onClick={() => { sound.click(); onBack(); }}
          className="flex items-center gap-2 text-xs text-[#8899A6] hover:text-[#00e5ff] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>BACK TO LAB CATALOG</span>
        </button>

        <SandboxBadge />
      </div>

      {/* Main Content Area */}
      <div className="max-w-5xl mx-auto w-full py-8 space-y-8 flex-1">
        {/* Hero Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 p-6 rounded-2xl bg-[#070C18] border border-[#00e5ff]/25 shadow-[0_4px_30px_rgba(0,0,0,0.8)]">
          <div className="flex items-start gap-4">
            <div className={`p-4 rounded-xl bg-[#0A121E] border ${lab.borderColor} ${lab.color} ${lab.bgGlow} shrink-0`}>
              <Icon className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30">
                  INTERACTIVE RANGE
                </span>
                <span className="text-[10px] text-[#8899A6]">EST. {timeMins} MINS</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-orbitron font-extrabold text-white">
                {lab.title}
              </h1>
              <p className="text-xs text-[#00e5ff] mt-1 font-semibold">
                {lab.subtitle}
              </p>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-4 bg-[#0A121E] p-4 rounded-xl border border-white/5 shrink-0">
            <div className="text-center px-3 border-r border-white/10">
              <span className="text-[10px] text-[#8899A6] block">BASE SCORE</span>
              <span className="text-sm font-orbitron font-bold text-amber-400">
                {difficulty === 'easy' ? '1,000' : (difficulty === 'medium' ? '1,500' : '2,000')}
              </span>
            </div>
            <div className="text-center px-3">
              <span className="text-[10px] text-[#8899A6] block">TIME LIMIT</span>
              <span className="text-sm font-orbitron font-bold text-[#00ff9c]">
                {timeMins}:00
              </span>
            </div>
          </div>
        </div>

        {/* Narrative & Tools Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Incident Background Narrative */}
          <div className="p-6 rounded-2xl bg-[#070C18]/80 border border-white/10 space-y-4">
            <div className="flex items-center gap-2 text-white font-orbitron text-xs font-bold pb-2 border-b border-white/10">
              <FileText className="w-4 h-4 text-[#00e5ff]" />
              <span>INCIDENT SCENARIO DISPATCH</span>
            </div>
            <p className="text-xs text-[#8899A6] leading-relaxed">
              {lab.story}
            </p>
            <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-500/30 text-emerald-400 text-[11px] leading-snug">
              <strong>Tactical Note:</strong> In-browser simulated objects only. No real host commands, file modifications, or network sweeps occur.
            </div>
          </div>

          {/* Dedicated Tools Provided in Range */}
          <div className="p-6 rounded-2xl bg-[#070C18]/80 border border-white/10 space-y-4">
            <div className="flex items-center gap-2 text-white font-orbitron text-xs font-bold pb-2 border-b border-white/10">
              <Wrench className="w-4 h-4 text-[#00ff9c]" />
              <span>TOOLS PROVIDED IN THIS RANGE</span>
            </div>
            <div className="space-y-2.5">
              {lab.tools.map((t, idx) => (
                <div key={idx} className="p-2.5 rounded-lg bg-[#0A121E] border border-white/5 flex items-start gap-2.5 text-xs">
                  <Terminal className="w-4 h-4 text-[#00ff9c] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-white block">{t.name}</span>
                    <span className="text-[11px] text-[#8899A6]">{t.desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Objectives Checklist Preview */}
        <div className="p-6 rounded-2xl bg-[#070C18]/80 border border-white/10 space-y-4">
          <div className="flex items-center gap-2 text-white font-orbitron text-xs font-bold pb-2 border-b border-white/10">
            <CheckCircle2 className="w-4 h-4 text-amber-400" />
            <span>PRIMARY MISSION OBJECTIVES</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {lab.objectives.map((obj, i) => (
              <div key={obj.id || i} className="p-3 rounded-xl bg-[#0A121E] border border-white/5 flex items-center gap-3 text-xs">
                <span className="w-6 h-6 rounded-full bg-[#00e5ff]/10 border border-[#00e5ff]/30 text-[#00e5ff] font-orbitron text-[11px] font-bold flex items-center justify-center shrink-0">
                  0{i + 1}
                </span>
                <span className="text-[#E0E6ED] font-mono text-[11px]">{obj.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Difficulty Selection */}
        <div className="space-y-3">
          <label className="text-xs font-orbitron font-bold text-white block">
            CHOOSE SIMULATION INTENSITY:
          </label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {['easy', 'medium', 'hard'].map((lvl) => {
              const details = difficultyDetails[lvl];
              const isSelected = difficulty === lvl;
              return (
                <div
                  key={lvl}
                  onClick={() => { sound.click(); setDifficulty(lvl); }}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? `${details.color} shadow-[0_0_20px_rgba(0,240,255,0.2)]`
                      : 'bg-[#070C18] border-white/10 text-[#8899A6] hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-orbitron font-bold text-xs uppercase">{details.label}</span>
                    {isSelected && <span className="w-2 h-2 rounded-full bg-current animate-ping"></span>}
                  </div>
                  <p className="text-[11px] leading-relaxed opacity-90">{details.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Action Footer */}
      <div className="max-w-5xl mx-auto w-full pt-6 border-t border-[#00e5ff]/20 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-xs text-[#8899A6]">
          Pressing Start will trigger the 3s range provisioning sequence and initialize the telemetry session.
        </div>

        <button
          onClick={handleStart}
          className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-[#00ff9c] hover:bg-[#22ff6a] active:scale-[0.98] text-[#050810] font-mono font-extrabold text-sm tracking-wider uppercase flex items-center justify-center gap-3 transition-all shadow-[0_0_25px_rgba(0,255,156,0.4)]"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>START LAB RANGE</span>
        </button>
      </div>
    </div>
  );
}
