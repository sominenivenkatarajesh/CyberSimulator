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
    <div className="w-full max-w-md mx-auto rounded-2xl cyber-card-neon p-7 shadow-[0_0_50px_rgba(0,229,255,0.18)] backdrop-blur-xl space-y-5 font-mono">
      <div className="text-center space-y-1.5">
        <div className="w-11 h-11 rounded-xl bg-[#00e5ff]/10 border border-[#00e5ff]/40 text-[#00e5ff] flex items-center justify-center mx-auto shadow-[0_0_15px_rgba(0,229,255,0.3)]">
          <Key className="w-5 h-5 text-[#00e5ff]" />
        </div>
        <h1 className="text-xl font-orbitron font-extrabold text-white tracking-wider">
          RECOVER ACCESS KEY
        </h1>
        <p className="text-[11px] text-[#8899A6]">
          Dispatch cryptographic recovery link to registered email relay
        </p>
      </div>

      {dispatched ? (
        <div className="p-3.5 rounded-lg bg-[#00ff9c]/10 border border-[#00ff9c]/40 text-[#00ff9c] text-xs space-y-2.5">
          <div className="flex items-center gap-2 font-bold font-orbitron">
            <Check className="w-4 h-4" />
            <span>RECOVERY TOKEN DISPATCHED</span>
          </div>
          <p className="text-[#E0E6ED] text-[11px] leading-relaxed">
            If a matching agent profile exists for <span className="text-[#00ff9c]">{email}</span>, a cryptographic reset key has been routed to your inbox.
          </p>
          <button
            onClick={() => onSwitchMode('login')}
            className="text-[#00e5ff] hover:underline font-bold block pt-1 text-xs"
          >
            ← Return to Login
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="text-[#8899A6] block text-[10px] font-semibold uppercase tracking-wider">Registered Relay Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#8899A6] absolute left-3 top-2.5" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="agent@cybersim.local"
                required
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#070C18]/90 border border-[#00e5ff]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00e5ff] focus:ring-1 focus:ring-[#00e5ff] focus:shadow-[0_0_15px_rgba(0,229,255,0.25)] transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#00e5ff] hover:bg-[#00e5ff]/90 text-[#050810] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,229,255,0.35)] cyber-btn-sweep transition-all"
          >
            <span>Dispatch Recovery Link</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}

      <div className="text-center pt-2 border-t border-[#00e5ff]/15 text-[11px] text-[#8899A6]">
        <span>Remembered your key? </span>
        <button
          onClick={() => onSwitchMode('login')}
          className="text-[#00e5ff] font-bold hover:underline"
        >
          Return to Login
        </button>
      </div>
    </div>
  );
}
