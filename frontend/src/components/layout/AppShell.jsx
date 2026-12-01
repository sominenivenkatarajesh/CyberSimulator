import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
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
  ShieldCheck,
  Menu,
  X,
  Volume2,
  VolumeX,
  Bell,
  Mail,
  Users,
  MessageSquare,
  Star,
  History,
  BookOpen,
  Receipt
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import SandboxBadge from '../../shared/SandboxBadge';
import { sound } from '../../utils/sound';

export default function AppShell() {
  const { user, logout } = useAuth();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [soundActive, setSoundActive] = useState(sound.isEnabled());
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const toggleSound = () => {
    const next = !soundActive;
    sound.setEnabled(next);
    setSoundActive(next);
    if (next) sound.click();
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isAdmin = user?.role === 'admin';

  const learnerNavItems = [
    { path: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { path: '/simulators', label: 'Simulations', icon: Terminal, badge: '6 LABS', badgeColor: 'text-[#00e5ff] bg-[#00e5ff]/10 border-[#00e5ff]/30' },
    { path: '/detection-lab', label: 'Detection Lab', icon: HelpCircle, badge: 'QUIZ', badgeColor: 'text-amber-400 bg-amber-400/10 border-amber-400/30' },
    { path: '/courses', label: 'Learning Path', icon: GraduationCap },
    { path: '/payments', label: 'Payments', icon: Receipt },
    { path: '/leaderboard', label: 'Reports', icon: BarChart3 },
    { path: '/contact', label: 'Contact Us', icon: Mail },
    { path: '/settings', label: 'Settings', icon: Settings },
    { path: '/profile', label: 'Profile', icon: User, badge: 'ID', badgeColor: 'text-[#00ff9c] bg-[#00ff9c]/10 border-[#00ff9c]/30' },
  ];

  const adminPrimaryNavItems = [
    { path: '/admin', end: true, label: 'Overview', icon: ShieldCheck, badge: 'ADMIN', badgeColor: 'text-purple-400 bg-purple-400/10 border-purple-400/30' },
    { path: '/admin/users', label: 'Users', icon: Users },
    { path: '/admin/feedback', label: 'Feedback & Contact', icon: MessageSquare },
    { path: '/admin/ratings', label: 'Ratings', icon: Star },
    { path: '/admin/audit-log', label: 'Audit Log', icon: History },
    { path: '/admin/content', label: 'Content Summary', icon: BookOpen },
    { path: '/admin/payments', label: 'Payments', icon: Receipt },
    { path: '/profile', label: 'Profile', icon: User },
    { path: '/settings', label: 'Settings', icon: Settings },
  ];

  const adminSecondaryLearnerItems = [
    { path: '/simulators', label: 'Simulations', icon: Terminal },
    { path: '/detection-lab', label: 'Detection Lab', icon: HelpCircle },
    { path: '/courses', label: 'Learning Path', icon: GraduationCap },
    { path: '/payments', label: 'Payments', icon: Receipt },
    { path: '/leaderboard', label: 'Reports', icon: BarChart3 },
    { path: '/contact', label: 'Contact Us', icon: Mail },
  ];

  const navItems = isAdmin ? adminPrimaryNavItems : learnerNavItems;

  const displayName = user?.fullname || user?.username || 'Operator';
  const displayHandle = user?.username ? `@${user.username}` : '@operator';
  const initials = (user?.username ? user.username.slice(0, 2) : 'OP').toUpperCase();

  const getPageTitle = () => {
    const pathname = location.pathname;
    if (pathname.includes('/courses')) return 'LEARNING CURRICULUM';
    if (pathname.includes('/simulators')) return 'ATTACK SIMULATORS';
    if (pathname.includes('/detection-lab')) return 'DETECTION LAB';
    if (pathname.includes('/profile')) return 'OPERATOR PROFILE';
    if (pathname.includes('/leaderboard')) return 'GLOBAL RANKINGS';
    if (pathname.includes('/settings')) return 'SYSTEM PREFERENCES';
    if (pathname.includes('/admin')) return 'ADMIN CONSOLE';
    return 'MISSION COMMAND';
  };

  return (
    <div className="min-h-screen bg-[#050810] text-[#E0E6ED] flex selection:bg-[#00e5ff] selection:text-[#050810] font-mono">
      {/* ==================================================================== */}
      {/* 1. FIXED DESKTOP SIDEBAR (NEVER OVERLAPS CONTENT: ML-64 ON CONTAINER) */}
      {/* ==================================================================== */}
      <aside 
        aria-label="Main Navigation"
        className="w-64 fixed top-0 bottom-0 left-0 bg-[#070C18] border-r border-[#00e5ff]/20 z-30 hidden md:flex flex-col justify-between select-none shadow-[2px_0_20px_rgba(0,0,0,0.6)]"
      >
        <div className="flex-1 overflow-y-auto">
          {/* Brand Header */}
          <button
            type="button"
            onClick={() => { sound.click(); navigate(isAdmin ? '/admin' : '/dashboard'); }}
            className="w-full h-16 px-6 flex items-center gap-3 border-b border-[#00e5ff]/15 text-left hover:bg-white/[0.02] transition"
          >
            <div className="w-8 h-8 rounded bg-[#00e5ff]/10 border border-[#00e5ff]/40 flex items-center justify-center text-[#00e5ff] shadow-[0_0_12px_rgba(0,229,255,0.3)] shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xs font-orbitron font-extrabold tracking-wider text-white leading-tight">
                CYBER MALWARE
              </h1>
              <p className="text-[10px] font-mono text-[#00e5ff] tracking-widest leading-tight">
                SIMULATOR LAB
              </p>
            </div>
          </button>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  onClick={() => sound.click()}
                  className={({ isActive }) =>
                    `w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs transition-all duration-150 ${
                      isActive
                        ? 'bg-[#00e5ff]/15 text-[#00e5ff] border border-[#00e5ff]/40 shadow-[0_0_12px_rgba(0,229,255,0.2)] font-semibold'
                        : 'text-[#8899A6] hover:text-white hover:bg-[#0A121E]/60 border border-transparent'
                    }`
                  }
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono font-bold ${item.badgeColor}`}>
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}

            {isAdmin && (
              <>
                <div className="pt-3 pb-1 px-2 flex items-center gap-2">
                  <div className="h-px flex-1 bg-white/10" />
                  <span className="text-[9px] uppercase tracking-wider text-[#8899A6]">Learner View (Testing)</span>
                  <div className="h-px flex-1 bg-white/10" />
                </div>
                {adminSecondaryLearnerItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={() => sound.click()}
                      className={({ isActive }) =>
                        `w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs transition-all duration-150 ${
                          isActive
                            ? 'bg-[#00e5ff]/15 text-[#00e5ff] border border-[#00e5ff]/40 font-semibold'
                            : 'text-[#8899A6]/80 hover:text-white hover:bg-[#0A121E]/60 border border-transparent'
                        }`
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </>
            )}
          </nav>
        </div>

        {/* Footer: Prominent Safety Rule Badge & Logout */}
        <div className="p-4 border-t border-[#00e5ff]/15 space-y-3">
          <div className="p-2.5 rounded-lg bg-[#00ff9c]/10 border border-[#00ff9c]/30 text-[11px] text-[#00ff9c]">
            <div className="flex items-center gap-1.5 font-bold mb-1">
              <span className="w-2 h-2 rounded-full bg-[#00ff9c] animate-pulse"></span>
              <span>SANDBOX: SECURE</span>
            </div>
            <p className="text-[10px] text-[#00ff9c]/80 leading-snug">
              Sandbox: nothing here affects your computer. Closed browser memory objects only.
            </p>
          </div>

          <button
            onClick={handleLogout}
            id="btn-sidebar-logout"
            className="w-full py-2.5 px-4 rounded-lg border border-[#ff2e63]/30 bg-[#ff2e63]/10 hover:bg-[#ff2e63]/20 text-[#ff2e63] font-mono text-xs font-bold tracking-wider flex items-center justify-center gap-2 transition-all shadow-[0_0_10px_rgba(255,46,99,0.15)]"
          >
            <LogOut className="w-4 h-4" />
            <span>[→ LOGOUT]</span>
          </button>
        </div>
      </aside>

      {/* ==================================================================== */}
      {/* 2. RESPONSIVE MOBILE DRAWER OVERLAY                                  */}
      {/* ==================================================================== */}
      {mobileDrawerOpen && (
        <div 
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Menu"
        >
          <div className="w-72 bg-[#070C18] border-r border-[#00e5ff]/30 h-full flex flex-col justify-between p-4 shadow-2xl">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#00e5ff]/20 mb-4">
                <span className="text-xs font-orbitron font-extrabold text-[#00e5ff]">OPERATOR COMMAND</span>
                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-1 rounded text-[#8899A6] hover:text-white"
                  aria-label="Close Mobile Drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="space-y-1 overflow-y-auto max-h-[calc(100vh-12rem)]">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.end}
                      onClick={() => { sound.click(); setMobileDrawerOpen(false); }}
                      className={({ isActive }) =>
                        `w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-xs ${
                          isActive
                            ? 'bg-[#00e5ff]/20 text-[#00e5ff] font-bold border border-[#00e5ff]/40'
                            : 'text-[#8899A6] hover:text-white'
                        }`
                      }
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </div>
                      {item.badge && <span className="text-[10px] px-1.5 py-0.5 rounded border">{item.badge}</span>}
                    </NavLink>
                  );
                })}
                {isAdmin && (
                  <>
                    <div className="pt-3 pb-1 px-2 text-[9px] uppercase tracking-wider text-[#8899A6]">
                      Learner View (Testing)
                    </div>
                    {adminSecondaryLearnerItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.path}
                          to={item.path}
                          onClick={() => { sound.click(); setMobileDrawerOpen(false); }}
                          className={({ isActive }) =>
                            `w-full flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs ${
                              isActive
                                ? 'bg-[#00e5ff]/20 text-[#00e5ff] font-bold border border-[#00e5ff]/40'
                                : 'text-[#8899A6]/80 hover:text-white'
                            }`
                          }
                        >
                          <Icon className="w-4 h-4" />
                          <span>{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </>
                )}
              </nav>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#00e5ff]/20">
              <SandboxBadge compact={true} />
              <button
                onClick={handleLogout}
                className="w-full py-2.5 rounded-lg border border-[#ff2e63]/40 bg-[#ff2e63]/10 text-[#ff2e63] font-bold text-xs flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>[→ LOGOUT]</span>
              </button>
            </div>
          </div>

          <div className="flex-1" onClick={() => setMobileDrawerOpen(false)} />
        </div>
      )}

      {/* ==================================================================== */}
      {/* 3. MAIN APP CONTAINER (ML-64 PREVENTS ANY FIXED SIDEBAR OVERLAP)      */}
      {/* ==================================================================== */}
      <div className="ml-0 md:ml-64 flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-[#070C18]/90 backdrop-blur-md border-b border-[#00e5ff]/20 px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Mobile Drawer Hamburger */}
            <button
              onClick={() => { sound.click(); setMobileDrawerOpen(true); }}
              className="p-2 rounded md:hidden text-[#8899A6] hover:text-[#00e5ff] border border-[#00e5ff]/20 bg-[#0A121E]"
              aria-label="Open Navigation Drawer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <h2 className="text-sm font-orbitron font-bold text-[#00e5ff] tracking-wider uppercase">
              {getPageTitle()}
            </h2>

            <span className="text-[11px] font-mono text-[#00ff9c] bg-[#00ff9c]/10 border border-[#00ff9c]/30 px-2 py-0.5 rounded-full hidden sm:inline-block">
              ● TELEMETRY NOMINAL
            </span>
          </div>

          {/* Action Icons & Clamped User Profile Chip */}
          <div className="flex items-center gap-4">
            {/* Audio Effects Toggle */}
            <button
              onClick={toggleSound}
              title={soundActive ? 'Disable Sound Effects' : 'Enable Sound Effects'}
              className="p-2 rounded border border-[#00e5ff]/20 bg-[#0A121E] text-[#8899A6] hover:text-[#00e5ff] transition-colors"
              aria-label="Toggle Web Audio Synthetic Effects"
            >
              {soundActive ? <Volume2 className="w-4 h-4 text-[#00e5ff]" /> : <VolumeX className="w-4 h-4 text-[#ff2e63]" />}
            </button>

            {/* Notification Bell Dropdown */}
            <div className="relative">
              <button
                onClick={() => { sound.click(); setNotificationsOpen(!notificationsOpen); }}
                className="p-2 rounded border border-[#00e5ff]/20 bg-[#0A121E] text-[#8899A6] hover:text-[#00e5ff] transition-colors relative"
                aria-label="Security Alerts and Notifications"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#00e5ff] animate-pulse"></span>
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-[#070C18] border border-[#00e5ff]/30 rounded-lg shadow-2xl p-4 z-50 text-xs font-mono">
                  <div className="flex items-center justify-between pb-2 border-b border-[#00e5ff]/15 mb-3 text-[#00e5ff] font-bold font-orbitron">
                    <span>SECURITY ALERTS</span>
                    <span className="text-[10px] text-[#00ff9c]">3 ACTIVE</span>
                  </div>
                  <div className="space-y-2 text-[#8899A6]">
                    <div className="p-2 rounded bg-[#0A121E] border-l-2 border-[#00e5ff]">
                      <p className="text-white font-semibold">Sandbox Telemetry Online</p>
                      <p className="text-[10px] text-[#8899A6]">Zero external network or disk exposure.</p>
                    </div>
                    <div className="p-2 rounded bg-[#0A121E] border-l-2 border-[#00ff9c]">
                      <p className="text-white font-semibold">Course Curriculum Synchronized</p>
                      <p className="text-[10px] text-[#8899A6]">Malware Fundamentals ready.</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Chip with strictly clamped 36x36px avatar */}
            <div
              onClick={() => { sound.click(); navigate('/profile'); }}
              className="flex items-center gap-3 pl-3 border-l border-[#00e5ff]/15 cursor-pointer hover:opacity-90 transition-opacity"
              title="Open Operator Profile"
            >
              <div className="w-9 h-9 min-w-9 min-h-9 max-w-9 max-h-9 rounded-full border border-[#00e5ff]/40 bg-gradient-to-tr from-[#00e5ff] to-[#00ff9c] text-[#050810] font-orbitron font-extrabold text-xs flex items-center justify-center overflow-hidden shrink-0 shadow-[0_0_10px_rgba(0,229,255,0.4)]">
                {user?.avatar ? (
                  <img
                    src={user.avatar}
                    alt="Avatar"
                    className="w-9 h-9 min-w-9 min-h-9 max-w-9 max-h-9 object-cover rounded-full block"
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
              <div className="hidden lg:flex flex-col text-left">
                <span className="text-xs font-orbitron font-bold text-white tracking-wide leading-tight">
                  {displayName}
                </span>
                <span className="text-[11px] font-mono text-[#00ff9c] leading-tight">
                  {displayHandle}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Main Content Area (Rendered via React Router Outlet) */}
        <main className="p-6 md:p-8 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
