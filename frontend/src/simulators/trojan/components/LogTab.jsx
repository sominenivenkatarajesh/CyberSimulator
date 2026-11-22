import React from 'react';
import { Terminal, ShieldAlert, CheckCircle2, AlertOctagon, Activity } from 'lucide-react';

export default function LogTab({ alerts = [], c2Blocked = false, taskExists = true }) {
  return (
    <div className="flex-1 rounded-xl bg-[#050810] border border-[#00e5ff]/20 flex flex-col justify-between overflow-hidden shadow-2xl font-mono text-xs min-h-0">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-[#070C18] border-b border-[#00e5ff]/15 shrink-0">
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-[#00ff9c]" />
          <span className="font-orbitron font-bold text-xs text-white tracking-wide">
            INCIDENT RESPONSE TELEMETRY LOG
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#00ff9c] animate-pulse"></span>
          <span className="text-[10px] text-[#00ff9c] font-bold">AUTO-RECORDING ACTIVE</span>
        </div>
      </div>

      {/* Log Entries Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2 select-text selection:bg-[#00e5ff] selection:text-[#050810]">
        {alerts.map((alert) => {
          const isAttack = alert.type === 'attack';
          const isWarn = alert.type === 'warn';
          return (
            <div
              key={alert.id}
              className={`p-2.5 rounded-lg border flex items-start gap-3 transition-colors ${
                isAttack
                  ? 'bg-red-950/20 border-red-500/30 text-red-300'
                  : isWarn
                  ? 'bg-amber-950/20 border-amber-500/30 text-amber-300'
                  : 'bg-[#070C18] border-white/5 text-[#E0E6ED]'
              }`}
            >
              <span className="text-[10px] text-[#8899A6] shrink-0 font-mono mt-0.5">
                {alert.time}
              </span>
              <div className="flex-1 leading-snug">
                <span className={`font-bold mr-2 text-[10px] uppercase px-1.5 py-0.5 rounded ${
                  isAttack ? 'bg-red-500/20 text-red-400' : (isWarn ? 'bg-amber-500/20 text-amber-400' : 'bg-[#00e5ff]/20 text-[#00e5ff]')
                }`}>
                  {alert.type}
                </span>
                <span>{alert.text}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Status Bar */}
      <div className="p-3 bg-[#070C18] border-t border-white/5 flex items-center justify-between text-[10px] text-[#8899A6] shrink-0">
        <span className="flex items-center gap-1.5">
          <Activity className="w-3 h-3 text-[#00e5ff]" />
          TELEMETRY STREAM: 100% HEALTHY
        </span>
        <span className="flex items-center gap-3">
          <span>C2: <strong className={c2Blocked ? 'text-[#00ff9c]' : 'text-red-400'}>{c2Blocked ? 'BLOCKED' : 'ACTIVE'}</strong></span>
          <span>PERSISTENCE: <strong className={!taskExists ? 'text-[#00ff9c]' : 'text-amber-400'}>{!taskExists ? 'NEUTRALIZED' : 'HOOKED'}</strong></span>
        </span>
      </div>
    </div>
  );
}
