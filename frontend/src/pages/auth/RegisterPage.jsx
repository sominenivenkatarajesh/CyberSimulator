import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import RegisterView from '../../components/auth/RegisterView';
import MatrixRain from '../../components/MatrixRain';

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleRegisterSuccess = (userData, token) => {
    login(userData, token);
    navigate('/dashboard');
  };

  return (
    <div className="relative min-h-screen bg-[#050810] text-[#E0E6ED] flex flex-col justify-center overflow-hidden">
      <MatrixRain />
      <div className="cyber-grid-overlay absolute inset-0 z-0"></div>
      <div className="scanlines-overlay absolute inset-0 z-0"></div>
      <RegisterView
        onRegisterSuccess={handleRegisterSuccess}
        onSwitchMode={(mode) => {
          if (mode === 'login') navigate('/login');
        }}
      />
    </div>
  );
}
