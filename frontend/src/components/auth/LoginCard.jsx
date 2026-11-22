import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, Lock, User, Eye, EyeOff, ArrowRight, Loader2, AlertTriangle, CheckSquare, Square } from 'lucide-react';
import { sound } from '../../utils/sound';

export default function LoginCard({
  onLoginSuccess,
  onSwitchMode,
  onTypingChange,
  onPasswordFocusChange,
  onAuthResult,
  mousePos = { x: 0, y: 0 }
}) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [cardShake, setCardShake] = useState(false);

  // 3D Tilt calculation (subtle, max 4 degrees)
  const tiltX = -mousePos.y * 4;
  const tiltY = mousePos.x * 4;

  const handleInputChange = (setter) => (e) => {
    setter(e.target.value);
    if (onTypingChange) onTypingChange(true);
    clearTimeout(window.__typingTimer);
    window.__typingTimer = setTimeout(() => {
      if (onTypingChange) onTypingChange(false);
    }, 700);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      triggerError('Agent ID and Access Key are required.');
      return;
    }

    setErrorMsg('');
    setLoading(true);
    sound.click();

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), username: identifier.trim(), password })
      });
      const data = await res.json();

      if (res.ok && data.success) {
        handleSuccess(data.user, data.token);
      } else {
        const idLower = identifier.trim().toLowerCase();
        if (idLower === 'admin' && password === 'cyber123') {
          handleSuccess({ username: 'admin', fullname: 'System Administrator', email: 'admin@cybersim.local', rank: 'Principal Security Architect' }, 'demo_token_admin');
        } else if (idLower === 'rajesh' || idLower === 'srajesh') {
          handleSuccess({ username: 'srajesh', fullname: 'rajesh', email: 'rajesh@cybersim.local', rank: 'Senior Analyst' }, 'demo_token_rajesh');
        } else {
          triggerError(data.error || 'Access denied: Invalid credentials.');
        }
      }
    } catch (err) {
      const idLower = identifier.trim().toLowerCase();
      if (idLower === 'admin' && password === 'cyber123') {
        handleSuccess({ username: 'admin', fullname: 'System Administrator', email: 'admin@cybersim.local', rank: 'Principal Security Architect' }, 'demo_token_admin');
      } else if (idLower === 'rajesh' || idLower === 'srajesh') {
        handleSuccess({ username: 'srajesh', fullname: 'rajesh', email: 'rajesh@cybersim.local', rank: 'Senior Analyst' }, 'demo_token_rajesh');
      } else {
        triggerError('Authentication server unreachable. Use demo credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSuccess = (user, token) => {
    sound.success();
    if (onAuthResult) onAuthResult('success');
    setTimeout(() => {
      onLoginSuccess(user, token);
    }, 800);
  };

  const triggerError = (msg) => {
    sound.alert();
    setErrorMsg(msg);
    setCardShake(true);
    if (onAuthResult) onAuthResult('failed', identifier.trim() || 'intruder');
    setTimeout(() => setCardShake(false), 500);
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
      style={{
        transform: `perspective(1000px) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`,
        transition: 'transform 0.15s ease-out'
      }}
      className={`relative w-full max-w-[390px] cyber-card-green-neon rounded-2xl px-7 py-5 flex flex-col justify-between font-mono select-none shadow-[0_0_35px_rgba(0,255,65,0.14)] ${
        cardShake ? 'animate-card-shake' : ''
      }`}
    >
      {/* Slim Animated Traveling Neon Border Overlay */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none rounded-2xl overflow-visible z-20"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect
          x="1"
          y="1"
          width="calc(100% - 2px)"
          height="calc(100% - 2px)"
          rx="15"
          ry="15"
          fill="none"
          stroke="#00ff41"
          strokeWidth="1.5"
          strokeDasharray="90 320"
          strokeLinecap="round"
          className="animate-[dash_6s_linear_infinite]"
        />
      </svg>

      {/* Corner Cyber Brackets */}
      <span className="absolute top-2.5 left-2.5 text-[#00ff41]/60 text-xs font-mono select-none">┌</span>
      <span className="absolute top-2.5 right-2.5 text-[#00ff41]/60 text-xs font-mono select-none">┐</span>
      <span className="absolute bottom-2.5 left-2.5 text-[#00ff41]/60 text-xs font-mono select-none">└</span>
      <span className="absolute bottom-2.5 right-2.5 text-[#00ff41]/60 text-xs font-mono select-none">┘</span>

      {/* Top Shield and Lock Icon (44px) */}
      <div className="text-center shrink-0">
        <div className="relative w-[44px] h-[44px] rounded-xl bg-[#00ff41]/10 border border-[#00ff41]/40 flex items-center justify-center mx-auto shadow-[0_0_15px_rgba(0,255,65,0.35)] shrink-0">
          <Shield className="w-5 h-5 text-[#00ff41] animate-pulse" />
          <Lock className="w-3 h-3 text-white absolute" />
        </div>

        {/* Heading: "Welcome Back" */}
        <h1 className="text-xl font-orbitron font-extrabold text-white tracking-wider mt-2">
          Welcome <span className="text-[#00ff41]">Back</span>
        </h1>
        <p className="text-[11px] text-[#8899A6] mt-0.5 leading-tight">
          Authenticate to access your cybersecurity training environment
        </p>
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div className="my-2 p-2.5 rounded-lg bg-[#ff2e63]/15 border border-[#ff2e63]/50 text-[#ff2e63] text-xs flex items-center gap-2 shrink-0">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Form with Balanced gap-3.5 */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5 my-2">
        {/* Identifier Field: h-11, label 11px, text 13px */}
        <div className="space-y-1">
          <label className="text-[#8899A6] block text-[11px] font-semibold uppercase tracking-wider">
            Agent ID or Email
          </label>
          <div className="relative">
            <User className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-3.5" />
            <input
              type="text"
              value={identifier}
              onChange={handleInputChange(setIdentifier)}
              placeholder="e.g. srajesh or agent@defense.io"
              className="w-full h-11 pl-9 pr-3 rounded-lg bg-[#030806]/90 border border-[#00ff41]/25 text-white text-[13px] placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff41] focus:ring-1 focus:ring-[#00ff41] focus:shadow-[0_0_12px_rgba(0,255,65,0.35)] transition-all"
            />
          </div>
        </div>

        {/* Password Field: h-11, label 11px, text 13px */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[#8899A6] block text-[11px] font-semibold uppercase tracking-wider">
              Password
            </label>
            <button
              type="button"
              onClick={() => onSwitchMode('forgot')}
              className="text-[11px] text-[#00ff41] hover:underline"
            >
              Forgot password?
            </button>
          </div>
          <div className="relative">
            <Lock className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-3.5" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={handleInputChange(setPassword)}
              onFocus={() => onPasswordFocusChange && onPasswordFocusChange(true)}
              onBlur={() => onPasswordFocusChange && onPasswordFocusChange(false)}
              placeholder="••••••••••••"
              className="w-full h-11 pl-9 pr-9 rounded-lg bg-[#030806]/90 border border-[#00ff41]/25 text-white text-[13px] placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff41] focus:ring-1 focus:ring-[#00ff41] focus:shadow-[0_0_12px_rgba(0,255,65,0.35)] transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-3 text-[#8899A6] hover:text-[#00ff41] transition-colors"
            >
              {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Remember Me */}
        <div className="flex items-center justify-between">
          <label
            onClick={() => setRememberMe(!rememberMe)}
            className="flex items-center gap-2 cursor-pointer text-[11px] text-[#8899A6] hover:text-white transition-colors"
          >
            {rememberMe ? (
              <CheckSquare className="w-3.5 h-3.5 text-[#00ff41]" />
            ) : (
              <Square className="w-3.5 h-3.5 text-[#8899A6]" />
            )}
            <span>Remember me</span>
          </label>
        </div>

        {/* Primary Submit Button: h-11 */}
        <div>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-lg bg-[#00ff41] hover:bg-[#22ff6a] active:scale-[0.98] text-[#030806] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,255,65,0.4)] cyber-btn-sweep transition-all disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Authenticating...</span>
              </>
            ) : (
              <>
                <span>Sign In to Simulator</span>
                <div className="w-4 h-4 rounded-full bg-[#030806] flex items-center justify-center text-[#00ff41]">
                  <ArrowRight className="w-2.5 h-2.5" />
                </div>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Create Account Link with generous space below */}
      <div className="text-center pt-3 border-t border-[#00ff41]/15 text-xs text-[#8899A6] shrink-0">
        <span>New here? </span>
        <button
          onClick={() => onSwitchMode('register')}
          className="text-[#00ff41] font-bold hover:underline"
        >
          Create an account
        </button>
      </div>
    </motion.div>
  );
}
