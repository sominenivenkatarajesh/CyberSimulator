import React, { useEffect, useState } from 'react';
import { Megaphone, Upload, Trash2, Eye, EyeOff, Plus, CheckCircle2, Edit3, X, BarChart2, Calendar } from 'lucide-react';
import { adminAuthHeaders } from '../../pages/admin/AdminLayout';
import { TableSkeleton, EmptyState } from './AdminUI';
import PromoHeroBanner from '../shared/PromoHeroBanner';

const EMPTY_FORM = {
  title: '',
  subtitle: '',
  courseSlug: 'all',
  level: 'all',
  discountPercent: 25,
  badgeText: '',
  theme: 'cyan',
  posterImage: '',
  startsAt: '',
  expiresAt: '',
  active: true,
};

const THEME_SWATCHES = [
  { id: 'cyan', label: 'Cyan', dot: 'bg-[#00e5ff]' },
  { id: 'crimson', label: 'Crimson', dot: 'bg-rose-500' },
  { id: 'emerald', label: 'Emerald', dot: 'bg-[#00ff9c]' },
  { id: 'purple', label: 'Purple', dot: 'bg-purple-500' },
];

export default function AdminPromoHeroSection() {
  const [promos, setPromos] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [form, setForm] = useState(EMPTY_FORM);

  const loadPromos = () => {
    setLoading(true);
    fetch('/api/admin/promotions', { headers: adminAuthHeaders(), credentials: 'include' })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setPromos(d.promotions || []);
          setCourses(d.courses || []);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadPromos();
  }, []);

  const handleImageFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 380 * 1024) {
      setMsg({ type: 'err', text: 'Please choose an image smaller than 380 KB (or paste an HTTPS image URL).' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, posterImage: String(reader.result || '') }));
      setMsg({ type: '', text: '' });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setMsg({ type: 'err', text: 'Poster headline title is required.' });
      return;
    }
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      const url = editingId ? `/api/admin/promotions/${editingId}` : '/api/admin/promotions';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: adminAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify({
          ...form,
          discountPercent: Number(form.discountPercent || 0),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMsg({
          type: 'ok',
          text: editingId
            ? 'Poster updated and synced cleanly!'
            : 'Course discount poster published and reflected on learner pages!',
        });
        setForm(EMPTY_FORM);
        setEditingId(null);
        loadPromos();
      } else {
        setMsg({ type: 'err', text: data.error || 'Failed to save poster.' });
      }
    } catch {
      setMsg({ type: 'err', text: 'Network error while saving poster.' });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (promo) => {
    setEditingId(promo.id);
    setForm({
      title: promo.title || '',
      subtitle: promo.subtitle || '',
      courseSlug: promo.courseSlug || 'all',
      level: promo.level || 'all',
      discountPercent: promo.discountPercent ?? 0,
      badgeText: promo.badgeText || '',
      theme: promo.theme || 'cyan',
      posterImage: promo.posterImage || '',
      startsAt: (promo.startsAt || '').slice(0, 10),
      expiresAt: (promo.expiresAt || '').slice(0, 10),
      active: Boolean(promo.active),
    });
    setMsg({ type: '', text: '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleActive = async (promo) => {
    await fetch(`/api/admin/promotions/${promo.id}`, {
      method: 'PATCH',
      headers: adminAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ active: !promo.active }),
    });
    loadPromos();
  };

  const handleDelete = async (promoId) => {
    await fetch(`/api/admin/promotions/${promoId}`, {
      method: 'DELETE',
      headers: adminAuthHeaders(),
      credentials: 'include',
    });
    if (editingId === promoId) {
      setEditingId(null);
      setForm(EMPTY_FORM);
    }
    loadPromos();
  };

  const selectedCourseTitle =
    form.courseSlug === 'all'
      ? 'All 40 Cyber Defense Courses'
      : courses.find((c) => c.slug === form.courseSlug)?.title || form.courseSlug;

  const previewPromo = {
    ...form,
    title: form.title || 'Cyber Defense Flash Discount Poster',
    subtitle: form.subtitle || 'Highlight limited-time course discounts directly on learner dashboards & checkout.',
    courseTitle: selectedCourseTitle,
  };

  const promoStatusPill = (p) => {
    if (!p.active) return <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/10 text-[#94A3B8]">Hidden</span>;
    if (p.isExpired) return <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-rose-500/15 text-rose-300">Expired</span>;
    if (p.isScheduled) return <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-400/15 text-amber-300">Scheduled</span>;
    return <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#00ff9c]/15 text-[#00ff9c]">Live</span>;
  };

  return (
    <div className="space-y-6">
      {/* Studio Composer + Live Learner Preview */}
      <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 sm:p-6 space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#00e5ff]/10 border border-[#00e5ff]/25 flex items-center justify-center text-[#00e5ff]">
              <Megaphone className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                {editingId ? 'Edit Promotional Course Poster' : 'Course Discount Poster Studio'}
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Publish immediately or schedule windows — updates Learner Overview, Catalog, and Razorpay Checkout automatically.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }}
                className="px-3 py-1.5 rounded-lg border border-white/10 text-xs text-[#94A3B8] hover:text-white inline-flex items-center gap-1 transition"
              >
                <X className="w-3.5 h-3.5" /> Cancel Edit
              </button>
            )}
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-[#00ff9c]/10 border border-[#00ff9c]/25 text-[#00ff9c]">
              {promos.filter((p) => p.active && !p.isExpired && !p.isScheduled).length} Live
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-[#050810]/70 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span className="uppercase tracking-wider font-medium">Live Learner Preview</span>
            <span className="font-mono text-[10px] text-[#64748B]">Rendered identically on /dashboard &amp; /courses</span>
          </div>
          <PromoHeroBanner promo={previewPromo} previewMode={true} />
        </div>

        {msg.text && (
          <div
            className={`rounded-lg px-3.5 py-2.5 text-xs border flex items-center gap-2 ${
              msg.type === 'ok'
                ? 'bg-[#00ff9c]/10 border-[#00ff9c]/30 text-[#00ff9c]'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}
          >
            {msg.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{msg.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Poster Headline *</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Trojan Horse Mastery — 30% OFF This Week!"
              className="w-full px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Target Course</label>
            <select
              value={form.courseSlug}
              onChange={(e) => setForm({ ...form, courseSlug: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
            >
              <option value="all">All 40 Courses</option>
              {courses.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Subtitle / Promotional Tagline</label>
            <input
              type="text"
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              placeholder="Unlock 120-day Attack + Defense lab access at a special discount."
              className="w-full px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Level</label>
              <select
                value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
              >
                <option value="all">All Levels</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Discount %</label>
              <input
                type="number"
                min="0"
                max="90"
                value={form.discountPercent}
                onChange={(e) => setForm({ ...form, discountPercent: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Badge Label (optional)</label>
            <input
              type="text"
              value={form.badgeText}
              onChange={(e) => setForm({ ...form, badgeText: e.target.value })}
              placeholder="FLASH SALE"
              className="w-full px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Accent Theme</label>
            <div className="grid grid-cols-4 gap-1.5">
              {THEME_SWATCHES.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => setForm({ ...form, theme: sw.id })}
                  className={`py-2 px-1.5 rounded-lg border text-[11px] flex items-center justify-center gap-1.5 transition ${
                    form.theme === sw.id
                      ? 'border-white/40 bg-white/10 text-white font-medium'
                      : 'border-white/10 bg-[#050810] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${sw.dot}`} />
                  <span className="hidden sm:inline">{sw.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Schedule Start</label>
              <input
                type="date"
                value={form.startsAt}
                onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg bg-[#050810] border border-white/10 text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Expires On</label>
              <input
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                className="w-full px-2.5 py-2 rounded-lg bg-[#050810] border border-white/10 text-white"
              />
            </div>
          </div>

          <div className="md:col-span-2 lg:col-span-3">
            <label className="block text-[11px] font-medium text-[#94A3B8] mb-1">Poster Image URL or Upload (&lt;380 KB)</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={form.posterImage.startsWith('data:') ? 'Uploaded image attached' : form.posterImage}
                onChange={(e) => setForm({ ...form, posterImage: e.target.value })}
                placeholder="https://... or upload PNG/JPG/WebP"
                className="flex-1 min-w-[200px] px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
              />
              {form.posterImage && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, posterImage: '' })}
                  className="px-2.5 py-2 rounded-lg border border-white/10 text-[#94A3B8] hover:text-rose-300"
                >
                  Clear
                </button>
              )}
              <label className="cursor-pointer px-3 py-2 rounded-lg border border-white/15 bg-[#050810] hover:border-[#00e5ff] text-white inline-flex items-center gap-1.5 transition">
                <Upload className="w-3.5 h-3.5 text-[#00e5ff]" />
                <span>Upload Image</span>
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleImageFile} className="hidden" />
              </label>
            </div>
          </div>

          <div className="md:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
            <label className="inline-flex items-center gap-2 text-xs text-[#94A3B8] cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
                className="accent-[#00e5ff]"
              />
              Offer active (honors schedule window if Start Date is set)
            </label>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#00e5ff] text-[#050810] font-semibold inline-flex items-center gap-1.5 hover:brightness-110 disabled:opacity-50 transition"
            >
              <Plus className="w-4 h-4" />
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Poster'}
            </button>
          </div>
        </form>
      </div>

      {/* Saved Posters & Offer Usage Tracking */}
      <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Published &amp; Scheduled Posters ({promos.length})</h3>
        </div>

        {loading ? (
          <TableSkeleton rows={3} cols={3} />
        ) : promos.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="No promotional posters created yet"
            description="Use the Poster Studio above to highlight discounted courses on every learner's dashboard."
          />
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {promos.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-white/[0.08] bg-[#050810]/80 p-4 flex items-start justify-between gap-3 text-xs hover:border-white/15 transition"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {promoStatusPill(p)}
                    <span className="text-white font-semibold truncate">{p.title}</span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8] truncate">
                    {p.courseTitle || p.courseSlug} &middot; {p.level} &middot; <span className="text-[#00ff9c] font-semibold">{p.discountPercent}% OFF</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-[#64748B]">
                    <span className="inline-flex items-center gap-1 text-[#00e5ff]">
                      <BarChart2 className="w-3 h-3" /> {p.paidUsageCount || 0} paid ({p.usageCount || 0} orders) · ₹{p.revenueInr || 0}
                    </span>
                    {(p.startsAt || p.expiresAt) && (
                      <span className="inline-flex items-center gap-1 text-amber-300">
                        <Calendar className="w-3 h-3" /> {p.startsAt ? `${p.startsAt.slice(0, 10)} → ` : ''}{p.expiresAt ? p.expiresAt.slice(0, 10) : 'No expiry'}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(p)}
                    title="Edit poster"
                    className="p-1.5 rounded-lg border border-white/10 text-[#94A3B8] hover:text-[#00e5ff] hover:border-[#00e5ff]/30 transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(p)}
                    title={p.active ? 'Hide poster' : 'Activate poster'}
                    className="p-1.5 rounded-lg border border-white/10 text-[#94A3B8] hover:text-white transition"
                  >
                    {p.active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-[#00ff9c]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    title="Delete poster"
                    className="p-1.5 rounded-lg border border-white/10 text-[#94A3B8] hover:text-rose-400 hover:border-rose-500/30 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
