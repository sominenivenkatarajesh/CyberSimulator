import React from 'react';
import { useAuth } from '../../context/AuthContext';
import LeaderboardView from '../../components/views/LeaderboardView';

export default function LeaderboardPage() {
  const { user } = useAuth();
  return <LeaderboardView user={user} />;
}
