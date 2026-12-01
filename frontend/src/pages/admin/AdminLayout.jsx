import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { ShieldCheck, LayoutDashboard, Users, MessageSquare, Star, History, BookOpen, Receipt } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function adminAuthHeaders(isJson = false) {
  const token = sessionStorage.getItem('cyber_token');
  const h = {};
  if (token) h['Authorization'] = `Bearer ${token}`;
  if (isJson) h['Content-Type'] = 'application/json';
  return h;
}

export default function AdminLayout() {
  const { user } = useAuth();
  const navLinks = [
    { to: '/admin', end: true, label: 'Overview', icon: LayoutDashboard },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/feedback', label: 'Feedback Inbox', icon: MessageSquare },
    { to: '/admin/ratings', label: 'Ratings', icon: Star },
    { to: '/admin/audit-log', label: 'Audit Log', icon: History },
    { to: '/admin/content', label: 'Content Summary', icon: BookOpen },
    { to: '/admin/payments', label: 'Payments', icon: Receipt },
  ];

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-purple-500/30 bg-[#0B1221] p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-purple-500/15 border border-purple-400/40 flex items-center justify-center text-purple-400">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-wide">ADMINISTRATION CONSOLE</h1>
            <p className="text-xs text-[#8899A6]">
              Operator @{user?.username} &middot; Server-verified role: <span className="text-purple-300 font-semibold">{user?.role}</span>
            </p>
          </div>
        </div>
      </div>

      <nav className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {navLinks.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `px-3.5 py-2 rounded-lg text-xs flex items-center gap-2 border transition ${
                  isActive
                    ? 'bg-purple-500/20 border-purple-400/50 text-white'
                    : 'bg-[#0B1221] border-white/10 text-[#8899A6] hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <Outlet />
    </div>
  );
}
