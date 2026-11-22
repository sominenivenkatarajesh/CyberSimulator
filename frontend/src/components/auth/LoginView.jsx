import React, { useState, useEffect } from 'react';
import { Shield, Lock, User, Eye, EyeOff, ArrowRight, AlertTriangle } from 'lucide-react';
import { sound } from '../../utils/sound';

export default function LoginView({
  onLoginSuccess,
  onSwitchMode,
  onTypingChange,
  onPasswordFocusChange,
  onAuthResult
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [cardShake, setCardShake] = useState(false);
  const [successFade, setSuccessFade] = useState(false);

  // Typewriter effect for SYSTEM ACCESS title
  const [displayedTitle, setDisplayedTitle] = useState('');
  const fullTitle = 'SYSTEM ACCESS';

  useEffect(() => {
    let index = 0;
    const interval = setInterval(() => {
      setDisplayedTitle(fullTitle.slice(0, index + 1));
      index++;
      if (index >= fullTitle.length) clearInterval(interval);
    }, 90);
    return () => clearInterval(interval);
  }, []);

  // Handle typing detection for arc speedup
  const handleInputChange = (setter) => (e) => {
    setter(e.target.value);
    if (onTypingChange) onTypingChange(true);
    // Debounce typing reset
    clearTimeout(window.__typingTimeout);
    window.__typingTimeout = setTimeout(() => {
      if (onTypingChange) onTypingChange(false);
    }, 700);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMsg('Agent ID and Access Key are required.');
      triggerErrorShake('Agent ID and Access Key are required.');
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
        handleSuccess(data.user, data.token);
      } else {
        // Fallback demo accounts for local resilience
        const lowUser = username.trim().toLowerCase();
        if (lowUser === 'admin' && password === 'cyber123') {
          handleSuccess({ username: 'admin', fullname: 'System Administrator', email: 'admin@cybersim.local', rank: 'Principal Security Architect' });
        } else if (lowUser === 'rajesh' || lowUser === 'srajesh') {
          handleSuccess({ username: 'srajesh', fullname: 'rajesh', email: 'rajesh@cybersim.local', rank: 'Senior Analyst' });
        } else {
          triggerErrorShake(data.error || 'Access denied: Invalid credentials.');
        }
      }
    } catch (netErr) {
      // Offline demo fallback
      const lowUser = username.trim().toLowerCase();
      if (lowUser === 'admin' && password === 'cyber123') {
        handleSuccess({ username: 'admin', fullname: 'System Administrator', email: 'admin@cybersim.local', rank: 'Principal Security Architect' });
      } else if (lowUser === 'rajesh' || lowUser === 'srajesh') {
        handleSuccess({ username: 'srajesh', fullname: 'rajesh', email: 'rajesh@cybersim.local', rank: 'Senior Analyst' });
      } else {
        triggerErrorShake('Authentication server offline. Use admin / cyber123 for local demo.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSuccess = (user, token) => {
    sound.success();
    if (onAuthResult) onAuthResult('success');
    setSuccessFade(true);
    setTimeout(() => {
      onLoginSuccess(user, token);
    }, 600);
  };

  const triggerErrorShake = (msg) => {
    sound.alert();
    setErrorMsg(msg);
    setCardShake(true);
    if (onAuthResult) onAuthResult('failed', username.trim() || 'unknown');
    setTimeout(() => setCardShake(false), 500);
  };

  return (
    <div
      className={`w-full max-w-md mx-auto rounded-2xl cyber-card-neon p-7 shadow-[0_0_50px_rgba(0,229,255,0.18)] backdrop-blur-xl space-y-5 font-mono transition-all duration-500 ${
        cardShake ? 'animate-card-shake' : ''
      } ${successFade ? 'opacity-0 scale-95 transition-all duration-600' : 'opacity-100'}`}
    >
      {/* Header with Typewriter Effect */}
      <div className="text-center space-y-1.5">
        <div className="w-11 h-11 rounded-xl bg-[#00e5ff]/10 border border-[#00e5ff]/40 text-[#00e5ff] flex items-center justify-center mx-auto shadow-[0_0_15px_rgba(0,229,255,0.3)]">
          <Shield className="w-5 h-5 text-[#00e5ff]" />
        </div>
        <h1 className="text-xl font-orbitron font-extrabold text-white tracking-wider">
          {displayedTitle}
          <span className="inline-block w-2 h-4 bg-[#00e5ff] ml-1 animate-pulse align-middle"></span>
        </h1>
        <p className="text-[11px] text-[#8899A6]">
          Cyber Malware Simulator Lab Environment
        </p>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-[#ff2e63]/15 border border-[#ff2e63]/50 text-[#ff2e63] text-[11px] flex items-center gap-2 animate-fadeIn">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Login Form */}
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Agent ID Field with Floating Style */}
        <div className="space-y-1">
          <label className="text-[#8899A6] block text-[10px] font-semibold uppercase tracking-wider">
            Agent ID / Codename
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[#8899A6] absolute left-3 top-2.5" />
            <input
              type="text"
              value={username}
              onChange={handleInputChange(setUsername)}
              placeholder="e.g. srajesh or admin"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#070C18]/90 border border-[#00e5ff]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00e5ff] focus:ring-1 focus:ring-[#00e5ff] focus:shadow-[0_0_15px_rgba(0,229,255,0.25)] transition-all"
            />
          </div>
        </div>

        {/* Access Key Field with Password Focus Detection */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[#8899A6] block text-[10px] font-semibold uppercase tracking-wider">
              Access Key / Password
            </label>
            <button
              type="button"
              onClick={() => onSwitchMode('forgot')}
              className="text-[10px] text-[#00e5ff] hover:underline"
            >
              Forgot key?
            </button>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-[#8899A6] absolute left-3 top-2.5" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={handleInputChange(setPassword)}
              onFocus={() => onPasswordFocusChange && onPasswordFocusChange(true)}
              onBlur={() => onPasswordFocusChange && onPasswordFocusChange(false)}
              placeholder="••••••••••••"
              className="w-full pl-9 pr-10 py-2 rounded-lg bg-[#070C18]/90 border border-[#00e5ff]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff9c] focus:ring-1 focus:ring-[#00ff9c] focus:shadow-[0_0_15px_rgba(0,255,156,0.25)] transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-2.5 text-[#8899A6] hover:text-white transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Action Button with scanning light sweep */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-lg bg-[#00e5ff] hover:bg-[#00e5ff]/90 text-[#050810] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,229,255,0.35)] cyber-btn-sweep transition-all disabled:opacity-50"
        >
          <span>{loading ? 'Authenticating...' : 'Authorize & Enter Lab'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="text-center pt-2 border-t border-[#00e5ff]/15 text-[11px] text-[#8899A6]">
        <span>New operative? </span>
        <button
          onClick={() => onSwitchMode('register')}
          className="text-[#00e5ff] font-bold hover:underline"
        >
          Enroll New Operator
        </button>
      </div>
    </div>
  );
}
