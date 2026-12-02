import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const ACCENT_MAP = {
  cyan: {
    iconBg: 'bg-[#00e5ff]/10 border-[#00e5ff]/25 text-[#00e5ff]',
    val: 'text-white',
    trend: 'text-[#00e5ff] bg-[#00e5ff]/10 border-[#00e5ff]/20',
  },
  emerald: {
    iconBg: 'bg-[#00ff9c]/10 border-[#00ff9c]/25 text-[#00ff9c]',
    val: 'text-[#00ff9c]',
    trend: 'text-[#00ff9c] bg-[#00ff9c]/10 border-[#00ff9c]/20',
  },
  amber: {
    iconBg: 'bg-amber-400/10 border-amber-400/25 text-amber-300',
    val: 'text-amber-300',
    trend: 'text-amber-300 bg-amber-400/10 border-amber-400/20',
  },
  rose: {
    iconBg: 'bg-rose-500/10 border-rose-500/25 text-rose-400',
    val: 'text-rose-400',
    trend: 'text-rose-300 bg-rose-500/10 border-rose-500/20',
  },
  purple: {
    iconBg: 'bg-purple-500/10 border-purple-400/25 text-purple-300',
    val: 'text-purple-200',
    trend: 'text-purple-300 bg-purple-500/10 border-purple-400/20',
  },
  slate: {
    iconBg: 'bg-white/[0.06] border-white/15 text-[#E2E8F0]',
    val: 'text-white',
    trend: 'text-[#94A3B8] bg-white/[0.05] border-white/10',
  },
};

export function KpiCard({ label, value, sub, trend, icon: Icon, tone = 'cyan', to }) {
  const st = ACCENT_MAP[tone] || ACCENT_MAP.cyan;

  const content = (
    <div className="group rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-4 h-full shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] hover:border-white/20 hover:from-[#111B32] transition-all duration-150 flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#94A3B8] tracking-wide truncate">{label}</span>
        {Icon && (
          <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${st.iconBg}`}>
            <Icon className="w-3.5 h-3.5" />
          </div>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2">
        <span className={`text-xl md:text-2xl font-semibold tracking-tight tabular-nums ${st.val}`}>
          {value}
        </span>
        {trend && (
          <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border shrink-0 ${st.trend}`}>
            {trend}
          </span>
        )}
      </div>

      {sub && <div className="text-[11px] text-[#64748B] group-hover:text-[#94A3B8] transition truncate">{sub}</div>}
    </div>
  );

  return to ? <Link to={to} className="block h-full">{content}</Link> : content;
}

export function TableSkeleton({ rows = 6, cols = 6 }) {
  return (
    <div className="divide-y divide-white/[0.05] animate-pulse">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="py-3.5 px-4 grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, cIdx) => (
            <div key={cIdx} className="h-3.5 rounded bg-white/[0.06]" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="py-12 px-6 text-center flex flex-col items-center justify-center gap-2.5">
      {Icon && (
        <div className="w-11 h-11 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#64748B]">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <div className="text-sm font-medium text-white">{title}</div>
      {description && <p className="text-xs text-[#94A3B8] max-w-md">{description}</p>}
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function PaginationBar({ page, totalPages, total, showing, itemLabel = 'records', onPrev, onNext }) {
  return (
    <div className="px-4 py-3 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3 text-xs text-[#94A3B8]">
      <span className="tabular-nums">
        {typeof total === 'number' && typeof showing === 'number'
          ? `Showing ${showing} of ${total} ${itemLabel} · Page ${page} of ${totalPages}`
          : `Page ${page} of ${totalPages}`}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={onPrev}
          className="px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] hover:text-white disabled:opacity-35 disabled:pointer-events-none inline-flex items-center gap-1 transition"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Prev
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={onNext}
          className="px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] hover:text-white disabled:opacity-35 disabled:pointer-events-none inline-flex items-center gap-1 transition"
        >
          Next <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
