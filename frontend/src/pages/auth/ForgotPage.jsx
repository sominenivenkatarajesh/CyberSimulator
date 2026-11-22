import React from 'react';
import { useNavigate } from 'react-router-dom';
import AuthScene from '../../components/auth/AuthScene';
import ForgotCard from '../../components/auth/ForgotCard';

export default function ForgotPage() {
  const navigate = useNavigate();

  return (
    <AuthScene>
      <ForgotCard
        onSwitchMode={(mode) => {
          if (mode === 'login') navigate('/login');
        }}
      />
    </AuthScene>
  );
}
