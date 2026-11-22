import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AuthScene from '../../components/auth/AuthScene';
import RegisterCard from '../../components/auth/RegisterCard';

export default function RegisterPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleRegisterSuccess = (userData, token) => {
    login(userData, token);
    navigate('/dashboard');
  };

  return (
    <AuthScene>
      <RegisterCard
        onRegisterSuccess={handleRegisterSuccess}
        onSwitchMode={(mode) => {
          if (mode === 'login') navigate('/login');
        }}
      />
    </AuthScene>
  );
}
