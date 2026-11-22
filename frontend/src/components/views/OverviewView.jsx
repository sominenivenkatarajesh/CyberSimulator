import React, { useEffect, useRef } from 'react';
import { Shield, Activity, Clock, Flame, ArrowRight } from 'lucide-react';
import { sound } from '../../utils/sound';

export default function OverviewView({ user, onNavigate }) {
  const chartCanvasRef = useRef(null);

  const displayName = user?.fullname || user?.username || 'Operator';
  const displayHandle = user?.username ? `@${user.username}` : '@operator';

  useEffect(() => {
    const canvas = chartCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let animationId;
    let step = 0;
    const points = [24, 38, 22, 65, 48, 82, 54, 76, 90, 68, 85, 95];

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const w = canvas.width;
      const h = canvas.height;

      // Draw Grid
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (let y = 0; y < h; y += 30) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      // Draw Animated Line
      ctx.beginPath();
      ctx.strokeStyle = '#00F0FF';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#00F0FF';
      ctx.shadowBlur = 10;

      const spacing = w / (points.length - 1);
      points.forEach((val, i) => {
        const offset = Math.sin((step + i * 15) * 0.05) * 6;
        const x = i * spacing;
        const y = h - (val / 100) * (h - 20) + offset - 10;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      step++;
      animationId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animationId);
  }, []);

  return (
    <div className="space-y-6">
      {/* Welcome Hero Banner */}
      <div className="p-6 rounded-xl bg-gradient-to-r from-[#0A121E] via-[#070C18] to-[#0A121E] border border-[#00F0FF]/25 shadow-[0_4px_25px_rgba(0,0,0,0.6)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-orbitron font-extrabold text-white tracking-wide">
            Welcome back, <span className="text-[#00F0FF]">{displayName}</span>{' '}
            <span className="text-sm font-mono text-[#00FFA3] font-normal">{displayHandle}</span>
          </h2>
          <p className="text-xs font-mono text-[#8899A6] mt-1">
            All containment protocols online. Zero uncontrolled breaches detected.
          </p>
        </div>
        <button
          onClick={() => { sound.click(); onNavigate('courses'); }}
          className="px-4 py-2 rounded-lg bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF] hover:text-[#050810] font-mono text-xs font-bold flex items-center gap-2 transition-all shrink-0 shadow-[0_0_12px_rgba(0,240,255,0.25)]"
        >
          <span>Continue Learning Path</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* 4 Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-[#00F0FF]/10 text-[#00F0FF] border border-[#00F0FF]/30">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-mono text-[#8899A6] uppercase tracking-wider block">Threats Contained</span>
            <span className="text-2xl font-orbitron font-extrabold text-white">142</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-emerald-500/20 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-mono text-[#8899A6] uppercase tracking-wider block">Simulations Completed</span>
            <span className="text-2xl font-orbitron font-extrabold text-white">18</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-purple-500/20 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/30">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-mono text-[#8899A6] uppercase tracking-wider block">Detection Accuracy</span>
            <span className="text-2xl font-orbitron font-extrabold text-white">96.4%</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0A121E]/80 border border-red-500/20 flex items-center gap-4">
          <div className="p-3 rounded-lg bg-red-500/10 text-red-400 border border-red-500/30">
            <Flame className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-mono text-[#8899A6] uppercase tracking-wider block">Current Streak</span>
            <span className="text-2xl font-orbitron font-extrabold text-white">7 DAYS</span>
          </div>
        </div>
      </div>

      {/* Telemetry Chart & Recent Incidents Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart Column */}
        <div className="lg:col-span-2 p-5 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-orbitron font-bold text-white tracking-wider uppercase">
              Threat Activity Telemetry (Live Stream)
            </h3>
            <span className="text-[10px] font-mono text-emerald-400">NOMINAL RATE</span>
          </div>
          <div className="w-full h-48 bg-[#070C18] rounded-lg border border-[#00F0FF]/15 overflow-hidden flex items-center justify-center">
            <canvas ref={chartCanvasRef} width={600} height={190} className="w-full h-full block" />
          </div>
        </div>

        {/* Incidents Column */}
        <div className="p-5 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-3">
          <h3 className="text-xs font-orbitron font-bold text-white tracking-wider uppercase">
            Recent Incidents
          </h3>
          <div className="space-y-2.5 text-xs font-mono">
            <div className="p-2.5 rounded bg-[#070C18] border-l-2 border-red-500">
              <div className="flex items-center justify-between text-white font-semibold">
                <span>Ransomware Canary Alert</span>
                <span className="text-[10px] text-red-400 bg-red-950/60 px-1.5 py-0.5 rounded">CRITICAL</span>
              </div>
              <p className="text-[11px] text-[#8899A6] mt-0.5">Isolated node 10.0.4.18 - Shadow copies preserved.</p>
            </div>

            <div className="p-2.5 rounded bg-[#070C18] border-l-2 border-[#00F0FF]">
              <div className="flex items-center justify-between text-white font-semibold">
                <span>Trojan PDF Dropper</span>
                <span className="text-[10px] text-[#00F0FF] bg-[#00F0FF]/10 px-1.5 py-0.5 rounded">CONTAINED</span>
              </div>
              <p className="text-[11px] text-[#8899A6] mt-0.5">Fake invoice executed; outbound C2 beacon blocked.</p>
            </div>

            <div className="p-2.5 rounded bg-[#070C18] border-l-2 border-amber-400">
              <div className="flex items-center justify-between text-white font-semibold">
                <span>SMB Lateral Worm Scan</span>
                <span className="text-[10px] text-amber-400 bg-amber-950/60 px-1.5 py-0.5 rounded">INVESTIGATING</span>
              </div>
              <p className="text-[11px] text-[#8899A6] mt-0.5">Port 445 traffic spike mitigated by virtual firewall.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
