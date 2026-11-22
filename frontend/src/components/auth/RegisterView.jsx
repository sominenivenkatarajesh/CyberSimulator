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
      sound.success();
      onRegisterSuccess({ fullname, username, email, score: 0, simulationsCompleted: 0, rank: 'Recruit' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto rounded-2xl cyber-card-neon p-6 sm:p-7 shadow-[0_0_50px_rgba(0,255,156,0.18)] backdrop-blur-xl space-y-4 font-mono">
      <div className="text-center space-y-1">
        <div className="w-10 h-10 rounded-xl bg-[#00ff9c]/10 border border-[#00ff9c]/40 text-[#00ff9c] flex items-center justify-center mx-auto shadow-[0_0_15px_rgba(0,255,156,0.3)]">
          <Shield className="w-5 h-5 text-[#00ff9c]" />
        </div>
        <h1 className="text-lg font-orbitron font-extrabold text-white tracking-wider">
          OPERATOR ENROLLMENT
        </h1>
        <p className="text-[11px] text-[#8899A6]">
          Register credentials into the cybersecurity defense registry
        </p>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-[#ff2e63]/15 border border-[#ff2e63]/50 text-[#ff2e63] text-[11px] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        <div className="space-y-1">
          <label className="text-[#8899A6] block text-[10px] font-semibold uppercase tracking-wider">Full Operator Name</label>
          <div className="relative">
            <User className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-2.5" />
            <input
              type="text"
              value={fullname}
              onChange={(e) => setFullname(e.target.value)}
              placeholder="e.g. Rajesh Sharma"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#070C18]/90 border border-[#00e5ff]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff9c] focus:ring-1 focus:ring-[#00ff9c] transition-all"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[#8899A6] block text-[10px] font-semibold uppercase tracking-wider">Agent Codename / ID</label>
          <div className="relative">
            <User className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-2.5" />
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. srajesh"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#070C18]/90 border border-[#00e5ff]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff9c] focus:ring-1 focus:ring-[#00ff9c] transition-all"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[#8899A6] block text-[10px] font-semibold uppercase tracking-wider">Relay Email Coordinates</label>
          <div className="relative">
            <Mail className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-2.5" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@cybersim.local"
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#070C18]/90 border border-[#00e5ff]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff9c] focus:ring-1 focus:ring-[#00ff9c] transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[#8899A6] block text-[10px] font-semibold uppercase tracking-wider">Access Key</label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-2.5" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#070C18]/90 border border-[#00e5ff]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff9c] focus:ring-1 focus:ring-[#00ff9c] transition-all"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[#8899A6] block text-[10px] font-semibold uppercase tracking-wider">Confirm Key</label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-2.5" />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[#070C18]/90 border border-[#00e5ff]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff9c] focus:ring-1 focus:ring-[#00ff9c] transition-all"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-lg bg-[#00ff9c] hover:bg-[#00ff9c]/90 text-[#050810] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,255,156,0.35)] cyber-btn-sweep transition-all disabled:opacity-50 mt-1"
        >
          <span>{loading ? 'Enrolling...' : 'Submit Clearance Request'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="text-center pt-2 border-t border-[#00e5ff]/15 text-[11px] text-[#8899A6]">
        <span>Already credentialed? </span>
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
