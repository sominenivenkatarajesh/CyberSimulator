import React from 'react';
import { Wifi, Radio, AlertOctagon } from 'lucide-react';

export default function SocketTelemetryPanel({ connections = [], c2Blocked = false, exfiltratedBytes = 0 }) {
  const formatBytes = (bytes) => {
    if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2)} MB`;
    if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${bytes} B`;
  };

  return (
    <div className="flex-1 rounded-xl bg-[#070C18] border border-[#00e5ff]/20 p-4 flex flex-col justify-between overflow-hidden shadow-lg min-h-0">
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-[#00e5ff]/15 shrink-0">
        <div className="flex items-center gap-2">
          <Wifi className="w-4 h-4 text-[#00e5ff]" />
          <span className="font-orbitron font-bold text-xs text-white tracking-wide">
            NETWORK SOCKET TELEMETRY
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${c2Blocked ? 'bg-[#00ff9c]' : 'bg-red-400 animate-ping'}`}></span>
          <span className={`text-[10px] font-mono font-bold ${c2Blocked ? 'text-[#00ff9c]' : 'text-red-400'}`}>
            {c2Blocked ? 'C2 TUNNEL BLOCKED' : 'BEACON ACTIVE'}
          </span>
        </div>
      </div>

      {/* Table Header */}
      <div className="grid grid-cols-12 text-[10px] font-mono font-bold text-[#8899A6] py-1.5 border-b border-white/5 shrink-0">
        <span className="col-span-2">PROTO</span>
        <span className="col-span-3">LOCAL</span>
        <span className="col-span-3">FOREIGN ADDR</span>
        <span className="col-span-2">STATE</span>
        <span className="col-span-2 text-right">EXFIL</span>
      </div>

      {/* Sockets List */}
      <div className="flex-1 overflow-y-auto space-y-1.5 py-1.5 font-mono text-xs pr-1">
        {connections.map((conn, idx) => {
          const isBeacon = conn.remote.includes(':8443') || conn.process.includes('beacon');
          return (
            <div
              key={idx}
              className={`grid grid-cols-12 items-center px-2 py-1.5 rounded transition-colors ${
                isBeacon
                  ? 'bg-red-950/30 border border-red-500/50 text-red-200 font-bold shadow-[0_0_10px_rgba(255,46,99,0.2)]'
                  : 'bg-[#0A121E]/60 border border-white/5 text-[#E0E6ED] hover:bg-white/5'
              }`}
            >
              <span className="col-span-2 text-[#00e5ff]">{conn.proto}</span>
              <span className="col-span-3 text-[11px] text-[#8899A6] truncate">{conn.local}</span>
              <span className="col-span-3 text-[11px] font-mono truncate text-amber-300">{conn.remote}</span>
              <span className="col-span-2 text-[10px] uppercase">
                <span className={`px-1.5 py-0.5 rounded text-[9px] ${
                  conn.state === 'ESTABLISHED' ? (isBeacon ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-emerald-500/20 text-emerald-300') : 'bg-slate-700/50 text-slate-300'
                }`}>
                  {conn.state}
                </span>
              </span>
              <span className="col-span-2 text-[11px] text-right text-[#00ff9c] font-bold">
                {formatBytes(conn.bytes)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Footer Info */}
      <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[10px] font-mono text-[#8899A6] shrink-0">
        <span>INTERFACE: Ethernet0 (10.0.4.18)</span>
        <span className="text-amber-400 font-bold">EXFILTRATED: {formatBytes(exfiltratedBytes)}</span>
      </div>
    </div>
  );
}
