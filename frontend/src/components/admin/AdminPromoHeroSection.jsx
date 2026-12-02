import React, { useEffect, useState } from 'react';
import { Megaphone, Upload, Trash2, Eye, EyeOff, Plus, CheckCircle2 } from 'lucide-react';
import { adminAuthHeaders } from '../../pages/admin/AdminLayout';
import PromoHeroBanner from '../shared/PromoHeroBanner';

export default function AdminPromoHeroSection() {
  const [promos, setPromos] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const [form, setForm] = useState({
    title: '',
    subtitle: '',
    courseSlug: 'all',
    level: 'all',
    discountPercent: 25,
    badgeText: '',
    theme: 'cyan',
    posterImage: '',
    expiresAt: '',
    active: true,
  });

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

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setMsg({ type: 'err', text: 'Poster headline title is required.' });
      return;
    }
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await fetch('/api/admin/promotions', {
        method: 'POST',
        headers: adminAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify({
          ...form,
          discountPercent: Number(form.discountPercent || 0),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMsg({ type: 'ok', text: 'Course discount poster published and reflected on learner pages!' });
        setForm({
          title: '',
          subtitle: '',
          courseSlug: 'all',
          level: 'all',
          discountPercent: 25,
          badgeText: '',
          theme: 'cyan',
          posterImage: '',
          expiresAt: '',
          active: true,
        });
        loadPromos();
      } else {
        setMsg({ type: 'err', text: data.error || 'Failed to publish poster.' });
      }
    } catch {
      setMsg({ type: 'err', text: 'Network error while saving poster.' });
    } finally {
      setSaving(false);
    }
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

  return (
    <div className="rounded-2xl border border-[#00e5ff]/25 bg-gradient-to-br from-[#0B1221] via-[#091324] to-[#0B1221] p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#00e5ff]/15 border border-[#00e5ff]/40 flex items-center justify-center text-[#00e5ff]">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">
              Course Discount Poster &amp; Hero Manager
            </h2>
            <p className="text-[11px] text-[#8899A6]">
              Publish a promotional poster &amp; discount — automatically reflects on Learner Overview, Courses, and Razorpay Checkout
            </p>
          </div>
        </div>
        <span className="text-[11px] px-2.5 py-1 rounded-full bg-[#00ff9c]/10 border border-[#00ff9c]/30 text-[#00ff9c] font-semibold">
          {promos.filter((p) => p.active).length} Active Offer(s)
        </span>
      </div>

      {/* Live Preview */}
      <div className="space-y-2">
        <div className="text-[10px] uppercase tracking-wider text-[#8899A6]">Live Learner Hero Preview</div>
        <PromoHeroBanner promo={previewPromo} previewMode={true} />
      </div>

      {msg.text && (
        <div
          className={`rounded-lg px-3.5 py-2.5 text-xs border flex items-center gap-2 ${
            msg.type === 'ok'
              ? 'bg-[#00ff9c]/10 border-[#00ff9c]/40 text-[#00ff9c]'
              : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
          }`}
        >
          {msg.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Poster Form */}
      <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
        <div className="lg:col-span-2">
          <label className="block text-[11px] text-[#8899A6] mb-1">Poster Headline *</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g., Trojan Horse Mastery — 30% OFF This Week!"
            className="w-full px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
          />
        </div>

        <div>
          <label className="block text-[11px] text-[#8899A6] mb-1">Target Course</label>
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
          <label className="block text-[11px] text-[#8899A6] mb-1">Poster Subtitle / Offer Details</label>
          <input
            type="text"
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
            placeholder="Unlock 120-day Attack + Defense lab access at a special discount."
            className="w-full px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-[#8899A6] mb-1">Level</label>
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
            <label className="block text-[11px] text-[#8899A6] mb-1">Discount %</label>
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
          <label className="block text-[11px] text-[#8899A6] mb-1">Badge Label (optional)</label>
          <input
            type="text"
            value={form.badgeText}
            onChange={(e) => setForm({ ...form, badgeText: e.target.value })}
            placeholder="FLASH SALE"
            className="w-full px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-[#8899A6] mb-1">Poster Theme</label>
            <select
              value={form.theme}
              onChange={(e) => setForm({ ...form, theme: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
            >
              <option value="cyan">Cyber Cyan</option>
              <option value="crimson">Crimson Breach</option>
              <option value="emerald">Matrix Emerald</option>
              <option value="purple">Royal Violet</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#8899A6] mb-1">Valid Until (optional)</label>
            <input
              type="date"
              value={form.expiresAt}
              onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
            />
          </div>
        </div>

        <div className="flex flex-col justify-end">
          <label className="block text-[11px] text-[#8899A6] mb-1">Poster Image URL or Upload (&lt;380 KB)</label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={form.posterImage.startsWith('data:') ? 'Uploaded image ready' : form.posterImage}
              onChange={(e) => setForm({ ...form, posterImage: e.target.value })}
              placeholder="https://... or upload"
              className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00e5ff]"
            />
            <label className="cursor-pointer px-2.5 py-2 rounded-lg border border-white/15 bg-[#050810] hover:border-[#00e5ff] text-white inline-flex items-center gap-1 shrink-0">
              <Upload className="w-3.5 h-3.5 text-[#00e5ff]" />
              <span>Upload</span>
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={handleImageFile} className="hidden" />
            </label>
          </div>
        </div>

        <div className="md:col-span-2 lg:col-span-3 flex items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-[#8899A6] cursor-pointer">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="accent-[#00e5ff]"
            />
            Publish immediately to all learners
          </label>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-[#00e5ff] text-[#050810] font-bold inline-flex items-center gap-1.5 hover:brightness-110 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Publishing...' : 'Publish Course Poster'}
          </button>
        </div>
      </form>

      {/* Existing Posters */}
      {!loading && promos.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="text-[11px] text-[#8899A6] uppercase tracking-wider">Saved Course Posters ({promos.length})</div>
          <div className="grid md:grid-cols-2 gap-2.5">
            {promos.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-white/10 bg-[#050810] p-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        p.active ? 'bg-[#00ff9c]/15 text-[#00ff9c]' : 'bg-white/10 text-[#8899A6]'
                      }`}
                    >
                      {p.active ? 'LIVE' : 'HIDDEN'}
                    </span>
                    <span className="text-white font-semibold truncate">{p.title}</span>
                  </div>
                  <div className="text-[11px] text-[#8899A6] truncate">
                    {p.courseTitle || p.courseSlug} · {p.level} · {p.discountPercent}% OFF
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleActive(p)}
                    title={p.active ? 'Hide poster' : 'Publish poster'}
                    className="p-1.5 rounded-lg border border-white/10 text-[#8899A6] hover:text-white"
                  >
                    {p.active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-[#00ff9c]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    title="Delete poster"
                    className="p-1.5 rounded-lg border border-white/10 text-[#8899A6] hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
