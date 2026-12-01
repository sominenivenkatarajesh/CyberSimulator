import React from 'react';
import { 
  LayoutDashboard, 
  Terminal, 
  HelpCircle, 
  GraduationCap, 
  BarChart3, 
  Settings, 
  User, 
  LogOut,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react';
import { sound } from '../utils/sound';

export default function Sidebar({ currentView, onNavigate, onLogout, user }) {
  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'simulations', label: 'Simulations', icon: Terminal, badge: '6 LABS', badgeColor: 'text-[#00F0FF] bg-[#00F0FF]/10 border-[#00F0FF]/30' },
    { id: 'detection-lab', label: 'Detection Lab', icon: HelpCircle, badge: 'QUIZ', badgeColor: 'text-amber-400 bg-amber-400/10 border-amber-400/30' },
    { id: 'courses', label: 'Learning Path', icon: GraduationCap },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'profile', label: 'Profile', icon: User, badge: 'ID', badgeColor: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30' },
    ...(user?.role === 'admin'
      ? [{ id: 'admin', label: 'Admin', icon: ShieldCheck, badge: 'ADMIN', badgeColor: 'text-purple-400 bg-purple-400/10 border-purple-400/30' }]
      : []),
  ];

  return (
    <aside className="w-64 border-r border-[#00F0FF]/15 bg-[#070C18]/90 backdrop-blur-md flex flex-col justify-between shrink-0 h-screen sticky top-0 z-30 select-none">
      {/* Brand Header */}
      <div>
        <div className="h-16 px-6 flex items-center gap-3 border-b border-[#00F0FF]/15">
          <div className="w-8 h-8 rounded bg-[#00F0FF]/10 border border-[#00F0FF]/40 flex items-center justify-center text-[#00F0FF] shadow-[0_0_12px_rgba(0,240,255,0.3)]">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xs font-orbitron font-extrabold tracking-wider text-white leading-tight">
              CYBER MALWARE
            </h1>
            <p className="text-[10px] font-mono text-[#00F0FF] tracking-widest leading-tight">
              SIMULATOR LAB
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { sound.click(); onNavigate(item.id); }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs font-mono transition-all duration-150 ${
                  isActive
                    ? 'bg-[#00F0FF]/15 text-[#00F0FF] border border-[#00F0FF]/40 shadow-[0_0_12px_rgba(0,240,255,0.2)] font-semibold'
                    : 'text-[#8899A6] hover:text-white hover:bg-[#0A121E]/60 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#00F0FF]' : 'text-[#8899A6]'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono font-bold ${item.badgeColor}`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer Area: Safety Badge & Logout */}
      <div className="p-4 border-t border-[#00F0FF]/15 space-y-3">
        {/* Universal Safety Rule Badge */}
        <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-[11px] font-mono text-emerald-400">
          <div className="flex items-center gap-1.5 font-bold mb-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>SANDBOX: SECURE</span>
          </div>
          <p className="text-[10px] text-emerald-400/80 leading-snug">
            Nothing here affects your computer. All simulations run inside closed browser memory.
          </p>
        </div>

        {/* Logout Button */}
        <button
          onClick={onLogout}
          id="btn-sidebar-logout"
          className="w-full py-2.5 px-4 rounded-lg border border-red-500/30 bg-red-950/30 hover:bg-red-900/40 text-red-400 hover:text-red-300 font-mono text-xs font-bold tracking-wider flex items-center justify-center gap-2 transition-all shadow-[0_0_10px_rgba(255,49,88,0.15)]"
        >
          <LogOut className="w-4 h-4" />
          <span>[→ LOGOUT]</span>
        </button>
      </div>
    </aside>
  );
}
