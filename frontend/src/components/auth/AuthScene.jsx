import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Shield, Lock, ShieldCheck, AlertOctagon, Terminal } from 'lucide-react';
import CodeRain from './CodeRain';
import HackerScene from './HackerScene';

// Lazy-load the heavy 3D Globe scene for instant page responsiveness
const GlobeScene = lazy(() => import('./GlobeScene'));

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
      className={`relative min-h-screen w-full bg-gradient-to-b from-[#030806] via-[#04120b] to-[#020604] text-[#E0E6ED] flex flex-col justify-between overflow-x-hidden font-mono transition-colors duration-300 ${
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
      <header className="relative z-30 w-full px-6 sm:px-10 py-5 flex items-center justify-between select-none">
        {/* Top-Left: Logo & Project Name */}
        <div className="flex items-center gap-3">
          <div className="relative w-9 h-9 rounded-xl bg-[#00ff41]/10 border border-[#00ff41]/50 flex items-center justify-center text-[#00ff41] shadow-[0_0_15px_rgba(0,255,65,0.4)]">
            <Shield className="w-5 h-5 text-[#00ff41]" />
            <Lock className="w-2.5 h-2.5 text-white absolute" />
          </div>
          <div>
            <div className="font-orbitron font-extrabold text-sm tracking-wider text-white flex items-center gap-2">
              CYBER MALWARE SIMULATOR
              <span className="text-[10px] text-[#00ff41] font-mono px-1.5 py-0.5 rounded bg-[#00ff41]/15 border border-[#00ff41]/30">
                PRO-LAB
              </span>
            </div>
            <div className="text-[10px] font-mono text-[#8899A6] tracking-wide">
              Security Simulation Platform
            </div>
          </div>
        </div>

        {/* Top-Right: Status Pill */}
        <div className="flex items-center">
          <div
            className={`px-3.5 py-1.5 rounded-full border flex items-center gap-2 text-[11px] font-mono tracking-wider shadow-lg backdrop-blur-md transition-all duration-300 ${
              statusPillType === 'alert'
                ? 'bg-[#ff2e63]/20 border-[#ff2e63] text-[#ff2e63] shadow-[0_0_15px_rgba(255,46,99,0.5)]'
                : 'bg-[#04120b]/80 border-[#00ff41]/35 text-[#00ff41] shadow-[0_0_15px_rgba(0,255,65,0.2)]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                statusPillType === 'alert' ? 'bg-[#ff2e63] animate-ping' : 'bg-[#00ff41] animate-pulse'
              }`}
            />
            <span className="font-bold">{statusPillText}</span>
          </div>
        </div>
      </header>

      {/* 3. Main Scene Layout:
          Desktop (>= 1024px): 3-Column Split (Left: 3D Globe, Center: Card, Right: Hacker Scene)
          Mobile & Tablet (< 1024px): Fullscreen card centered over dimmed background scene
      */}
      <main className="relative z-20 flex-1 w-full flex items-center justify-center lg:justify-between px-4 sm:px-8 py-2">
        {/* Left Column: 3D Globe Scene (Desktop only) */}
        <div className="hidden lg:flex lg:w-[35%] h-[560px] relative items-center justify-center">
          {!reducedMotion ? (
            <Suspense
              fallback={
                <div className="w-full h-full flex items-center justify-center text-[#00ff41] text-xs font-mono">
                  INITIALIZING ORBITAL RADAR...
                </div>
              }
            >
              <GlobeScene
                isTyping={isTyping}
                isPasswordFocused={isPasswordFocused}
                authStatus={authStatus}
                mousePos={mouseRef}
              />
            </Suspense>
          ) : (
            <div className="w-48 h-48 rounded-full border-2 border-[#00ff41]/30 flex items-center justify-center text-[#00ff41]">
              <Shield className="w-16 h-16 animate-pulse" />
            </div>
          )}
        </div>

        {/* Center Column: Card (Login, Register, or Forgot) */}
        <div className="w-full lg:w-[34%] flex items-center justify-center z-30 py-4">
          {children}
        </div>

        {/* Right Column: Layered Hacker Scene (Desktop only) */}
        <div className="hidden lg:flex lg:w-[31%] h-[560px] relative items-center justify-center">
          <HackerScene mouseOffset={mousePos} />
        </div>

        {/* Tablet / Mobile Background Overlay (renders simplified 3D globe behind card) */}
        <div className="lg:hidden absolute inset-0 opacity-25 pointer-events-none z-0 overflow-hidden">
          {!reducedMotion && (
            <Suspense fallback={null}>
              <GlobeScene isTyping={isTyping} authStatus={authStatus} mousePos={mouseRef} />
            </Suspense>
          )}
        </div>
      </main>

      {/* 4. Bottom Footer Bar */}
      <footer className="relative z-30 w-full px-6 sm:px-10 py-4 flex items-center justify-between text-[11px] font-mono text-[#8899A6] border-t border-[#00ff41]/10 bg-[#020704]/40 backdrop-blur-sm select-none">
        {/* Bottom-Left: Security Assurance */}
        <div className="flex items-center gap-2 text-[#8899A6]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#00ff41]" />
          <span>Your session is protected with advanced encryption</span>
        </div>

        {/* Bottom-Right: Version Tag */}
        <div className="flex items-center gap-3">
          <span className="text-[#00ff41]/80 hover:text-[#00ff41] transition-colors">
            NODE: CLOUD-DEFENSE-US1
          </span>
          <span className="text-white font-bold px-2 py-0.5 rounded bg-[#00ff41]/10 border border-[#00ff41]/25">
            v2.4.0-SECURE
          </span>
        </div>
      </footer>
    </div>
  );
}
