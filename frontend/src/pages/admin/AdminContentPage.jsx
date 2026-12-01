import React, { useEffect, useState } from 'react';
import { adminAuthHeaders } from './AdminLayout';

export default function AdminContentPage() {
  const [items, setItems] = useState([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [prices, setPrices] = useState({ beginner: 199, intermediate: 399, advanced: 599 });
  const [priceMsg, setPriceMsg] = useState('');

  useEffect(() => {
    fetch('/api/admin/content', { headers: adminAuthHeaders(), credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.items) setItems(data.items);
      })
      .catch(() => {});

    fetch('/api/admin/pricing', { headers: adminAuthHeaders(), credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.pricing) && data.pricing.length > 0) {
          const next = { beginner: 199, intermediate: 399, advanced: 599 };
          data.pricing.forEach((p) => {
            if (p.level in next && p.priceInr) next[p.level] = p.priceInr;
          });
          setPrices(next);
        }
      })
      .catch(() => {});
  }, []);

  const handleSavePrice = async (lvl) => {
    const res = await fetch('/api/admin/pricing', {
      method: 'PATCH',
      headers: adminAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ courseSlug: 'all', level: lvl, priceInr: Number(prices[lvl]) }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setPriceMsg(`Updated all courses "${lvl}" price to ₹${data.priceInr}.`);
      setTimeout(() => setPriceMsg(''), 3500);
    }
  };

  const filtered = items.filter((item) => typeFilter === 'all' || item.type === typeFilter);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-3">
        <div className="text-xs font-bold text-white uppercase tracking-wider">Global Level Pricing (INR &middot; 120 Days Access)</div>
        {priceMsg && <div className="text-xs text-[#00ff9c]">{priceMsg}</div>}
        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          {['beginner', 'intermediate', 'advanced'].map((lvl) => (
            <div key={lvl} className="flex items-center gap-2 rounded-lg bg-[#050810] border border-white/10 p-3">
              <span className="uppercase text-[#8899A6] font-bold flex-1">{lvl} (₹)</span>
              <input
                type="number"
                min={1}
                value={prices[lvl]}
                onChange={(e) => setPrices((prev) => ({ ...prev, [lvl]: e.target.value }))}
                className="w-20 px-2 py-1 rounded bg-[#0B1221] border border-white/15 text-white"
              />
              <button
                onClick={() => handleSavePrice(lvl)}
                className="px-2.5 py-1 rounded bg-[#00e5ff]/15 border border-[#00e5ff]/40 text-[#00e5ff] font-bold"
              >
                Save
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#0B1221] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[#8899A6]">
          Sorted by lowest average rating first to surface low-rated or low-completion content.
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-3 py-2 rounded-lg bg-[#050810] border border-white/15 text-xs text-white">
          <option value="all">All Types</option>
          <option value="course">Courses</option>
          <option value="chapter">Chapters</option>
          <option value="simulator">Simulators</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[#8899A6]">
              <th className="py-2 pr-4">Title</th>
              <th className="py-2 pr-4">Type</th>
              <th className="py-2 pr-4">Parent</th>
              <th className="py-2 pr-4">Completions</th>
              <th className="py-2 pr-4">Avg Rating</th>
              <th className="py-2">Ratings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.map((item) => (
              <tr key={`${item.type}-${item.id}`}>
                <td className="py-2.5 pr-4 text-white font-semibold">{item.title}</td>
                <td className="py-2.5 pr-4 text-[#00e5ff] uppercase">{item.type}</td>
                <td className="py-2.5 pr-4 text-[#8899A6]">{item.parentTitle || '—'}</td>
                <td className="py-2.5 pr-4 text-[#00ff9c]">{item.completions}</td>
                <td className="py-2.5 pr-4 text-amber-400 font-bold">
                  {item.ratingCount > 0 ? `${item.ratingAvg.toFixed(2)}★` : '—'}
                </td>
                <td className="py-2.5 text-[#8899A6]">{item.ratingCount}</td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-[#8899A6]">No content items found.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
    </div>
  );
}
