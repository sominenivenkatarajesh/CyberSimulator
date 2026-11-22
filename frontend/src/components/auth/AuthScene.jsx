import React, { useState, useEffect, useRef } from 'react';
import { Shield, Lock, ShieldCheck, AlertOctagon, Terminal } from 'lucide-react';
import CodeRain from './CodeRain';
import HackerScene from './HackerScene';
import GlobeScene from './GlobeScene';

export default function AuthScene({
  children,
  isTyping = false,
  isPasswordFocused = false,
  authStatus = 'idle', // 'idle' | 'failed' | 'success'
  alertEvent = null
}) {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const mouseRef = useRef({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);
  const [statusPillText, setStatusPillText] = useState('ALL SYSTEMS OPERATIONAL');
  const [statusPillType, setStatusPillType] = useState('nominal'); // 'nominal' | 'alert'

  // Prefers-reduced-motion check
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  // Mouse move listener for smooth 3D parallax
  useEffect(() => {
    const handleMouseMove = (e) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      mouseRef.current = { x, y };
      setMousePos({ x, y });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Update Status Pill on failed login (INTRUSION ATTEMPT LOGGED for 2 seconds)
  useEffect(() => {
    if (authStatus === 'failed') {
      setStatusPillText('INTRUSION ATTEMPT LOGGED');
      setStatusPillType('alert');
      const timer = setTimeout(() => {
        setStatusPillText('ALL SYSTEMS OPERATIONAL');
        setStatusPillType('nominal');
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [authStatus]);

  const isRedFlash = authStatus === 'failed';

  return (
    <div
      className={`relative h-dvh overflow-hidden grid grid-rows-[auto_1fr] w-full bg-gradient-to-b from-[#030806] via-[#04120b] to-[#020604] text-[#E0E6ED] font-mono select-none transition-colors duration-300 ${
        isRedFlash ? 'ring-inset ring-4 ring-[#ff2e63]/40' : ''
      }`}
    >
      {/* 1. Background Layers: CodeRain, 3D Perspective Grid, Vignette, Scanlines */}
      <div className="absolute inset-0 pointer-events-none z-0 overflow-hidden">
        {/* Code Rain */}
        {!reducedMotion && <CodeRain />}

        {/* 3D Perspective Grid Floor */}
        <div className="absolute -bottom-10 left-0 right-0 h-72 perspective-grid-floor pointer-events-none opacity-40"></div>

        {/* Radial Ambient Vignette */}
        <div className="absolute inset-0 cyber-vignette pointer-events-none"></div>

        {/* Scanlines Sweep */}
        <div className="absolute inset-0 cyber-scanlines-sweep pointer-events-none"></div>

        {/* Red Flash Overlay on wrong login */}
        {isRedFlash && (
          <div className="absolute inset-0 bg-[#ff2e63]/15 pointer-events-none animate-pulse z-30"></div>
        )}
      </div>

      {/* 2. Top Header Bar */}
      <header className="relative z-30 w-full px-6 py-3 flex items-center justify-between select-none border-b border-[#00ff41]/15 bg-[#030806]/80 backdrop-blur-md">
        {/* Top-Left: Logo & Project Name */}
        <div className="flex items-center gap-3">
          <div className="relative w-8 h-8 rounded-lg bg-[#00ff41]/10 border border-[#00ff41]/50 flex items-center justify-center text-[#00ff41] shadow-[0_0_12px_rgba(0,255,65,0.4)]">
            <Shield className="w-4 h-4 text-[#00ff41]" />
            <Lock className="w-2 h-2 text-white absolute" />
          </div>
          <div>
            <div className="font-orbitron font-extrabold text-xs tracking-wider text-white flex items-center gap-2">
              CYBER MALWARE SIMULATOR
              <span className="text-[9px] text-[#00ff41] font-mono px-1.5 py-0.2 rounded bg-[#00ff41]/15 border border-[#00ff41]/30">
                PRO-LAB
              </span>
            </div>
            <div className="text-[9px] font-mono text-[#8899A6] tracking-wide">
              Security Simulation Platform
            </div>
          </div>
        </div>

        {/* Top-Right: Status Pill */}
        <div className="flex items-center">
          <div
            className={`px-3 py-1 rounded-full border flex items-center gap-2 text-[10px] font-mono tracking-wider shadow-lg backdrop-blur-md transition-all duration-300 ${
              statusPillType === 'alert'
                ? 'bg-[#ff2e63]/20 border-[#ff2e63] text-[#ff2e63] shadow-[0_0_15px_rgba(255,46,99,0.5)]'
                : 'bg-[#04120b]/80 border-[#00ff41]/35 text-[#00ff41] shadow-[0_0_15px_rgba(0,255,65,0.2)]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                statusPillType === 'alert' ? 'bg-[#ff2e63] animate-ping' : 'bg-[#00ff41] animate-pulse'
              }`}
            />
            <span className="font-bold">{statusPillText}</span>
          </div>
        </div>
      </header>

      {/* 3. Main Area: 3 Columns fitting viewport */}
      <main className="grid grid-cols-[minmax(0,1fr)_minmax(460px,540px)_minmax(0,1fr)] gap-6 p-6 min-h-0 h-full relative z-20 overflow-hidden">
        {/* Left Column: 3D Globe Scene */}
        <div className="min-h-0 h-full overflow-hidden p-6 relative flex flex-col items-center justify-between rounded-2xl border border-[#00ff41]/20 bg-[#04120b]/40 backdrop-blur-sm select-none">
          {!reducedMotion ? (
            <div className="aspect-square w-[min(88%,420px)] mx-auto relative overflow-visible flex items-center justify-center my-auto">
              <GlobeScene
                isTyping={isTyping}
                isPasswordFocused={isPasswordFocused}
                authStatus={authStatus}
              />
            </div>
          ) : (
            <div className="w-36 h-36 rounded-full border-2 border-[#00ff41]/30 flex items-center justify-center text-[#00ff41] my-auto">
              <Shield className="w-12 h-12 animate-pulse" />
            </div>
          )}

          {/* Small "ACTIVE SHIELD" pill below the globe */}
          <div className="mt-1 px-3 py-1 rounded-full bg-[#030806]/90 border border-[#00ff41]/40 text-[#00ff41] font-mono text-[12px] tracking-widest flex items-center gap-1.5 shadow-[0_0_10px_rgba(0,255,65,0.25)] shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00ff41] animate-pulse"></span>
            <span>ACTIVE SHIELD</span>
          </div>

          {/* Bottom Ribbon "Learn . Simulate . Defend" pill */}
          <div className="mt-auto pt-2 px-4 py-1.5 rounded-xl bg-[#030806]/90 border border-[#00ff41]/40 backdrop-blur-md shadow-[0_0_15px_rgba(0,255,65,0.25)] flex items-center gap-2.5 font-mono text-[10px] whitespace-nowrap shrink-0">
            <div className="flex gap-1 items-end h-2.5">
              <span className="w-1 bg-[#00ff41] h-2.5 animate-pulse"></span>
              <span className="w-1 bg-[#00ff41] h-1.5 animate-pulse delay-75"></span>
              <span className="w-1 bg-[#00ff41] h-3 animate-pulse delay-150"></span>
            </div>
            <span className="font-orbitron font-bold tracking-wider text-white">
              Learn <span className="text-[#00ff41]">•</span> Simulate <span className="text-[#00ff41]">•</span> Defend
            </span>
          </div>
        </div>

        {/* Center Column: Card (Login, Register, or Forgot) */}
        <div className="min-h-0 h-full overflow-hidden flex items-center justify-center">
          {children}
        </div>

        {/* Right Column: Layered SOC Scene */}
        <div className="min-h-0 h-full overflow-hidden relative flex flex-col items-center justify-center rounded-2xl border border-[#00ff41]/20 bg-[#04120b]/40 backdrop-blur-sm">
          <HackerScene mouseOffset={mousePos} />
        </div>
      </main>
    </div>
  );
}
