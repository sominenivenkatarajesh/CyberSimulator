import React from 'react';
import { 
  Trophy, 
  XCircle, 
  Clock, 
  Target, 
  Award, 
  RotateCcw, 
  ArrowRight, 
  ArrowLeft, 
  ShieldCheck, 
  AlertTriangle,
  Lightbulb,
  ExternalLink
} from 'lucide-react';
import { sound } from '../../utils/sound';

export default function LabDebrief({
  lab,
  result = 'won', // 'won' | 'lost'
  score = 1500,
  timeTaken = 180,
  accuracy = 95,
  events = [],
  objectives = [],
  onPlayAgain,
  onNextLab,
  onBackToCatalog
}) {
  const isWon = result === 'won';

  // Format time taken
  const mins = Math.floor(timeTaken / 60);
  const secs = timeTaken % 60;
  const timeFormatted = `${mins}m ${secs}s`;

  // Filter attacker vs defence events for two-lane timeline
  const attackEvents = events.filter(e => e.stream === 'attack');
  const defenceEvents = events.filter(e => e.stream === 'defence');

  return (
    <div className="min-h-screen bg-[#050810] text-[#E0E6ED] font-mono p-4 sm:p-8 flex flex-col justify-between selection:bg-[#00e5ff] selection:text-[#050810]">
      {/* Top Bar */}
      <div className="max-w-5xl mx-auto w-full flex items-center justify-between pb-6 border-b border-[#00e5ff]/20">
        <button
          onClick={() => { sound.click(); onBackToCatalog(); }}
          className="flex items-center gap-2 text-xs text-[#8899A6] hover:text-[#00e5ff] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>RETURN TO LAB CATALOG</span>
        </button>

        <span className="text-xs font-orbitron font-bold text-[#00e5ff]">
          POST-ACTION DEBRIEF REPORT
        </span>
      </div>

      {/* Main Debrief Container */}
      <div className="max-w-5xl mx-auto w-full py-8 space-y-8 flex-1">
        {/* Outcome Banner */}
        <div className={`p-8 rounded-2xl border flex flex-col md:flex-row items-center justify-between gap-6 ${
          isWon 
            ? 'bg-emerald-950/20 border-emerald-500/40 shadow-[0_0_40px_rgba(0,255,156,0.2)]' 
            : 'bg-red-950/20 border-red-500/40 shadow-[0_0_40px_rgba(255,46,99,0.2)]'
        }`}>
          <div className="flex items-center gap-5">
            <div className={`p-4 rounded-2xl border ${
              isWon ? 'bg-[#00ff9c]/10 border-[#00ff9c] text-[#00ff9c]' : 'bg-red-500/10 border-red-500 text-red-400'
            }`}>
              {isWon ? <Trophy className="w-10 h-10" /> : <XCircle className="w-10 h-10" />}
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${
                  isWon ? 'bg-[#00ff9c]/20 border-[#00ff9c] text-[#00ff9c]' : 'bg-red-500/20 border-red-500 text-red-400'
                }`}>
                  {isWon ? 'CONTAINMENT SUCCESS' : 'SYSTEM BREACH DETECTED'}
                </span>
                <span className="text-xs text-[#8899A6]">{lab.title}</span>
              </div>
              <h1 className="text-2xl font-orbitron font-extrabold text-white">
                {isWon ? 'Adversary Threat Fully Contained' : 'Range Objectives Compromised'}
              </h1>
              <p className="text-xs text-[#8899A6] mt-1">
                {isWon 
                  ? 'All containment protocols executed cleanly. Malicious persistence and beacon channels revoked.' 
                  : 'Infection threshold breached before all containment actions could be finalized.'}
              </p>
            </div>
          </div>

          {/* 3 Metric Pills */}
          <div className="grid grid-cols-3 gap-3 w-full md:w-auto shrink-0">
            <div className="p-3 rounded-xl bg-[#070C18] border border-white/10 text-center">
              <span className="text-[10px] text-[#8899A6] block">SCORE</span>
              <span className="text-lg font-orbitron font-bold text-amber-400">{score}</span>
            </div>
            <div className="p-3 rounded-xl bg-[#070C18] border border-white/10 text-center">
              <span className="text-[10px] text-[#8899A6] block">TIME</span>
              <span className="text-lg font-orbitron font-bold text-[#00e5ff]">{timeFormatted}</span>
            </div>
            <div className="p-3 rounded-xl bg-[#070C18] border border-white/10 text-center">
              <span className="text-[10px] text-[#8899A6] block">ACCURACY</span>
              <span className="text-lg font-orbitron font-bold text-[#00ff9c]">{accuracy}%</span>
            </div>
          </div>
        </div>

        {/* Two-Lane Timeline (Attacker vs Defender) */}
        <div className="p-6 rounded-2xl bg-[#070C18] border border-[#00e5ff]/20 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-[#00e5ff]/15">
            <span className="text-xs font-orbitron font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#00e5ff]" />
              CHRONOLOGICAL INCIDENT TIMELINE
            </span>
            <div className="flex items-center gap-4 text-[10px]">
              <span className="flex items-center gap-1.5 text-red-400">
                <span className="w-2 h-2 rounded-full bg-red-400"></span> ATTACK STREAM
              </span>
              <span className="flex items-center gap-1.5 text-[#00ff9c]">
                <span className="w-2 h-2 rounded-full bg-[#00ff9c]"></span> OPERATOR DEFENCE
              </span>
            </div>
          </div>

          {/* Lane 1: Attacker Progression */}
          <div className="space-y-1.5">
            <span className="text-[10px] text-red-400 font-bold uppercase tracking-wider block">
              ADVERSARY ACTIONS:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
              {(attackEvents.length > 0 ? attackEvents.slice(0, 4) : [
                { t: 0, action: 'Initial Dropper Detonated', detail: 'CompressPro_v2.1 executed' },
                { t: 15, action: 'C2 Handshake Initiated', detail: 'Outbound TCP port 8443' },
                { t: 35, action: 'Persistence Anchor Written', detail: 'Task Scheduler item registered' },
                { t: 60, action: 'Data Staging In-Memory', detail: 'Harvesting browser credentials' }
              ]).map((ev, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-red-950/20 border border-red-500/30 text-xs space-y-1">
                  <div className="flex justify-between text-[10px] text-red-400">
                    <span className="font-bold">T+{ev.t || i * 20}s</span>
                    <span className="truncate max-w-[100px]">{ev.action}</span>
                  </div>
                  <p className="text-[11px] text-[#8899A6] truncate">{ev.detail || 'Executed action'}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Lane 2: Operator Containment Actions */}
          <div className="space-y-1.5 pt-2 border-t border-white/5">
            <span className="text-[10px] text-[#00ff9c] font-bold uppercase tracking-wider block">
              OPERATOR INTERVENTIONS:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
              {(defenceEvents.length > 0 ? defenceEvents.slice(0, 4) : [
                { t: 25, command: 'kill_process', effect: 'Terminated PID 4120' },
                { t: 45, command: 'quarantine_file', effect: 'Isolated payload hash' },
                { t: 70, command: 'remove_task', effect: 'Deleted persistence anchor' },
                { t: 90, command: 'block_firewall_rule', effect: 'Revoked outbound C2' }
              ]).map((ev, i) => (
                <div key={i} className="p-2.5 rounded-lg bg-emerald-950/20 border border-emerald-500/30 text-xs space-y-1">
                  <div className="flex justify-between text-[10px] text-[#00ff9c]">
                    <span className="font-bold">T+{ev.t || (i + 1) * 25}s</span>
                    <span className="truncate max-w-[100px]">{ev.command}</span>
                  </div>
                  <p className="text-[11px] text-[#8899A6] truncate">{ev.effect || ev.result || 'Command success'}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Real-World Context & Remediation Tips */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-[#070C18] border border-white/10 space-y-3">
            <div className="flex items-center gap-2 text-white font-orbitron text-xs font-bold">
              <Lightbulb className="w-4 h-4 text-amber-400" />
              <span>HOW THIS ATTACK OPERATES IN REAL LIFE</span>
            </div>
            <p className="text-xs text-[#8899A6] leading-relaxed">
              {lab.realWorldContext}
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#070C18] border border-white/10 space-y-3">
            <div className="flex items-center gap-2 text-white font-orbitron text-xs font-bold">
              <ShieldCheck className="w-4 h-4 text-[#00ff9c]" />
              <span>ENTERPRISE HARDENING & MITIGATION</span>
            </div>
            <ul className="space-y-2 text-xs text-[#8899A6]">
              {lab.preventionTips.map((tip, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-[#00ff9c] font-bold">✓</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Action Footer */}
      <div className="max-w-5xl mx-auto w-full pt-6 border-t border-[#00e5ff]/20 flex flex-col sm:flex-row items-center justify-between gap-4">
        <button
          onClick={() => { sound.click(); onPlayAgain(); }}
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#0A121E] hover:bg-[#00e5ff]/15 border border-[#00e5ff]/40 text-[#00e5ff] text-xs font-bold flex items-center justify-center gap-2 transition-all"
        >
          <RotateCcw className="w-4 h-4" />
          <span>PLAY AGAIN (NEW SEED)</span>
        </button>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            onClick={() => { sound.click(); onBackToCatalog(); }}
            className="flex-1 sm:flex-initial px-6 py-3 rounded-xl border border-white/20 text-[#8899A6] hover:text-white text-xs font-semibold"
          >
            BACK TO LABS
          </button>
          <button
            onClick={() => { sound.success(); onNextLab(); }}
            className="flex-1 sm:flex-initial px-8 py-3 rounded-xl bg-[#00ff9c] hover:bg-[#22ff6a] text-[#050810] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,255,156,0.3)]"
          >
            <span>NEXT LAB</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
