import React from 'react';
import { Bug, Wifi, Globe, KeyRound, ShieldAlert, Shield } from 'lucide-react';

const CATEGORY_THEMES = {
  Malware: {
    bg: 'from-[#160D1E] via-[#0B1221] to-[#0A1A29]',
    border: 'border-rose-500/30',
    accent: 'text-rose-400',
    glow: 'bg-rose-500/15',
    tag: 'MALWARE LAB',
    Icon: Bug,
  },
  Network: {
    bg: 'from-[#07182B] via-[#0B1221] to-[#092030]',
    border: 'border-[#00e5ff]/30',
    accent: 'text-[#00e5ff]',
    glow: 'bg-[#00e5ff]/15',
    tag: 'NETSEC',
    Icon: Wifi,
  },
  'Web App': {
    bg: 'from-[#14102C] via-[#0B1221] to-[#1D1138]',
    border: 'border-purple-400/30',
    accent: 'text-purple-300',
    glow: 'bg-purple-500/15',
    tag: 'APPSEC',
    Icon: Globe,
  },
  'Identity & Social': {
    bg: 'from-[#1B1508] via-[#0B1221] to-[#231909]',
    border: 'border-amber-400/30',
    accent: 'text-amber-300',
    glow: 'bg-amber-400/15',
    tag: 'IAM & SOCIAL',
    Icon: KeyRound,
  },
  Enterprise: {
    bg: 'from-[#061D17] via-[#0B1221] to-[#07261C]',
    border: 'border-[#00ff9c]/30',
    accent: 'text-[#00ff9c]',
    glow: 'bg-[#00ff9c]/15',
    tag: 'ENTERPRISE SOC',
    Icon: ShieldAlert,
  },
};

export function CourseThumbnail({ category, title, compact = false }) {
  const theme = CATEGORY_THEMES[category] || {
    bg: 'from-[#081526] via-[#0B1221] to-[#0B1B2E]',
    border: 'border-[#00e5ff]/25',
    accent: 'text-[#00e5ff]',
    glow: 'bg-[#00e5ff]/15',
    tag: 'CYBER LAB',
    Icon: Shield,
  };
  const Icon = theme.Icon;

  if (compact) {
    return (
      <div
        className={`w-12 h-12 rounded-xl border ${theme.border} bg-gradient-to-br ${theme.bg} flex items-center justify-center shrink-0 relative overflow-hidden`}
        title={`${category || 'Course'}: ${title || ''}`}
      >
        <div className={`w-8 h-8 rounded-full ${theme.glow} blur-md absolute`} />
        <Icon className={`w-5 h-5 ${theme.accent} relative z-10`} />
      </div>
    );
  }

  return (
    <div
      className={`h-24 w-full rounded-lg border ${theme.border} bg-gradient-to-br ${theme.bg} relative overflow-hidden p-3 flex items-end justify-between mb-3.5`}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: 'radial-gradient(rgba(0,229,255,0.45) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
      />
      <div className={`w-20 h-20 rounded-full ${theme.glow} blur-xl absolute -right-4 -top-4`} />
      <div className="relative z-10 space-y-1">
        <span className={`text-[10px] font-mono font-bold tracking-widest uppercase ${theme.accent}`}>
          {theme.tag}
        </span>
        <div className="text-[11px] font-mono text-white/75 truncate max-w-[180px]">{category || 'Cybersecurity'}</div>
      </div>
      <div className={`relative z-10 w-10 h-10 rounded-xl bg-[#050810]/70 border ${theme.border} flex items-center justify-center`}>
        <Icon className={`w-5 h-5 ${theme.accent}`} />
      </div>
    </div>
  );
}
