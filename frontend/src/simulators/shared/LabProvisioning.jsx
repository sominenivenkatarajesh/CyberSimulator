import React, { useState, useEffect, useRef } from 'react';
import { Terminal, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { sound } from '../../utils/sound';

const STEPS = [
  'Creating isolated sandbox in browser memory...',
  'Spawning virtual hosts & mock network adapters...',
  'Loading adversary state machine playbook...',
  'Starting real-time session telemetry...',
  'Tactical range ready for engagement.'
];

export default function LabProvisioning({
  lab,
  difficulty = 'medium',
  onProvisioned
}) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [countdown, setCountdown] = useState(null);
  const [seedCode, setSeedCode] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const sessionInitiated = useRef(false);

  // 1. Kick off API call to POST /api/sessions/start
  useEffect(() => {
    if (sessionInitiated.current) return;
    sessionInitiated.current = true;

    async function initSession() {
      try {
        const res = await fetch('/api/sessions/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            attackType: lab.id,
            difficulty
          })
        });
        const data = await res.json();
        if (data.success) {
          setSessionId(data.sessionId);
          setSeedCode(data.seed);
        } else {
          // Fallback local seed
          const fallbackSeed = Math.floor(Math.random() * 899999 + 100000);
          setSessionId(`local_${Date.now()}`);
          setSeedCode(fallbackSeed);
        }
      } catch (e) {
        const fallbackSeed = Math.floor(Math.random() * 899999 + 100000);
        setSessionId(`local_${Date.now()}`);
        setSeedCode(fallbackSeed);
      }
    }

    initSession();
  }, [lab.id, difficulty]);

  // 2. Animate Checklist Steps (approx 600ms per step = 3 seconds total)
  useEffect(() => {
    if (currentStepIndex < STEPS.length) {
      const timer = setTimeout(() => {
        sound.click();
        setCurrentStepIndex((prev) => prev + 1);
      }, 650);
      return () => clearTimeout(timer);
    } else {
      // Begin 3-2-1 Countdown
      setCountdown(3);
    }
  }, [currentStepIndex]);

  // 3. Countdown 3-2-1
  useEffect(() => {
    if (countdown === null) return;
    if (countdown > 0) {
      sound.click();
      const timer = setTimeout(() => {
        setCountdown((c) => c - 1);
      }, 700);
      return () => clearTimeout(timer);
    } else {
      // Finished!
      sound.success();
      onProvisioned({
        sessionId: sessionId || `session_${Date.now()}`,
        seed: seedCode || 133742,
        difficulty
      });
    }
  }, [countdown, onProvisioned, sessionId, seedCode, difficulty]);

  return (
    <div className="h-dvh w-full bg-[#050810] text-[#E0E6ED] font-mono flex items-center justify-center p-6 select-none relative overflow-hidden">
      {/* Background Matrix/Grid Overlay */}
      <div className="absolute inset-0 cyber-grid-overlay opacity-30 pointer-events-none"></div>

      {/* Main Terminal Provisioning Box */}
      <div className="relative w-full max-w-xl rounded-2xl bg-[#070C18] border border-[#00e5ff]/30 p-6 sm:p-8 space-y-6 shadow-[0_0_40px_rgba(0,229,255,0.2)]">
        {/* Top Terminal Bar */}
        <div className="flex items-center justify-between pb-4 border-b border-[#00e5ff]/20">
          <div className="flex items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500/80"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-[#00ff9c]/80"></span>
            </div>
            <span className="text-[#00e5ff] font-orbitron font-bold">
              PROVISIONING SANDBOX RANGE
            </span>
          </div>
          {seedCode && (
            <span className="text-[10px] text-[#00ff9c] font-bold px-2 py-0.5 rounded bg-[#00ff9c]/10 border border-[#00ff9c]/30">
              SEED #{seedCode}
            </span>
          )}
        </div>

        {/* Step-by-Step Terminal Checklist */}
        <div className="space-y-3 font-mono text-xs">
          {STEPS.map((step, idx) => {
            const isDone = currentStepIndex > idx;
            const isCurrent = currentStepIndex === idx;

            return (
              <div
                key={idx}
                className={`flex items-center gap-3 transition-all duration-300 ${
                  isDone 
                    ? 'text-[#00ff9c]' 
                    : (isCurrent ? 'text-white font-bold' : 'text-[#8899A6]/40')
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-[#00ff9c] shrink-0" />
                ) : isCurrent ? (
                  <Loader2 className="w-4 h-4 text-[#00e5ff] animate-spin shrink-0" />
                ) : (
                  <span className="w-4 h-4 rounded-full border border-white/10 shrink-0"></span>
                )}
                <span>{step}</span>
              </div>
            );
          })}
        </div>

        {/* Progress Bar & Countdown Section */}
        <div className="pt-4 border-t border-[#00e5ff]/15">
          {countdown !== null ? (
            <div className="text-center space-y-2">
              <span className="text-xs text-[#00e5ff] font-bold uppercase tracking-wider block">
                ENGAGING TARGET RANGE IN
              </span>
              <div className="text-4xl font-orbitron font-extrabold text-[#00ff9c] animate-bounce">
                {countdown > 0 ? countdown : 'GO!'}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex justify-between text-[11px] text-[#8899A6]">
                <span>Allocating closed virtual stack...</span>
                <span>{Math.round((currentStepIndex / STEPS.length) * 100)}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#0A121E] overflow-hidden border border-[#00e5ff]/20">
                <div 
                  className="h-full bg-gradient-to-r from-[#00e5ff] to-[#00ff9c] transition-all duration-500"
                  style={{ width: `${(currentStepIndex / STEPS.length) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Safety Assurance Footnote */}
        <div className="pt-2 flex items-center justify-center gap-2 text-[10px] text-[#00ff9c]/80 text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-[#00ff9c]" />
          <span>Sandbox isolation active. Zero host command execution or network exposure.</span>
        </div>
      </div>
    </div>
  );
}
