import React, { useState } from 'react';
import { Shield, Volume2, VolumeX, Bell } from 'lucide-react';
import { sound } from '../utils/sound';

export default function Header({ user, currentView, onNavigate }) {
  const [soundActive, setSoundActive] = useState(sound.isEnabled());
  const [showNotif, setShowNotif] = useState(false);

  const toggleSound = () => {
    const next = !soundActive;
    sound.setEnabled(next);
    setSoundActive(next);
    if (next) sound.click();
  };

  const displayName = user?.fullname || user?.username || 'Operator';
  const displayHandle = user?.username ? `@${user.username}` : '@operator';
  const initials = (user?.username ? user.username.slice(0, 2) : 'OP').toUpperCase();

  return (
    <header className="h-16 border-b border-[#00F0FF]/15 bg-[#070C18]/80 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-40">
      {/* Active Section Breadcrumb */}
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-orbitron font-bold tracking-wider text-[#00F0FF] uppercase">
          {currentView.replace('-', ' ')}
        </h2>
        <span className="text-xs font-mono text-emerald-400 bg-emerald-950/50 border border-emerald-500/30 px-2 py-0.5 rounded-full hidden sm:inline-block">
          ● TELEMETRY NOMINAL
        </span>
      </div>

      {/* Action Controls & User Profile Chip */}
      <div className="flex items-center gap-4">
        {/* Sound Toggle */}
        <button
          onClick={toggleSound}
          title={soundActive ? 'Disable Sound Effects' : 'Enable Sound Effects'}
          className="p-2 rounded border border-[#00F0FF]/20 bg-[#0A121E]/60 text-[#8899A6] hover:text-[#00F0FF] hover:border-[#00F0FF]/50 transition-colors"
        >
          {soundActive ? <Volume2 className="w-4 h-4 text-[#00F0FF]" /> : <VolumeX className="w-4 h-4 text-red-400" />}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => { sound.click(); setShowNotif(!showNotif); }}
            className="p-2 rounded border border-[#00F0FF]/20 bg-[#0A121E]/60 text-[#8899A6] hover:text-[#00F0FF] hover:border-[#00F0FF]/50 transition-colors relative"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#00F0FF] animate-pulse"></span>
          </button>

          {showNotif && (
            <div className="absolute right-0 mt-2 w-80 bg-[#070C18] border border-[#00F0FF]/30 rounded-lg shadow-[0_4px_25px_rgba(0,0,0,0.8)] p-4 z-50 font-mono text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-[#00F0FF]/15 mb-3 text-[#00F0FF] font-bold font-orbitron">
                <span>SECURITY BROADCASTS</span>
                <span className="text-[10px] text-emerald-400">3 NEW</span>
              </div>
              <div className="space-y-2 text-[#8899A6]">
                <div className="p-2 rounded bg-[#0A121E] border-l-2 border-[#00F0FF]">
                  <p className="text-white font-semibold">Sandbox Telemetry Online</p>
                  <p className="text-[10px] text-[#8899A6]">Zero external host exposure confirmed.</p>
                </div>
                <div className="p-2 rounded bg-[#0A121E] border-l-2 border-emerald-400">
                  <p className="text-white font-semibold">Course Curriculum Synchronized</p>
                  <p className="text-[10px] text-[#8899A6]">5 starter courses ready for execution.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Chip with strictly clamped avatar */}
        <div
          onClick={() => { sound.click(); onNavigate('profile'); }}
          className="flex items-center gap-3 pl-3 border-l border-[#00F0FF]/15 cursor-pointer hover:opacity-90 transition-opacity"
          title="Open Operator Profile"
        >
          <div className="w-9 h-9 min-w-9 min-h-9 max-w-9 max-h-9 rounded-full border border-[#00F0FF]/40 bg-gradient-to-tr from-[#00F0FF] to-[#00FFA3] text-[#050810] font-orbitron font-extrabold text-xs flex items-center justify-center overflow-hidden shrink-0 shadow-[0_0_10px_rgba(0,240,255,0.4)]">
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
          <div className="hidden md:flex flex-col text-left">
            <span className="text-xs font-orbitron font-bold text-white tracking-wide leading-tight">
              {displayName}
            </span>
            <span className="text-[11px] font-mono text-[#00FFA3] leading-tight">
              {displayHandle}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
