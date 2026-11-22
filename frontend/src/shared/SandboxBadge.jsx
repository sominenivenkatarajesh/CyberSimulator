import React from 'react';
import { ShieldCheck } from 'lucide-react';

export default function SandboxBadge({ className = '', compact = false }) {
  return (
    <div 
      role="status"
      aria-label="Sandbox isolation status: secure browser environment"
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#00ff9c]/10 border border-[#00ff9c]/30 text-[#00ff9c] text-xs font-mono shadow-[0_0_10px_rgba(0,255,156,0.15)] ${className}`}
    >
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00ff9c] opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00ff9c]"></span>
      </span>
      <ShieldCheck className="w-4 h-4 text-[#00ff9c] shrink-0" />
      <span className="font-semibold tracking-wide">
        Sandbox: nothing here affects your computer.
      </span>
      {!compact && (
        <span className="text-[10px] text-[#00ff9c]/70 hidden lg:inline">
          (Closed in-browser memory objects)
        </span>
      )}
    </div>
  );
}
