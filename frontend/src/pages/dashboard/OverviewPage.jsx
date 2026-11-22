import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import OverviewView from '../../components/views/OverviewView';

export default function OverviewPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <OverviewView
      user={user}
      onNavigate={(viewId) => {
        if (viewId === 'courses') navigate('/courses');
        else if (viewId === 'simulations') navigate('/simulators');
        else if (viewId === 'profile') navigate('/profile');
        else navigate(`/${viewId}`);
      }}
    />
  );
}
