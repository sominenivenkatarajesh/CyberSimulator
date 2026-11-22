import React, { useState, useEffect, useRef } from 'react';
import { Cpu, Activity, ShieldAlert, Terminal } from 'lucide-react';

const RAW_EVENTS = [
  { type: 'RANSOMWARE', text: 'blocked 185.22.94.12', severity: 'red' },
  { type: 'PHISHING', text: 'email quarantined', severity: 'amber' },
  { type: 'DDOS', text: '12.4k req/s mitigated', severity: 'green' },
  { type: 'WORM', text: 'contained on WS-03', severity: 'amber' },
  { type: 'SQL INJECTION', text: 'denied payload', severity: 'red' },
  { type: 'BOTNET', text: 'C2 beacon severed', severity: 'green' },
  { type: 'BRUTE FORCE', text: 'IP blacklisted 45.33.x.x', severity: 'amber' }
];

const CODE_LINES = [
  'void soc_guard() {',
  '  canary_check();',
  '  mmap_isolate();',
  '  syn_flood_drop();',
  '  crypto_quarantine();',
  '  tls_handshake();',
  '}'
];

const SPARKS = ['0x4F', '0x8A', '0x9E', '0x10', '0xFF', '0xB4'];

export default function HackerScene({ mouseOffset = { x: 0, y: 0 } }) {
  const [flicker, setFlicker] = useState(false);
  const [blockedCount, setBlockedCount] = useState(1428);
  const [eventIndex, setEventIndex] = useState(0);
  const [events, setEvents] = useState([
    { id: 1, type: 'RANSOMWARE', text: 'blocked 185.22.94.12', severity: 'red', time: '12:45:02' },
    { id: 2, type: 'PHISHING', text: 'email quarantined', severity: 'amber', time: '12:45:00' },
    { id: 3, type: 'DDOS', text: '12.4k req/s mitigated', severity: 'green', time: '12:44:58' },
    { id: 4, type: 'WORM', text: 'contained on WS-03', severity: 'amber', time: '12:44:55' },
    { id: 5, type: 'SQL INJECTION', text: 'denied payload', severity: 'red', time: '12:44:52' }
  ]);

  const [sparks, setSparks] = useState([
    { id: 1, x: 22, y: 55, char: '0x9E' },
    { id: 2, x: 50, y: 40, char: '0x4F' },
    { id: 3, x: 78, y: 62, char: '0x8A' }
  ]);

  const chartCanvasRef = useRef(null);
  const chartPointsRef = useRef([12, 18, 15, 28, 42, 22, 65, 30, 85, 40, 20]);

  // Mouse parallax 4 to 6px
  const parallaxX = mouseOffset.x * 5;
  const parallaxY = mouseOffset.y * 5;

  // Slide new threat feed item every 1.5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      // Pause if tab is hidden
      if (document.hidden) return;

      const nextRaw = RAW_EVENTS[eventIndex % RAW_EVENTS.length];
      const now = new Date();
      const timeStr = now.toTimeString().split(' ')[0];

      const newEvt = {
        id: Date.now(),
        type: nextRaw.type,
        text: nextRaw.text,
        severity: nextRaw.severity,
        time: timeStr
      };

      setEvents((prev) => [newEvt, ...prev.slice(0, 4)]);
      setEventIndex((i) => i + 1);
      setBlockedCount((c) => c + 1);

      // Spike chart when DDOS / mitigated arrives
      if (chartPointsRef.current) {
        const spike = nextRaw.type === 'DDOS' ? 92 : Math.floor(Math.random() * 45 + 20);
        chartPointsRef.current = [...chartPointsRef.current.slice(1), spike];
      }
    }, 1500);

    return () => clearInterval(timer);
  }, [eventIndex]);

  // Mini Line Chart Drawing
  useEffect(() => {
    let animId;
    const canvas = chartCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const draw = () => {
      if (document.hidden) {
        animId = requestAnimationFrame(draw);
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const w = canvas.width;
      const h = canvas.height;
      const pts = chartPointsRef.current;
      const step = w / (pts.length - 1);

      ctx.beginPath();
      ctx.strokeStyle = '#00ff41';
      ctx.lineWidth = 1.5;
      ctx.shadowColor = '#00ff41';
      ctx.shadowBlur = 6;

      pts.forEach((val, i) => {
        const x = i * step;
        const y = h - (val / 100) * (h - 4);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      animId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animId);
  }, []);

  // Ambient monitor light flicker
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.hidden) return;
      setFlicker(true);
      setTimeout(() => setFlicker(false), 90);
    }, 4200);
    return () => clearInterval(interval);
  }, []);

  // Rising sparks drift
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden) return;
      setSparks((prev) =>
        prev.map((s) => ({
          ...s,
          y: s.y <= 15 ? 75 : s.y - 1.8,
          char: SPARKS[Math.floor(Math.random() * SPARKS.length)]
        }))
      );
    }, 120);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      className="w-full h-full p-6 flex flex-col justify-between gap-4 overflow-hidden select-none font-mono relative"
      aria-hidden="true"
    >
      {/* Layer 1: Parallax Floating Sparks */}
      <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
        {sparks.map((sp) => (
          <div
            key={sp.id}
            style={{
              left: `${sp.x}%`,
              top: `${sp.y}%`,
              transform: `translate(${parallaxX}px, ${parallaxY}px)`
            }}
            className="absolute font-mono text-[9px] text-[#00ff41]/50 shadow-[0_0_8px_#00ff41] transition-transform duration-200"
          >
            {sp.char}
          </div>
        ))}
      </div>

      {/* Block A: Existing Top Card "CYBER SECURITY TRAINING SIMULATOR" */}
      <div
        style={{ transform: `translate3d(${-parallaxX * 0.5}px, ${-parallaxY * 0.5}px, 0)` }}
        className="w-full px-4 py-2.5 rounded-xl bg-[#04120b]/85 border border-[#00ff41]/35 backdrop-blur-md shadow-[0_0_20px_rgba(0,255,65,0.2)] flex items-center gap-3 shrink-0 z-20"
      >
        <div className="w-8 h-8 rounded-lg bg-[#00ff41]/10 border border-[#00ff41]/40 flex items-center justify-center text-[#00ff41] shrink-0">
          <Cpu className="w-4 h-4 animate-spin" style={{ animationDuration: '8s' }} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-orbitron font-bold text-[10px] text-white tracking-wider truncate">
            CYBER SECURITY TRAINING SIMULATOR
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-[9px] text-[#8899A6]">LOAD METRICS:</span>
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

      {/* Block B: Live Threat Feed Card with Mini Line Chart & Counter */}
      <div
        style={{ transform: `translate3d(${parallaxX * 0.3}px, ${parallaxY * 0.3}px, 0)` }}
        className="w-full flex-1 min-h-[160px] max-h-[220px] rounded-xl bg-[#04120b]/80 border border-[#00ff41]/30 p-3.5 flex flex-col justify-between overflow-hidden shadow-[0_0_20px_rgba(0,255,65,0.15)] z-20"
      >
        {/* Header: Title, Mini Line Chart, Counter */}
        <div className="flex items-center justify-between pb-2 border-b border-[#00ff41]/20 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#ff2e63] animate-ping"></span>
            <span className="font-orbitron font-bold text-[10px] text-white tracking-wider">
              LIVE THREAT FEED
            </span>
          </div>

          {/* Mini Line Chart (Requests per second) */}
          <div className="flex items-center gap-2">
            <canvas ref={chartCanvasRef} width={60} height={18} className="block" />
            <div className="text-right">
              <span className="text-[8px] text-[#8899A6] block leading-none">BLOCKED TODAY</span>
              <span className="text-[11px] font-bold text-[#00ff41] leading-tight">
                {blockedCount.toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        {/* 5 Stacked Threat Events (Slide in from top, fade down) */}
        <div className="flex-1 flex flex-col justify-around py-1 overflow-hidden space-y-1">
          {events.map((evt, idx) => {
            const dotColor =
              evt.severity === 'red'
                ? 'bg-[#ff2e63] shadow-[0_0_8px_#ff2e63]'
                : evt.severity === 'amber'
                ? 'bg-[#fbbf24] shadow-[0_0_8px_#fbbf24]'
                : 'bg-[#00ff41] shadow-[0_0_8px_#00ff41]';

            const opacities = ['opacity-100', 'opacity-90', 'opacity-80', 'opacity-65', 'opacity-45'];

            return (
              <div
                key={evt.id}
                className={`flex items-center justify-between text-[12px] leading-tight truncate transition-all duration-300 ${opacities[idx]}`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`}></span>
                  <span className="font-bold text-white tracking-wide shrink-0">{evt.type}</span>
                  <span className="text-[#8899A6] truncate">{evt.text}</span>
                </div>
                <span className="text-[10px] text-[#8899A6]/80 shrink-0 ml-2 font-mono">
                  {evt.time}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Block C: Bottom Scene (~40% of panel height) - Hooded Silhouette & 3 Monitors */}
      <div
        style={{ transform: `translate3d(${parallaxX * 0.7}px, ${parallaxY * 0.7}px, 0)` }}
        className="w-full h-[40%] min-h-[150px] relative flex flex-col justify-end items-center overflow-hidden shrink-0 z-20"
      >
        {/* Row of 3 Equal Monitors sitting side-by-side */}
        <div className="w-full grid grid-cols-3 gap-2 px-1 mb-2 z-0">
          {/* Monitor 1: Telemetry */}
          <div
            className={`h-24 rounded-lg bg-[#020704] border border-[#00ff41]/50 p-1.5 shadow-[0_0_15px_rgba(0,255,65,0.25)] flex flex-col justify-between overflow-hidden ${
              flicker ? 'opacity-75' : 'opacity-95'
            }`}
          >
            <div className="text-[8px] font-bold text-[#00ff41] border-b border-[#00ff41]/25 pb-0.5 truncate">
              SOC-NODE-01
            </div>
            <div className="text-[9px] text-[#22ff6a]/90 space-y-0.5 overflow-hidden leading-tight py-0.5">
              <div className="truncate">SYN: 443</div>
              <div className="truncate">CANARY: OK</div>
              <div className="truncate text-white">ISOLATED</div>
            </div>
            <div className="text-[7px] text-[#00ff41] text-center bg-[#00ff41]/10 rounded">NOMINAL</div>
          </div>

          {/* Monitor 2: Center Code Monitor */}
          <div
            className={`h-28 rounded-lg bg-[#020704] border-2 border-[#00ff41]/70 p-1.5 shadow-[0_0_25px_rgba(0,255,65,0.4)] flex flex-col justify-between overflow-hidden -mt-3 ${
              flicker ? 'opacity-80' : 'opacity-100'
            }`}
          >
            <div className="text-[9px] font-bold text-[#00ff41] border-b border-[#00ff41]/30 pb-0.5 flex justify-between">
              <span>DEFENSE.CPP</span>
              <span className="text-[7px] text-[#8899A6]">UTF8</span>
            </div>
            <div className="text-[10px] text-[#00ff41] space-y-0.5 overflow-hidden leading-tight my-0.5">
              {CODE_LINES.slice(0, 4).map((line, i) => (
                <div key={i} className="truncate">
                  {line}
                </div>
              ))}
            </div>
            <div className="text-[7px] text-[#8899A6] border-t border-[#00ff41]/20 pt-0.5 truncate">
              ENC: AES-256
            </div>
          </div>

          {/* Monitor 3: Network Matrix */}
          <div
            className={`h-24 rounded-lg bg-[#020704] border border-[#00ff41]/50 p-1.5 shadow-[0_0_15px_rgba(0,255,65,0.25)] flex flex-col justify-between overflow-hidden ${
              flicker ? 'opacity-75' : 'opacity-95'
            }`}
          >
            <div className="text-[8px] font-bold text-[#00ff41] border-b border-[#00ff41]/25 pb-0.5 truncate">
              HASH MATRIX
            </div>
            <div className="grid grid-cols-2 gap-0.5 text-[8px] text-[#00ff41] overflow-hidden leading-tight py-0.5">
              <div>0xFA9</div>
              <div>0x00C</div>
              <div>0x88B</div>
              <div>0x334</div>
            </div>
            <div className="text-[7px] text-[#8899A6] text-center border-t border-[#00ff41]/20 pt-0.5">
              VERIFIED
            </div>
          </div>
        </div>

        {/* Desk Surface */}
        <div className="w-full h-4 bg-gradient-to-t from-[#010402] to-[#04120b] border-t border-[#00ff41]/40 rounded-t-sm z-10"></div>

        {/* Hooded Operative Silhouette centered in front of middle monitor */}
        <div className="absolute bottom-0 z-20 flex flex-col items-center pointer-events-none">
          {/* Monitor Glow on Hood */}
          <div className="w-24 h-24 rounded-full bg-[#00ff41]/15 blur-lg absolute -top-4 pointer-events-none"></div>

          {/* SVG Silhouette with green rim lighting */}
          <svg
            width="140"
            height="110"
            viewBox="0 0 140 110"
            fill="none"
            className="drop-shadow-[0_0_15px_rgba(0,255,65,0.45)]"
          >
            <defs>
              <linearGradient id="hoodEdge" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#22ff6a" stopOpacity="0.9" />
                <stop offset="45%" stopColor="#04120b" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#010402" stopOpacity="1" />
              </linearGradient>
            </defs>

            {/* Hood Base & Head */}
            <path
              d="M70 14 C56 14 48 28 48 48 C48 64 54 74 58 79 C42 86 28 98 22 110 L118 110 C112 98 98 86 82 79 C86 74 92 64 92 48 C92 28 84 14 70 14 Z"
              fill="url(#hoodEdge)"
              stroke="#00ff41"
              strokeWidth="1.6"
            />

            {/* Inner Hood Dark Shadow Facing Monitors */}
            <path
              d="M70 24 C62 24 57 34 57 48 C57 60 60 69 70 72 C80 69 83 60 83 48 C83 34 78 24 70 24 Z"
              fill="#010402"
            />

            {/* Hands typing at keyboard */}
            <rect x="58" y="98" width="24" height="6" rx="2" fill="#04120b" stroke="#00ff41" strokeWidth="1" />
          </svg>
        </div>
      </div>
    </div>
  );
}
