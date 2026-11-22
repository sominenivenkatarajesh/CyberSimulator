import React, { useEffect, useRef } from 'react';
import { Shield, Lock, Activity, Radio, AlertOctagon } from 'lucide-react';
import { generateWorldMapDots, AttackArcManager } from './AttackArcs';
import { InfectionNetwork } from './InfectionNetwork';
import LogFeed from './LogFeed';
import { useThreatScene } from './useThreatScene';
import MatrixRain from '../MatrixRain';

export default function ThreatScene({
  isTyping = false,
  isPasswordFocused = false,
  authStatus = 'idle', // 'idle' | 'failed' | 'success'
  alertEvent = null
}) {
  const canvasRef = useRef(null);
  const {
    blockedCount,
    handleAttackBlocked,
    reducedMotion,
    isTabVisible,
    parallax,
    ddosTraffic
  } = useThreatScene();

  const arcManagerRef = useRef(new AttackArcManager());
  const infectionNetRef = useRef(new InfectionNetwork());
  const worldDotsRef = useRef(generateWorldMapDots());

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let animationId;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.resetTransform();
      ctx.scale(dpr, dpr);
    };

    resize();
    window.addEventListener('resize', resize);

    const render = (time) => {
      if (!isTabVisible) {
        animationId = requestAnimationFrame(render);
        return;
      }

      // Background clearing with motion blur fade
      ctx.fillStyle = authStatus === 'failed' ? 'rgba(255, 46, 99, 0.18)' : 'rgba(5, 8, 16, 0.28)';
      ctx.fillRect(0, 0, width, height);

      // Dim canvas when password focused
      if (isPasswordFocused) {
        ctx.fillStyle = 'rgba(5, 8, 16, 0.45)';
        ctx.fillRect(0, 0, width, height);
      }

      // 1. Draw World Map Dots
      const dots = worldDotsRef.current;
      ctx.save();
      dots.forEach((dot, idx) => {
        const dx = dot.x * width + parallax.x * 0.4;
        const dy = dot.y * height + parallax.y * 0.4;
        const pulse = Math.sin((time * 0.002) + dot.pulse) * 0.3 + 0.7;

        ctx.fillStyle = authStatus === 'success' ? '#00ff9c' : (idx % 8 === 0 ? '#00e5ff' : 'rgba(0, 229, 255, 0.45)');
        ctx.beginPath();
        ctx.arc(dx, dy, dot.size * pulse, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      // 2. Update & Render Attack Arcs and Defense Shield
      arcManagerRef.current.updateAndRender({
        ctx,
        width,
        height,
        isTyping,
        isPasswordFocused,
        authStatus,
        onAttackBlocked: handleAttackBlocked,
        parallaxOffset: parallax,
        reducedMotion
      });

      // 3. Update & Render Infection Mini-Network
      infectionNetRef.current.updateAndRender(ctx, width, height, time);

      animationId = requestAnimationFrame(render);
    };

    animationId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationId);
    };
  }, [isTabVisible, isTyping, isPasswordFocused, authStatus, parallax, reducedMotion, handleAttackBlocked]);

  return (
    <div
      className="relative w-full h-full flex flex-col justify-between overflow-hidden bg-[#050810] border-r border-[#00e5ff]/20 select-none"
      aria-hidden="true"
    >
      {/* Background Matrix Rain at ultra-low opacity */}
      <div className="absolute inset-0 pointer-events-none opacity-20 z-0">
        <MatrixRain />
      </div>

      {/* Top HUD Status Bar */}
      <div className="relative z-10 flex items-center justify-between px-6 pt-5 pb-2">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/30 text-[#00e5ff] flex items-center justify-center shadow-[0_0_12px_rgba(0,229,255,0.3)]">
            <Shield className="w-4 h-4 text-[#00e5ff]" />
          </div>
          <div>
            <h2 className="font-orbitron font-bold text-sm tracking-wider text-white flex items-center gap-2">
              LIVE THREAT OPERATIONS
              <span className="inline-block w-2 h-2 rounded-full bg-[#00ff9c] animate-pulse"></span>
            </h2>
            <p className="text-[10px] font-mono text-[#8899A6]">GLOBAL INTRUSION INTERCEPTION MESH</p>
          </div>
        </div>

        {/* Live Attacks Blocked Counter */}
        <div className="flex items-center gap-4">
          <div className="bg-[#070C18]/90 border border-[#00e5ff]/30 rounded-lg px-3 py-1.5 shadow-[0_0_15px_rgba(0,229,255,0.15)] flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-[#00ff9c] animate-pulse" />
            <div className="text-right">
              <div className="text-[9px] font-mono uppercase tracking-wider text-[#8899A6]">Attacks Blocked</div>
              <div className="font-orbitron font-bold text-xs text-[#00ff9c] tracking-widest">
                {blockedCount.toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Visual Canvas */}
      <div className="relative flex-1 w-full h-full min-h-[300px]">
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* DDoS Traffic Pulse Widget (Top Right) */}
        <div className="absolute top-2 right-6 w-48 bg-[#070C18]/85 border border-[#00e5ff]/25 rounded-lg p-2.5 backdrop-blur-md shadow-lg pointer-events-none">
          <div className="flex items-center justify-between text-[10px] font-mono mb-1.5">
            <span className="text-[#8899A6] flex items-center gap-1">
              <Activity className="w-3 h-3 text-[#00e5ff]" />
              DDOS PULSE
            </span>
            <span className={`font-bold px-1 rounded text-[9px] ${
              ddosTraffic.status === 'SPIKE'
                ? 'bg-[#ff2e63]/20 text-[#ff2e63]'
                : (ddosTraffic.status === 'MITIGATING' ? 'bg-[#00e5ff]/20 text-[#00e5ff]' : 'bg-[#00ff9c]/20 text-[#00ff9c]')
            }`}>
              {ddosTraffic.status}
            </span>
          </div>

          <div className="flex items-end justify-between h-9 gap-1 px-1 border-b border-[#00e5ff]/15 pb-1">
            {ddosTraffic.history.map((val, idx) => {
              const heightPercent = Math.min(100, Math.max(15, (val / 180) * 100));
              const isSpike = val > 90;
              return (
                <div
                  key={idx}
                  style={{ height: `${heightPercent}%` }}
                  className={`w-full rounded-t-sm transition-all duration-300 ${
                    isSpike ? 'bg-[#ff2e63] shadow-[0_0_8px_#ff2e63]' : 'bg-[#00e5ff]/70'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex justify-between items-center text-[9px] font-mono mt-1 text-[#8899A6]">
            <span>FLOW: {(ddosTraffic.rps / 1000).toFixed(1)}k RPS</span>
            <span className="text-[#00ff9c]">SCRUBBING ACTIVE</span>
          </div>
        </div>

        {/* Password Focus Overlay Notification */}
        {isPasswordFocused && (
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center pointer-events-none">
            <div className="bg-[#050810]/95 border border-[#00ff9c]/60 rounded-xl px-4 py-2 flex items-center gap-2.5 shadow-[0_0_25px_rgba(0,255,156,0.35)] animate-pulse">
              <Lock className="w-4 h-4 text-[#00ff9c]" />
              <div className="text-left font-mono">
                <div className="text-xs font-bold text-[#00ff9c] tracking-wider">Credentials protected</div>
                <div className="text-[9px] text-[#8899A6]">Hardware AES-256 Memory Guard Enabled</div>
              </div>
            </div>
          </div>
        )}

        {/* Auth Failure Alert Banner */}
        {authStatus === 'failed' && (
          <div className="absolute inset-x-0 bottom-4 flex justify-center pointer-events-none">
            <div className="bg-[#ff2e63]/20 border border-[#ff2e63] rounded-lg px-4 py-1.5 flex items-center gap-2 shadow-[0_0_20px_rgba(255,46,99,0.5)]">
              <AlertOctagon className="w-4 h-4 text-[#ff2e63] animate-bounce" />
              <span className="font-mono text-xs font-bold text-[#ff2e63] tracking-wider">
                INTRUSION ATTEMPT LOGGED & QUARANTINED
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Log Feed */}
      <LogFeed alertEvent={alertEvent} />
    </div>
  );
}
