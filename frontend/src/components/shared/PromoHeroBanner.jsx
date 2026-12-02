import React from 'react';
import { Sparkles, Tag, ArrowRight, Clock } from 'lucide-react';

const THEME_STYLES = {
  cyan: {
    border: 'border-[#00e5ff]/40',
    bg: 'from-[#071526] via-[#0B1221] to-[#051E2E]',
    badge: 'bg-[#00e5ff]/15 text-[#00e5ff] border-[#00e5ff]/40',
    cta: 'bg-[#00e5ff] text-[#050810] hover:brightness-110',
    accent: 'text-[#00e5ff]',
  },
  crimson: {
    border: 'border-rose-500/40',
    bg: 'from-[#1F0B16] via-[#0B1221] to-[#260918]',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-400/40',
    cta: 'bg-rose-500 text-white hover:brightness-110',
    accent: 'text-rose-400',
  },
  emerald: {
    border: 'border-[#00ff9c]/40',
    bg: 'from-[#061D17] via-[#0B1221] to-[#07261C]',
    badge: 'bg-[#00ff9c]/15 text-[#00ff9c] border-[#00ff9c]/40',
    cta: 'bg-[#00ff9c] text-[#050810] hover:brightness-110',
    accent: 'text-[#00ff9c]',
  },
  purple: {
    border: 'border-purple-500/40',
    bg: 'from-[#170C2B] via-[#0B1221] to-[#220B38]',
    badge: 'bg-purple-500/15 text-purple-300 border-purple-400/40',
    cta: 'bg-purple-500 text-white hover:brightness-110',
    accent: 'text-purple-300',
  },
};

export default function PromoHeroBanner({ promo, onSelectCourse, previewMode = false }) {
  if (!promo) return null;
  const st = THEME_STYLES[promo.theme] || THEME_STYLES.cyan;
  const hasDiscount = Number(promo.discountPercent || 0) > 0;
  const targetCourseUrl =
    promo.courseSlug && promo.courseSlug !== 'all'
      ? `/courses/${promo.courseSlug}`
      : '/courses';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border ${st.border} bg-gradient-to-r ${st.bg} p-5 md:p-6 shadow-[0_8px_30px_rgba(0,0,0,0.5)] font-mono`}
    >
      <div className="grid md:grid-cols-[1fr_auto] gap-5 items-center">
        <div className="space-y-3 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${st.badge}`}>
              <Sparkles className="w-3.5 h-3.5" />
              {promo.badgeText || (hasDiscount ? `${promo.discountPercent}% OFF` : 'FEATURED OFFER')}
            </span>
            <span className="text-[11px] text-[#8899A6] uppercase tracking-wider">
              {promo.courseTitle || promo.courseSlug}
              {promo.level && promo.level !== 'all' ? ` · ${promo.level.toUpperCase()} LEVEL` : ' · ALL LEVELS'}
            </span>
          </div>

          <div>
            <h3 className="text-lg md:text-2xl font-orbitron font-extrabold text-white tracking-wide leading-snug">
              {promo.title}
            </h3>
            {promo.subtitle && (
              <p className="text-xs md:text-sm text-[#A9B7C6] mt-1 max-w-2xl leading-relaxed">
                {promo.subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            {hasDiscount && (
              <div className="inline-flex items-center gap-2 rounded-lg bg-[#050810]/70 border border-white/10 px-3 py-1.5 text-xs">
                <Tag className={`w-3.5 h-3.5 ${st.accent}`} />
                <span className="font-bold text-white">{promo.discountPercent}% Discount Applied</span>
                {promo.discountedPriceInr && promo.basePriceInr && (
                  <span className="text-[#8899A6]">
                    (
                    <span className="line-through text-[#8899A6]/70 mr-1">₹{promo.basePriceInr}</span>
                    <span className="text-[#00ff9c] font-bold">₹{promo.discountedPriceInr}</span>
                    )
                  </span>
                )}
              </div>
            )}

            {promo.expiresAt && (
              <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
                <Clock className="w-3.5 h-3.5" />
                Valid until {promo.expiresAt.slice(0, 10)}
              </span>
            )}

            {!previewMode && onSelectCourse && (
              <button
                type="button"
                onClick={() => onSelectCourse(targetCourseUrl)}
                className={`px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition ${st.cta}`}
              >
                <span>{promo.courseSlug && promo.courseSlug !== 'all' ? 'Claim Offer & View Course' : 'Explore Discounted Courses'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {promo.posterImage && (
          <div className="w-full md:w-64 lg:w-72 shrink-0">
            <img
              src={promo.posterImage}
              alt={promo.title}
              className="w-full h-36 md:h-40 object-cover rounded-xl border border-white/15 shadow-lg bg-[#050810]"
            />
          </div>
        )}
      </div>
    </div>
  );
}
