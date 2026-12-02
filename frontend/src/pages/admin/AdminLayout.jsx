import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, Users, MessageSquare, Star, History, BookOpen, Receipt } from 'lucide-react';

export function adminAuthHeaders(isJson = false) {
  const token = sessionStorage.getItem('cyber_token');
  const h = {};
  if (token) h['Authorization'] = `Bearer ${token}`;
  if (isJson) h['Content-Type'] = 'application/json';
  return h;
}

export default function AdminLayout() {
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
      <nav className="flex flex-nowrap items-center gap-2 overflow-x-auto border-b border-white/10 pb-3">
        {navLinks.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 border whitespace-nowrap shrink-0 transition ${
                  isActive
                    ? 'bg-purple-500/20 border-purple-400/50 text-white'
                    : 'bg-[#0B1221] border-white/10 text-[#8899A6] hover:text-white'
                }`
              }
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <Outlet />
    </div>
  );
}
