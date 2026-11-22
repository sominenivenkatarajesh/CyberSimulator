import React, { useState } from 'react';
import { 
  ShieldAlert, 
  Clock, 
  HelpCircle, 
  Pause, 
  Play, 
  LogOut, 
  CheckCircle2, 
  Circle, 
  AlertTriangle,
  Award
} from 'lucide-react';
import SandboxBadge from './SandboxBadge';
import { sound } from '../utils/sound';

export default function LabShell({
  labTitle = 'Tactical Range',
  difficulty = 'medium',
  timeRemaining = 300,
  score = 1500,
  damage = 0,
  damageLabel = 'System Infection',
  damageThreshold = 100,
  objectives = [],
  onHint,
  hintCost = 50,
  hintText = null,
  isPaused = false,
  onTogglePause,
  onQuit,
  children,
  mobileTabs = [],
  activeMobileTab,
  onSelectMobileTab
}) {
  const [showQuitModal, setShowQuitModal] = useState(false);
  const [showHintModal, setShowHintModal] = useState(false);

  // Format MM:SS
  const mins = Math.floor(Math.max(0, timeRemaining) / 60);
  const secs = Math.max(0, timeRemaining) % 60;
  const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const isTimeCritical = timeRemaining <= 60;

  // Damage color calculation
  const damagePct = Math.min(100, Math.max(0, (damage / damageThreshold) * 100));
  const damageColor = damagePct > 75 ? 'bg-red-500' : (damagePct > 45 ? 'bg-amber-400' : 'bg-[#00ff9c]');
  const damageBorder = damagePct > 75 ? 'border-red-500/40' : (damagePct > 45 ? 'border-amber-400/40' : 'border-[#00ff9c]/40');

  const handleHintClick = () => {
    sound.click();
    setShowHintModal(true);
    if (onHint) onHint();
  };

  const handleConfirmQuit = () => {
    sound.alert();
    setShowQuitModal(false);
    if (onQuit) onQuit();
  };

  return (
    <div className="h-dvh w-full bg-[#050810] text-[#E0E6ED] font-mono flex flex-col justify-between overflow-hidden select-none">
      {/* ==================================================================== */}
      {/* 1. TOP LAB BAR                                                      */}
      {/* ==================================================================== */}
      <header className="h-14 bg-[#070C18] border-b border-[#00e5ff]/20 px-4 sm:px-6 flex items-center justify-between shrink-0 z-30">
        {/* Left: Lab Title & Difficulty */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/40 flex items-center justify-center text-[#00e5ff] shadow-[0_0_12px_rgba(0,229,255,0.3)] shrink-0">
            <ShieldAlert className="w-4 h-4 text-[#00e5ff]" />
          </div>
          <div>
            <h1 className="text-xs sm:text-sm font-orbitron font-extrabold text-white tracking-wide truncate max-w-[200px] sm:max-w-none">
              {labTitle}
            </h1>
            <div className="flex items-center gap-2 text-[10px]">
              <span className="text-[#8899A6]">MODE:</span>
              <span className="text-[#00ff9c] font-bold uppercase">{difficulty}</span>
            </div>
          </div>
        </div>

        {/* Center: Sandbox Badge & Damage Meter */}
        <div className="hidden md:flex items-center gap-6">
          <SandboxBadge compact={true} />

          {/* Damage / Infection Meter */}
          <div className="flex items-center gap-2.5">
            <div className="text-right">
              <span className="text-[9px] text-[#8899A6] uppercase block leading-none">{damageLabel}</span>
              <span className={`text-xs font-bold font-orbitron ${damagePct > 75 ? 'text-red-400' : (damagePct > 45 ? 'text-amber-400' : 'text-[#00ff9c]')}`}>
                {Math.round(damagePct)}%
              </span>
            </div>
            <div className={`w-28 h-2.5 rounded-full bg-[#0A121E] border ${damageBorder} p-0.5 overflow-hidden`}>
              <div 
                className={`h-full rounded-full transition-all duration-300 ${damageColor}`}
                style={{ width: `${damagePct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Timer, Score, Hint, Pause, Quit */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Countdown Timer */}
          <div className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 text-xs font-bold ${
            isTimeCritical 
              ? 'bg-red-950/40 border-red-500/50 text-red-400 animate-pulse' 
              : 'bg-[#0A121E] border-[#00e5ff]/30 text-[#00e5ff]'
          }`}>
            <Clock className="w-3.5 h-3.5" />
            <span>{timeFormatted}</span>
          </div>

          {/* Current Score */}
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0A121E] border border-amber-500/30 text-amber-400 text-xs font-bold">
            <Award className="w-3.5 h-3.5" />
            <span>{score} PTS</span>
          </div>

          {/* Hint Button */}
          <button
            onClick={handleHintClick}
            title={`Get Tactical Hint (-${hintCost} pts)`}
            className="px-2.5 py-1 rounded-lg bg-[#0A121E] hover:bg-[#00e5ff]/15 border border-[#00e5ff]/30 text-[#00e5ff] text-xs font-semibold flex items-center gap-1 transition-all"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">HINT</span>
            <span className="text-[10px] text-[#8899A6]">(-{hintCost})</span>
          </button>

          {/* Pause Button */}
          <button
            onClick={() => { sound.click(); onTogglePause && onTogglePause(); }}
            title={isPaused ? 'Resume Lab' : 'Pause Lab'}
            className="p-1.5 rounded-lg bg-[#0A121E] hover:bg-white/10 border border-white/20 text-[#8899A6] hover:text-white transition-all"
          >
            {isPaused ? <Play className="w-4 h-4 text-[#00ff9c]" /> : <Pause className="w-4 h-4" />}
          </button>

          {/* Quit Button */}
          <button
            onClick={() => { sound.alert(); setShowQuitModal(true); }}
            title="Quit Lab and Return to Catalog"
            className="p-1.5 rounded-lg bg-red-950/30 hover:bg-red-900/40 border border-red-500/30 text-red-400 hover:text-red-300 transition-all"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile Tabs Bar if tabs provided */}
      {mobileTabs.length > 0 && (
        <div className="md:hidden flex border-b border-[#00e5ff]/20 bg-[#070C18] px-2 py-1 gap-1 overflow-x-auto shrink-0 z-20">
          {mobileTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => { sound.click(); onSelectMobileTab && onSelectMobileTab(tab.id); }}
              className={`px-3 py-1 text-[11px] rounded font-bold shrink-0 transition-all ${
                activeMobileTab === tab.id
                  ? 'bg-[#00e5ff]/20 text-[#00e5ff] border border-[#00e5ff]/40'
                  : 'text-[#8899A6] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* ==================================================================== */}
      {/* 2. FLEXIBLE MAIN WORKSPACE PANELS AREA                               */}
      {/* ==================================================================== */}
      <main className="flex-1 min-h-0 relative p-3 sm:p-4 overflow-hidden">
        {children}

        {/* Pause Overlay */}
        {isPaused && (
          <div className="absolute inset-0 z-40 bg-[#050810]/85 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
            <div className="p-4 rounded-2xl bg-[#070C18] border border-[#00e5ff]/40 max-w-sm space-y-4 shadow-[0_0_30px_rgba(0,229,255,0.2)]">
              <div className="w-12 h-12 rounded-full bg-[#00e5ff]/10 border border-[#00e5ff]/40 flex items-center justify-center mx-auto text-[#00e5ff]">
                <Pause className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-orbitron font-extrabold text-white">SIMULATION PAUSED</h2>
              <p className="text-xs text-[#8899A6]">
                Telemetry stream and attack propagation are frozen. Take your time to review the containment objectives.
              </p>
              <button
                onClick={() => { sound.click(); onTogglePause && onTogglePause(); }}
                className="w-full py-2.5 rounded-lg bg-[#00ff9c] hover:bg-[#22ff6a] text-[#050810] font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_15px_rgba(0,255,156,0.3)]"
              >
                Resume Simulation
              </button>
            </div>
          </div>
        )}
      </main>

      {/* ==================================================================== */}
      {/* 3. BOTTOM OBJECTIVES CHECKLIST BAR                                   */}
      {/* ==================================================================== */}
      <footer className="h-12 bg-[#070C18] border-t border-[#00e5ff]/20 px-4 sm:px-6 flex items-center justify-between shrink-0 z-30 text-xs">
        <div className="flex items-center gap-2 text-[#8899A6]">
          <span className="font-orbitron font-bold text-[#00e5ff] text-[11px]">OBJECTIVES:</span>
        </div>

        <div className="flex items-center gap-4 sm:gap-6 overflow-x-auto py-1">
          {objectives.map((obj, i) => (
            <div 
              key={obj.id || i}
              className={`flex items-center gap-2 transition-all ${
                obj.completed ? 'text-[#00ff9c] font-semibold' : 'text-[#8899A6]'
              }`}
            >
              {obj.completed ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#00ff9c] shrink-0" />
              ) : (
                <Circle className="w-3.5 h-3.5 text-[#8899A6]/50 shrink-0" />
              )}
              <span className={`text-[11px] truncate max-w-[140px] sm:max-w-[220px] ${obj.completed ? 'line-through opacity-80' : ''}`}>
                {obj.text}
              </span>
            </div>
          ))}
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-[10px] text-[#8899A6]">
          <span>CONTAINMENT:</span>
          <span className="text-[#00ff9c] font-bold">
            {objectives.filter(o => o.completed).length}/{objectives.length}
          </span>
        </div>
      </footer>

      {/* ==================================================================== */}
      {/* 4. CONFIRM QUIT MODAL                                                */}
      {/* ==================================================================== */}
      {showQuitModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="p-6 rounded-2xl bg-[#070C18] border border-red-500/40 max-w-sm w-full space-y-4 shadow-[0_0_35px_rgba(255,46,99,0.3)]">
            <div className="flex items-center gap-3 text-red-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-base font-orbitron font-bold text-white">ABORT LAB RANGE?</h2>
            </div>
            <p className="text-xs text-[#8899A6] leading-relaxed">
              Your active containment progress will be saved in your session telemetry, but the range will be unmounted.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setShowQuitModal(false)}
                className="flex-1 py-2 rounded-lg border border-white/20 text-[#8899A6] hover:text-white text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmQuit}
                className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase tracking-wider shadow-[0_0_15px_rgba(255,46,99,0.4)]"
              >
                Quit Lab
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 5. TACTICAL HINT MODAL                                               */}
      {/* ==================================================================== */}
      {showHintModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="p-6 rounded-2xl bg-[#070C18] border border-[#00e5ff]/40 max-w-md w-full space-y-4 shadow-[0_0_35px_rgba(0,229,255,0.25)]">
            <div className="flex items-center justify-between pb-2 border-b border-[#00e5ff]/20">
              <div className="flex items-center gap-2 text-[#00e5ff]">
                <HelpCircle className="w-5 h-5" />
                <span className="font-orbitron font-bold text-sm text-white">TACTICAL INTELLIGENCE</span>
              </div>
              <span className="text-[10px] text-amber-400 font-bold">-{hintCost} PTS APPLIED</span>
            </div>
            <p className="text-xs text-white leading-relaxed">
              {hintText || "Review the process list in the System Monitor. Look for unsigned child processes spawned by non-system directories or recurring network connections on non-standard ports."}
            </p>
            <button
              onClick={() => setShowHintModal(false)}
              className="w-full py-2 rounded-lg bg-[#00e5ff] hover:bg-[#22ff6a] text-[#050810] font-bold text-xs uppercase tracking-wider"
            >
              Acknowledge & Continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
