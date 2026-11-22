import React, { useState } from 'react';
import { Shield, Lock, User, Mail, ArrowRight, AlertTriangle } from 'lucide-react';
import { sound } from '../../utils/sound';

export default function RegisterView({ onRegisterSuccess, onSwitchMode }) {
  const [fullname, setFullname] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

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
      // Offline fallback
      sound.success();
      onRegisterSuccess({ fullname, username, email, score: 0, simulationsCompleted: 0, rank: 'Recruit' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 relative z-10">
      <div className="w-full max-w-md rounded-2xl bg-[#0A121E]/90 border border-[#00F0FF]/30 p-8 shadow-[0_0_40px_rgba(0,240,255,0.15)] backdrop-blur-xl space-y-6 font-mono">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto shadow-[0_0_15px_rgba(0,255,163,0.3)]">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-orbitron font-extrabold text-white tracking-wider">
            OPERATOR ENROLLMENT
          </h1>
          <p className="text-xs text-[#8899A6]">
            Register credentials into the cybersecurity defense registry
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-950/60 border border-red-500/40 text-red-400 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="space-y-1">
            <label className="text-[#8899A6] block font-semibold uppercase">Full Operator Name</label>
            <input
              type="text"
              value={fullname}
              onChange={(e) => setFullname(e.target.value)}
              placeholder="e.g. Rajesh Sharma"
              className="w-full px-3 py-2 rounded-lg bg-[#070C18] border border-[#00F0FF]/25 text-white focus:outline-none focus:border-[#00F0FF]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[#8899A6] block font-semibold uppercase">Agent Codename / ID</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. srajesh"
              className="w-full px-3 py-2 rounded-lg bg-[#070C18] border border-[#00F0FF]/25 text-white focus:outline-none focus:border-[#00F0FF]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[#8899A6] block font-semibold uppercase">Relay Email Coordinates</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@cybersim.local"
              className="w-full px-3 py-2 rounded-lg bg-[#070C18] border border-[#00F0FF]/25 text-white focus:outline-none focus:border-[#00F0FF]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[#8899A6] block font-semibold uppercase">Encryption Key (Min 8 chars)</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3 py-2 rounded-lg bg-[#070C18] border border-[#00F0FF]/25 text-white focus:outline-none focus:border-[#00F0FF]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[#8899A6] block font-semibold uppercase">Confirm Encryption Key</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full px-3 py-2 rounded-lg bg-[#070C18] border border-[#00F0FF]/25 text-white focus:outline-none focus:border-[#00F0FF]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-[#00FFA3] hover:bg-[#00FFA3]/80 text-[#050810] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,255,163,0.4)] transition-all"
          >
            <span>{loading ? 'Enrolling...' : 'Submit Clearance Request'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center pt-2 border-t border-[#00F0FF]/15 text-xs text-[#8899A6]">
          <span>Already credentialed? </span>
          <button
            onClick={() => onSwitchMode('login')}
            className="text-[#00F0FF] font-bold hover:underline"
          >
            Return to Login
          </button>
        </div>
      </div>
    </div>
  );
}
