import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Clock,
  ChevronRight,
  Heart,
  Search,
  Map,
  CheckCircle2,
  Lock,
  Play,
  Crosshair,
  ShieldCheck,
} from 'lucide-react';
import { sound } from '../../utils/sound';
import PromoHeroBanner from '../shared/PromoHeroBanner';
import { CourseThumbnail } from '../shared/CourseArtwork';
import { peekCache, revalidateCache, setCachedEntry, invalidateCache } from '../../utils/apiCache';

const ROADMAP_STAGES = [
  {
    level: 'BEGINNER',
    title: 'STAGE 1 · BEGINNER',
    subtitle: 'Cybersecurity fundamentals & malware basics',
    accent: 'border-emerald-500/35 bg-emerald-950/15',
    badge: 'text-[#00ff9c]',
  },
  {
    level: 'INTERMEDIATE',
    title: 'STAGE 2 · INTERMEDIATE',
    subtitle: 'Malware analysis, network attacks & web security',
    accent: 'border-[#00e5ff]/35 bg-[#00e5ff]/[0.05]',
    badge: 'text-[#00e5ff]',
  },
  {
    level: 'ADVANCED',
    title: 'STAGE 3 · ADVANCED',
    subtitle: 'Threat analysis, incident response & defensive security',
    accent: 'border-purple-400/35 bg-purple-950/15',
    badge: 'text-purple-300',
  },
];

function computeModePct(comboProgress, modeKey) {
  if (!comboProgress) return 0;
  const lvls = ['beginner', 'intermediate', 'advanced'];
  const vals = lvls.map((l) => Number(comboProgress[`${l}:${modeKey}`]?.percent || 0));
  return Math.round(vals.reduce((a, b) => a + b, 0) / lvls.length);
}

