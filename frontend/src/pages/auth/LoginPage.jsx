import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoginView from '../../components/auth/LoginView';
import MatrixRain from '../../components/MatrixRain';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLoginSuccess = (userData, token) => {
    login(userData, token);
    navigate('/dashboard');
  };

  return (
    <div className="relative min-h-screen bg-[#050810] text-[#E0E6ED] flex flex-col justify-center overflow-hidden">
      <MatrixRain />
      <div className="cyber-grid-overlay absolute inset-0 z-0"></div>
      <div className="scanlines-overlay absolute inset-0 z-0"></div>
      <LoginView
        onLoginSuccess={handleLoginSuccess}
        onSwitchMode={(mode) => {
          if (mode === 'register') navigate('/register');
          else if (mode === 'forgot') navigate('/forgot');
        }}
      />
    </div>
  );
}
