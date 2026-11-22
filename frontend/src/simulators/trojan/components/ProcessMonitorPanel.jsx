import React from 'react';
import { Cpu, ShieldCheck, Activity } from 'lucide-react';

export default function ProcessMonitorPanel({ processes = [], difficulty = 'medium' }) {
  return (
    <div className="flex-1 rounded-xl bg-[#070C18] border border-[#00e5ff]/20 p-4 flex flex-col justify-between overflow-hidden shadow-lg min-h-0">
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-[#00e5ff]/15 shrink-0">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#00e5ff]" />
          <span className="font-orbitron font-bold text-xs text-white tracking-wide">
            ENDPOINT PROCESS MONITOR
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#00ff9c] animate-pulse"></span>
          <span className="text-[10px] font-mono text-[#00ff9c] font-bold">LIVE TELEMETRY</span>
        </div>
      </div>

      {/* Table Header */}
      <div className="grid grid-cols-12 text-[10px] font-mono font-bold text-[#8899A6] py-1.5 border-b border-white/5 shrink-0">
        <span className="col-span-2">PID</span>
        <span className="col-span-4">NAME</span>
        <span className="col-span-2">USER</span>
        <span className="col-span-2">CPU%</span>
        <span className="col-span-2 text-right">PARENT</span>
      </div>

      {/* Process Rows List */}
      <div className="flex-1 overflow-y-auto space-y-1 py-1.5 font-mono text-xs pr-1">
        {processes.map((proc) => {
          const isSuspicious = proc.name.includes('CompressPro') || proc.name.includes('beacon');
          return (
            <div
              key={proc.pid}
              className={`grid grid-cols-12 items-center px-2 py-1.5 rounded transition-colors ${
                isSuspicious
                  ? 'bg-red-950/30 border border-red-500/40 text-red-200 shadow-[0_0_8px_rgba(255,46,99,0.15)]'
                  : 'bg-[#0A121E]/60 border border-white/5 text-[#E0E6ED] hover:bg-white/5'
              }`}
            >
              <span className="col-span-2 font-bold text-[#00e5ff]">{proc.pid}</span>
              <div className="col-span-4 truncate font-medium flex items-center gap-1.5">
                <span>{proc.name}</span>
                {isSuspicious && difficulty === 'easy' && (
                  <span className="text-[9px] px-1 rounded bg-red-500/20 text-red-400 font-bold border border-red-500/40">
                    SUSPICIOUS
                  </span>
                )}
              </div>
              <span className="col-span-2 text-[11px] text-[#8899A6] truncate">{proc.user}</span>
              <span className="col-span-2 text-[11px] text-amber-400">{proc.cpu.toFixed(1)}%</span>
              <span className="col-span-2 text-[11px] text-[#8899A6] text-right font-mono">{proc.parent}</span>
            </div>
          );
        })}
      </div>

      {/* Footer Info */}
      <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[10px] font-mono text-[#8899A6] shrink-0">
        <span>HOST: WS-ENG-04 (Win11)</span>
        <span>TOTAL TASKS: {processes.length}</span>
      </div>
    </div>
  );
}
