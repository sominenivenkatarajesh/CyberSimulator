import React from 'react';
import { useNavigate } from 'react-router-dom';
import ForgotView from '../../components/auth/ForgotView';
import MatrixRain from '../../components/MatrixRain';

export default function ForgotPage() {
  const navigate = useNavigate();

  return (
    <div className="relative min-h-screen bg-[#050810] text-[#E0E6ED] flex flex-col justify-center overflow-hidden">
      <MatrixRain />
      <div className="cyber-grid-overlay absolute inset-0 z-0"></div>
      <div className="scanlines-overlay absolute inset-0 z-0"></div>
      <ForgotView
        onSwitchMode={(mode) => {
          if (mode === 'login') navigate('/login');
        }}
      />
    </div>
  );
}
