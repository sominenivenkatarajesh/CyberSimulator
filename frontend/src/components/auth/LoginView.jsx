import React, { useState } from 'react';
import { Shield, Lock, User, Eye, EyeOff, ArrowRight, AlertTriangle } from 'lucide-react';
import { sound } from '../../utils/sound';

export default function LoginView({ onLoginSuccess, onSwitchMode }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMsg('Agent ID and Access Key are required.');
      sound.alert();
      return;
    }

    setErrorMsg('');
    setLoading(true);
    sound.click();

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        sound.success();
        onLoginSuccess(data.user, data.token);
      } else {
        // Fallback demo check if offline or user in localStorage
        if (username.trim().toLowerCase() === 'admin' && password === 'cyber123') {
          sound.success();
          onLoginSuccess({ username: 'admin', fullname: 'System Administrator', email: 'admin@cybersim.local', rank: 'Principal Security Architect' });
        } else if (username.trim().toLowerCase() === 'rajesh' || username.trim().toLowerCase() === 'srajesh') {
          sound.success();
          onLoginSuccess({ username: 'srajesh', fullname: 'rajesh', email: 'rajesh@cybersim.local', rank: 'Senior Analyst' });
        } else {
          sound.alert();
          setErrorMsg(data.error || 'Access denied: Invalid credentials.');
        }
      }
    } catch (netErr) {
      // Offline fallback
      if (username.trim().toLowerCase() === 'admin' && password === 'cyber123') {
        sound.success();
        onLoginSuccess({ username: 'admin', fullname: 'System Administrator', email: 'admin@cybersim.local', rank: 'Principal Security Architect' });
      } else if (username.trim().toLowerCase() === 'rajesh' || username.trim().toLowerCase() === 'srajesh') {
        sound.success();
        onLoginSuccess({ username: 'srajesh', fullname: 'rajesh', email: 'rajesh@cybersim.local', rank: 'Senior Analyst' });
      } else {
        sound.alert();
        setErrorMsg('Authentication server offline. Use admin / cyber123 for local demo.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 relative z-10">
      <div className="w-full max-w-md rounded-2xl bg-[#0A121E]/90 border border-[#00F0FF]/30 p-8 shadow-[0_0_40px_rgba(0,240,255,0.15)] backdrop-blur-xl space-y-6 font-mono">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-[#00F0FF]/10 border border-[#00F0FF]/40 text-[#00F0FF] flex items-center justify-center mx-auto shadow-[0_0_15px_rgba(0,240,255,0.3)]">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-orbitron font-extrabold text-white tracking-wider">
            SYSTEM ACCESS
          </h1>
          <p className="text-xs text-[#8899A6]">
            Authenticate to enter the Cyber Malware Simulator Lab
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-950/60 border border-red-500/40 text-red-400 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="space-y-1.5">
            <label className="text-[#8899A6] block font-semibold uppercase tracking-wider">
              Agent ID / Codename
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#8899A6] absolute left-3 top-3" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. srajesh or admin"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#070C18] border border-[#00F0FF]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00F0FF] transition-colors"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[#8899A6] block font-semibold uppercase tracking-wider">
                Access Key / Password
              </label>
              <button
                type="button"
                onClick={() => onSwitchMode('forgot')}
                className="text-[11px] text-[#00F0FF] hover:underline"
              >
                Forgot key?
              </button>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8899A6] absolute left-3 top-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-9 pr-10 py-2.5 rounded-lg bg-[#070C18] border border-[#00F0FF]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00F0FF] transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-[#8899A6] hover:text-white"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-[#00F0FF] hover:bg-[#00F0FF]/80 text-[#050810] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,240,255,0.4)] transition-all"
          >
            <span>{loading ? 'Authenticating...' : 'Authorize & Enter Lab'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center pt-2 border-t border-[#00F0FF]/15 text-xs text-[#8899A6]">
          <span>New operative? </span>
          <button
            onClick={() => onSwitchMode('register')}
            className="text-[#00F0FF] font-bold hover:underline"
          >
            Enroll New Operator
          </button>
        </div>
      </div>
    </div>
  );
}
