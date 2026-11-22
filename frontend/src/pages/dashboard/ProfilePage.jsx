import React from 'react';
import { useAuth } from '../../context/AuthContext';
import ProfileView from '../../components/views/ProfileView';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();

  return <ProfileView user={user} onUpdateUser={updateUser} />;
}
