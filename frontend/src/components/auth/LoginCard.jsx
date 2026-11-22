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

  // 3D Tilt calculation (max 6 degrees)
  const tiltX = -mousePos.y * 6;
  const tiltY = mousePos.x * 6;

  // Typing speedup debounce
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
        // Fallback demo user check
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
      // Offline fallback
      const idLower = identifier.trim().toLowerCase();
      if (idLower === 'admin' && password === 'cyber123') {
        handleSuccess({ username: 'admin', fullname: 'System Administrator', email: 'admin@cybersim.local', rank: 'Principal Security Architect' }, 'demo_token_admin');
      } else if (idLower === 'rajesh' || idLower === 'srajesh') {
        handleSuccess({ username: 'srajesh', fullname: 'rajesh', email: 'rajesh@cybersim.local', rank: 'Senior Analyst' }, 'demo_token_rajesh');
      } else {
        triggerError('Authentication server unreachable. Use demo account.');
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
    }, 900);
  };

  const triggerError = (msg) => {
    sound.alert();
    setErrorMsg(msg);
    setCardShake(true);
    if (onAuthResult) onAuthResult('failed', identifier.trim() || 'intruder');
    setTimeout(() => setCardShake(false), 500);
  };

  // Staggered field animation variants
  const containerVariants = {
    hidden: { opacity: 0, scale: 0.94 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: {
        duration: 0.6,
        ease: 'easeOut',
        staggerChildren: 0.08
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 14 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4 } }
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      style={{
        transform: `perspective(900px) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`,
        transition: 'transform 0.15s ease-out'
      }}
      className={`relative w-full max-w-[420px] cyber-card-green-neon rounded-2xl p-7 sm:p-8 backdrop-blur-xl space-y-5 font-mono select-none ${
        cardShake ? 'animate-card-shake' : ''
      }`}
    >
      {/* Corner Cyber Brackets */}
      <span className="absolute top-2 left-2 text-[#00ff41]/50 text-xs font-mono select-none">┌</span>
      <span className="absolute top-2 right-2 text-[#00ff41]/50 text-xs font-mono select-none">┐</span>
      <span className="absolute bottom-2 left-2 text-[#00ff41]/50 text-xs font-mono select-none">└</span>
      <span className="absolute bottom-2 right-2 text-[#00ff41]/50 text-xs font-mono select-none">┘</span>

      {/* Top Shield and Lock Icon with Looping Glow Pulse */}
      <motion.div variants={itemVariants} className="text-center space-y-2">
        <div className="relative w-12 h-12 rounded-xl bg-[#00ff41]/10 border border-[#00ff41]/40 flex items-center justify-center mx-auto shadow-[0_0_20px_rgba(0,255,65,0.35)]">
          <Shield className="w-6 h-6 text-[#00ff41] animate-pulse" />
          <Lock className="w-3.5 h-3.5 text-white absolute" />
        </div>

        {/* Heading: "Welcome Back" (Back in Green) */}
        <h1 className="text-2xl font-orbitron font-extrabold text-white tracking-wider">
          Welcome <span className="text-[#00ff41]">Back</span>
        </h1>
        <p className="text-[11px] text-[#8899A6] leading-relaxed">
          Authenticate to access your cybersecurity training environment
        </p>
      </motion.div>

      {/* Error Alert */}
      {errorMsg && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-2.5 rounded-lg bg-[#ff2e63]/15 border border-[#ff2e63]/50 text-[#ff2e63] text-xs flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </motion.div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Identifier Field */}
        <motion.div variants={itemVariants} className="space-y-1">
          <label className="text-[#8899A6] block text-[10px] font-semibold uppercase tracking-wider">
            Agent ID or Email
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[#8899A6] absolute left-3 top-2.5" />
            <input
              type="text"
              value={identifier}
              onChange={handleInputChange(setIdentifier)}
              placeholder="e.g. srajesh or agent@defense.io"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#030806]/90 border border-[#00ff41]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff41] focus:ring-1 focus:ring-[#00ff41] focus:shadow-[0_0_15px_rgba(0,255,65,0.35)] transition-all"
            />
          </div>
        </motion.div>

        {/* Password Field */}
        <motion.div variants={itemVariants} className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[#8899A6] block text-[10px] font-semibold uppercase tracking-wider">
              Password
            </label>
            <button
              type="button"
              onClick={() => onSwitchMode('forgot')}
              className="text-[10px] text-[#00ff41] hover:underline"
            >
              Forgot password?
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
              className="w-full pl-9 pr-10 py-2 rounded-lg bg-[#030806]/90 border border-[#00ff41]/25 text-white placeholder:text-[#8899A6]/40 focus:outline-none focus:border-[#00ff41] focus:ring-1 focus:ring-[#00ff41] focus:shadow-[0_0_15px_rgba(0,255,65,0.35)] transition-all"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-2.5 text-[#8899A6] hover:text-[#00ff41] transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </motion.div>

        {/* Remember Me */}
        <motion.div variants={itemVariants} className="flex items-center justify-between pt-0.5">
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
        </motion.div>

        {/* Primary Submit Button with scanning light sweep */}
        <motion.div variants={itemVariants}>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#00ff41] hover:bg-[#22ff6a] active:scale-[0.98] text-[#030806] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(0,255,65,0.4)] cyber-btn-sweep transition-all disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Authenticating...</span>
              </>
            ) : (
              <>
                <span>Sign In to Simulator</span>
                <div className="w-5 h-5 rounded-full bg-[#030806] flex items-center justify-center text-[#00ff41]">
                  <ArrowRight className="w-3 h-3" />
                </div>
              </>
            )}
          </button>
        </motion.div>
      </form>

      {/* Create Account Link */}
      <motion.div variants={itemVariants} className="text-center pt-2 border-t border-[#00ff41]/15 text-xs text-[#8899A6]">
        <span>New here? </span>
        <button
          onClick={() => onSwitchMode('register')}
          className="text-[#00ff41] font-bold hover:underline"
        >
          Create an account
        </button>
      </motion.div>
    </motion.div>
  );
}
