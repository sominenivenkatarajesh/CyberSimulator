import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Terminal,
  Receipt,
  Megaphone,
  MessageSquare,
  Star,
  History,
  TrendingUp,
  BookOpen,
} from 'lucide-react';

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
    { to: '/admin/courses', label: 'Courses', icon: GraduationCap },
    { to: '/admin/simulators', label: 'Simulations', icon: Terminal },
    { to: '/admin/payments', label: 'Payments', icon: Receipt },
    { to: '/admin/posters', label: 'Posters', icon: Megaphone },
    { to: '/admin/feedback', label: 'Feedback', icon: MessageSquare },
    { to: '/admin/ratings', label: 'Ratings', icon: Star },
    { to: '/admin/audit-log', label: 'Audit Logs', icon: History },
    { to: '/admin/learning', label: 'Analytics', icon: TrendingUp },
    { to: '/admin/content', label: 'Content & Pricing', icon: BookOpen },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <nav aria-label="Admin Section Navigation" className="flex flex-nowrap items-center gap-1.5 overflow-x-auto border-b border-white/[0.08] pb-3">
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
                    ? 'bg-[#00e5ff]/10 border-[#00e5ff]/35 text-[#00e5ff] font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                    : 'bg-[#0B1221]/70 border-white/[0.07] text-[#94A3B8] hover:text-white hover:border-white/20 hover:bg-white/[0.04]'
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
