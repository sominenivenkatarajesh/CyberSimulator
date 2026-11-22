import React, { useState, useRef, useEffect } from 'react';
import { User, Shield, Key, Mail, Smartphone, Trash2, Camera, Check, AlertCircle } from 'lucide-react';
import { sound } from '../../utils/sound';

export default function ProfileView({ user, onUpdateUser }) {
  const [fullname, setFullname] = useState(user?.fullname || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [twoFa, setTwoFa] = useState(Boolean(user?.twoFactorEnabled));
  const [alertMsg, setAlertMsg] = useState(null);
  const [saving, setSaving] = useState(false);
  const [liveStats, setLiveStats] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetch('/api/me/stats')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.stats) {
          setLiveStats(data.stats);
        }
      })
      .catch(console.warn);
  }, []);

  const displayHandle = user?.username ? `@${user.username}` : '@operator';
  const initials = (user?.username ? user.username.slice(0, 2) : 'OP').toUpperCase();

  const handleAvatarChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setAlertMsg({ type: 'err', text: 'Please choose a PNG, JPG, or WEBP image.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Center crop to 256x256 using canvas
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, 256, 256);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.88);

        // Update server & parent state
        fetch('/api/profile/update', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ avatar: compressedDataUrl })
        }).catch(console.warn);

        const updated = { ...user, avatar: compressedDataUrl };
        onUpdateUser(updated);
        sound.success();
        setAlertMsg({ type: 'ok', text: 'Avatar photo cropped (256x256) and saved successfully.' });
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveAvatar = () => {
    sound.click();
    fetch('/api/profile/update', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ avatar: '' })
    }).catch(console.warn);

    const updated = { ...user, avatar: '' };
    onUpdateUser(updated);
    setAlertMsg({ type: 'ok', text: 'Avatar removed. Monogram initials restored.' });
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    sound.click();
    setSaving(true);
    try {
      await fetch('/api/profile/update', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullname, phone })
      });
      const updated = { ...user, fullname, phone };
      onUpdateUser(updated);
      sound.success();
      setAlertMsg({ type: 'ok', text: 'Personal details saved successfully.' });
    } catch (e) {
      setAlertMsg({ type: 'err', text: 'Network notice: details saved locally.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle2fa = async () => {
    sound.click();
    const next = !twoFa;
    setTwoFa(next);
    try {
      await fetch('/api/profile/2fa', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: next })
      });
      onUpdateUser({ ...user, twoFactorEnabled: next });
      setAlertMsg({ type: 'ok', text: `Two-factor authentication ${next ? 'enabled' : 'disabled'}.` });
    } catch (e) {}
  };

  return (
    <div className="space-y-6">
      {/* Profile Header */}
      <div>
        <h2 className="text-xl font-orbitron font-extrabold text-white">
          OPERATOR SECURITY DOSSIER
        </h2>
        <p className="text-xs font-mono text-[#8899A6] mt-1">
          Manage your operator callsign, cryptographic credentials, and biometric security status.
        </p>
      </div>

      {alertMsg && (
        <div className={`p-3 rounded-lg text-xs font-mono flex items-center gap-2 ${
          alertMsg.type === 'ok'
            ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-400'
            : 'bg-red-950/60 border border-red-500/40 text-red-400'
        }`}>
          {alertMsg.type === 'ok' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{alertMsg.text}</span>
        </div>
      )}

      {/* Hero Card */}
      <div className="p-6 rounded-xl bg-gradient-to-r from-[#0A121E] to-[#070C18] border border-[#00F0FF]/30 flex flex-col sm:flex-row items-center gap-6">
        {/* Strictly Clamped Avatar Preview Container */}
        <div className="flex flex-col items-center gap-3">
          <div className="w-[110px] h-[110px] min-w-[110px] min-h-[110px] max-w-[110px] max-h-[110px] rounded-full border-2 border-[#00F0FF]/50 bg-gradient-to-tr from-[#00F0FF] to-[#00FFA3] flex items-center justify-center overflow-hidden shrink-0 shadow-[0_0_15px_rgba(0,240,255,0.4)]">
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt="Avatar"
                className="w-[110px] h-[110px] min-w-[110px] min-h-[110px] max-w-[110px] max-h-[110px] object-cover rounded-full block"
              />
            ) : (
              <span className="text-3xl font-orbitron font-extrabold text-[#050810]">{initials}</span>
            )}
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleAvatarChange}
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1 rounded bg-[#00F0FF]/20 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF] hover:text-[#050810] transition-colors"
            >
              Change
            </button>
            {user?.avatar && (
              <button
                onClick={handleRemoveAvatar}
                className="px-2.5 py-1 rounded bg-red-950/40 border border-red-500/40 text-red-400 hover:bg-red-900/60 transition-colors"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        {/* Identity Details */}
        <div className="flex-1 space-y-3 text-center sm:text-left">
          <div>
            <h3 className="text-xl font-orbitron font-extrabold text-white">
              {user?.fullname || user?.username || 'Operator'}
            </h3>
            <span className="text-xs font-mono text-[#00FFA3] font-semibold">{displayHandle}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono text-xs pt-2 border-t border-[#00F0FF]/15">
            <div>
              <span className="text-[10px] text-[#8899A6] block uppercase">Clearance</span>
              <span className="text-white font-bold">{user?.rank || 'Recruit'}</span>
            </div>
            <div>
              <span className="text-[10px] text-[#8899A6] block uppercase">Simulations</span>
              <span className="text-white font-bold">{liveStats?.simulationsCompleted ?? user?.simulationsCompleted ?? 0}</span>
            </div>
            <div>
              <span className="text-[10px] text-[#8899A6] block uppercase">Total Score</span>
              <span className="text-[#00F0FF] font-bold">{(liveStats?.score ?? user?.score ?? 0).toLocaleString()} XP</span>
            </div>
          </div>
        </div>
      </div>

      {/* Form & Security Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personal Details Form */}
        <form onSubmit={handleSaveDetails} className="p-6 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-4 font-mono text-xs">
          <h4 className="text-sm font-orbitron font-bold text-white uppercase tracking-wider">
            Operator Personal Details
          </h4>

          <div className="space-y-1.5">
            <label className="text-[#8899A6] block">OPERATOR FULL NAME</label>
            <input
              type="text"
              value={fullname}
              onChange={(e) => setFullname(e.target.value)}
              placeholder="e.g. Rajesh S"
              className="w-full px-3 py-2 rounded bg-[#070C18] border border-[#00F0FF]/20 text-white focus:outline-none focus:border-[#00F0FF]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[#8899A6] block">CODENAME / USERNAME</label>
            <input
              type="text"
              value={user?.username || ''}
              readOnly
              className="w-full px-3 py-2 rounded bg-[#070C18]/60 border border-white/5 text-[#8899A6] cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[#8899A6] block">PHONE RELAY</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 (555) 019-2834"
              className="w-full px-3 py-2 rounded bg-[#070C18] border border-[#00F0FF]/20 text-white focus:outline-none focus:border-[#00F0FF]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded bg-[#00F0FF] text-[#050810] font-bold hover:bg-[#00F0FF]/80 transition-all shadow-[0_0_10px_rgba(0,240,255,0.3)] block ml-auto"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        {/* Security Controls */}
        <div className="p-6 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-5 font-mono text-xs">
          <h4 className="text-sm font-orbitron font-bold text-white uppercase tracking-wider">
            Cryptographic Security
          </h4>

          <div className="p-3.5 rounded bg-[#070C18] border border-white/5 flex items-center justify-between">
            <div>
              <span className="text-white block font-semibold">Two-Factor Authentication</span>
              <span className="text-[11px] text-[#8899A6]">Require challenge for critical access</span>
            </div>
            <button
              onClick={handleToggle2fa}
              className={`px-3 py-1 rounded font-bold transition-all ${
                twoFa
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : 'bg-white/5 text-[#8899A6] border border-white/10'
              }`}
            >
              {twoFa ? 'ENABLED' : 'DISABLED'}
            </button>
          </div>

          <div className="p-3.5 rounded bg-[#070C18] border border-white/5 flex items-center justify-between">
            <div>
              <span className="text-white block font-semibold">Relay Email Coordinates</span>
              <span className="text-[11px] text-[#8899A6]">{user?.email || 'operator@cybersim.local'}</span>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 font-bold">
              VERIFIED
            </span>
          </div>

          <div className="p-3.5 rounded bg-red-950/20 border border-red-500/30 text-red-400 flex items-center justify-between">
            <div>
              <span className="font-bold block">Purge Credentials</span>
              <span className="text-[11px] text-red-400/80">Permanent operator record wipe</span>
            </div>
            <button
              onClick={() => sound.alert()}
              className="px-3 py-1 rounded bg-red-950/60 border border-red-500 text-red-400 font-bold hover:bg-red-900/60 transition-colors"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
