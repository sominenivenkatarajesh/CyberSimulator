import React, { useState } from 'react';
import { Key, Mail, ArrowRight, Check } from 'lucide-react';
import { sound } from '../../utils/sound';

export default function ForgotView({ onSwitchMode }) {
  const [email, setEmail] = useState('');
  const [dispatched, setDispatched] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email) return;
    sound.success();
    setDispatched(true);
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 relative z-10 font-mono">
      <div className="w-full max-w-md rounded-2xl bg-[#0A121E]/90 border border-[#00F0FF]/30 p-8 shadow-[0_0_40px_rgba(0,240,255,0.15)] backdrop-blur-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/40 text-purple-400 flex items-center justify-center mx-auto shadow-[0_0_15px_rgba(138,43,226,0.3)]">
            <Key className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-orbitron font-extrabold text-white tracking-wider">
            RECOVER ACCESS KEY
          </h1>
          <p className="text-xs text-[#8899A6]">
            Dispatch cryptographic recovery link to registered email relay
          </p>
        </div>

        {dispatched ? (
          <div className="p-4 rounded-lg bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 text-xs space-y-3">
            <div className="flex items-center gap-2 font-bold">
              <Check className="w-4 h-4" />
              <span>RECOVERY TOKEN DISPATCHED</span>
            </div>
            <p className="text-[#E0E6ED]">
              If a matching agent profile exists for {email}, a cryptographic reset key has been routed to your inbox.
            </p>
            <button
              onClick={() => onSwitchMode('login')}
              className="text-[#00F0FF] underline font-bold block pt-2"
            >
              ← Return to Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-[#8899A6] block font-semibold uppercase">Registered Relay Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8899A6] absolute left-3 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="agent@cybersim.local"
                  required
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#070C18] border border-[#00F0FF]/25 text-white focus:outline-none focus:border-[#00F0FF]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-lg bg-[#00F0FF] hover:bg-[#00F0FF]/80 text-[#050810] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,240,255,0.4)] transition-all"
            >
              <span>Dispatch Recovery Token</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-center pt-2 text-xs text-[#8899A6]">
              <button
                type="button"
                onClick={() => onSwitchMode('login')}
                className="text-[#00F0FF] hover:underline"
              >
                ← Back to System Access
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
