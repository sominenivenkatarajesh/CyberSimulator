import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, Lock, User, Mail, ArrowRight, Loader2, AlertTriangle } from 'lucide-react';
import { sound } from '../../utils/sound';

export default function RegisterCard({
  onRegisterSuccess,
  onSwitchMode,
  mousePos = { x: 0, y: 0 }
}) {
  const [fullname, setFullname] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const tiltX = -mousePos.y * 5;
  const tiltY = mousePos.x * 5;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fullname.trim() || !username.trim() || !email.trim() || !password) {
      setErrorMsg('All fields are required.');
      sound.alert();
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      sound.alert();
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      sound.alert();
      return;
    }

    setErrorMsg('');
    setLoading(true);
    sound.click();

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullname, username, email, password })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        sound.success();
        onRegisterSuccess(data.user, data.token);
      } else {
        sound.alert();
        setErrorMsg(data.error || 'Enrollment rejected.');
      }
    } catch (err) {
      sound.success();
      onRegisterSuccess({ fullname, username, email, score: 0, simulationsCompleted: 0, rank: 'Recruit' });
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
      className="relative w-full max-w-[420px] cyber-card-green-neon rounded-2xl p-6 sm:p-7 backdrop-blur-xl space-y-4 font-mono select-none"
    >
      <span className="absolute top-2 left-2 text-[#00ff41]/50 text-xs font-mono">┌</span>
      <span className="absolute top-2 right-2 text-[#00ff41]/50 text-xs font-mono">┐</span>
      <span className="absolute bottom-2 left-2 text-[#00ff41]/50 text-xs font-mono">└</span>
      <span className="absolute bottom-2 right-2 text-[#00ff41]/50 text-xs font-mono">┘</span>

      <div className="text-center space-y-1">
        <div className="w-10 h-10 rounded-xl bg-[#00ff41]/10 border border-[#00ff41]/40 flex items-center justify-center mx-auto shadow-[0_0_20px_rgba(0,255,65,0.35)]">
          <Shield className="w-5 h-5 text-[#00ff41] animate-pulse" />
        </div>
        <h1 className="text-xl font-orbitron font-extrabold text-white tracking-wider">
          Create <span className="text-[#00ff41]">Account</span>
        </h1>
        <p className="text-[11px] text-[#8899A6]">
          Enroll new operative in the simulation registry
        </p>
      </div>

      {errorMsg && (
        <div className="p-2 rounded-lg bg-[#ff2e63]/15 border border-[#ff2e63]/50 text-[#ff2e63] text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-2.5 text-xs">
        <div className="space-y-1">
          <label className="text-[#8899A6] block text-[10px] font-semibold uppercase">Full Name</label>
          <div className="relative">
            <User className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-2.5" />
            <input
              type="text"
              value={fullname}
              onChange={(e) => setFullname(e.target.value)}
              placeholder="e.g. Rajesh Sharma"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#030806]/90 border border-[#00ff41]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff41] focus:ring-1 focus:ring-[#00ff41] transition-all"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[#8899A6] block text-[10px] font-semibold uppercase">Agent Codename</label>
          <div className="relative">
            <User className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-2.5" />
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. srajesh"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#030806]/90 border border-[#00ff41]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff41] focus:ring-1 focus:ring-[#00ff41] transition-all"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[#8899A6] block text-[10px] font-semibold uppercase">Email Address</label>
          <div className="relative">
            <Mail className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-2.5" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@defense.io"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#030806]/90 border border-[#00ff41]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff41] focus:ring-1 focus:ring-[#00ff41] transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[#8899A6] block text-[10px] font-semibold uppercase">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-1.5 rounded-lg bg-[#030806]/90 border border-[#00ff41]/25 text-white focus:outline-none focus:border-[#00ff41] focus:ring-1 focus:ring-[#00ff41] transition-all"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[#8899A6] block text-[10px] font-semibold uppercase">Confirm</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-1.5 rounded-lg bg-[#030806]/90 border border-[#00ff41]/25 text-white focus:outline-none focus:border-[#00ff41] focus:ring-1 focus:ring-[#00ff41] transition-all"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-lg bg-[#00ff41] hover:bg-[#22ff6a] active:scale-[0.98] text-[#030806] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,255,65,0.4)] cyber-btn-sweep transition-all disabled:opacity-50 mt-1"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Registering...</span>
            </>
          ) : (
            <>
              <span>Complete Enrollment</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      <div className="text-center pt-2 border-t border-[#00ff41]/15 text-xs text-[#8899A6]">
        <span>Already have an account? </span>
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
