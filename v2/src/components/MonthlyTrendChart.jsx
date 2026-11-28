import React, { useState, useRef, useMemo, useEffect } from 'react';
import { TrendingUp } from 'lucide-react';

const buildSmoothPath = (pts) => {
  if (!pts || pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
};

const formatCompactNum = (v) => {
  if (v >= 1000) return `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k`;
  return String(Math.round(v));
};

/**
 * Ultra-lightweight inline SVG Mini Sparkline for KPI Cards
 */
export const MiniSparkline = ({ values = [], color = '#10b981', idSuffix = 'kpi' }) => {
  const pathData = useMemo(() => {
    const safe = values.length >= 2 ? values : [0, ...(values.length ? values : [0])];
    const width = 84;
    const height = 28;
    const pad = 3;
    const min = Math.min(...safe);
    const max = Math.max(...safe);
    const range = max - min || 1;

    const pts = safe.map((v, idx) => ({
      x: pad + (idx / (safe.length - 1)) * (width - pad * 2),
      y: height - pad - ((v - min) / range) * (height - pad * 2)
    }));

    const line = buildSmoothPath(pts);
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${height} L ${pts[0].x.toFixed(1)} ${height} Z`;
    return { line, area, last: pts[pts.length - 1], width, height };
  }, [values]);

  return (
    <svg
      width={pathData.width}
      height={pathData.height}
      viewBox={`0 0 ${pathData.width} ${pathData.height}`}
      className="overflow-visible shrink-0 opacity-95"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`spark-${idSuffix}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={pathData.area} fill={`url(#spark-${idSuffix})`} />
      <path d={pathData.line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <circle cx={pathData.last.x} cy={pathData.last.y} r="2.6" fill={color} />
    </svg>
  );
};

/**
 * True Full-Width Responsive SVG Financial Chart (12 Months / 6 Months)
 * Uses ResizeObserver so the SVG always spans 100% of the card width edge-to-edge!
 */
export const MonthlyTrendChart = ({ fullYearSeries = [] }) => {
  const [rangeMonths, setRangeMonths] = useState(12); // 12 | 6
  const [activeIndex, setActiveIndex] = useState(null);
  const [containerWidth, setContainerWidth] = useState(960);
  const wrapRef = useRef(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const updateWidth = () => {
      if (el.clientWidth > 0) setContainerWidth(el.clientWidth);
    };
    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const series = useMemo(() => {
    if (!fullYearSeries || fullYearSeries.length === 0) return [];
    return rangeMonths === 6 ? fullYearSeries.slice(-6) : fullYearSeries;
  }, [fullYearSeries, rangeMonths]);

  const isMobile = containerWidth < 520;
  const W = Math.max(300, containerWidth);
  const H = isMobile ? 195 : 225;
  const PAD_LEFT = isMobile ? 36 : 46;
  const PAD_RIGHT = isMobile ? 14 : 22;
  const PAD_TOP = 18;
  const PAD_BOTTOM = 32;
  const plotW = Math.max(100, W - PAD_LEFT - PAD_RIGHT);
  const plotH = H - PAD_TOP - PAD_BOTTOM;

  const geometry = useMemo(() => {
    if (!series || series.length === 0) return null;
    const rawMax = Math.max(
      ...series.map((s) => Math.max(s.revenue || 0, s.cost || 0, Math.max(0, s.netProfit || 0))),
      100
    );
    const maxVal = Math.ceil(rawMax * 1.12);

    const revPts = [];
    const costPts = [];
    const profitPts = [];
    const stepX = series.length > 1 ? plotW / (series.length - 1) : plotW;
    const barWidth = Math.min(28, Math.max(8, stepX * 0.28));

    series.forEach((item, idx) => {
      const x = PAD_LEFT + (series.length > 1 ? idx * stepX : plotW / 2);
      const yRev = PAD_TOP + plotH - (Math.max(0, item.revenue) / maxVal) * plotH;
      const yCost = PAD_TOP + plotH - (Math.max(0, item.cost) / maxVal) * plotH;
      const yProf = PAD_TOP + plotH - (Math.max(0, item.netProfit) / maxVal) * plotH;

      revPts.push({ x, y: yRev, val: item.revenue });
      costPts.push({ x, y: yCost, val: item.cost });
      profitPts.push({ x, y: yProf, val: item.netProfit });
    });

    const revLine = buildSmoothPath(revPts);
    const revArea = `${revLine} L ${revPts[revPts.length - 1].x.toFixed(1)} ${PAD_TOP + plotH} L ${revPts[0].x.toFixed(1)} ${PAD_TOP + plotH} Z`;
    const costLine = buildSmoothPath(costPts);
    const profitLine = buildSmoothPath(profitPts);

    const yTicks = [0, 0.5, 1].map((t) => ({
      y: PAD_TOP + plotH - t * plotH,
      label: formatCompactNum(maxVal * t)
    }));

    return { revPts, costPts, profitPts, revLine, revArea, costLine, profitLine, yTicks, barWidth, maxVal };
  }, [series, plotW, plotH, PAD_LEFT]);

  if (!geometry || series.length === 0) return null;

  const safeIdx = activeIndex !== null && activeIndex < series.length ? activeIndex : series.length - 1;
  const currentPoint = series[safeIdx] || series[series.length - 1];

  const resolveIndexFromClientX = (clientX) => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const usableW = rect.width - PAD_LEFT - PAD_RIGHT;
    if (usableW <= 0) return;
    const relX = Math.max(0, Math.min(1, (clientX - rect.left - PAD_LEFT) / usableW));
    const idx = Math.round(relX * (series.length - 1));
    setActiveIndex(Math.max(0, Math.min(series.length - 1, idx)));
  };

  return (
    <div className="glass-panel p-4 sm:p-6 space-y-4 select-none">
      {/* Top Bar: Title + Range Selector + Live Scrubbed Readout */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center justify-between md:justify-start gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-400 shrink-0" />
            <h3 className="text-base sm:text-lg font-black text-white">تطور الإيراد والتكلفة وصافي الربح</h3>
          </div>

          {/* 12 Months vs 6 Months Toggle */}
          <div className="flex items-center p-0.5 bg-slate-900 rounded-xl border border-slate-800 text-xs font-bold">
            <button
              type="button"
              onClick={() => { setRangeMonths(12); setActiveIndex(null); }}
              className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                rangeMonths === 12 ? 'bg-indigo-600 text-white font-black' : 'text-slate-400 hover:text-white'
              }`}
            >
              12 شهراً
            </button>
            <button
              type="button"
              onClick={() => { setRangeMonths(6); setActiveIndex(null); }}
              className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                rangeMonths === 6 ? 'bg-indigo-600 text-white font-black' : 'text-slate-400 hover:text-white'
              }`}
            >
              6 أشهر
            </button>
          </div>
        </div>

        {/* Live Month Readout Pills */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs sm:text-sm font-sans tabular-nums bg-slate-900/70 px-3.5 py-2 rounded-xl border border-slate-800/80">
          <span className="font-cairo font-black text-indigo-300 border-l border-slate-700 pl-3">
            {currentPoint.label} {currentPoint.year}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
            <span className="text-slate-400 font-cairo text-xs">الإيراد:</span>
            <strong className="text-white font-black">{currentPoint.revenue.toLocaleString()}</strong>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="text-slate-400 font-cairo text-xs">التكلفة:</span>
            <strong className="text-amber-300 font-bold">{currentPoint.cost.toLocaleString()}</strong>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            <span className="text-slate-400 font-cairo text-xs">الصافي:</span>
            <strong className={`font-black ${currentPoint.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {currentPoint.netProfit >= 0 ? `+${currentPoint.netProfit.toLocaleString()}` : currentPoint.netProfit.toLocaleString()}
            </strong>
          </span>
        </div>
      </div>

      {/* True 100% Full-Width Interactive SVG Canvas */}
      <div ref={wrapRef} dir="ltr" className="w-full overflow-hidden">
        <svg
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full cursor-crosshair touch-pan-y"
          onMouseMove={(e) => resolveIndexFromClientX(e.clientX)}
          onMouseLeave={() => setActiveIndex(null)}
          onTouchStart={(e) => {
            if (e.touches?.[0]) resolveIndexFromClientX(e.touches[0].clientX);
          }}
          onTouchMove={(e) => {
            if (e.touches?.[0]) resolveIndexFromClientX(e.touches[0].clientX);
          }}
        >
          <defs>
            <linearGradient id="fullChartRevGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366f1" stopOpacity="0.30" />
              <stop offset="100%" stopColor="#6366f1" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines + Y-Axis Scale Labels */}
          {geometry.yTicks.map((t, i) => (
            <g key={i}>
              <line
                x1={PAD_LEFT}
                x2={W - PAD_RIGHT}
                y1={t.y}
                y2={t.y}
                stroke="rgba(148, 163, 184, 0.1)"
                strokeDasharray={i === 0 ? 'none' : '4 4'}
              />
              <text
                x={PAD_LEFT - 8}
                y={t.y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[11px] font-sans tabular-nums"
              >
                {t.label}
              </text>
            </g>
          ))}

          {/* Subtle Profit Bars per Month for Visual Weight & Completeness */}
          {series.map((item, idx) => {
            const x = geometry.revPts[idx].x;
            const barH = Math.max(2, (PAD_TOP + plotH) - geometry.revPts[idx].y);
            const isSel = idx === safeIdx;
            return (
              <rect
                key={`bar-${item.key}`}
                x={x - geometry.barWidth / 2}
                y={geometry.revPts[idx].y}
                width={geometry.barWidth}
                height={barH}
                rx="4"
                fill={isSel ? 'rgba(99, 102, 241, 0.25)' : 'rgba(99, 102, 241, 0.08)'}
              />
            );
          })}

          {/* Smooth Revenue Area & Line */}
          <path d={geometry.revArea} fill="url(#fullChartRevGrad)" />
          <path d={geometry.revLine} fill="none" stroke="#6366f1" strokeWidth="2.75" strokeLinecap="round" />

          {/* Cost Dashed Line */}
          <path d={geometry.costLine} fill="none" stroke="#fbbf24" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" />

          {/* Net Profit Curve */}
          <path d={geometry.profitLine} fill="none" stroke="#10b981" strokeWidth="2.4" strokeLinecap="round" />

          {/* Active Crosshair */}
          <line
            x1={geometry.revPts[safeIdx].x}
            x2={geometry.revPts[safeIdx].x}
            y1={PAD_TOP}
            y2={PAD_TOP + plotH}
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.2"
          />

          {/* Data Points & Month X-Axis Labels */}
          {series.map((item, idx) => {
            const isSel = idx === safeIdx;
            const rx = geometry.revPts[idx].x;
            const showLabel = !isMobile || series.length <= 6 || idx % 2 === 0 || isSel;
            return (
              <g key={item.key}>
                <circle
                  cx={rx}
                  cy={geometry.revPts[idx].y}
                  r={isSel ? 5 : 3}
                  fill={isSel ? '#a5b4fc' : '#6366f1'}
                  stroke="#0b1120"
                  strokeWidth="1.8"
                />
                <circle
                  cx={rx}
                  cy={geometry.profitPts[idx].y}
                  r={isSel ? 4.5 : 2.5}
                  fill="#10b981"
                  stroke="#0b1120"
                  strokeWidth="1.5"
                />
                {isSel && (
                  <circle
                    cx={rx}
                    cy={geometry.costPts[idx].y}
                    r="4"
                    fill="#fbbf24"
                    stroke="#0b1120"
                    strokeWidth="1.5"
                  />
                )}
                {showLabel && (
                  <text
                    x={rx}
                    y={H - 8}
                    textAnchor="middle"
                    className={`text-[11px] sm:text-xs font-cairo transition-colors ${
                      isSel ? 'fill-white font-black' : 'fill-slate-400 font-semibold'
                    }`}
                  >
                    {item.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
