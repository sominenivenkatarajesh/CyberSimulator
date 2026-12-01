import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Crosshair, ShieldCheck, Zap, ArrowRight, Server, Lock } from 'lucide-react';
import SandboxBadge from '../../shared/SandboxBadge';
import { sound } from '../../utils/sound';

function ProgressRing({ percent = 0, color = '#00F0FF', size = 68, stroke = 6 }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, percent)) / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-500"
        />
      </svg>
      <span className="absolute text-xs font-orbitron font-bold text-white">{percent}%</span>
    </div>
  );
}

export default function RansomwareAcademyPage() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState({
    attackPercent: 0,
    defensePercent: 0,
    combinedPercent: 0,
    attackModulesDone: [],
    defenseModulesDone: [],
    challengeWins: 0
  });
  const [environment, setEnvironment] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/academy/overview').then((r) => r.json()),
      fetch('/api/academy/environment').then((r) => r.json())
    ])
      .then(([ovData, envData]) => {
        if (ovData?.success && ovData.overview) setOverview(ovData.overview);
        if (envData?.success && envData.environment) setEnvironment(envData.environment);
      })
      .catch(console.warn)
      .finally(() => setLoading(false));
  }, []);

  const modes = [
    {
      id: 'attack',
      title: 'Attack Mode',
      subtitle: '10 Modules • Kill-Chain Builder • Live Monitor',
      description: 'Understand how ransomware campaigns are constructed by selecting and sequencing pre-built technique cards on a visual kill-chain.',
      icon: Crosshair,
      accentHex: '#FF3158',
      borderClass: 'border-red-500/35 hover:border-red-400',
      badgeClass: 'bg-red-500/15 text-red-400 border-red-500/40',
      btnClass: 'bg-red-500 hover:bg-red-400 text-[#050810]',
      percent: overview.attackPercent,
      meta: `${overview.attackModulesDone.length}/10 Modules`,
      route: '/ransomware-academy/attack'
    },
    {
      id: 'defense',
      title: 'Defense Mode',
      subtitle: '10 Modules • Blue-Team Console • Recovery',
      description: 'Detect, isolate, terminate, and recover infected hosts from immutable backups — or respond to a real Attack-Mode run via ATTACK-ID.',
      icon: ShieldCheck,
      accentHex: '#00F0FF',
      borderClass: 'border-[#00F0FF]/35 hover:border-[#00F0FF]',
      badgeClass: 'bg-[#00F0FF]/15 text-[#00F0FF] border-[#00F0FF]/40',
      btnClass: 'bg-[#00F0FF] hover:bg-[#33f3ff] text-[#050810]',
      percent: overview.defensePercent,
      meta: `${overview.defenseModulesDone.length}/10 Modules`,
      route: '/ransomware-academy/defense'
    },
    {
      id: 'challenge',
      title: 'Challenge Mode',
      subtitle: 'Unassisted Scenarios • Double-Cost Hints',
      description: 'Face a system-selected pre-built ransomware kill-chain with zero step-by-step guidance and contain it before backups fall.',
      icon: Zap,
      accentHex: '#A855F7',
      borderClass: 'border-purple-500/35 hover:border-purple-400',
      badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
      btnClass: 'bg-purple-500 hover:bg-purple-400 text-white',
      percent: Math.min(100, overview.challengeWins * 25),
      meta: `${overview.challengeWins} Cleared`,
      route: '/ransomware-academy/challenge'
    }
  ];

  return (
    <div className="space-y-6 font-mono">
      {/* Top Header & Combined Learning Progress */}
      <div className="p-6 rounded-xl bg-gradient-to-r from-[#0A121E] via-[#070C18] to-[#0A121E] border border-[#00F0FF]/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] uppercase tracking-wider">
              RANSOMWARE ACADEMY
            </span>
            <SandboxBadge compact />
          </div>
          <h1 className="text-xl md:text-2xl font-orbitron font-extrabold text-white">
            Three-Path Cyber Range
          </h1>
          <p className="text-xs text-[#8899A6] max-w-2xl">
            Master ransomware from both sides against one shared virtual corporate network: build kill-chains safely, defend live endpoints, and prove yourself under zero-guidance pressure.
          </p>
        </div>

        {/* Combined Learning Progress Pill */}
        <div className="p-4 rounded-xl bg-[#070C18] border border-[#00F0FF]/30 flex items-center gap-4 shrink-0">
          <ProgressRing percent={overview.combinedPercent} color="#00FFA3" size={64} stroke={6} />
          <div>
            <span className="text-[10px] text-[#8899A6] uppercase block">Shared Academy Stat</span>
            <span className="text-base font-orbitron font-extrabold text-white">
              Learning progress: {overview.combinedPercent}%
            </span>
            <span className="text-[11px] text-[#00FFA3] block">
              Attack + Defense combined
            </span>
          </div>
        </div>
      </div>

      {/* Three Large Mode Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {modes.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.id}
              className={`p-6 rounded-2xl bg-[#0A121E]/85 border transition-all flex flex-col justify-between gap-6 ${m.borderClass}`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className={`p-3 rounded-xl border ${m.badgeClass}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <ProgressRing percent={loading ? 0 : m.percent} color={m.accentHex} size={60} stroke={5} />
                </div>

                <div>
                  <span className="text-[10px] text-[#8899A6] uppercase tracking-wider block">
                    {m.subtitle}
                  </span>
                  <h2 className="text-lg font-orbitron font-extrabold text-white mt-1">
                    {m.title}
                  </h2>
                  <p className="text-xs text-[#8899A6] mt-2 leading-relaxed">
                    {m.description}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                <span className="text-xs text-white/80 font-semibold">{m.meta}</span>
                <button
                  type="button"
                  onClick={() => { sound.click(); navigate(m.route); }}
                  className={`px-4 py-2 rounded-lg text-xs font-orbitron font-bold inline-flex items-center gap-2 transition-all ${m.btnClass}`}
                >
                  <span>Enter</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Shared Virtual Victim Environment Preview */}
      {environment && (
        <div className="p-5 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-[#00F0FF]" />
              <h3 className="text-xs font-orbitron font-bold text-white uppercase tracking-wider">
                Shared Virtual Victim Environment: {environment.name}
              </h3>
            </div>
            <span className="text-[10px] text-[#00FFA3] flex items-center gap-1">
              <Lock className="w-3 h-3" /> Isolated Template ({environment.hosts?.length || 0} Hosts)
            </span>
          </div>
          <p className="text-xs text-[#8899A6]">{environment.description}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 pt-1">
            {environment.hosts?.map((h) => (
              <div key={h.id} className="p-2.5 rounded-lg bg-[#070C18] border border-white/10 text-center space-y-0.5">
                <span className="text-[11px] font-bold text-white block truncate">{h.name}</span>
                <span className="text-[10px] text-[#00F0FF] block">{h.ip}</span>
                <span className="text-[9px] text-[#8899A6] uppercase block">{h.role}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
