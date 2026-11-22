import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function SafetyBadge({ className = '' }) {
  return (
    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 text-xs font-mono shadow-[0_0_10px_rgba(0,255,163,0.15)] ${className}`}>
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
      </span>
      <ShieldCheck className="w-4 h-4 text-emerald-400" />
      <span className="font-semibold tracking-wide">Sandbox: nothing here affects your computer.</span>
    </div>
  );
}
