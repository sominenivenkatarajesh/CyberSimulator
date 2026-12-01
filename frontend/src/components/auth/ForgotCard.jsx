import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Key, Mail, ArrowRight, Check } from 'lucide-react';
import { sound } from '../../utils/sound';

export default function ForgotCard({ onSwitchMode, mousePos = { x: 0, y: 0 } }) {
  const [email, setEmail] = useState('');
  const [dispatched, setDispatched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const tiltX = -mousePos.y * 5;
  const tiltY = mousePos.x * 5;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        sound.success();
        setDispatched(true);
      } else {
        sound.alert();
        setErrorMsg(data.error || 'Unable to send recovery code.');
      }
    } catch {
      sound.alert();
      setErrorMsg('Authentication server unreachable.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      style={{
        transform: `perspective(900px) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`,
        transition: 'transform 0.15s ease-out'
      }}
      className="relative w-full max-w-[420px] cyber-card-green-neon rounded-2xl p-7 backdrop-blur-xl space-y-5 font-mono select-none"
    >
      <span className="absolute top-2 left-2 text-[#00ff41]/50 text-xs font-mono">┌</span>
      <span className="absolute top-2 right-2 text-[#00ff41]/50 text-xs font-mono">┐</span>
      <span className="absolute bottom-2 left-2 text-[#00ff41]/50 text-xs font-mono">└</span>
      <span className="absolute bottom-2 right-2 text-[#00ff41]/50 text-xs font-mono">┘</span>

      <div className="text-center space-y-1.5">
        <div className="w-11 h-11 rounded-xl bg-[#00ff41]/10 border border-[#00ff41]/40 flex items-center justify-center mx-auto shadow-[0_0_20px_rgba(0,255,65,0.35)]">
          <Key className="w-5 h-5 text-[#00ff41]" />
        </div>
        <h1 className="text-xl font-orbitron font-extrabold text-white tracking-wider">
          Recover <span className="text-[#00ff41]">Access</span>
        </h1>
        <p className="text-[11px] text-[#8899A6]">
          Dispatch cryptographic reset link to relay coordinates
        </p>
      </div>

      {dispatched ? (
        <div className="p-3.5 rounded-lg bg-[#00ff41]/10 border border-[#00ff41]/40 text-[#00ff41] text-xs space-y-2.5">
          <div className="flex items-center gap-2 font-bold font-orbitron">
            <Check className="w-4 h-4" />
            <span>RESET TOKEN ROUTED</span>
          </div>
          <p className="text-[#E0E6ED] text-[11px] leading-relaxed">
            If an agent record exists for <span className="text-[#00ff41]">{email}</span>, a cryptographic recovery token has been transmitted.
          </p>
          <button
            onClick={() => onSwitchMode('login')}
            className="text-[#00ff41] hover:underline font-bold block pt-1 text-xs"
          >
            ← Return to Sign In
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="text-[#8899A6] block text-[10px] font-semibold uppercase tracking-wider">
              Registered Relay Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#8899A6] absolute left-3 top-2.5" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="agent@defense.io"
                required
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#030806]/90 border border-[#00ff41]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff41] focus:ring-1 focus:ring-[#00ff41] transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#00ff41] hover:bg-[#22ff6a] active:scale-[0.98] text-[#030806] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,255,65,0.4)] cyber-btn-sweep transition-all"
          >
            <span>Dispatch Reset Link</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      )}

      <div className="text-center pt-2 border-t border-[#00ff41]/15 text-xs text-[#8899A6]">
        <span>Remembered password? </span>
        <button
          onClick={() => onSwitchMode('login')}
          className="text-[#00ff41] font-bold hover:underline"
        >
          Sign In
        </button>
      </div>
    </motion.div>
  );
}
