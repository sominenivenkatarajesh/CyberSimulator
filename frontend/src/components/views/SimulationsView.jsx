import React, { useState, useEffect } from 'react';
import { Terminal, Shield, AlertTriangle, Bug, Wifi, Zap, Heart } from 'lucide-react';
import SafetyBadge from '../SafetyBadge';
import { sound } from '../../utils/sound';

export default function SimulationsView({ onLaunchScenario }) {
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [ratingMap, setRatingMap] = useState({});

  useEffect(() => {
    fetch('/api/me/favorites')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.favoritesSimulators)) {
          setFavoriteIds(data.favoritesSimulators);
        }
      })
      .catch(() => {});

    fetch('/api/ratings/summary?targetType=simulator')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.summaries) setRatingMap(data.summaries);
      })
      .catch(() => {});
  }, []);

  const toggleFavorite = async (e, labId) => {
    e.stopPropagation();
    sound.click();
    const prev = favoriteIds;
    const isFav = prev.includes(labId);
    const optimistic = isFav ? prev.filter((id) => id !== labId) : [...prev, labId];
    setFavoriteIds(optimistic);

    try {
      const res = await fetch('/api/favorites/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'simulator', itemId: labId })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFavoriteIds(prev);
      } else if (Array.isArray(data.favoritesSimulators)) {
        setFavoriteIds(data.favoritesSimulators);
      }
    } catch {
      setFavoriteIds(prev);
    }
  };
  const labs = [
    {
      id: 'trojan',
      title: 'Trojan Ingress & C2 Beaconing',
      desc: 'Identify disguised software dropper, terminate malicious child processes, and revoke firewall tunnel authorization.',
      difficulty: 'Beginner',
      time: '5 mins',
      icon: Bug,
      color: 'text-amber-400'
    },
    {
      id: 'ransomware',
      title: 'Ransomware Canary & VSS Protection',
      desc: 'Detect rapid file rename activity, isolate target SMB share, and restore clean shadow snapshots.',
      difficulty: 'Intermediate',
      time: '8 mins',
      icon: Shield,
      color: 'text-red-400'
    },
    {
      id: 'phishing',
      title: 'Credential Harvesting & Social Engineering',
      desc: 'Inspect spoofed SMTP sender relays, reverse DNS telemetry, and extract deceptive payload URLs.',
      difficulty: 'Beginner',
      time: '4 mins',
      icon: AlertTriangle,
      color: 'text-[#00F0FF]'
    },
    {
      id: 'worm',
      title: 'SMB Lateral Spread & Network Worm',
      desc: 'Contain automatic lateral port 445 replication across internal subnet IP ranges.',
      difficulty: 'Advanced',
      time: '10 mins',
      icon: Wifi,
      color: 'text-purple-400'
    },
    {
      id: 'botnet',
      title: 'Botnet Swarm Command & Control',
      desc: 'Trace IRC/HTTP C2 heartbeat intervals, sinkhole adversary domain controllers, and sever client links.',
      difficulty: 'Intermediate',
      time: '7 mins',
      icon: Terminal,
      color: 'text-emerald-400'
    },
    {
      id: 'incident-response',
      title: 'Enterprise Incident Command (Full IR Lifecycle)',
      desc: 'Execute all 5 stages of incident response: Identify, Contain, Eradicate, Recover, and Review.',
      difficulty: 'Advanced',
      time: '12 mins',
      icon: Zap,
      color: 'text-[#00FFA3]'
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-orbitron font-extrabold text-white">
            HANDS-ON SIMULATION LABS
          </h2>
          <p className="text-xs font-mono text-[#8899A6] mt-1">
            Safe browser-based cyber range. Execute tactical containment missions inside closed sandboxes.
          </p>
        </div>
        <SafetyBadge />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {labs.map((lab) => {
          const Icon = lab.icon;
          return (
            <div
              key={lab.id}
              className="p-5 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 hover:border-[#00F0FF]/60 hover:shadow-[0_4px_25px_rgba(0,240,255,0.15)] transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className={`p-2.5 rounded-lg bg-[#070C18] border border-white/5 ${lab.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-2">
                    {ratingMap[lab.id] && (
                      <span className="text-[10px] font-mono text-amber-400 font-semibold">
                        ★ {ratingMap[lab.id].ratingAvg.toFixed(1)} ({ratingMap[lab.id].ratingCount})
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-[#8899A6]">{lab.time}</span>
                    <button
                      type="button"
                      aria-label={favoriteIds.includes(lab.id) ? `Remove ${lab.title} from favorites` : `Add ${lab.title} to favorites`}
                      onClick={(e) => toggleFavorite(e, lab.id)}
                      className="p-1.5 rounded-lg bg-[#070C18] border border-white/10 hover:border-red-400/50 transition-colors"
                    >
                      <Heart
                        className={`w-4 h-4 transition-colors ${
                          favoriteIds.includes(lab.id) ? 'text-red-500 fill-red-500' : 'text-[#8899A6] hover:text-red-400'
                        }`}
                      />
                    </button>
                  </div>
                </div>
                <h3 className="text-sm font-orbitron font-bold text-white leading-tight">
                  {lab.title}
                </h3>
                <p className="text-xs font-mono text-[#8899A6] mt-2 line-clamp-3 leading-relaxed">
                  {lab.desc}
                </p>
              </div>

              <div className="pt-4 mt-4 border-t border-[#00F0FF]/15 flex items-center justify-between font-mono text-xs">
                <span className="text-[10px] text-[#00FFA3] font-semibold">{lab.difficulty}</span>
                <button
                  onClick={() => { sound.click(); onLaunchScenario(lab.id); }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#00F0FF]/20 hover:bg-[#00F0FF] text-[#00F0FF] hover:text-[#050810] font-bold border border-[#00F0FF]/40 transition-all shadow-[0_0_8px_rgba(0,240,255,0.2)]"
                >
                  Enter Range →
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
