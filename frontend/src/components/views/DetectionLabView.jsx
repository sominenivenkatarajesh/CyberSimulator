import React, { useState } from 'react';
import { HelpCircle, Check, X, ShieldAlert } from 'lucide-react';
import SafetyBadge from '../SafetyBadge';
import { sound } from '../../utils/sound';

export default function DetectionLabView() {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);

  const questions = [
    {
      q: 'An incoming email contains an invoice attachment named "statement.pdf.exe" with a generic greeting and urgency. What is the threat classification?',
      options: ['Legitimate Vendor Invoice', 'Trojan Payload Dropper', 'Routine Windows System Update', 'Network Cable Glitch'],
      answer: 1,
      exp: 'Executable double-extensions (.pdf.exe) are classic trojan masquerading techniques intended to trick operating system default file extension hiding.'
    },
    {
      q: 'A server suddenly generates 4,000 rapid file rename events per minute with the extension ".locked" and volume shadow copies deleted. What is the threat?',
      options: ['Database Index Optimization', 'Active Cryptographic Ransomware', 'Anti-virus Scan in Progress', 'Disk Fragmentation'],
      answer: 1,
      exp: 'Rapid renaming to locker extensions combined with VSS shadow purge is definitive telemetry of an active ransomware infection.'
    },
    {
      q: 'A rogue process connects via IRC port 6667 to receive bulk task instructions from an external command-and-control server. What type of malware is this?',
      options: ['Botnet Agent / Zombie', 'Adware Browser Extension', 'Firmware Microcode Patch', 'Network Time Protocol Client'],
      answer: 0,
      exp: 'Botnet clients connect to centralized C2 infrastructure (IRC, HTTP/S, or P2P) to receive remote instructions for DDoS, spam, or exfiltration.'
    }
  ];

  const curr = questions[currentIdx];

  const handleSelect = (idx) => {
    if (answered) return;
    sound.click();
    setSelected(idx);
    setAnswered(true);
    if (idx === curr.answer) {
      sound.success();
      setScore((s) => s + 1);
    } else {
      sound.alert();
    }
  };

  const handleNext = () => {
    sound.click();
    setSelected(null);
    setAnswered(false);
    setCurrentIdx((i) => (i + 1) % questions.length);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-orbitron font-extrabold text-white">
            DETECTION & TRIAGE LAB
          </h2>
          <p className="text-xs font-mono text-[#8899A6] mt-1">
            Test your incident triage instincts against simulated real-world malicious indicators.
          </p>
        </div>
        <SafetyBadge />
      </div>

      <div className="p-6 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/25 space-y-5">
        <div className="flex items-center justify-between font-mono text-xs text-[#8899A6] border-b border-[#00F0FF]/15 pb-3">
          <span>Question {currentIdx + 1} of {questions.length}</span>
          <span className="text-[#00FFA3] font-bold">Score: {score} Correct</span>
        </div>

        <p className="text-sm font-mono text-white font-semibold leading-relaxed">
          {curr.q}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
          {curr.options.map((opt, idx) => {
            let btnStyle = 'bg-[#070C18] border-white/5 text-[#8899A6] hover:text-white hover:border-[#00F0FF]/30';
            if (answered) {
              if (idx === curr.answer) btnStyle = 'bg-emerald-950/60 border-emerald-500 text-emerald-400 font-bold';
              else if (idx === selected) btnStyle = 'bg-red-950/60 border-red-500 text-red-400 font-bold';
            }

            return (
              <button
                key={idx}
                disabled={answered}
                onClick={() => handleSelect(idx)}
                className={`p-3.5 rounded-lg border text-left transition-all ${btnStyle}`}
              >
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="p-4 rounded-lg bg-[#070C18] border border-[#00F0FF]/20 space-y-3 font-mono text-xs">
            <p className="text-[#E0E6ED] leading-relaxed">
              <strong className={selected === curr.answer ? 'text-emerald-400' : 'text-red-400'}>
                {selected === curr.answer ? '✓ Accurate Triage: ' : '✗ Inaccurate: '}
              </strong>
              {curr.exp}
            </p>
            <button
              onClick={handleNext}
              className="px-5 py-2 rounded-lg bg-[#00F0FF] text-[#050810] font-bold shadow-[0_0_10px_rgba(0,240,255,0.3)] hover:bg-[#00F0FF]/80 transition-all block ml-auto"
            >
              Next Question →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
