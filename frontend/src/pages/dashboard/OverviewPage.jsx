import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import OverviewView from '../../components/views/OverviewView';

export default function OverviewPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <OverviewView
      user={user}
      onUnauthorized={() => {
        logout();
        navigate('/login', { replace: true });
      }}
      onNavigate={(viewId) => {
        if (viewId === 'courses') navigate('/courses');
        else if (viewId === 'simulations') navigate('/simulators');
        else if (viewId === 'profile') navigate('/profile');
        else if (viewId.startsWith('/')) navigate(viewId);
        else navigate(`/${viewId}`);
      }}
    />
  );
}
