import React, { useState } from 'react';
import { Sparkles, Tag, ArrowRight, Clock, Eye, X, CheckCircle2, ShieldCheck } from 'lucide-react';

const THEME_STYLES = {
  cyan: {
    border: 'border-[#00e5ff]/40',
    bg: 'from-[#071526] via-[#0B1221] to-[#051E2E]',
    badge: 'bg-[#00e5ff]/15 text-[#00e5ff] border-[#00e5ff]/40',
    cta: 'bg-[#00e5ff] text-[#050810] hover:brightness-110',
    secondary: 'border-[#00e5ff]/40 text-[#00e5ff] hover:bg-[#00e5ff]/10',
    accent: 'text-[#00e5ff]',
  },
  crimson: {
    border: 'border-rose-500/40',
    bg: 'from-[#1F0B16] via-[#0B1221] to-[#260918]',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-400/40',
    cta: 'bg-rose-500 text-white hover:brightness-110',
    secondary: 'border-rose-400/40 text-rose-300 hover:bg-rose-500/10',
    accent: 'text-rose-400',
  },
  emerald: {
    border: 'border-[#00ff9c]/40',
    bg: 'from-[#061D17] via-[#0B1221] to-[#07261C]',
    badge: 'bg-[#00ff9c]/15 text-[#00ff9c] border-[#00ff9c]/40',
    cta: 'bg-[#00ff9c] text-[#050810] hover:brightness-110',
    secondary: 'border-[#00ff9c]/40 text-[#00ff9c] hover:bg-[#00ff9c]/10',
    accent: 'text-[#00ff9c]',
  },
  purple: {
    border: 'border-purple-500/40',
    bg: 'from-[#170C2B] via-[#0B1221] to-[#220B38]',
    badge: 'bg-purple-500/15 text-purple-300 border-purple-400/40',
    cta: 'bg-purple-500 text-white hover:brightness-110',
    secondary: 'border-purple-400/40 text-purple-300 hover:bg-purple-500/10',
    accent: 'text-purple-300',
  },
};

export default function PromoHeroBanner({ promo, onSelectCourse, previewMode = false }) {
  const [offerModalOpen, setOfferModalOpen] = useState(false);

  if (!promo) return null;
  const st = THEME_STYLES[promo.theme] || THEME_STYLES.cyan;
  const hasDiscount = Number(promo.discountPercent || 0) > 0;
  const targetCourseUrl =
    promo.courseSlug && promo.courseSlug !== 'all'
      ? `/courses/${promo.courseSlug}`
      : '/courses';

  return (
    <>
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

            <div className="flex flex-wrap items-center gap-3 pt-1">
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

              {!previewMode && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOfferModalOpen(true)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 transition ${st.secondary}`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Offer</span>
                  </button>
                  {onSelectCourse && (
                    <button
                      type="button"
                      onClick={() => onSelectCourse(targetCourseUrl)}
                      className={`px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition ${st.cta}`}
                    >
                      <span>{promo.courseSlug && promo.courseSlug !== 'all' ? 'Claim Offer & Enroll' : 'Explore Discounted Courses'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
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

      {offerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 font-mono">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#090F1D] shadow-2xl overflow-hidden text-xs">
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#060A14]">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Sparkles className={`w-4 h-4 ${st.accent}`} />
                <span>Verified Course Offer</span>
              </div>
              <button
                type="button"
                onClick={() => setOfferModalOpen(false)}
                className="p-1.5 rounded-lg border border-white/10 text-[#94A3B8] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {promo.posterImage && (
                <img
                  src={promo.posterImage}
                  alt={promo.title}
                  className="w-full h-44 object-cover rounded-xl border border-white/15 bg-[#050810]"
                />
              )}
              <div>
                <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.badge}`}>
                  {promo.badgeText || (hasDiscount ? `${promo.discountPercent}% OFF` : 'PROMOTION')}
                </span>
                <h4 className="text-base font-orbitron font-bold text-white mt-2">{promo.title}</h4>
                {promo.subtitle && <p className="text-[#94A3B8] mt-1 leading-relaxed">{promo.subtitle}</p>}
              </div>

              <div className="rounded-xl border border-white/10 bg-[#050810] p-3.5 space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Applicable Courses</span>
                  <span className="text-white font-semibold">{promo.courseTitle || promo.courseSlug}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Learning Level</span>
                  <span className="text-[#00e5ff] uppercase font-semibold">{promo.level || 'ALL'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Discount Rate</span>
                  <span className="text-[#00ff9c] font-bold">{promo.discountPercent || 0}% OFF</span>
                </div>
                {promo.discountedPriceInr && promo.basePriceInr && (
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Server-Verified Checkout Price</span>
                    <span className="text-white font-bold">
                      <span className="line-through text-[#64748B] mr-1.5">₹{promo.basePriceInr}</span>
                      <span className="text-[#00ff9c]">₹{promo.discountedPriceInr}</span>
                    </span>
                  </div>
                )}
                {promo.expiresAt && (
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8]">Expires On</span>
                    <span className="text-amber-300 font-semibold">{promo.expiresAt.slice(0, 10)}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[#94A3B8]">
                <ShieldCheck className="w-4 h-4 text-[#00ff9c] shrink-0" />
                <span>Actual INR discount is computed server-side at Razorpay order creation (120-day level access).</span>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setOfferModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg border border-white/10 text-[#94A3B8] hover:text-white"
                >
                  Close
                </button>
                {onSelectCourse && (
                  <button
                    type="button"
                    onClick={() => {
                      setOfferModalOpen(false);
                      onSelectCourse(targetCourseUrl);
                    }}
                    className={`px-4 py-2 rounded-lg font-bold inline-flex items-center gap-1.5 ${st.cta}`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Go to Course</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
