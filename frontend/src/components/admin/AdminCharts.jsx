import React, { useState } from 'react';

export function TrendLineChart({
  title,
  subtitle,
  data = [],
  color = '#00e5ff',
  valuePrefix = '',
  valueSuffix = '',
  unitLabel = 'count',
  summaryMode = 'sum',
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const w = 540;
  const h = 165;
  const padX = 14;
  const padY = 20;
  const maxVal = Math.max(1, ...data.map((d) => Number(d.count || 0)));

  const pts = data.map((d, i) => {
    const x = data.length <= 1 ? w / 2 : padX + (i / (data.length - 1)) * (w - padX * 2);
    const y = h - padY - ((Number(d.count || 0) / maxVal) * (h - padY * 2));
    return { x, y, ...d };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    pts.length > 0
      ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(h - padY).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(h - padY).toFixed(1)} Z`
      : '';

  const totalSum = data.reduce((s, d) => s + Number(d.count || 0), 0);
  const latestVal = data.length > 0 ? Number(data[data.length - 1]?.count || 0) : 0;
  const headlineVal = summaryMode === 'latest' ? latestVal : totalSum;
  const peakVal = Math.max(0, ...data.map((d) => Number(d.count || 0)));
  const hovered = hoverIdx != null ? pts[hoverIdx] : null;
  const gradId = `grad-${title.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          {subtitle && <p className="text-xs text-[#94A3B8] mt-0.5">{subtitle}</p>}
        </div>
        <div className="text-right tabular-nums">
          <div className="text-base font-semibold" style={{ color }}>
            {hovered ? `${valuePrefix}${hovered.count}${valueSuffix}` : `${valuePrefix}${headlineVal}${valueSuffix}`}
          </div>
          <div className="text-[11px] font-mono text-[#64748B]">
            {hovered ? hovered.date : `Peak ${valuePrefix}${peakVal}${valueSuffix}`}
          </div>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="h-36 flex items-center justify-center text-xs text-[#64748B]">No data in selected range.</div>
      ) : (
        <div className="relative">
          {hovered && (
            <div
              className="pointer-events-none absolute -top-1 z-20 -translate-x-1/2 rounded-lg bg-[#050810]/95 border border-white/15 px-2.5 py-1.5 shadow-xl text-[11px] whitespace-nowrap"
              style={{ left: `${Math.min(88, Math.max(12, (hovered.x / w) * 100))}%` }}
            >
              <div className="font-mono text-[#94A3B8] text-[10px]">{hovered.date}</div>
              <div className="font-semibold text-white">
                {valuePrefix}{hovered.count}{valueSuffix} <span className="text-[#64748B] font-normal">{unitLabel}</span>
              </div>
              {hovered.revenueInr !== undefined && (
                <div className="font-mono text-[10px] text-[#00ff9c]">
                  ₹{hovered.revenueInr} · {hovered.paidCount || 0} paid / {hovered.failedCount || 0} failed
                </div>
              )}
            </div>
          )}

          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36 overflow-visible">
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.25" />
                <stop offset="100%" stopColor={color} stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75, 1].map((r) => (
              <line
                key={r}
                x1={padX}
                x2={w - padX}
                y1={h - padY - r * (h - padY * 2)}
                y2={h - padY - r * (h - padY * 2)}
                stroke="rgba(255,255,255,0.05)"
                strokeDasharray="3 3"
              />
            ))}
            {hovered && (
              <line
                x1={hovered.x}
                x2={hovered.x}
                y1={padY / 2}
                y2={h - padY}
                stroke="rgba(255,255,255,0.22)"
                strokeDasharray="2 2"
              />
            )}
            {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
            {linePath && <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />}
            {pts.map((p, idx) => (
              <g key={p.date || idx}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={hoverIdx === idx ? 4.5 : 2}
                  fill={hoverIdx === idx ? '#ffffff' : color}
                  stroke={color}
                  strokeWidth="1.5"
                />
                <rect
                  x={p.x - Math.max(8, w / Math.max(1, pts.length) / 2)}
                  y={0}
                  width={Math.max(16, w / Math.max(1, pts.length))}
                  height={h}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
              </g>
            ))}
          </svg>
          <div className="flex justify-between text-[10px] font-mono text-[#64748B] pt-1">
            <span>{data[0]?.date}</span>
            <span>{data[Math.floor(data.length / 2)]?.date}</span>
            <span>{data[data.length - 1]?.date}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function RevenueBarChart({
  data = [],
  title = 'Monthly Revenue',
  subtitle = 'Verified Razorpay collections (INR)',
  valueKey = 'revenueInr',
  valuePrefix = '₹',
  countKey = 'paidCount',
  countLabel = 'orders',
  summaryLabel = '6-month total',
}) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const maxRev = Math.max(1, ...data.map((d) => Number(d[valueKey] || 0)));
  const totalRev = data.reduce((s, d) => s + Number(d[valueKey] || 0), 0);

  return (
    <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">{title}</h3>
          <p className="text-xs text-[#94A3B8] mt-0.5">{subtitle}</p>
        </div>
        <div className="text-right tabular-nums">
          <div className="text-base font-semibold text-[#00ff9c]">
            {valuePrefix}{hoverIdx != null ? data[hoverIdx]?.[valueKey] || 0 : totalRev}
          </div>
          <div className="text-[11px] font-mono text-[#64748B]">
            {hoverIdx != null ? `${data[hoverIdx]?.month} · ${data[hoverIdx]?.[countKey] || 0} ${countLabel}` : summaryLabel}
          </div>
        </div>
      </div>

      <div className="h-36 flex items-end gap-2.5 pt-6 relative">
        {data.map((m, idx) => {
          const val = Number(m[valueKey] || 0);
          const pct = Math.max(5, Math.round((val / maxRev) * 100));
          const isHover = hoverIdx === idx;
          return (
            <div
              key={m.month}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="relative flex-1 flex flex-col items-center justify-end gap-1.5 h-full cursor-pointer group"
            >
              {isHover && (
                <div className="pointer-events-none absolute -top-2 z-20 rounded-md bg-[#050810]/95 border border-white/15 px-2 py-1 shadow-xl text-[10px] whitespace-nowrap font-mono">
                  <span className="text-[#00ff9c] font-bold">{valuePrefix}{val}</span> · {m[countKey] || 0} {countLabel}
                </div>
              )}
              <div className="text-[10px] font-mono text-[#64748B] group-hover:text-white transition">
                {val > 0 ? `${valuePrefix}${val}` : '0'}
              </div>
              <div className="w-full flex-1 flex items-end">
                <div
                  className={`w-full rounded-t-md transition-all duration-200 ${
                    isHover
                      ? 'bg-[#00ff9c]'
                      : 'bg-gradient-to-t from-[#00ff9c]/45 to-[#00e5ff]/85'
                  }`}
                  style={{ height: `${val > 0 ? pct : 6}%` }}
                />
              </div>
              <span className="text-[10px] font-mono text-[#64748B]">{m.month.slice(5)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HorizontalRankChart({ title, subtitle, items = [], valueKey, labelKey = 'title', suffix = '', accentColor = '#00e5ff' }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const maxVal = Math.max(1, ...items.map((x) => Number(x[valueKey] || 0)));

  return (
    <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] space-y-3.5">
      <div>
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        {subtitle && <p className="text-xs text-[#94A3B8] mt-0.5">{subtitle}</p>}
      </div>

      {items.length === 0 ? (
        <div className="py-8 text-center text-xs text-[#64748B]">No recorded activity yet.</div>
      ) : (
        <div className="space-y-2.5">
          {items.slice(0, 7).map((item, i) => {
            const val = Number(item[valueKey] || 0);
            const widthPct = maxVal > 0 ? Math.max(val > 0 ? 6 : 2, Math.round((val / maxVal) * 100)) : 2;
            const isHover = hoverIdx === i;
            return (
              <div
                key={item.slug || item.id || i}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                className="space-y-1 text-xs rounded-md px-1.5 py-0.5 -mx-1.5 hover:bg-white/[0.03] transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#CBD5E1] truncate" title={item[labelKey]}>
                    {item[labelKey]}
                  </span>
                  <span className="font-mono font-semibold tabular-nums shrink-0" style={{ color: isHover ? '#ffffff' : accentColor }}>
                    {val}
                    {suffix}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${widthPct}%`, backgroundColor: accentColor, opacity: isHover ? 1 : 0.85 }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PaymentDonutCard({ stats = {} }) {
  const [hoveredSeg, setHoveredSeg] = useState(null);
  const paid = Number(stats.paid || 0);
  const failed = Number(stats.failed || 0);
  const processing = Number(stats.processing ?? stats.pending ?? 0);
  const refunded = Number(stats.refunded || 0);
  const total = Math.max(1, paid + failed + processing + refunded);
  const hasAny = paid + failed + processing + refunded > 0;

  const r = 42;
  const c = 2 * Math.PI * r;
  const segments = [
    { label: 'Success', count: paid, color: '#00ff9c' },
    { label: 'Processing (Hold)', count: processing, color: '#f59e0b' },
    { label: 'Failed', count: failed, color: '#fb7185' },
    { label: 'Refunded', count: refunded, color: '#a855f7' },
  ];

  let offset = 0;

  return (
    <div className="rounded-xl border border-white/[0.08] bg-gradient-to-b from-[#0E1629] to-[#080E1B] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-white">Payment Success Rate</h3>
        <p className="text-xs text-[#94A3B8] mt-0.5">Razorpay order outcome split</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-28 h-28 shrink-0">
          <svg viewBox="0 0 110 110" className="w-full h-full -rotate-90">
            <circle cx="55" cy="55" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="11" />
            {hasAny &&
              segments.map((seg) => {
                const len = (seg.count / total) * c;
                const el =
                  seg.count > 0 ? (
                    <circle
                      key={seg.label}
                      cx="55"
                      cy="55"
                      r={r}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={hoveredSeg?.label === seg.label ? '13' : '11'}
                      strokeDasharray={`${len} ${c - len}`}
                      strokeDashoffset={-offset}
                      className="cursor-pointer transition-all"
                      onMouseEnter={() => setHoveredSeg(seg)}
                      onMouseLeave={() => setHoveredSeg(null)}
                    />
                  ) : null;
                offset += len;
                return el;
              })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center tabular-nums">
            <span className="text-base font-semibold text-white">
              {hoveredSeg ? hoveredSeg.count : `${stats.successRate ?? 0}%`}
            </span>
            <span className="text-[10px] font-mono text-[#64748B] uppercase">
              {hoveredSeg ? hoveredSeg.label : 'Success'}
            </span>
          </div>
        </div>

        <div className="flex-1 min-w-[140px] space-y-1.5 text-xs">
          {segments.map((seg) => (
            <div
              key={seg.label}
              onMouseEnter={() => setHoveredSeg(seg)}
              onMouseLeave={() => setHoveredSeg(null)}
              className="flex items-center justify-between rounded px-2 py-1 -mx-2 hover:bg-white/[0.04] cursor-pointer transition"
            >
              <div className="flex items-center gap-2 text-[#CBD5E1]">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: seg.color }} />
                <span>{seg.label}</span>
              </div>
              <span className="font-mono font-semibold text-white tabular-nums">{seg.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
