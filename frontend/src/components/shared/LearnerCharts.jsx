import React, { useState } from 'react';

export function LearnerWeeklyBarChart({ data = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const maxVal = Math.max(1, ...data.map((d) => Number(d.count || 0)));
  const total = data.reduce((s, d) => s + Number(d.count || 0), 0);

  return (
    <div className="rounded-xl border border-[#00F0FF]/20 bg-[#070C18] p-4 space-y-3 font-mono">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="text-xs font-orbitron font-bold text-white uppercase">Weekly Learning Activity</h4>
          <p className="text-[11px] text-[#8899A6]">Simulations, topic steps &amp; quizzes (last 7 days)</p>
        </div>
        <div className="text-right tabular-nums">
          <div className="text-sm font-bold text-[#00F0FF]">{hoverIdx != null ? data[hoverIdx]?.count || 0 : total}</div>
          <div className="text-[10px] text-[#8899A6]">{hoverIdx != null ? data[hoverIdx]?.label : '7d total'}</div>
        </div>
      </div>

      <div className="h-32 flex items-end gap-2 pt-4">
        {data.map((d, idx) => {
          const val = Number(d.count || 0);
          const hPct = val > 0 ? Math.max(10, Math.round((val / maxVal) * 100)) : 5;
          const isH = hoverIdx === idx;
          return (
            <div
              key={d.date}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="relative flex-1 flex flex-col items-center justify-end gap-1.5 h-full cursor-pointer"
            >
              {isH && (
                <div className="pointer-events-none absolute -top-2 z-20 rounded bg-[#050810] border border-white/15 px-2 py-0.5 text-[10px] whitespace-nowrap shadow-xl">
                  <span className="text-[#00F0FF] font-bold">{val}</span> ({d.simulations || 0} sim · {d.learningSteps || 0} step)
                </div>
              )}
              <div className="w-full flex-1 flex items-end">
                <div
                  className={`w-full rounded-t transition-all ${
                    isH ? 'bg-[#00ff9c]' : val > 0 ? 'bg-gradient-to-t from-[#00F0FF]/45 to-[#00FFA3]/85' : 'bg-white/[0.06]'
                  }`}
                  style={{ height: `${hPct}%` }}
                />
              </div>
              <span className="text-[10px] text-[#8899A6]">{d.day}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LearnerMonthlyAreaChart({ data = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const w = 520;
  const h = 130;
  const padX = 10;
  const padY = 16;
  const maxVal = Math.max(1, ...data.map((d) => Number(d.count || 0)));
  const total = data.reduce((s, d) => s + Number(d.count || 0), 0);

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
  const hovered = hoverIdx != null ? pts[hoverIdx] : null;

  return (
    <div className="rounded-xl border border-[#00F0FF]/20 bg-[#070C18] p-4 space-y-3 font-mono">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="text-xs font-orbitron font-bold text-white uppercase">Monthly Learning Activity</h4>
          <p className="text-[11px] text-[#8899A6]">30-day training cadence &amp; consistency</p>
        </div>
        <div className="text-right tabular-nums">
          <div className="text-sm font-bold text-[#00ff9c]">{hovered ? hovered.count : total}</div>
          <div className="text-[10px] text-[#8899A6]">{hovered ? hovered.label : '30d actions'}</div>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="h-32 flex items-center justify-center text-xs text-[#8899A6]">No monthly telemetry yet.</div>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-32 overflow-visible">
            <defs>
              <linearGradient id="learnerMonthlyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00ff9c" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#00ff9c" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {areaPath && <path d={areaPath} fill="url(#learnerMonthlyGrad)" />}
            {linePath && <path d={linePath} fill="none" stroke="#00ff9c" strokeWidth="2" strokeLinecap="round" />}
            {pts.map((p, i) => (
              <g key={p.date}>
                <circle cx={p.x} cy={p.y} r={hoverIdx === i ? 4 : 1.8} fill={hoverIdx === i ? '#ffffff' : '#00ff9c'} />
                <rect
                  x={p.x - 8}
                  y={0}
                  width={16}
                  height={h}
                  fill="transparent"
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                />
              </g>
            ))}
          </svg>
          <div className="flex justify-between text-[10px] text-[#8899A6]">
            <span>{data[0]?.label}</span>
            <span>{data[Math.floor(data.length / 2)]?.label}</span>
            <span>{data[data.length - 1]?.label}</span>
          </div>
        </div>
      )}
    </div>
  );
}
