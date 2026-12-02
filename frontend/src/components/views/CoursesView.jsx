import React, { useState, useEffect } from 'react';
import { GraduationCap, Clock, Award, ChevronRight, Filter, Heart } from 'lucide-react';
import { sound } from '../../utils/sound';
import PromoHeroBanner from '../shared/PromoHeroBanner';

export default function CoursesView({ onSelectCourse }) {
  const [courses, setCourses] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [ratingMap, setRatingMap] = useState({});
  const [promos, setPromos] = useState([]);

  useEffect(() => {
    const token = sessionStorage.getItem('cyber_token');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    fetch('/api/courses', { headers, credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.courses) {
          setCourses(data.courses);
        }
      })
      .catch((err) => console.warn('Courses fetch error, using local data:', err))
      .finally(() => setLoading(false));

    fetch('/api/me/favorites', { headers, credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.favoritesMalware)) {
          setFavoriteIds(data.favoritesMalware);
        }
      })
      .catch(() => {});

    fetch('/api/ratings/summary?targetType=course')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.summaries) setRatingMap(data.summaries);
      })
      .catch(() => {});

    fetch('/api/payments/promotions')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.promotions)) setPromos(data.promotions);
      })
      .catch(() => {});
  }, []);

  const toggleFavorite = async (e, slug) => {
    e.stopPropagation();
    sound.click();
    const prev = favoriteIds;
    const isFav = prev.includes(slug);
    const optimistic = isFav ? prev.filter((id) => id !== slug) : [...prev, slug];
    setFavoriteIds(optimistic);

    try {
      const res = await fetch('/api/favorites/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'malware', itemId: slug })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFavoriteIds(prev);
      } else if (Array.isArray(data.favoritesMalware)) {
        setFavoriteIds(data.favoritesMalware);
      }
    } catch {
      setFavoriteIds(prev);
    }
  };

  const filteredCourses = courses.filter((c) => {
    const levelOk = filter === 'ALL' || c.level?.toUpperCase() === filter;
    const catOk = categoryFilter === 'ALL' || c.category === categoryFilter;
    const q = searchTerm.trim().toLowerCase();
    const qOk = !q || `${c.title} ${c.description} ${c.category}`.toLowerCase().includes(q);
    return levelOk && catOk && qOk;
  });

  const getLevelBadgeClass = (lvl) => {
    switch (lvl?.toLowerCase()) {
      case 'beginner': return 'text-emerald-400 bg-emerald-950/50 border-emerald-500/30';
      case 'intermediate': return 'text-[#00F0FF] bg-[#00F0FF]/10 border-[#00F0FF]/30';
      case 'advanced': return 'text-red-400 bg-red-950/50 border-red-500/30';
      default: return 'text-amber-400 bg-amber-950/50 border-amber-500/30';
    }
  };

  const getCourseDiscount = (slug) => {
    let best = 0;
    for (const p of promos) {
      if ((p.courseSlug === 'all' || p.courseSlug === slug) && Number(p.discountPercent || 0) > best) {
        best = Number(p.discountPercent);
      }
    }
    return best;
  };

  return (
    <div className="space-y-6">
      {promos.length > 0 && (
        <PromoHeroBanner
          promo={promos[0]}
          onSelectCourse={(path) => {
            sound.click();
            if (path.startsWith('/courses/')) onSelectCourse(path.replace('/courses/', ''));
          }}
        />
      )}

      {/* Catalog Header & Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-orbitron font-extrabold text-white tracking-wide">
            CYBER DEFENSE CURRICULUM
          </h2>
          <p className="text-xs font-mono text-[#8899A6] mt-1">
            Master tactical malware defense through progressive lessons and live sandbox containment.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search 40 courses..."
            className="px-3 py-1.5 rounded-lg bg-[#0A121E] border border-[#00F0FF]/20 font-mono text-xs text-white focus:outline-none focus:border-[#00F0FF]"
          />
          <div className="flex items-center gap-1.5 p-1 rounded-lg bg-[#0A121E] border border-[#00F0FF]/20 font-mono text-xs">
            {['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED'].map((lvl) => (
              <button
                key={lvl}
                onClick={() => { sound.click(); setFilter(lvl); }}
                className={`px-3 py-1.5 rounded-md transition-all ${
                  filter === lvl
                    ? 'bg-[#00F0FF] text-[#050810] font-bold shadow-[0_0_8px_rgba(0,240,255,0.4)]'
                    : 'text-[#8899A6] hover:text-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex flex-wrap gap-2 font-mono text-xs">
        {['ALL', 'Malware', 'Network', 'Web App', 'Identity & Social', 'Enterprise'].map((cat) => (
          <button
            key={cat}
            onClick={() => { sound.click(); setCategoryFilter(cat); }}
            className={`px-3 py-1 rounded-lg border transition ${
              categoryFilter === cat
                ? 'bg-[#00FFA3]/15 border-[#00FFA3]/50 text-[#00FFA3] font-bold'
                : 'bg-[#0A121E]/60 border-white/10 text-[#8899A6] hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Courses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCourses.map((c) => (
          <div
            key={c.slug}
            onClick={() => { sound.click(); onSelectCourse(c.slug); }}
            className="p-5 rounded-xl bg-[#0A121E]/80 border border-[#00F0FF]/20 hover:border-[#00F0FF]/60 hover:shadow-[0_4px_25px_rgba(0,240,255,0.15)] transition-all cursor-pointer flex flex-col justify-between group"
          >
            <div>
              {/* Level Badge & Favorite Heart */}
              <div className="flex items-center justify-between mb-3">
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded border font-bold uppercase ${getLevelBadgeClass(c.level)}`}>
                  {c.level}
                </span>
                <div className="flex items-center gap-2">
                  {getCourseDiscount(c.slug) > 0 && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#00ff9c]/15 border border-[#00ff9c]/40 text-[#00ff9c] font-bold">
                      {getCourseDiscount(c.slug)}% OFF
                    </span>
                  )}
                  {ratingMap[c.slug] && (
                    <span className="text-[11px] font-mono text-amber-400 font-semibold">
                      ★ {ratingMap[c.slug].ratingAvg.toFixed(1)} ({ratingMap[c.slug].ratingCount})
                    </span>
                  )}
                  <span className="text-[11px] font-mono text-[#00FFA3] font-semibold">
                    {c.unlockedCount > 0 ? `${c.unlockedCount}/3 Unlocked` : `From ₹${c.minPriceInr || 199}`}
                  </span>
                  <button
                    type="button"
                    aria-label={favoriteIds.includes(c.slug) ? `Remove ${c.title} from favorites` : `Add ${c.title} to favorites`}
                    onClick={(e) => toggleFavorite(e, c.slug)}
                    className="p-1.5 rounded-lg bg-[#070C18] border border-white/10 hover:border-red-400/50 transition-colors"
                  >
                    <Heart
                      className={`w-4 h-4 transition-colors ${
                        favoriteIds.includes(c.slug) ? 'text-red-500 fill-red-500' : 'text-[#8899A6] hover:text-red-400'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Title & Description */}
              <h3 className="text-base font-orbitron font-bold text-white group-hover:text-[#00F0FF] transition-colors leading-snug">
                {c.title}
              </h3>
              <p className="text-xs font-mono text-[#8899A6] mt-2 line-clamp-3 leading-relaxed">
                {c.description}
              </p>
            </div>

            {/* Bottom Meta & Progress Ring */}
            <div className="pt-4 mt-4 border-t border-[#00F0FF]/15 flex items-center justify-between font-mono text-xs">
              <div className="space-y-1 text-[#8899A6] text-[11px]">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#00F0FF]" />
                  <span>{c.estimatedMinutes} mins est.</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{c.topicsLabel || `${c.chaptersCount || c.chapters?.length || 0} Chapters`}</span>
                </div>
              </div>

              {/* Progress Ring / Percentage */}
              <div className="flex items-center gap-2">
                <div className="text-right">
                  <span className="text-xs font-bold text-white block">{c.userProgress || 0}%</span>
                  <span className="text-[10px] text-[#8899A6]">Complete</span>
                </div>
                <div className="w-8 h-8 rounded-full bg-[#070C18] border border-[#00F0FF]/40 flex items-center justify-center text-[#00F0FF] group-hover:translate-x-1 transition-transform">
                  <ChevronRight className="w-4 h-4" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
