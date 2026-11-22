import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import RegisterView from '../../components/auth/RegisterView';
import ThreatScene from '../../components/auth/ThreatScene';

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleRegisterSuccess = (userData, token) => {
    login(userData, token);
    navigate('/dashboard');
  };

  return (
    <div className="relative min-h-screen w-full bg-[#050810] text-[#E0E6ED] flex overflow-hidden font-mono">
      {/* Mobile/Tablet Background */}
      <div className="absolute inset-0 lg:hidden opacity-35 pointer-events-none z-0">
        <ThreatScene />
      </div>

      {/* Desktop Left 55%: Live Threat Operations Scene */}
      <div className="hidden lg:flex lg:w-[55%] h-screen relative z-0">
        <ThreatScene />
      </div>

      {/* Right 45% (Desktop) / Fullscreen (Mobile/Tablet): Register Card */}
      <div className="w-full lg:w-[45%] min-h-screen flex items-center justify-center p-4 sm:p-8 relative z-10 bg-gradient-to-b from-[#050810]/30 to-[#070C18]/60 lg:bg-transparent">
        <div className="w-full max-w-md">
          <RegisterView
            onRegisterSuccess={handleRegisterSuccess}
            onSwitchMode={(mode) => {
              if (mode === 'login') navigate('/login');
            }}
          />
        </div>
      </div>
    </div>
  );
}
