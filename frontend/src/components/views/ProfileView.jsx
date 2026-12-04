import React, { useState, useRef, useEffect, useCallback } from 'react';
import ContestedBadgesCard from './ContestedBadgesCard';
import {
  Check,
  AlertCircle,
  Edit3,
  X,
  Mail,
  Lock,
  Shield,
  Loader2,
  Eye,
  EyeOff,
  Trash2,
  Camera
} from 'lucide-react';
import { sound } from '../../utils/sound';

const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;
const PHONE_RE = /^\+?[0-9\s\-()]{7,20}$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function getAuthHeaders(extra = {}) {
  const token = sessionStorage.getItem('cyber_token');
  const headers = { ...extra };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

function saveTokenIfPresent(token) {
  if (!token) return;
  try {
    sessionStorage.setItem('cyber_token', token);
  } catch (e) {}
}

function getPasswordStrength(pw) {
  if (!pw) return { score: 0, label: '', color: 'bg-white/10', text: 'text-[#8899A6]' };
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (score <= 2) return { score: 1, label: 'Weak', color: 'bg-red-500', text: 'text-red-400' };
  if (score === 3) return { score: 2, label: 'Fair', color: 'bg-amber-400', text: 'text-amber-400' };
  if (score === 4) return { score: 3, label: 'Good', color: 'bg-[#00F0FF]', text: 'text-[#00F0FF]' };
  return { score: 4, label: 'Strong', color: 'bg-emerald-400', text: 'text-emerald-400' };
}

function OtpSixBoxes({ value, onChange, disabled, label = '6-digit verification code' }) {
  const boxRefs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  const handleChange = (idx, char) => {
    const clean = char.replace(/\D/g, '');
    if (!clean) {
      const next = digits.slice();
      next[idx] = '';
      onChange(next.join(''));
      return;
    }
    if (clean.length > 1) {
      const pasted = clean.slice(0, 6);
      onChange(pasted);
      const focusIdx = Math.min(5, pasted.length - 1);
      boxRefs.current[focusIdx]?.focus();
      return;
    }
    const next = digits.slice();
    next[idx] = clean;
    onChange(next.join(''));
    if (idx < 5) boxRefs.current[idx + 1]?.focus();
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      boxRefs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (pasted) {
      onChange(pasted);
      const focusIdx = Math.min(5, pasted.length - 1);
      boxRefs.current[focusIdx]?.focus();
    }
  };

  return (
    <div className="flex items-center justify-center gap-2" role="group" aria-label={label}>
      {digits.map((d, idx) => (
        <input
          key={idx}
          ref={(el) => { boxRefs.current[idx] = el; }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={d}
          disabled={disabled}
          aria-label={`Digit ${idx + 1}`}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          className="w-10 h-11 text-center text-base font-orbitron font-bold rounded-lg bg-[#050810] border border-[#00F0FF]/40 text-white focus:outline-none focus:border-[#00F0FF] focus:ring-1 focus:ring-[#00F0FF]"
        />
      ))}
    </div>
  );
}

export default function ProfileView({ user, onUpdateUser, onAccountDeleted }) {
  const [liveStats, setLiveStats] = useState(null);
  const [toast, setToast] = useState(null);

  // Loaded baseline for personal details
  const [savedDetails, setSavedDetails] = useState({
    fullname: user?.fullname || '',
    username: user?.username || '',
    phone: user?.phone || ''
  });

  // Personal details edit state
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [fullname, setFullname] = useState(user?.fullname || '');
  const [usernameInput, setUsernameInput] = useState(user?.username || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [detailsError, setDetailsError] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);
  const firstEditInputRef = useRef(null);

  // Email change flow
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailStep, setEmailStep] = useState('input'); // 'input' | 'otp'
  const [newEmail, setNewEmail] = useState('');
  const [emailOtp, setEmailOtp] = useState('');
  const [emailError, setEmailError] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailExpirySecs, setEmailExpirySecs] = useState(0);
  const [emailResendCooldown, setEmailResendCooldown] = useState(0);

  // Password change flow
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // 2FA state
  const [twoFa, setTwoFa] = useState(Boolean(user?.twoFactorEnabled));
  const [lastAdminAction, setLastAdminAction] = useState(null);
  const [twoFaModalOpen, setTwoFaModalOpen] = useState(false);
  const [twoFaOtp, setTwoFaOtp] = useState('');
  const [twoFaError, setTwoFaError] = useState('');
  const [twoFaLoading, setTwoFaLoading] = useState(false);
  const [twoFaExpirySecs, setTwoFaExpirySecs] = useState(0);

  // Avatar state
  const fileInputRef = useRef(null);
  const [avatarPreviewDataUrl, setAvatarPreviewDataUrl] = useState(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [confirmRemoveAvatar, setConfirmRemoveAvatar] = useState(false);

  // Purge / Delete account modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmUsername, setDeleteConfirmUsername] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  const showToast = useCallback((text, type = 'ok') => {
    setToast({ text, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // Fetch authoritative profile & stats on mount
  useEffect(() => {
    fetch('/api/profile/me', { headers: getAuthHeaders(), credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.user) {
          onUpdateUser(data.user);
          const next = {
            fullname: data.user.fullname || '',
            username: data.user.username || '',
            phone: data.user.phone || ''
          };
          setSavedDetails(next);
          setFullname(next.fullname);
          setUsernameInput(next.username);
          setPhone(next.phone);
          setTwoFa(Boolean(data.user.twoFactorEnabled));
          if ('lastAdminAction' in data) {
            setLastAdminAction(data.lastAdminAction || null);
          }
        }
      })
      .catch(console.warn);

    fetch('/api/me/stats', { headers: getAuthHeaders(), credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.stats) setLiveStats(data.stats);
      })
      .catch(console.warn);
  }, []);

  // Focus first input when entering edit mode
  useEffect(() => {
    if (isEditingDetails) {
      setTimeout(() => firstEditInputRef.current?.focus(), 20);
    }
  }, [isEditingDetails]);

  // Countdown timers for Email OTP
  useEffect(() => {
    if (emailExpirySecs <= 0 && emailResendCooldown <= 0) return;
    const timer = setInterval(() => {
      setEmailExpirySecs((s) => Math.max(0, s - 1));
      setEmailResendCooldown((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [emailExpirySecs, emailResendCooldown]);

  // Countdown timer for 2FA OTP
  useEffect(() => {
    if (twoFaExpirySecs <= 0) return;
    const timer = setInterval(() => {
      setTwoFaExpirySecs((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [twoFaExpirySecs]);

  const displayHandle = user?.username ? `@${user.username}` : '@operator';
  const initials = (user?.fullname || user?.username || 'O').trim().slice(0, 1).toUpperCase();

  // Details validation
  const trimmedFullname = fullname.trim();
  const trimmedUsername = usernameInput.trim();
  const trimmedPhone = phone.trim();

  const isDirty =
    trimmedFullname !== (savedDetails.fullname || '').trim() ||
    trimmedUsername !== (savedDetails.username || '').trim() ||
    trimmedPhone !== (savedDetails.phone || '').trim();

  const usernameValid = USERNAME_RE.test(trimmedUsername);
  const phoneValid = trimmedPhone === '' || PHONE_RE.test(trimmedPhone);
  const fullnameValid = trimmedFullname.length >= 2 && trimmedFullname.length <= 80;
  const canSaveDetails = isDirty && usernameValid && phoneValid && fullnameValid && !savingDetails;

  const handleStartEdit = () => {
    sound.click();
    setDetailsError('');
    setIsEditingDetails(true);
  };

  const handleCancelEdit = () => {
    sound.click();
    setFullname(savedDetails.fullname);
    setUsernameInput(savedDetails.username);
    setPhone(savedDetails.phone);
    setDetailsError('');
    setIsEditingDetails(false);
  };

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    if (!canSaveDetails) return;
    sound.click();
    setDetailsError('');
    setSavingDetails(true);

    try {
      const res = await fetch('/api/profile/update', {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({
          fullname: trimmedFullname,
          username: trimmedUsername,
          phone: trimmedPhone
        })
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        sound.alert();
        setDetailsError(data.error || 'Failed to update profile details.');
        return;
      }

      if (data.token) saveTokenIfPresent(data.token);
      if (data.user) {
        onUpdateUser(data.user);
        const refreshed = {
          fullname: data.user.fullname || '',
          username: data.user.username || '',
          phone: data.user.phone || ''
        };
        setSavedDetails(refreshed);
        setFullname(refreshed.fullname);
        setUsernameInput(refreshed.username);
        setPhone(refreshed.phone);
      }

      setIsEditingDetails(false);
      sound.success();
      showToast('Profile updated');
    } catch (err) {
      sound.alert();
      setDetailsError('Network error while saving profile.');
    } finally {
      setSavingDetails(false);
    }
  };

  // Email change handlers
  const openEmailModal = () => {
    sound.click();
    setNewEmail('');
    setEmailOtp('');
    setEmailError('');
    setEmailStep('input');
    setEmailModalOpen(true);
  };

  const handleRequestEmailOtp = async (e) => {
    if (e) e.preventDefault();
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setEmailError('Please enter a valid email address.');
      return;
    }
    sound.click();
    setEmailError('');
    setEmailLoading(true);

    try {
      const res = await fetch('/api/profile/email/change-request', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ newEmail: cleanEmail })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        sound.alert();
        setEmailError(data.error || 'Could not send verification code.');
        return;
      }
      setEmailStep('otp');
      setEmailOtp('');
      setEmailExpirySecs(300);
      setEmailResendCooldown(30);
      sound.success();
    } catch (err) {
      sound.alert();
      setEmailError('Network error while requesting verification code.');
    } finally {
      setEmailLoading(false);
    }
  };

  const handleConfirmEmailOtp = async (e) => {
    e.preventDefault();
    if (emailOtp.length !== 6) {
      setEmailError('Enter all 6 digits from your verification email.');
      return;
    }
    sound.click();
    setEmailError('');
    setEmailLoading(true);

    try {
      const res = await fetch('/api/profile/email/confirm', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({
          newEmail: newEmail.trim().toLowerCase(),
          code: emailOtp
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        sound.alert();
        setEmailError(data.error || 'Verification failed.');
        return;
      }
      if (data.token) saveTokenIfPresent(data.token);
      if (data.user) onUpdateUser(data.user);
      setEmailModalOpen(false);
      sound.success();
      showToast('Email address updated and verified');
    } catch (err) {
      sound.alert();
      setEmailError('Network error confirming verification code.');
    } finally {
      setEmailLoading(false);
    }
  };

  // Password change handlers
  const pwStrength = getPasswordStrength(newPassword);
  const canUpdatePassword =
    currentPassword.length > 0 &&
    newPassword.length >= 8 &&
    newPassword === confirmPassword &&
    !savingPassword;

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!canUpdatePassword) return;
    sound.click();
    setPasswordError('');
    setSavingPassword(true);

    try {
      const res = await fetch('/api/profile/password/change', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        sound.alert();
        setPasswordError(data.error || 'Failed to update password.');
        return;
      }
      if (data.token) saveTokenIfPresent(data.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      sound.success();
      showToast('Password updated. Other active sessions signed out.');
    } catch (err) {
      sound.alert();
      setPasswordError('Network error updating password.');
    } finally {
      setSavingPassword(false);
    }
  };

  // 2FA toggle handlers
  const handleToggle2fa = async () => {
    sound.click();
    if (!twoFa) {
      setTwoFaOtp('');
      setTwoFaError('');
      setTwoFaLoading(true);
      setTwoFaModalOpen(true);
      try {
        const res = await fetch('/api/profile/2fa/request', {
          method: 'POST',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          credentials: 'include'
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setTwoFaError(data.error || 'Unable to send 2FA verification code.');
        } else {
          setTwoFaExpirySecs(300);
        }
      } catch (err) {
        setTwoFaError('Network error sending 2FA verification code.');
      } finally {
        setTwoFaLoading(false);
      }
    } else {
      setTwoFaLoading(true);
      try {
        const res = await fetch('/api/profile/2fa', {
          method: 'PUT',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          credentials: 'include',
          body: JSON.stringify({ enabled: false })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setTwoFa(false);
          if (data.user) onUpdateUser(data.user);
          showToast('Two-factor authentication disabled');
        } else {
          showToast(data.error || 'Failed to disable 2FA', 'err');
        }
      } catch (err) {
        showToast('Network error disabling 2FA', 'err');
      } finally {
        setTwoFaLoading(false);
      }
    }
  };

  const handleConfirm2fa = async (e) => {
    e.preventDefault();
    if (twoFaOtp.length !== 6) {
      setTwoFaError('Enter the 6-digit code sent to your email.');
      return;
    }
    sound.click();
    setTwoFaError('');
    setTwoFaLoading(true);
    try {
      const res = await fetch('/api/profile/2fa/confirm', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ code: twoFaOtp })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        sound.alert();
        setTwoFaError(data.error || 'Invalid verification code.');
        return;
      }
      setTwoFa(true);
      if (data.user) onUpdateUser(data.user);
      setTwoFaModalOpen(false);
      sound.success();
      showToast('Two-factor authentication enabled');
    } catch (err) {
      sound.alert();
      setTwoFaError('Network error verifying 2FA code.');
    } finally {
      setTwoFaLoading(false);
    }
  };

  // Avatar handlers
  const handleAvatarFileSelected = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError('');

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setAvatarError('Please choose a PNG, JPG, or WEBP image.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setAvatarError('Image file must be 3MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;

        // Circular clip crop
        ctx.beginPath();
        ctx.arc(128, 128, 128, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, 256, 256);

        setAvatarPreviewDataUrl(canvas.toDataURL('image/png'));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleUploadAvatar = async () => {
    if (!avatarPreviewDataUrl) return;
    sound.click();
    setAvatarUploading(true);
    setAvatarError('');

    try {
      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ avatar: avatarPreviewDataUrl })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        sound.alert();
        setAvatarError(data.error || 'Failed to upload avatar.');
        return;
      }
      if (data.user) onUpdateUser(data.user);
      setAvatarPreviewDataUrl(null);
      sound.success();
      showToast('Avatar updated');
    } catch (err) {
      sound.alert();
      setAvatarError('Network error uploading avatar.');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    sound.click();
    setAvatarUploading(true);
    try {
      const res = await fetch('/api/profile/avatar', {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include'
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.user) onUpdateUser(data.user);
        setConfirmRemoveAvatar(false);
        showToast('Avatar removed');
      } else {
        showToast(data.error || 'Failed to remove avatar', 'err');
      }
    } catch (err) {
      showToast('Network error removing avatar', 'err');
    } finally {
      setAvatarUploading(false);
    }
  };

  // Account deletion handler
  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    sound.click();
    setDeleteError('');
    setDeletingAccount(true);

    try {
      const res = await fetch('/api/profile/delete', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({
          username: deleteConfirmUsername.trim(),
          password: deletePassword
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        sound.alert();
        setDeleteError(data.error || 'Unable to delete account.');
        return;
      }
      sound.alert();
      if (onAccountDeleted) onAccountDeleted();
    } catch (err) {
      sound.alert();
      setDeleteError('Network error while deleting account.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const formatCountdown = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Accessible Toast Region */}
      <div aria-live="polite" className="fixed bottom-6 right-6 z-50 pointer-events-none">
        {toast && (
          <div
            role="status"
            className={`pointer-events-auto px-4 py-3 rounded-xl border shadow-2xl font-mono text-xs flex items-center gap-2.5 ${
              toast.type === 'ok'
                ? 'bg-[#070C18] border-emerald-500/60 text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.25)]'
                : 'bg-[#070C18] border-red-500/60 text-red-400 shadow-[0_0_20px_rgba(239,68,68,0.25)]'
            }`}
          >
            {toast.type === 'ok' ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{toast.text}</span>
          </div>
        )}
      </div>

      {/* Header */}
      <div>
        <h2 className="text-xl font-orbitron font-extrabold text-white">
          OPERATOR SECURITY DOSSIER
        </h2>
        <p className="text-xs font-mono text-[#8899A6] mt-1">
          Manage your operator callsign, cryptographic credentials, and biometric security status.
        </p>
      </div>

      {/* Hero Card */}
      <div className="p-6 rounded-xl bg-gradient-to-r from-[#0A121E] to-[#070C18] border border-[#00F0FF]/30 flex flex-col sm:flex-row items-center gap-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-[110px] h-[110px] min-w-[110px] min-h-[110px] max-w-[110px] max-h-[110px] rounded-full border-2 border-[#00F0FF]/50 bg-gradient-to-tr from-[#00F0FF] to-[#00FFA3] flex items-center justify-center overflow-hidden shrink-0 shadow-[0_0_15px_rgba(0,240,255,0.4)]">
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt="Operator Avatar"
                className="w-[110px] h-[110px] min-w-[110px] min-h-[110px] max-w-[110px] max-h-[110px] object-cover rounded-full block"
              />
            ) : (
              <span className="text-3xl font-orbitron font-extrabold text-[#050810]">{initials}</span>
            )}
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <input
              id="avatar-file-input"
              type="file"
              ref={fileInputRef}
              onChange={handleAvatarFileSelected}
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1 rounded bg-[#00F0FF]/20 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF] hover:text-[#050810] transition-colors inline-flex items-center gap-1"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Change</span>
            </button>
            {user?.avatar && (
              <button
                type="button"
                onClick={() => setConfirmRemoveAvatar(true)}
                className="px-2.5 py-1 rounded bg-red-950/40 border border-red-500/40 text-red-400 hover:bg-red-900/60 transition-colors"
              >
                Remove
              </button>
            )}
          </div>
          {avatarError && <p className="text-[11px] font-mono text-red-400 text-center">{avatarError}</p>}
        </div>

        {/* Identity Details */}
        <div className="flex-1 space-y-3 text-center sm:text-left">
          <div>
            <h3 className="text-xl font-orbitron font-extrabold text-white">
              {user?.fullname || user?.username || 'Operator'}
            </h3>
            <span className="text-xs font-mono text-[#00FFA3] font-semibold">{displayHandle}</span>
          </div>

          {user?.role === 'admin' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs pt-2 border-t border-[#00F0FF]/15">
              <div>
                <span className="text-[10px] text-[#8899A6] block uppercase">Role</span>
                <span className="text-purple-300 font-bold">Administrator</span>
              </div>
              <div>
                <span className="text-[10px] text-[#8899A6] block uppercase">Account Created</span>
                <span className="text-white font-bold">{(user?.createdAt || '').slice(0, 10) || '—'}</span>
              </div>
              <div>
                <span className="text-[10px] text-[#8899A6] block uppercase">Last Admin Action</span>
                <span className="text-[#00F0FF] font-bold">
                  {lastAdminAction
                    ? `${lastAdminAction.action} (${(lastAdminAction.timestamp || '').slice(0, 10)})`
                    : 'No actions yet'}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-[#8899A6] block uppercase">2FA Status</span>
                <span className={`font-bold ${twoFa ? 'text-[#00FFA3]' : 'text-amber-300'}`}>
                  {twoFa ? 'Enabled' : 'Disabled'}
                </span>
              </div>
            </div>
          ) : (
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
          )}
        </div>
      </div>

      {user?.role !== 'admin' && <ContestedBadgesCard />}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* LEFT COLUMN: Personal Details (View mode by default) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-orbitron font-bold text-white uppercase tracking-wider">
              Operator Personal Details
            </h4>
            {!isEditingDetails && (
              <button
                type="button"
                onClick={handleStartEdit}
                className="px-3 py-1.5 rounded-lg bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF] hover:text-[#050810] font-mono text-xs font-bold inline-flex items-center gap-1.5 transition-all"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Details</span>
              </button>
            )}
          </div>

          <div className="p-6 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 font-mono text-xs">
            {!isEditingDetails ? (
              <dl className="space-y-4">
                <div className="pb-3 border-b border-white/5">
                  <dt className="text-[10px] text-[#8899A6] uppercase tracking-wider">Operator Full Name</dt>
                  <dd className="text-sm text-white font-semibold mt-1">{savedDetails.fullname || '—'}</dd>
                </div>
                <div className="pb-3 border-b border-white/5">
                  <dt className="text-[10px] text-[#8899A6] uppercase tracking-wider">Codename / Username</dt>
                  <dd className="text-sm text-[#00FFA3] font-semibold mt-1">{savedDetails.username || '—'}</dd>
                </div>
                <div>
                  <dt className="text-[10px] text-[#8899A6] uppercase tracking-wider">Phone Relay</dt>
                  <dd className="text-sm text-white font-semibold mt-1">{savedDetails.phone || 'Not configured'}</dd>
                </div>
              </dl>
            ) : (
              <form onSubmit={handleSaveDetails} className="space-y-4">
                {detailsError && (
                  <div className="p-2.5 rounded bg-red-950/60 border border-red-500/40 text-red-400 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{detailsError}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="profile-fullname" className="text-[#8899A6] block">
                    OPERATOR FULL NAME
                  </label>
                  <input
                    id="profile-fullname"
                    ref={firstEditInputRef}
                    type="text"
                    value={fullname}
                    onChange={(e) => setFullname(e.target.value)}
                    disabled={savingDetails}
                    className="w-full px-3 py-2 rounded bg-[#070C18] border border-[#00F0FF]/30 text-white focus:outline-none focus:border-[#00F0FF]"
                  />
                  {!fullnameValid && (
                    <p className="text-[11px] text-red-400">Full name must be 2–80 characters.</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="profile-username" className="text-[#8899A6] block">
                    CODENAME / USERNAME
                  </label>
                  <input
                    id="profile-username"
                    type="text"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    disabled={savingDetails}
                    className="w-full px-3 py-2 rounded bg-[#070C18] border border-[#00F0FF]/30 text-white focus:outline-none focus:border-[#00F0FF]"
                  />
                  {!usernameValid && (
                    <p className="text-[11px] text-red-400">
                      3–24 characters; letters, numbers, and underscores only.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="profile-phone" className="text-[#8899A6] block">
                    PHONE RELAY
                  </label>
                  <input
                    id="profile-phone"
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={savingDetails}
                    placeholder="+1 (555) 019-2834"
                    className="w-full px-3 py-2 rounded bg-[#070C18] border border-[#00F0FF]/30 text-white focus:outline-none focus:border-[#00F0FF]"
                  />
                  {!phoneValid && (
                    <p className="text-[11px] text-red-400">
                      Enter a valid phone number (7–20 digits, +, spaces, hyphens, or parentheses).
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={savingDetails}
                    className="px-4 py-2 rounded bg-white/5 border border-white/15 text-[#8899A6] hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!canSaveDetails}
                    className="px-5 py-2 rounded bg-[#00F0FF] text-[#050810] font-bold hover:bg-[#00F0FF]/85 disabled:opacity-40 disabled:cursor-not-allowed transition-all inline-flex items-center gap-2"
                  >
                    {savingDetails && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{savingDetails ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Cryptographic Security + Change Password */}
        <div className="space-y-6">
          {/* Cryptographic Security Card */}
          <div className="p-6 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-4 font-mono text-xs">
            <h4 className="text-sm font-orbitron font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#00F0FF]" />
              <span>Cryptographic Security</span>
            </h4>

            {/* Two-Factor Auth Real Toggle */}
            <div className="p-3.5 rounded bg-[#070C18] border border-white/5 flex items-center justify-between gap-3">
              <div>
                <span className="text-white block font-semibold">Two-Factor Authentication</span>
                <span className="text-[11px] text-[#8899A6]">
                  {twoFa ? 'Email OTP verification active' : 'Verify email code to enable'}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                  twoFa
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                    : 'bg-white/5 text-[#8899A6] border-white/10'
                }`}>
                  {twoFa ? 'ENABLED' : 'DISABLED'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={twoFa}
                  aria-label="Toggle Two-Factor Authentication"
                  disabled={twoFaLoading}
                  onClick={handleToggle2fa}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#00F0FF] ${
                    twoFa ? 'bg-emerald-500' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      twoFa ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Relay Email Coordinates (read-only + Change email button) */}
            <div className="p-3.5 rounded bg-[#070C18] border border-white/5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-white font-semibold">Relay Email Coordinates</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 font-bold">
                    VERIFIED
                  </span>
                </div>
                <span className="text-[11px] text-[#8899A6] block truncate mt-0.5">
                  {user?.email || 'No email configured'}
                </span>
              </div>
              <button
                type="button"
                onClick={openEmailModal}
                className="px-3 py-1.5 rounded bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] hover:bg-[#00F0FF] hover:text-[#050810] font-bold shrink-0 transition-colors"
              >
                Change email
              </button>
            </div>

            {/* Purge Credentials */}
            <div className="p-3.5 rounded bg-red-950/20 border border-red-500/30 text-red-400 flex items-center justify-between gap-3">
              <div>
                <span className="font-bold block">Purge Credentials</span>
                <span className="text-[11px] text-red-400/80">Permanent operator record wipe</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.alert();
                  setDeleteConfirmUsername('');
                  setDeletePassword('');
                  setDeleteError('');
                  setDeleteModalOpen(true);
                }}
                className="px-3 py-1.5 rounded bg-red-950/60 border border-red-500 text-red-400 font-bold hover:bg-red-900/60 transition-colors shrink-0"
              >
                Delete
              </button>
            </div>
          </div>

          {/* Change Password Card */}
          <form onSubmit={handleChangePassword} className="p-6 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 space-y-4 font-mono text-xs">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-orbitron font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#00F0FF]" />
                <span>Change Password</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="text-[11px] text-[#8899A6] hover:text-[#00F0FF] inline-flex items-center gap-1"
              >
                {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showPasswords ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            {passwordError && (
              <div className="p-2.5 rounded bg-red-950/60 border border-red-500/40 text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="pw-current" className="text-[#8899A6] block">CURRENT PASSWORD</label>
              <input
                id="pw-current"
                type={showPasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={savingPassword}
                autoComplete="current-password"
                className="w-full px-3 py-2 rounded bg-[#070C18] border border-[#00F0FF]/20 text-white focus:outline-none focus:border-[#00F0FF]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pw-new" className="text-[#8899A6] block">NEW PASSWORD (MIN 8 CHARS)</label>
              <input
                id="pw-new"
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={savingPassword}
                autoComplete="new-password"
                className="w-full px-3 py-2 rounded bg-[#070C18] border border-[#00F0FF]/20 text-white focus:outline-none focus:border-[#00F0FF]"
              />
              {newPassword && (
                <div className="space-y-1 pt-1">
                  <div className="grid grid-cols-4 gap-1.5 h-1.5">
                    {[1, 2, 3, 4].map((lvl) => (
                      <div
                        key={lvl}
                        className={`rounded-full transition-colors ${
                          pwStrength.score >= lvl ? pwStrength.color : 'bg-white/10'
                        }`}
                      />
                    ))}
                  </div>
                  <span className={`text-[10px] font-bold ${pwStrength.text}`}>
                    Strength: {pwStrength.label}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pw-confirm" className="text-[#8899A6] block">CONFIRM NEW PASSWORD</label>
              <input
                id="pw-confirm"
                type={showPasswords ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={savingPassword}
                autoComplete="new-password"
                className="w-full px-3 py-2 rounded bg-[#070C18] border border-[#00F0FF]/20 text-white focus:outline-none focus:border-[#00F0FF]"
              />
              {confirmPassword && newPassword !== confirmPassword && (
                <p className="text-[11px] text-red-400">Passwords do not match.</p>
              )}
            </div>

            <button
              type="submit"
              disabled={!canUpdatePassword}
              className="w-full py-2.5 rounded bg-[#00F0FF] text-[#050810] font-bold hover:bg-[#00F0FF]/85 disabled:opacity-40 disabled:cursor-not-allowed transition-all inline-flex items-center justify-center gap-2"
            >
              {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{savingPassword ? 'Updating Password...' : 'Update Password'}</span>
            </button>
          </form>
        </div>
      </div>

      {/* ================================================================== */}
      {/* MODAL: EMAIL CHANGE + 6-BOX OTP                                    */}
      {/* ================================================================== */}
      {emailModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="email-modal-title"
        >
          <div className="w-full max-w-md p-6 rounded-2xl bg-[#070C18] border border-[#00F0FF]/40 shadow-2xl font-mono text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 id="email-modal-title" className="text-sm font-orbitron font-bold text-white flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#00F0FF]" />
                <span>CHANGE RELAY EMAIL</span>
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setEmailModalOpen(false)}
                className="text-[#8899A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {emailError && (
              <div className="p-2.5 rounded bg-red-950/60 border border-red-500/40 text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{emailError}</span>
              </div>
            )}

            {emailStep === 'input' ? (
              <form onSubmit={handleRequestEmailOtp} className="space-y-4">
                <p className="text-[#8899A6] leading-relaxed">
                  Enter your new email address. We will send a 6-digit verification code to that address. Your current email (<span className="text-white">{user?.email}</span>) will remain active until confirmed.
                </p>
                <div className="space-y-1.5">
                  <label htmlFor="new-email-input" className="text-[#8899A6] block">NEW EMAIL ADDRESS</label>
                  <input
                    id="new-email-input"
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    disabled={emailLoading}
                    placeholder="operator.new@domain.com"
                    className="w-full px-3 py-2 rounded bg-[#0A121E] border border-[#00F0FF]/30 text-white focus:outline-none focus:border-[#00F0FF]"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEmailModalOpen(false)}
                    className="px-4 py-2 rounded bg-white/5 text-[#8899A6] hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={emailLoading || !newEmail.trim()}
                    className="px-4 py-2 rounded bg-[#00F0FF] text-[#050810] font-bold disabled:opacity-40 inline-flex items-center gap-2"
                  >
                    {emailLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Send verification code</span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleConfirmEmailOtp} className="space-y-4">
                <p className="text-[#8899A6] leading-relaxed">
                  Enter the 6-digit code sent to <span className="text-[#00F0FF] font-semibold">{newEmail}</span>.
                </p>

                <OtpSixBoxes value={emailOtp} onChange={setEmailOtp} disabled={emailLoading || emailExpirySecs === 0} />

                <div className="flex items-center justify-between text-[11px] text-[#8899A6]">
                  <span>
                    {emailExpirySecs > 0
                      ? `Expires in ${formatCountdown(emailExpirySecs)}`
                      : <span className="text-red-400">Code expired — request a new one</span>}
                  </span>
                  <button
                    type="button"
                    disabled={emailResendCooldown > 0 || emailLoading}
                    onClick={() => handleRequestEmailOtp()}
                    className="text-[#00F0FF] hover:underline disabled:opacity-40 disabled:no-underline"
                  >
                    {emailResendCooldown > 0 ? `Resend in ${emailResendCooldown}s` : 'Resend code'}
                  </button>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEmailStep('input')}
                    className="px-4 py-2 rounded bg-white/5 text-[#8899A6] hover:text-white"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={emailLoading || emailOtp.length !== 6 || emailExpirySecs === 0}
                    className="px-4 py-2 rounded bg-[#00ff9c] text-[#050810] font-bold disabled:opacity-40 inline-flex items-center gap-2"
                  >
                    {emailLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Confirm Email</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: 2FA ENABLE OTP VERIFICATION                                 */}
      {/* ================================================================== */}
      {twoFaModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="twofa-modal-title"
        >
          <div className="w-full max-w-md p-6 rounded-2xl bg-[#070C18] border border-[#00F0FF]/40 shadow-2xl font-mono text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 id="twofa-modal-title" className="text-sm font-orbitron font-bold text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#00F0FF]" />
                <span>ENABLE TWO-FACTOR AUTH</span>
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setTwoFaModalOpen(false)}
                className="text-[#8899A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {twoFaError && (
              <div className="p-2.5 rounded bg-red-950/60 border border-red-500/40 text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{twoFaError}</span>
              </div>
            )}

            <form onSubmit={handleConfirm2fa} className="space-y-4">
              <p className="text-[#8899A6] leading-relaxed">
                Enter the 6-digit verification code sent to <span className="text-white">{user?.email}</span> to enable Two-Factor Authentication.
              </p>

              <OtpSixBoxes value={twoFaOtp} onChange={setTwoFaOtp} disabled={twoFaLoading} />

              <p className="text-[11px] text-[#8899A6] text-center">
                {twoFaExpirySecs > 0 ? `Code expires in ${formatCountdown(twoFaExpirySecs)}` : 'Requesting code...'}
              </p>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTwoFaModalOpen(false)}
                  className="px-4 py-2 rounded bg-white/5 text-[#8899A6] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={twoFaLoading || twoFaOtp.length !== 6}
                  className="px-4 py-2 rounded bg-[#00ff9c] text-[#050810] font-bold disabled:opacity-40 inline-flex items-center gap-2"
                >
                  {twoFaLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Verify &amp; Enable 2FA</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: AVATAR CROP PREVIEW                                         */}
      {/* ================================================================== */}
      {avatarPreviewDataUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="avatar-modal-title"
        >
          <div className="w-full max-w-sm p-6 rounded-2xl bg-[#070C18] border border-[#00F0FF]/40 shadow-2xl font-mono text-xs space-y-4 text-center">
            <h3 id="avatar-modal-title" className="text-sm font-orbitron font-bold text-white">
              PREVIEW CIRCULAR AVATAR
            </h3>
            <img
              src={avatarPreviewDataUrl}
              alt="Circular Avatar Preview"
              className="w-32 h-32 rounded-full mx-auto border-2 border-[#00F0FF] object-cover"
            />
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setAvatarPreviewDataUrl(null)}
                disabled={avatarUploading}
                className="px-4 py-2 rounded bg-white/5 text-[#8899A6] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUploadAvatar}
                disabled={avatarUploading}
                className="px-5 py-2 rounded bg-[#00F0FF] text-[#050810] font-bold inline-flex items-center gap-2"
              >
                {avatarUploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{avatarUploading ? 'Uploading...' : 'Save Avatar'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: CONFIRM AVATAR REMOVE                                       */}
      {/* ================================================================== */}
      {confirmRemoveAvatar && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-avatar-title"
        >
          <div className="w-full max-w-sm p-6 rounded-2xl bg-[#070C18] border border-red-500/40 shadow-2xl font-mono text-xs space-y-4">
            <h3 id="remove-avatar-title" className="text-sm font-orbitron font-bold text-white">
              REMOVE AVATAR?
            </h3>
            <p className="text-[#8899A6]">
              Your profile photo will be cleared and reverted to your initial monogram ({initials}).
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveAvatar(false)}
                className="px-4 py-2 rounded bg-white/5 text-[#8899A6] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRemoveAvatar}
                disabled={avatarUploading}
                className="px-4 py-2 rounded bg-red-600 text-white font-bold inline-flex items-center gap-2"
              >
                {avatarUploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Remove Avatar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL: PURGE CREDENTIALS (ACCOUNT DELETION)                        */}
      {/* ================================================================== */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="w-full max-w-md p-6 rounded-2xl bg-[#070C18] border border-red-500/50 shadow-2xl font-mono text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-red-500/20">
              <h3 id="delete-modal-title" className="text-sm font-orbitron font-bold text-red-400 flex items-center gap-2">
                <Trash2 className="w-4 h-4" />
                <span>PERMANENTLY DELETE ACCOUNT</span>
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setDeleteModalOpen(false)}
                className="text-[#8899A6] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded bg-red-950/30 border border-red-500/30 text-red-300 leading-relaxed">
              This action is <strong>irreversible</strong>. All your simulation sessions, scores, streaks, badges, and course progress will be permanently erased.
            </div>

            {deleteError && (
              <div className="p-2.5 rounded bg-red-950/60 border border-red-500/40 text-red-400 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <form onSubmit={handleDeleteAccount} className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="delete-username" className="text-[#8899A6] block">
                  TYPE YOUR USERNAME (<span className="text-white">{user?.username}</span>)
                </label>
                <input
                  id="delete-username"
                  type="text"
                  required
                  value={deleteConfirmUsername}
                  onChange={(e) => setDeleteConfirmUsername(e.target.value)}
                  disabled={deletingAccount}
                  className="w-full px-3 py-2 rounded bg-[#0A121E] border border-red-500/30 text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="delete-password" className="text-[#8899A6] block">
                  CURRENT PASSWORD
                </label>
                <input
                  id="delete-password"
                  type="password"
                  required
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  disabled={deletingAccount}
                  className="w-full px-3 py-2 rounded bg-[#0A121E] border border-red-500/30 text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(false)}
                  disabled={deletingAccount}
                  className="px-4 py-2 rounded bg-white/5 text-[#8899A6] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    deletingAccount ||
                    deleteConfirmUsername.trim().toLowerCase() !== (user?.username || '').toLowerCase() ||
                    !deletePassword
                  }
                  className="px-4 py-2 rounded bg-red-600 hover:bg-red-500 text-white font-bold disabled:opacity-40 inline-flex items-center gap-2"
                >
                  {deletingAccount && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{deletingAccount ? 'Purging...' : 'Permanently Delete'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
