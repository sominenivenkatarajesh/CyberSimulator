import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ProfileView from '../../components/views/ProfileView';

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const handleAccountDeleted = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <ProfileView
      user={user}
      onUpdateUser={updateUser}
      onAccountDeleted={handleAccountDeleted}
    />
  );
}
