import React, { useState, useEffect } from 'react';
import { Terminal, Cpu, Activity, ShieldCheck } from 'lucide-react';

const CODE_SNIPPETS = [
  'void kernel_exploit_guard() {',
  '  uint64_t rip = get_cr3();',
  '  if (rip & 0x7FFE0000) {',
  '    quarantine_thread(PID_441);',
  '  }',
  '  intercept_syn_flood(0x1a);',
  '  crypto_sandbox_isolate();',
  '}',
  '// STACK CANARY INTACT',
  'ptr = mmap(PROT_READ | PROT_EXEC);',
  'sha256_verify_integrity();',
  'sys_call_interceptor(0x3B);'
];

const HEX_CHARS = ['0x4F', '0x8A', '0x9E', '0x10', '0xFF', '0xB4', '0xC2', '0x00', '0xD7'];

export default function HackerScene({ mouseOffset = { x: 0, y: 0 } }) {
  const [flicker, setFlicker] = useState(false);
  const [hexSparks, setHexSparks] = useState([
    { id: 1, x: 25, y: 60, val: '0x9E' },
    { id: 2, x: 55, y: 45, val: '0x4F' },
    { id: 3, x: 75, y: 65, val: '0x8A' }
  ]);

  // Ambient monitor light flicker
  useEffect(() => {
    const interval = setInterval(() => {
      setFlicker(true);
      setTimeout(() => setFlicker(false), 80);
    }, 4500);
    return () => clearInterval(interval);
  }, []);

  // Floating hex characters drift upward
  useEffect(() => {
    const timer = setInterval(() => {
      setHexSparks(prev =>
        prev.map(sp => ({
          ...sp,
          y: sp.y <= 10 ? 80 : sp.y - 1.5,
          val: HEX_CHARS[Math.floor(Math.random() * HEX_CHARS.length)]
        }))
      );
    }, 120);
    return () => clearInterval(timer);
  }, []);

  const parallaxX = mouseOffset.x * 12;
  const parallaxY = mouseOffset.y * 12;

  return (
    <div
      className="relative w-full h-full flex flex-col justify-center items-center overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Floating Glass Panel: CYBER SECURITY TRAINING SIMULATOR (Top Right of Scene) */}
      <div
        style={{ transform: `translate3d(${-parallaxX * 0.4}px, ${-parallaxY * 0.4}px, 0)` }}
        className="absolute top-8 right-6 z-20 px-4 py-2.5 rounded-xl bg-[#04120b]/85 border border-[#00ff41]/35 backdrop-blur-md shadow-[0_0_20px_rgba(0,255,65,0.2)] flex items-center gap-3 font-mono"
      >
        <div className="w-8 h-8 rounded-lg bg-[#00ff41]/10 border border-[#00ff41]/40 flex items-center justify-center text-[#00ff41]">
          <Cpu className="w-4 h-4 animate-spin" style={{ animationDuration: '8s' }} />
        </div>
        <div>
          <div className="font-orbitron font-bold text-[10px] text-white tracking-wider">
            CYBER SECURITY TRAINING SIMULATOR
          </div>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[9px] text-[#8899A6]">LOAD METRICS:</span>
            {/* Animated Rising Bar Chart */}
            <div className="flex items-end gap-1 h-3">
              <span className="w-1 bg-[#00ff41] h-1.5 animate-pulse"></span>
              <span className="w-1 bg-[#00ff41] h-3 animate-pulse delay-100"></span>
              <span className="w-1 bg-[#00ff41] h-2 animate-pulse delay-200"></span>
              <span className="w-1 bg-[#22ff6a] h-3.5 animate-pulse delay-75"></span>
              <span className="w-1 bg-[#00ff41] h-2.5 animate-pulse delay-300"></span>
            </div>
            <span className="text-[9px] font-bold text-[#00ff41]">99.4%</span>
          </div>
        </div>
      </div>

      {/* Floating Hex Sparks */}
      <div className="absolute inset-0 pointer-events-none z-10">
        {hexSparks.map(sp => (
          <div
            key={sp.id}
            style={{
              left: `${sp.x}%`,
              top: `${sp.y}%`,
              transform: `translate(${parallaxX * 0.5}px, ${parallaxY * 0.5}px)`
            }}
            className="absolute font-mono text-[9px] text-[#00ff41]/60 transition-all duration-300 shadow-[0_0_8px_#00ff41]"
          >
            {sp.val}
          </div>
        ))}
      </div>

      {/* Layer 1: Ambient Background Desk & Monitors */}
      <div
        style={{ transform: `translate3d(${parallaxX * 0.8}px, ${parallaxY * 0.8}px, 0)` }}
        className="relative w-full max-w-[420px] h-[360px] flex items-end justify-center"
      >
        {/* Monitor Array */}
        <div className="absolute bottom-16 flex items-end gap-3 z-0 w-full justify-center px-4">
          {/* Left Monitor (Aux Telemetry) */}
          <div
            className={`w-28 h-36 rounded-lg bg-[#020704] border border-[#00ff41]/40 p-2 shadow-[0_0_20px_rgba(0,255,65,0.25)] flex flex-col justify-between overflow-hidden transition-opacity ${
              flicker ? 'opacity-70' : 'opacity-95'
            }`}
          >
            <div className="flex items-center justify-between text-[8px] font-mono text-[#00ff41] border-b border-[#00ff41]/20 pb-1">
              <span className="flex items-center gap-1">
                <Activity className="w-2.5 h-2.5" />
                TELEMETRY
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#00ff41] animate-ping"></span>
            </div>
            <div className="space-y-1 font-mono text-[7px] text-[#22ff6a]/80 overflow-hidden leading-tight py-1">
              <div>HOST: SOC-NODE-09</div>
              <div>PORT 443: LISTENING</div>
              <div className="text-white">CANARY: ARMED</div>
              <div className="text-[#00ff41]">BUFFER: NOMINAL</div>
              <div>IPC: SYNCHRONIZED</div>
            </div>
            <div className="h-6 w-full bg-[#00ff41]/10 rounded flex items-center justify-center text-[7px] font-mono text-[#00ff41]">
              SCRUBBING ACTIVE
            </div>
          </div>

          {/* Center Main Monitor (Scrolling Code) */}
          <div
            className={`w-48 h-48 rounded-lg bg-[#020704] border-2 border-[#00ff41]/60 p-2.5 shadow-[0_0_35px_rgba(0,255,65,0.4)] flex flex-col justify-between overflow-hidden relative ${
              flicker ? 'opacity-85' : 'opacity-100'
            }`}
          >
            {/* Top Bar of Main Monitor */}
            <div className="flex items-center justify-between text-[9px] font-mono text-[#00ff41] border-b border-[#00ff41]/30 pb-1">
              <span className="flex items-center gap-1 font-bold">
                <Terminal className="w-3 h-3 text-[#00ff41]" />
                DEFENSE_CORE.CPP
              </span>
              <span className="text-[8px] text-[#8899A6]">UTF-8</span>
            </div>

            {/* Scrolling Code Stream */}
            <div className="space-y-0.5 font-mono text-[8px] text-[#00ff41] leading-tight overflow-hidden my-1">
              {CODE_SNIPPETS.map((line, idx) => (
                <div key={idx} className="truncate">
                  <span className="text-[#8899A6]/60 select-none mr-1.5">{idx + 1}</span>
                  {line}
                </div>
              ))}
              <div className="text-white animate-pulse">
                &gt; live_guard_daemon --watch <span className="inline-block w-1.5 h-2.5 bg-[#00ff41] align-middle"></span>
              </div>
            </div>

            <div className="flex justify-between items-center text-[8px] font-mono text-[#8899A6] border-t border-[#00ff41]/20 pt-1">
              <span className="text-[#00ff41]">CONNECTED: 127.0.0.1</span>
              <span>ENC: AES-GCM</span>
            </div>
          </div>

          {/* Right Monitor (Threat Matrix) */}
          <div
            className={`w-28 h-36 rounded-lg bg-[#020704] border border-[#00ff41]/40 p-2 shadow-[0_0_20px_rgba(0,255,65,0.25)] flex flex-col justify-between overflow-hidden ${
              flicker ? 'opacity-70' : 'opacity-95'
            }`}
          >
            <div className="flex items-center justify-between text-[8px] font-mono text-[#00ff41] border-b border-[#00ff41]/20 pb-1">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-2.5 h-2.5 text-[#00ff41]" />
                HASH MATRIX
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1 font-mono text-[7px] text-[#00ff41]/90 py-1">
              <div>0xFA91</div>
              <div>0x00C2</div>
              <div>0x88BB</div>
              <div>0x334E</div>
              <div>0xDF12</div>
              <div>0xAA77</div>
            </div>
            <div className="text-[7px] font-mono text-[#8899A6] text-center border-t border-[#00ff41]/15 pt-0.5">
              MEMORY INTEGRITY
            </div>
          </div>
        </div>

        {/* Desk Surface */}
        <div className="absolute bottom-10 w-full h-8 bg-gradient-to-t from-[#010402] via-[#04120b] to-[#0a2e19] border-t border-[#00ff41]/30 rounded-t-sm z-10 shadow-[0_0_25px_rgba(0,255,65,0.3)]"></div>

        {/* Layer 2: Hooded Hacker Silhouette (Seen from behind, illuminated by monitors) */}
        <div className="relative z-20 flex flex-col items-center mb-1">
          {/* Ambient Head & Shoulder Glow */}
          <div className="w-36 h-36 rounded-full bg-[#00ff41]/10 blur-xl absolute -top-8 pointer-events-none"></div>

          {/* SVG Hooded Operative Silhouette with Green Edge Lighting */}
          <svg width="190" height="150" viewBox="0 0 190 150" fill="none" className="drop-shadow-[0_0_15px_rgba(0,255,65,0.4)]">
            <defs>
              {/* Green Edge Lighting Gradient */}
              <linearGradient id="hoodGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#22ff6a" stopOpacity="0.85" />
                <stop offset="40%" stopColor="#04120b" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#020603" stopOpacity="1" />
              </linearGradient>
              <linearGradient id="shoulderHighlight" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#00ff41" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#030806" stopOpacity="1" />
              </linearGradient>
            </defs>

            {/* Hood Base & Head Silhouette */}
            <path
              d="M95 18 C78 18 68 35 68 58 C68 76 74 90 80 96 C62 105 40 120 32 150 L158 150 C150 120 128 105 110 96 C116 90 122 76 122 58 C122 35 112 18 95 18 Z"
              fill="url(#hoodGlow)"
              stroke="#00ff41"
              strokeWidth="1.5"
            />

            {/* Inner Hood Dark Recess (Facing monitors) */}
            <path
              d="M95 28 C85 28 78 40 78 58 C78 72 82 82 95 86 C108 82 112 72 112 58 C112 40 105 28 95 28 Z"
              fill="#010402"
            />

            {/* Shoulder Edge Glow Highlights */}
            <path
              d="M32 150 C40 120 62 105 80 96"
              stroke="url(#shoulderHighlight)"
              strokeWidth="2.5"
              fill="none"
            />
            <path
              d="M158 150 C150 120 128 105 110 96"
              stroke="url(#shoulderHighlight)"
              strokeWidth="2.5"
              fill="none"
            />

            {/* Subtle Typing Hands Bob (Mechanical Keyboard at Desk) */}
            <g className="animate-bounce" style={{ animationDuration: '0.8s' }}>
              <rect x="75" y="132" width="40" height="10" rx="3" fill="#04120b" stroke="#00ff41" strokeWidth="1" />
              <circle cx="85" cy="130" r="4" fill="#00ff41" opacity="0.6" />
              <circle cx="105" cy="130" r="4" fill="#00ff41" opacity="0.6" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
