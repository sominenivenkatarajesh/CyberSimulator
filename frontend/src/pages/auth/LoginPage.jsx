import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoginView from '../../components/auth/LoginView';
import ThreatScene from '../../components/auth/ThreatScene';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [isTyping, setIsTyping] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [authStatus, setAuthStatus] = useState('idle'); // 'idle' | 'failed' | 'success'
  const [alertEvent, setAlertEvent] = useState(null);

  const handleLoginSuccess = (userData, token) => {
    login(userData, token);
    navigate('/dashboard');
  };

  const handleAuthResult = (status, username) => {
    setAuthStatus(status);
    if (status === 'failed') {
      setAlertEvent({ type: 'auth_failed', username });
      // Reset flash after 500ms
      setTimeout(() => setAuthStatus('idle'), 500);
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-[#050810] text-[#E0E6ED] flex overflow-hidden font-mono">
      {/* Mobile/Tablet Background: Dimmed ThreatScene */}
      <div className="absolute inset-0 lg:hidden opacity-35 pointer-events-none z-0">
        <ThreatScene
          isTyping={isTyping}
          isPasswordFocused={isPasswordFocused}
          authStatus={authStatus}
          alertEvent={alertEvent}
        />
      </div>

      {/* Desktop Left 55%: Live Threat Operations Scene */}
      <div className="hidden lg:flex lg:w-[55%] h-screen relative z-0">
        <ThreatScene
          isTyping={isTyping}
          isPasswordFocused={isPasswordFocused}
          authStatus={authStatus}
          alertEvent={alertEvent}
        />
      </div>

      {/* Right 45% (Desktop) / Fullscreen (Mobile/Tablet): Login Card */}
      <div className="w-full lg:w-[45%] min-h-screen flex items-center justify-center p-4 sm:p-8 relative z-10 bg-gradient-to-b from-[#050810]/30 to-[#070C18]/60 lg:bg-transparent">
        <div className="w-full max-w-md">
          <LoginView
            onLoginSuccess={handleLoginSuccess}
            onTypingChange={setIsTyping}
            onPasswordFocusChange={setIsPasswordFocused}
            onAuthResult={handleAuthResult}
            onSwitchMode={(mode) => {
              if (mode === 'register') navigate('/register');
              else if (mode === 'forgot') navigate('/forgot');
            }}
          />
        </div>
      </div>
    </div>
  );
}