export default function CoursesView({ onSelectCourse }) {
  const navigate = useNavigate();
  const cachedCourses = peekCache('courses:list', { ttlMs: 60000 });
  const cachedFavs = peekCache('me:favorites', { ttlMs: 45000 });
  const cachedRatings = peekCache('ratings:summary:course', { ttlMs: 60000 });
  const cachedPromos = peekCache('payments:promotions', { ttlMs: 60000 });

  const [courses, setCourses] = useState(() => cachedCourses?.data || []);
  const [filter, setFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [completionFilter, setCompletionFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('explore'); // 'explore' | 'roadmap'
  const [loading, setLoading] = useState(() => !cachedCourses?.data);
  const [favoriteIds, setFavoriteIds] = useState(() => cachedFavs?.data?.favoritesMalware || []);
  const [ratingMap, setRatingMap] = useState(() => cachedRatings?.data || {});
  const [promos, setPromos] = useState(() => cachedPromos?.data?.promotions || []);

  useEffect(() => {
    let active = true;
    const token = sessionStorage.getItem('cyber_token');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    revalidateCache(
      'courses:list',
      async () => {
        const res = await fetch('/api/courses', { headers, credentials: 'include' });
        const data = await res.json();
        return res.ok && data.success && Array.isArray(data.courses) ? data.courses : null;
      },
      { ttlMs: 60000 }
    )
      .then(({ data }) => {
        if (active && Array.isArray(data)) setCourses(data);
      })
      .catch((err) => console.warn('Courses fetch error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });

    revalidateCache(
      'me:favorites',
      async () => {
        const res = await fetch('/api/me/favorites', { headers, credentials: 'include' });
        const data = await res.json();
        return res.ok && data.success ? data : null;
      },
      { ttlMs: 45000 }
    )
      .then(({ data }) => {
        if (active && Array.isArray(data?.favoritesMalware)) setFavoriteIds(data.favoritesMalware);
      })
      .catch(() => {});

    revalidateCache(
      'ratings:summary:course',
      async () => {
        const res = await fetch('/api/ratings/summary?targetType=course');
        const data = await res.json();
        return res.ok && data.success && data.summaries ? data.summaries : null;
      },
      { ttlMs: 60000 }
    )
      .then(({ data }) => {
        if (active && data) setRatingMap(data);
      })
      .catch(() => {});

    revalidateCache(
      'payments:promotions',
      async () => {
        const res = await fetch('/api/payments/promotions');
        const data = await res.json();
        return res.ok && data.success ? data : null;
      },
      { ttlMs: 60000 }
    )
      .then(({ data }) => {
        if (active && Array.isArray(data?.promotions)) setPromos(data.promotions);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const toggleFavorite = async (e, slug) => {
    e.stopPropagation();
    sound.click();
    const prev = favoriteIds;
    const isFav = prev.includes(slug);
    const optimistic = isFav ? prev.filter((id) => id !== slug) : [...prev, slug];
    setFavoriteIds(optimistic);

    try {
      const token = sessionStorage.getItem('cyber_token');
      const res = await fetch('/api/favorites/toggle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({ type: 'malware', itemId: slug }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFavoriteIds(prev);
      } else if (Array.isArray(data.favoritesMalware)) {
        setFavoriteIds(data.favoritesMalware);
        const curFav = peekCache('me:favorites')?.data || {};
        setCachedEntry('me:favorites', { ...curFav, favoritesMalware: data.favoritesMalware });
        invalidateCache('overview:');
      }
    } catch {
      setFavoriteIds(prev);
    }
  };

  const openCourse = (slug, explicitMode = null) => {
    sound.click();
    const m = explicitMode || (modeFilter !== 'ALL' ? modeFilter.toLowerCase() : null);
    if (m) {
      navigate(`/courses/${slug}?mode=${m}`);
    } else if (onSelectCourse) {
      onSelectCourse(slug);
    } else {
      navigate(`/courses/${slug}`);
    }
  };

  const filteredCourses = courses.filter((c) => {
    const levelOk = filter === 'ALL' || c.level?.toUpperCase() === filter;
    const catOk = categoryFilter === 'ALL' || c.category === categoryFilter;
    const pct = Number(c.userProgress || 0);
    const atkPct = computeModePct(c.comboProgress, 'attack');
    const defPct = computeModePct(c.comboProgress, 'defense');

    let modeOk = true;
    if (modeFilter === 'ATTACK' && completionFilter === 'IN_PROGRESS') modeOk = atkPct > 0 && atkPct < 100;
    else if (modeFilter === 'DEFENSE' && completionFilter === 'IN_PROGRESS') modeOk = defPct > 0 && defPct < 100;

    let compOk = true;
    if (completionFilter === 'COMPLETED') compOk = pct >= 100;
    else if (completionFilter === 'IN_PROGRESS') compOk = pct > 0 && pct < 100;
    else if (completionFilter === 'NOT_STARTED') compOk = pct === 0;

    const q = searchTerm.trim().toLowerCase();
    const qOk = !q || `${c.title} ${c.description} ${c.category}`.toLowerCase().includes(q);
    return levelOk && catOk && modeOk && compOk && qOk;
  });

  const getLevelBadgeClass = (lvl) => {
    switch (lvl?.toLowerCase()) {
      case 'beginner':
        return 'text-emerald-400 bg-emerald-950/50 border-emerald-500/30';
      case 'intermediate':
        return 'text-[#00F0FF] bg-[#00F0FF]/10 border-[#00F0FF]/30';
      case 'advanced':
        return 'text-red-400 bg-red-950/50 border-red-500/30';
      default:
        return 'text-amber-400 bg-amber-950/50 border-amber-500/30';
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

  const getCourseStageStatus = (c) => {
    const pct = Number(c.userProgress || 0);
    if (pct >= 100) return 'completed';
    if (pct > 0 || (c.unlockedCount || 0) > 0) return 'active';
    return 'locked';
  };

  return (
    <div className="space-y-6">
      {promos.length > 0 && (
        <PromoHeroBanner
          promo={promos[0]}
          onSelectCourse={(path) => {
            sound.click();
            if (path.startsWith('/courses/')) openCourse(path.replace('/courses/', ''));
            else setViewMode('explore');
          }}
        />
      )}

      {/* Catalog Header & View Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-orbitron font-extrabold text-white tracking-wide">
            CYBER DEFENSE CURRICULUM ({courses.length || 40} COURSES)
          </h2>
          <p className="text-xs font-mono text-[#8899A6] mt-1">
            Structured Beginner-to-Advanced Learning Roadmap &amp; interactive sandbox curriculum.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <button
            type="button"
            onClick={() => { sound.click(); setViewMode('explore'); }}
            className={`px-3.5 py-2 rounded-lg border inline-flex items-center gap-1.5 transition ${
              viewMode === 'explore'
                ? 'bg-[#00F0FF] text-[#050810] border-[#00F0FF] font-bold'
                : 'bg-[#0A121E] border-white/10 text-[#8899A6] hover:text-white'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" /> Explore All 40 Courses
          </button>
          <button
            type="button"
            onClick={() => { sound.click(); setViewMode('roadmap'); }}
            className={`px-3.5 py-2 rounded-lg border inline-flex items-center gap-1.5 transition ${
              viewMode === 'roadmap'
                ? 'bg-[#00FFA3] text-[#050810] border-[#00FFA3] font-bold'
                : 'bg-[#0A121E] border-white/10 text-[#8899A6] hover:text-white'
            }`}
          >
            <Map className="w-3.5 h-3.5" /> Learning Roadmap
          </button>
        </div>
      </div>

      {/* LEARNING ROADMAP VIEW (OR INTERACTIVE 3-STAGE SUMMARY IN BOTH VIEWS) */}
      <div className="grid md:grid-cols-3 gap-4 font-mono">
        {ROADMAP_STAGES.map((stage) => {
          const stageCourses = courses.filter((c) => c.level?.toUpperCase() === stage.level);
          const doneCnt = stageCourses.filter((c) => (c.userProgress || 0) >= 100).length;
          const activeCnt = stageCourses.filter((c) => {
            const st = getCourseStageStatus(c);
            return st === 'active' || st === 'completed';
          }).length;
          const avgStagePct = stageCourses.length
            ? Math.round(stageCourses.reduce((acc, c) => acc + Number(c.userProgress || 0), 0) / stageCourses.length)
            : 0;
          const isSelected = filter === stage.level;
          return (
            <div
              key={stage.level}
              onClick={() => {
                sound.click();
                setFilter(isSelected ? 'ALL' : stage.level);
                setViewMode('explore');
              }}
              className={`cursor-pointer rounded-xl border p-4 space-y-2.5 transition-all ${stage.accent} ${
                isSelected ? 'ring-1 ring-[#00F0FF]' : 'hover:border-white/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-orbitron font-bold ${stage.badge}`}>{stage.title}</span>
                <span className="text-[11px] text-white font-bold">{stageCourses.length} tracks</span>
              </div>
              <p className="text-xs text-[#CBD5E1] leading-snug">{stage.subtitle}</p>
              <div className="space-y-1 pt-1">
                <div className="flex justify-between text-[10px] text-[#8899A6]">
                  <span>{doneCnt} Completed · {activeCnt} Unlocked/Active</span>
                  <span className={stage.badge}>{avgStagePct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-[#00e5ff] to-[#00ff9c]" style={{ width: `${avgStagePct}%` }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {viewMode === 'roadmap' ? (
        <div className="space-y-6 font-mono">
          {ROADMAP_STAGES.map((stage) => {
            const stageCourses = courses.filter((c) => c.level?.toUpperCase() === stage.level);
            return (
              <div key={stage.level} className={`rounded-xl border p-5 space-y-4 ${stage.accent}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <h3 className={`text-sm font-orbitron font-bold ${stage.badge}`}>{stage.title}</h3>
                    <p className="text-xs text-[#94A3B8] mt-0.5">{stage.subtitle}</p>
                  </div>
                  <span className="text-xs text-white font-bold">{stageCourses.length} Courses</span>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {stageCourses.map((c) => {
                    const st = getCourseStageStatus(c);
                    return (
                      <div
                        key={c.slug}
                        onClick={() => openCourse(c.slug)}
                        className="cursor-pointer rounded-xl border border-white/10 bg-[#070C18]/90 hover:border-[#00F0FF]/50 p-3.5 flex items-center justify-between gap-3 transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <CourseThumbnail category={c.category} title={c.title} compact />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">{c.title}</div>
                            <div className="text-[10px] text-[#8899A6]">
                              {c.category} · {c.userProgress || 0}% complete
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0">
                          {st === 'completed' ? (
                            <CheckCircle2 className="w-4 h-4 text-[#00ff9c]" />
                          ) : st === 'active' ? (
                            <Play className="w-4 h-4 text-[#00e5ff]" />
                          ) : (
                            <Lock className="w-4 h-4 text-[#64748B]" />
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {/* Filter Controls */}
          <div className="rounded-xl border border-[#00F0FF]/20 bg-[#0A121E]/80 p-4 space-y-3 font-mono text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-[#8899A6] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search 40 courses by name, topic, or category..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-white focus:outline-none focus:border-[#00F0FF]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#050810] border border-white/10">
                {['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED'].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => { sound.click(); setFilter(lvl); }}
                    className={`px-2.5 py-1 rounded-md transition ${
                      filter === lvl
                        ? 'bg-[#00F0FF] text-[#050810] font-bold'
                        : 'text-[#8899A6] hover:text-white'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#050810] border border-white/10">
                {[
                  { id: 'ALL', label: 'All Modes' },
                  { id: 'ATTACK', label: 'Attack' },
                  { id: 'DEFENSE', label: 'Defense' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => { sound.click(); setModeFilter(m.id); }}
                    className={`px-2.5 py-1 rounded-md transition ${
                      modeFilter === m.id
                        ? 'bg-purple-500 text-white font-bold'
                        : 'text-[#8899A6] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <select
                value={completionFilter}
                onChange={(e) => setCompletionFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#050810] border border-white/10 text-white"
              >
                <option value="ALL">All Progress</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
                <option value="NOT_STARTED">Not Started</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {['ALL', 'Malware', 'Network', 'Web App', 'Identity & Social', 'Enterprise'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => { sound.click(); setCategoryFilter(cat); }}
                    className={`px-3 py-1 rounded-lg border transition ${
                      categoryFilter === cat
                        ? 'bg-[#00FFA3]/15 border-[#00FFA3]/50 text-[#00FFA3] font-bold'
                        : 'bg-[#070C18] border-white/10 text-[#8899A6] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#8899A6]">
                Showing <strong className="text-white">{filteredCourses.length}</strong> of {courses.length} courses
              </span>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-64 rounded-xl bg-[#0A121E]/60 border border-[#00F0FF]/15" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredCourses.map((c) => {
                const pct = Number(c.userProgress || 0);
                const atkPct = computeModePct(c.comboProgress, 'attack');
                const defPct = computeModePct(c.comboProgress, 'defense');
                const ctaLabel = pct >= 100 ? 'Review Course' : pct > 0 ? 'Continue Learning' : 'Start Learning';
                return (
                  <div
                    key={c.slug}
                    onClick={() => openCourse(c.slug)}
                    className="p-5 rounded-xl bg-[#0A121E]/85 border border-[#00F0FF]/20 hover:border-[#00F0FF]/60 hover:shadow-[0_4px_25px_rgba(0,240,255,0.15)] transition-all cursor-pointer flex flex-col justify-between group"
                  >
                    <div>
                      <CourseThumbnail category={c.category} title={c.title} />

                      {/* Level Badge & Favorite Heart */}
                      <div className="flex items-center justify-between mb-2.5 gap-2">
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
                              ★ {ratingMap[c.slug].ratingAvg.toFixed(1)}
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

                      <h3 className="text-base font-orbitron font-bold text-white group-hover:text-[#00F0FF] transition-colors leading-snug">
                        {c.title}
                      </h3>
                      <p className="text-xs font-mono text-[#8899A6] mt-1.5 line-clamp-2 leading-relaxed">
                        {c.description}
                      </p>

                      {/* Mode progress pills + progress bar */}
                      <div className="mt-3 space-y-1.5 font-mono text-[10px]">
                        <div className="flex items-center justify-between text-[#94A3B8]">
                          <span className="inline-flex items-center gap-1">
                            <Crosshair className="w-3 h-3 text-rose-400" /> Attack: {atkPct}%
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3 text-[#00ff9c]" /> Defense: {defPct}%
                          </span>
                          <span className="text-[#00F0FF] font-bold">{pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#00e5ff] to-[#00ff9c] rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Bottom Meta & Action Button */}
                    <div className="pt-3.5 mt-4 border-t border-[#00F0FF]/15 flex items-center justify-between font-mono text-xs gap-2">
                      <div className="space-y-0.5 text-[#8899A6] text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3 h-3 text-[#00F0FF]" />
                          <span>{c.estimatedMinutes}m · {c.chaptersCount || c.topicsCount || 45} topics</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openCourse(c.slug);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 transition ${
                          pct > 0 && pct < 100
                            ? 'bg-[#00ff9c] text-[#050810] hover:brightness-110'
                            : 'bg-[#00F0FF]/15 border border-[#00F0FF]/40 text-[#00F0FF] group-hover:bg-[#00F0FF] group-hover:text-[#050810]'
                        }`}
                      >
                        <span>{ctaLabel}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
