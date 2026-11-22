import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AuthScene from '../../components/auth/AuthScene';
import LoginCard from '../../components/auth/LoginCard';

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
      setTimeout(() => setAuthStatus('idle'), 500);
    }
  };

  return (
    <AuthScene
      isTyping={isTyping}
      isPasswordFocused={isPasswordFocused}
      authStatus={authStatus}
      alertEvent={alertEvent}
    >
      <LoginCard
        onLoginSuccess={handleLoginSuccess}
        onTypingChange={setIsTyping}
        onPasswordFocusChange={setIsPasswordFocused}
        onAuthResult={handleAuthResult}
        onSwitchMode={(mode) => {
          if (mode === 'register') navigate('/register');
          else if (mode === 'forgot') navigate('/forgot');
        }}
      />
    </AuthScene>
  );
}
