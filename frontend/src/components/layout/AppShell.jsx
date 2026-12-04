import React, { useState, useEffect, useCallback } from 'react';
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
  Receipt,
  Megaphone,
  TrendingUp,
  PanelLeftClose,
  PanelLeftOpen,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import SandboxBadge from '../../shared/SandboxBadge';
import { sound } from '../../utils/sound';
import { revalidateCache } from '../../utils/apiCache';

export default function AppShell() {
  const { user, logout } = useAuth();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('cyber_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [soundActive, setSoundActive] = useState(sound.isEnabled());
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [adminAlerts, setAdminAlerts] = useState({ pendingInbox: 0, recentEvents: [] });
  const [learnerAlerts, setLearnerAlerts] = useState([]);
  const navigate = useNavigate();
  const location = useLocation();

  const isAdmin = user?.role === 'admin';

  const toggleSidebar = () => {
    sound.click();
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('cyber_sidebar_collapsed', String(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  const loadNotifications = useCallback(async () => {
    try {
      const token = sessionStorage.getItem('cyber_token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      if (isAdmin) {
        const res = await fetch('/api/admin/overview?range=7d', { headers, credentials: 'include' });
        const d = await res.json();
        if (res.ok && d.success) {
          setAdminAlerts({
            pendingInbox: d.stats?.pendingFeedbackCount ?? 0,
            recentEvents: (d.activityFeed || []).slice(0, 5),
          });
        }
      } else {
        const [{ data: prd }, { data: pd }] = await Promise.all([
          revalidateCache('payments:promotions', async () => {
            const r = await fetch('/api/payments/promotions', { headers, credentials: 'include' });
            const j = await r.json();
            return r.ok && j.success ? j : null;
          }, { ttlMs: 60000 }),
          revalidateCache('payments:history', async () => {
            const r = await fetch('/api/payments/history', { headers, credentials: 'include' });
            const j = await r.json();
            return r.ok && j.success ? j : null;
          }, { ttlMs: 60000 }),
        ]);
        const items = [];
        if (pd?.success && Array.isArray(pd.purchases)) {
          pd.purchases.forEach((pur) => {
            if (pur.expiryDate) {
              const days = Math.ceil((new Date(pur.expiryDate).getTime() - Date.now()) / 86400000);
              if (days > 0 && days <= 7) {
                items.push({
                  title: `${pur.courseTitle || pur.courseSlug} (${pur.level}) expires in ${days}d`,
                  sub: 'Renew to keep 120-day lab access uninterrupted.',
                  url: `/courses/${pur.courseSlug}`,
                  tone: 'amber',
                });
              }
            }
          });
        }
        if (prd?.success && Array.isArray(prd.promotions)) {
          prd.promotions.slice(0, 2).forEach((pr) => {
            items.push({
              title: pr.title,
              sub: `${pr.discountPercent || 0}% OFF · ${pr.courseTitle || 'Cyber Courses'}`,
              url: pr.courseSlug && pr.courseSlug !== 'all' ? `/courses/${pr.courseSlug}` : '/courses',
              tone: 'cyan',
            });
          });
        }
        setLearnerAlerts(items);
      }
    } catch {
      // silent fail for header notifications
    }
  }, [isAdmin]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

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

  const learnerNavItems = [
    { path: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { path: '/simulators', label: 'Simulations', icon: Terminal, badge: '6 LABS', badgeColor: 'text-[#00e5ff] bg-[#00e5ff]/10 border-[#00e5ff]/25' },
    { path: '/detection-lab', label: 'Detection Lab', icon: HelpCircle, badge: 'QUIZ', badgeColor: 'text-amber-400 bg-amber-400/10 border-amber-400/25' },
    { path: '/courses', label: 'Learning Path', icon: GraduationCap },
    { path: '/payments', label: 'Payments', icon: Receipt },
    { path: '/leaderboard', label: 'Reports', icon: BarChart3 },
    { path: '/contact', label: 'Contact Us', icon: Mail },
    { path: '/settings', label: 'Settings', icon: Settings },
    { path: '/profile', label: 'Profile', icon: User, badge: 'ID', badgeColor: 'text-[#00ff9c] bg-[#00ff9c]/10 border-[#00ff9c]/25' },
  ];

  const adminPrimaryNavItems = [
    { path: '/admin', end: true, label: 'Overview', icon: ShieldCheck, badge: 'SOC', badgeColor: 'text-[#00e5ff] bg-[#00e5ff]/10 border-[#00e5ff]/25' },
    { path: '/admin/users', label: 'Users', icon: Users },
    { path: '/admin/courses', label: 'Courses', icon: GraduationCap },
    { path: '/admin/simulators', label: 'Simulations', icon: Terminal },
    { path: '/admin/payments', label: 'Payments', icon: Receipt },
    { path: '/admin/posters', label: 'Discount Posters', icon: Megaphone },
    { path: '/admin/feedback', label: 'Feedback & Contact', icon: MessageSquare, badge: adminAlerts.pendingInbox > 0 ? String(adminAlerts.pendingInbox) : null, badgeColor: 'text-amber-300 bg-amber-400/10 border-amber-400/30' },
    { path: '/admin/ratings', label: 'Ratings', icon: Star },
    { path: '/admin/audit-log', label: 'Audit Logs', icon: History },
    { path: '/admin/learning', label: 'Learning Analytics', icon: TrendingUp },
    { path: '/profile', label: 'Profile', icon: User },
    { path: '/settings', label: 'Settings', icon: Settings },
  ];

  const navItems = isAdmin ? adminPrimaryNavItems : learnerNavItems;

  const displayName = user?.fullname || user?.username || 'Operator';
  const displayHandle = user?.username ? `@${user.username}` : '@operator';
  const initials = (user?.username ? user.username.slice(0, 2) : 'OP').toUpperCase();

  const getPageTitle = () => {
    const pathname = location.pathname;
    if (pathname.startsWith('/admin/users')) return 'User Management';
    if (pathname.startsWith('/admin/courses')) return 'Course Analytics & Pricing';
    if (pathname.startsWith('/admin/simulators')) return 'Simulation Analytics';
    if (pathname.startsWith('/admin/payments')) return 'Payment Analytics';
    if (pathname.startsWith('/admin/posters')) return 'Discount Poster Studio';
    if (pathname.startsWith('/admin/feedback')) return 'Feedback & Contact Inbox';
    if (pathname.startsWith('/admin/ratings')) return 'Ratings & Reviews';
    if (pathname.startsWith('/admin/audit-log')) return 'Immutable Audit Logs';
    if (pathname.startsWith('/admin/learning')) return 'Learning Analytics';
    if (pathname.startsWith('/admin/content')) return 'Content & Pricing Matrix';
    if (pathname.startsWith('/admin')) return 'Security Operations Overview';
    if (pathname.includes('/courses')) return 'Learning Curriculum';
    if (pathname.includes('/simulators')) return 'Attack Simulators';
    if (pathname.includes('/detection-lab')) return 'Detection Lab';
    if (pathname.includes('/payments')) return 'Payment History';
    if (pathname.includes('/profile')) return 'Operator Profile';
    if (pathname.includes('/leaderboard')) return 'Global Rankings';
    if (pathname.includes('/settings')) return 'System Preferences';
    return 'Mission Command';
  };

  const unreadCount = isAdmin
    ? (adminAlerts.pendingInbox + (adminAlerts.recentEvents.length > 0 ? 1 : 0))
    : learnerAlerts.length;

  return (
    <div className="min-h-screen bg-[#050810] text-[#E2E8F0] flex selection:bg-[#00e5ff] selection:text-[#050810] font-sans antialiased">
      {/* ==================================================================== */}
      {/* 1. COLLAPSIBLE DESKTOP SIDEBAR                                       */}
      {/* ==================================================================== */}
      <aside
        aria-label="Main Navigation"
        className={`${sidebarCollapsed ? 'w-[72px]' : 'w-64'} fixed top-0 bottom-0 left-0 bg-[#070B16] border-r border-white/[0.08] z-30 hidden md:flex flex-col justify-between select-none transition-all duration-200`}
      >
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          {/* Brand Header + Collapse Control */}
          <div className={`h-14 px-3.5 flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between'} border-b border-white/[0.07]`}>
            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={() => { sound.click(); navigate(isAdmin ? '/admin' : '/dashboard'); }}
                className="flex items-center gap-2.5 text-left min-w-0 hover:opacity-90 transition"
              >
                <div className="w-8 h-8 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/30 flex items-center justify-center text-[#00e5ff] shrink-0">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div className="truncate">
                  <div className="text-xs font-bold tracking-wide text-white leading-tight truncate">
                    CyberSim SOC
                  </div>
                  <div className="text-[10px] font-mono text-[#00e5ff]/90 tracking-wider leading-tight">
                    {isAdmin ? 'ADMIN CLOUD' : 'SIMULATOR LAB'}
                  </div>
                </div>
              </button>
            )}
            <button
              type="button"
              onClick={toggleSidebar}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 rounded-lg text-[#8899A6] hover:text-white hover:bg-white/[0.06] border border-transparent hover:border-white/[0.08] transition"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4 text-[#00e5ff]" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-2.5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  title={sidebarCollapsed ? item.label : undefined}
                  onClick={() => sound.click()}
                  className={({ isActive }) =>
                    `w-full flex items-center ${sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-3'} py-2 rounded-lg text-[13px] transition-all duration-150 ${
                      isActive
                        ? 'bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                        : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.04] border border-transparent'
                    }`
                  }
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </div>
                  {!sidebarCollapsed && item.badge && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono font-semibold shrink-0 ${item.badgeColor}`}>
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Footer: Sandbox Pill & Logout */}
        <div className="p-2.5 border-t border-white/[0.07] space-y-2">
          {!sidebarCollapsed ? (
            <div className="p-2.5 rounded-lg bg-[#00ff9c]/[0.06] border border-[#00ff9c]/20 text-[11px] text-[#00ff9c]">
              <div className="flex items-center gap-1.5 font-semibold mb-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00ff9c]" />
                <span className="font-mono text-[10px] tracking-wider">SANDBOX ISOLATED</span>
              </div>
              <p className="text-[10px] text-[#94A3B8] leading-snug">
                Closed browser memory telemetry only.
              </p>
            </div>
          ) : (
            <div title="Sandbox Isolated" className="mx-auto w-9 h-9 rounded-lg bg-[#00ff9c]/10 border border-[#00ff9c]/25 flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-[#00ff9c]" />
            </div>
          )}

          <button
            onClick={handleLogout}
            id="btn-sidebar-logout"
            title="Sign out"
            className={`w-full py-2 ${sidebarCollapsed ? 'px-2' : 'px-3'} rounded-lg border border-white/[0.08] bg-white/[0.02] hover:border-rose-500/40 hover:bg-rose-500/10 text-[#94A3B8] hover:text-rose-300 text-xs font-medium flex items-center justify-center gap-2 transition`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* ==================================================================== */}
      {/* 2. RESPONSIVE MOBILE DRAWER OVERLAY                                  */}
      {/* ==================================================================== */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Menu"
        >
          <div className="w-72 bg-[#070B16] border-r border-white/10 h-full flex flex-col justify-between p-4 shadow-2xl">
            <div className="min-h-0 flex flex-col flex-1">
              <div className="flex items-center justify-between pb-3.5 border-b border-white/[0.08] mb-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#00e5ff]" />
                  <span className="text-xs font-bold text-white tracking-wide">CyberSim SOC</span>
                </div>
                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/5"
                  aria-label="Close Mobile Drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="space-y-1 overflow-y-auto flex-1 pr-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.end}
                      onClick={() => { sound.click(); setMobileDrawerOpen(false); }}
                      className={({ isActive }) =>
                        `w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs ${
                          isActive
                            ? 'bg-[#00e5ff]/10 text-[#00e5ff] font-medium border border-[#00e5ff]/30'
                            : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.04]'
                        }`
                      }
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </div>
                      {item.badge && <span className={`text-[10px] px-1.5 py-0.5 rounded border font-mono ${item.badgeColor || ''}`}>{item.badge}</span>}
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-white/[0.08]">
              <SandboxBadge compact={true} />
              <button
                onClick={handleLogout}
                className="w-full py-2 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-300 font-medium text-xs flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          <div className="flex-1" onClick={() => setMobileDrawerOpen(false)} />
        </div>
      )}

      {/* ==================================================================== */}
      {/* 3. MAIN APP CONTAINER                                                */}
      {/* ==================================================================== */}
      <div className={`ml-0 ${sidebarCollapsed ? 'md:ml-[72px]' : 'md:ml-64'} flex-1 flex flex-col min-w-0 min-h-screen transition-all duration-200`}>
        {/* Sticky SaaS Top Header */}
        <header className="sticky top-0 z-20 h-14 bg-[#060A14]/85 backdrop-blur-xl border-b border-white/[0.07] px-4 md:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => { sound.click(); setMobileDrawerOpen(true); }}
              className="p-2 rounded-lg md:hidden text-[#94A3B8] hover:text-white border border-white/[0.08] bg-[#0B1221]"
              aria-label="Open Navigation Drawer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <h2 className="text-sm font-semibold text-white tracking-tight truncate">
              {getPageTitle()}
            </h2>

            <span className="text-[11px] font-mono text-[#00ff9c] bg-[#00ff9c]/[0.08] border border-[#00ff9c]/25 px-2 py-0.5 rounded-full hidden sm:inline-flex items-center gap-1.5 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00ff9c]" />
              SOC Nominal
            </span>
          </div>

          {/* Right Header Controls: Audio, Live Notifications, Identity Pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={toggleSound}
              title={soundActive ? 'Disable Sound Effects' : 'Enable Sound Effects'}
              className="p-2 rounded-lg border border-white/[0.08] bg-[#0B1221]/80 text-[#94A3B8] hover:text-white hover:border-white/20 transition"
              aria-label="Toggle Web Audio Synthetic Effects"
            >
              {soundActive ? <Volume2 className="w-4 h-4 text-[#00e5ff]" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                onClick={() => {
                  sound.click();
                  const next = !notificationsOpen;
                  setNotificationsOpen(next);
                  if (next) loadNotifications();
                }}
                className="p-2 rounded-lg border border-white/[0.08] bg-[#0B1221]/80 text-[#94A3B8] hover:text-white hover:border-white/20 transition relative"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#00e5ff]" />
                )}
              </button>

              {notificationsOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setNotificationsOpen(false)} />
                  <div className="absolute right-0 mt-2 w-80 bg-[#090F1D] border border-white/15 rounded-xl shadow-2xl p-3.5 z-50 text-xs">
                    <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.08] mb-2.5">
                      <span className="font-semibold text-white">Notifications</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/25">
                        {isAdmin ? `${adminAlerts.pendingInbox} Inbox Pending` : 'Live'}
                      </span>
                    </div>

                    {isAdmin ? (
                      <div className="space-y-2 max-h-72 overflow-y-auto">
                        {adminAlerts.pendingInbox > 0 && (
                          <button
                            type="button"
                            onClick={() => { setNotificationsOpen(false); navigate('/admin/feedback'); }}
                            className="w-full text-left p-2.5 rounded-lg bg-amber-400/10 border border-amber-400/25 hover:border-amber-400/50 transition"
                          >
                            <div className="font-semibold text-amber-300">{adminAlerts.pendingInbox} unread support message(s)</div>
                            <div className="text-[11px] text-[#94A3B8]">Open Feedback &amp; Contact Inbox &rarr;</div>
                          </button>
                        )}
                        {adminAlerts.recentEvents.length > 0 ? (
                          adminAlerts.recentEvents.map((ev, i) => (
                            <div key={i} className="p-2 rounded-lg bg-[#050810] border border-white/[0.06]">
                              <div className="text-white font-medium truncate">{ev.title}</div>
                              <div className="text-[10px] text-[#94A3B8] truncate">{ev.subtitle}</div>
                            </div>
                          ))
                        ) : (
                          <div className="p-3 text-center text-[#94A3B8] flex flex-col items-center gap-1">
                            <CheckCircle2 className="w-4 h-4 text-[#00ff9c]" />
                            <span>All telemetry nominal. No urgent alerts.</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2 text-[#94A3B8] max-h-72 overflow-y-auto">
                        {learnerAlerts.length > 0 ? (
                          learnerAlerts.map((la, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => { setNotificationsOpen(false); navigate(la.url); }}
                              className={`w-full text-left p-2.5 rounded-lg bg-[#050810] border transition ${
                                la.tone === 'amber' ? 'border-amber-400/30 hover:border-amber-400' : 'border-[#00e5ff]/20 hover:border-[#00e5ff]/50'
                              }`}
                            >
                              <p className="text-white font-medium truncate">{la.title}</p>
                              <p className="text-[10px] text-[#94A3B8] truncate">{la.sub}</p>
                            </button>
                          ))
                        ) : (
                          <div className="p-3 text-center text-[#94A3B8] flex flex-col items-center gap-1">
                            <CheckCircle2 className="w-4 h-4 text-[#00ff9c]" />
                            <span>No urgent alerts. Telemetry nominal.</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Admin / Operator Identity Chip */}
            <button
              type="button"
              onClick={() => { sound.click(); navigate('/profile'); }}
              className="flex items-center gap-2.5 pl-2.5 border-l border-white/[0.08] hover:opacity-90 transition text-left"
              title="Open Profile"
            >
              <div className="w-8 h-8 rounded-full border border-[#00e5ff]/35 bg-gradient-to-tr from-[#00e5ff] to-[#00ff9c] text-[#050810] font-bold text-xs flex items-center justify-center overflow-hidden shrink-0">
                {user?.avatar ? (
                  <img src={user.avatar} alt="Avatar" className="w-8 h-8 object-cover rounded-full block" />
                ) : (
                  <span>{initials}</span>
                )}
              </div>
              <div className="hidden lg:flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-white leading-tight">{displayName}</span>
                  <span
                    className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border font-semibold ${
                      isAdmin
                        ? 'bg-purple-500/15 border-purple-400/30 text-purple-300'
                        : 'bg-[#00e5ff]/10 border-[#00e5ff]/25 text-[#00e5ff]'
                    }`}
                  >
                    {isAdmin ? 'Admin' : 'Learner'}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-[#94A3B8] leading-tight">{displayHandle}</span>
              </div>
            </button>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="p-4 sm:p-6 md:p-7 flex-1 overflow-y-auto overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
