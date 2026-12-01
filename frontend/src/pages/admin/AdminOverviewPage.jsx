import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, TrendingDown, HelpCircle, MessageSquare, Users, Star, Terminal, BookOpen } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminAuthHeaders } from './AdminLayout';

export default function AdminOverviewPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/admin/overview', { headers: adminAuthHeaders(), credentials: 'include' })
      .then((res) => res.json())
      .then((json) => {
        if (json.success) setData(json);
        else setError(json.error || 'Failed to load overview.');
      })
      .catch(() => setError('Network error loading overview.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-xs text-[#00e5ff] py-8">Loading admin overview...</div>;
  if (error) return <div className="text-xs text-red-400 py-8">{error}</div>;

  const s = data?.stats || {};
  const feed = data?.activityFeed || [];
  const dropoffs = data?.learningInsights?.chapterDropoffs || [];
  const missed = data?.learningInsights?.mostMissedQuestion;
  const pendingTotal = s.pendingFeedbackCount ?? 0;
  const lowestSim = s.lowestRatedSimulator;

  const topCards = [
    {
      label: 'Total Users',
      value: s.totalUsers ?? 0,
      sub: `+${s.newSignupsToday ?? 0} today · +${s.newSignupsWeek ?? 0} this week`,
      accent: 'text-[#00e5ff]',
    },
    {
      label: 'Active Users',
      value: s.activeUsers ?? 0,
      sub: 'Active in last 7 days',
      accent: 'text-[#00ff9c]',
    },
    {
      label: 'Non-Active Users',
      value: s.nonActiveUsers ?? 0,
      sub: `${s.suspendedUsers ?? 0} suspended · inactive >7d`,
      accent: 'text-amber-300',
    },
    {
      label: 'Simulations Completed',
      value: s.simulationsCompletedWeek ?? 0,
      sub: `${s.simulationsCompletedToday ?? 0} today · ${s.simulationsCompletedWeek ?? 0} this week`,
      accent: 'text-purple-400',
    },
    {
      label: 'Feedback (Pending)',
      value: s.pendingFeedbackOnlyCount ?? 0,
      sub: `${s.totalFeedbackOnlyCount ?? 0} total feedback items`,
      accent: 'text-amber-400',
      to: '/admin/feedback',
    },
    {
      label: 'Contact (Pending)',
      value: s.pendingContactOnlyCount ?? 0,
      sub: `${s.totalContactOnlyCount ?? 0} total contact messages`,
      accent: 'text-[#00e5ff]',
      to: '/admin/feedback',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="rounded-xl border border-[#00e5ff]/20 bg-[#0B1221] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-white">
            Welcome, {user?.fullname || user?.username || 'Admin'} &mdash; <span className="text-purple-300">Administrator</span>
          </h2>
          <p className="text-xs text-[#8899A6] mt-0.5">
            Platform operations, user activity, inbox triage, and curriculum utilization.
          </p>
        </div>
        {pendingTotal > 0 ? (
          <Link
            to="/admin/feedback"
            className="px-4 py-2 rounded-lg bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs font-bold inline-flex items-center gap-2 hover:bg-amber-400/25"
          >
            <MessageSquare className="w-4 h-4" />
            View pending inbox ({pendingTotal})
          </Link>
        ) : (
          <Link
            to="/admin/users"
            className="px-4 py-2 rounded-lg bg-[#00e5ff]/15 border border-[#00e5ff]/40 text-[#00e5ff] text-xs font-bold inline-flex items-center gap-2 hover:bg-[#00e5ff]/25"
          >
            <Users className="w-4 h-4" />
            Manage Users
          </Link>
        )}
      </div>

      {/* Top Stat Cards (No Active Admins; Separate Feedback & Contact; Active/Non-Active Users) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {topCards.map((c) => {
          const inner = (
            <div className="rounded-xl border border-white/10 bg-[#0B1221] p-4 space-y-1 h-full hover:border-[#00e5ff]/40 transition">
              <div className="text-[11px] text-[#8899A6] uppercase tracking-wider">{c.label}</div>
              <div className={`text-2xl font-bold ${c.accent}`}>{c.value}</div>
              <div className="text-[11px] text-[#8899A6]">{c.sub}</div>
            </div>
          );
          return c.to ? <Link key={c.label} to={c.to}>{inner}</Link> : <div key={c.label}>{inner}</div>;
        })}
      </div>

      {/* Simulations & Courses Utilization + Lowest Rated Simulator */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Terminal className="w-4 h-4 text-[#00e5ff]" />
            <span>Simulations Usage</span>
          </div>
          <div className="flex gap-4">
            <div>
              <div className="text-[#8899A6]">Used</div>
              <div className="text-xl font-bold text-[#00ff9c]">{s.simulationsUsedCount ?? 0}</div>
            </div>
            <div>
              <div className="text-[#8899A6]">Not Used</div>
              <div className="text-xl font-bold text-amber-300">{s.simulationsNotUsedCount ?? 0}</div>
            </div>
          </div>
          <div className="text-[11px] text-[#8899A6] space-y-1">
            <div><strong className="text-[#00ff9c]">Used:</strong> {(s.simulationsUsedList || []).join(', ') || 'None yet'}</div>
            <div><strong className="text-amber-300">Not Used:</strong> {(s.simulationsNotUsedList || []).join(', ') || 'All used'}</div>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <BookOpen className="w-4 h-4 text-[#00ff9c]" />
            <span>Courses Usage</span>
          </div>
          <div className="flex gap-4">
            <div>
              <div className="text-[#8899A6]">Used</div>
              <div className="text-xl font-bold text-[#00ff9c]">{s.coursesUsedCount ?? 0}</div>
            </div>
            <div>
              <div className="text-[#8899A6]">Not Used</div>
              <div className="text-xl font-bold text-amber-300">{s.coursesNotUsedCount ?? 0}</div>
            </div>
          </div>
          <div className="text-[11px] text-[#8899A6] space-y-1">
            <div><strong className="text-[#00ff9c]">Used:</strong> {(s.coursesUsedList || []).join(', ') || 'None yet'}</div>
            <div><strong className="text-amber-300">Not Used:</strong> {(s.coursesNotUsedList || []).join(', ') || 'All used'}</div>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Star className="w-4 h-4 text-amber-400" />
            <span>Lowest Rated Simulator</span>
          </div>
          {lowestSim ? (
            <div className="space-y-1">
              <div className="text-sm font-bold text-white">{lowestSim.title}</div>
              <div className="text-xl font-bold text-amber-400">
                {lowestSim.ratingAvg.toFixed(2)}★{' '}
                <span className="text-xs text-[#8899A6] font-normal">({lowestSim.ratingCount} {lowestSim.ratingCount === 1 ? 'rating' : 'ratings'})</span>
              </div>
              <Link to="/admin/ratings" className="text-[#00e5ff] hover:underline inline-block pt-1">
                Inspect ratings &rarr;
              </Link>
            </div>
          ) : (
            <div className="text-[#8899A6]">No simulator ratings submitted yet.</div>
          )}
        </div>
      </div>

      {/* Activity Feed & Learning Insights */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Activity className="w-4 h-4 text-[#00e5ff]" />
            <span>Last 24 Hours Activity</span>
          </div>
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {feed.map((item, idx) => (
              <div key={idx} className="rounded-lg border border-white/5 bg-[#050810] p-3 flex items-start justify-between gap-3 text-xs">
                <div>
                  <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] uppercase mr-2 ${item.type === 'signup' ? 'bg-[#00ff9c]/15 text-[#00ff9c]' :
                      item.type === 'session' ? 'bg-[#00e5ff]/15 text-[#00e5ff]' :
                        'bg-amber-400/15 text-amber-300'
                    }`}>
                    {item.type}
                  </span>
                  <span className="text-white font-semibold">{item.title}</span>
                  {item.subtitle && <div className="text-[#8899A6] mt-0.5">{item.subtitle}</div>}
                </div>
                <span className="text-[11px] text-[#8899A6] shrink-0">
                  {(item.timestamp || '').slice(11, 16)} UTC
                </span>
              </div>
            ))}
            {feed.length === 0 && (
              <div className="text-xs text-[#8899A6] py-6 text-center">No activity recorded in the last 24 hours.</div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-5">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <TrendingDown className="w-4 h-4 text-amber-400" />
            <span>Learning Insights</span>
          </div>

          <div className="space-y-2.5">
            <div className="text-xs text-[#8899A6] uppercase tracking-wider">Chapter Drop-off Rates (Worst First)</div>
            {dropoffs.length > 0 ? dropoffs.map((ch) => (
              <div key={ch.chapterId} className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-white truncate pr-2">{ch.chapterTitle}</span>
                  <span className="text-amber-400 font-semibold shrink-0">{ch.dropOffRate}% ({ch.completed}/{ch.started})</span>
                </div>
                <div className="h-2 rounded-full bg-[#050810] overflow-hidden border border-white/5">
                  <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, ch.dropOffRate)}%` }} />
                </div>
              </div>
            )) : (
              <div className="text-xs text-[#8899A6]">No chapter progress recorded yet.</div>
            )}
          </div>

          <div className="rounded-lg border border-red-500/25 bg-[#050810] p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-red-400 uppercase">
              <HelpCircle className="w-4 h-4" />
              <span>Most Missed Quiz Question</span>
            </div>
            {missed ? (
              <>
                <p className="text-xs text-white">{missed.questionText}</p>
                <p className="text-[11px] text-[#8899A6]">
                  Correct rate: <span className="text-red-400 font-bold">{missed.correctRate}%</span> ({missed.totalAttempts} attempts)
                </p>
              </>
            ) : (
              <p className="text-xs text-[#8899A6]">No quiz exercise submissions recorded yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
