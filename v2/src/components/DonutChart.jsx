import React, { useState, useMemo } from 'react';
import { computeLargestRemainderPercentages, isLatinStart } from '../utils/uiFormatters';
import { PlatformIcon } from './PlatformIcon';

const SIZE = 160;
const STROKE_WIDTH = 22;
const RADIUS = (SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = SIZE / 2;

/**
 * Pure SVG Donut Chart with Largest Remainder exact-100% percentages
 * and two-way hover/touch synchronization with Platform Performance list.
 */
export const DonutChart = ({
  data = [],
  totalRevenue = 0,
  activePlatformName = null,
  onHoverPlatform
}) => {
  const [localHoverIdx, setLocalHoverIdx] = useState(null);

  const exactPercentages = useMemo(
    () => computeLargestRemainderPercentages(data.map((d) => d.revenue || 0)),
    [data]
  );

  const segments = useMemo(() => {
    if (!data || data.length === 0 || totalRevenue <= 0) return [];
    const { list } = data.reduce(
      (acc, item, idx) => {
        const itemPercent = totalRevenue > 0 ? (item.revenue || 0) / totalRevenue : 0;
        const strokeDasharray = `${itemPercent * CIRCUMFERENCE} ${CIRCUMFERENCE}`;
        const strokeDashoffset = -(acc.offset * CIRCUMFERENCE);
        acc.list.push({
          ...item,
          displayPct: exactPercentages[idx] ?? 0,
          strokeDasharray,
          strokeDashoffset
        });
        acc.offset += itemPercent;
        return acc;
      },
      { offset: 0, list: [] }
    );
    return list;
  }, [data, totalRevenue, exactPercentages]);

  if (!data || data.length === 0 || totalRevenue <= 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-slate-500 text-xs font-bold">
        لا توجد بيانات كافية للرسم
      </div>
    );
  }

  const externalIdx = activePlatformName
    ? segments.findIndex((s) => s.name === activePlatformName)
    : -1;
  const resolvedIdx = externalIdx >= 0 ? externalIdx : localHoverIdx;
  const activeItem = resolvedIdx !== null && segments[resolvedIdx] ? segments[resolvedIdx] : segments[0];

  const handleEnter = (idx, name) => {
    setLocalHoverIdx(idx);
    onHoverPlatform?.(name);
  };

  const handleLeave = () => {
    setLocalHoverIdx(null);
    onHoverPlatform?.(null);
  };

  return (
    <div className="flex flex-col items-center select-none">
      <div className="relative w-40 h-40 flex items-center justify-center">
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="transform -rotate-90"
        >
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="transparent"
            stroke="#0f172a"
            strokeWidth={STROKE_WIDTH}
          />

          {segments.map((item, idx) => {
            const isHovered = resolvedIdx === idx;
            return (
              <circle
                key={item.name}
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="transparent"
                stroke={item.color || '#6366f1'}
                strokeWidth={isHovered ? STROKE_WIDTH + 3 : STROKE_WIDTH}
                strokeDasharray={item.strokeDasharray}
                strokeDashoffset={item.strokeDashoffset}
                className="transition-all duration-200 cursor-pointer"
                style={{
                  opacity: resolvedIdx === null || isHovered ? 1 : 0.38
                }}
                onMouseEnter={() => handleEnter(idx, item.name)}
                onMouseLeave={handleLeave}
                onTouchStart={() => handleEnter(idx, item.name)}
              />
            );
          })}
        </svg>

        {/* Center Hero Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none p-2">
          <span
            dir={isLatinStart(activeItem?.name) ? 'ltr' : 'rtl'}
            className="text-[10px] font-bold text-slate-400 truncate max-w-[92px]"
          >
            {activeItem?.name || 'المنصة'}
          </span>
          <span className="text-lg font-black font-sans tabular-nums text-white leading-tight">
            %{activeItem?.displayPct ?? 0}
          </span>
          <span className="text-[10px] font-sans tabular-nums text-indigo-400 font-bold">
            {activeItem?.totalSeats || 0} مقعد
          </span>
        </div>
      </div>

      {/* Interactive Legend (Strictly sums to 100%, generous height so 5-8 platforms never trigger premature scroll) */}
      <div className="w-full mt-4 space-y-1.5 max-h-96 overflow-y-auto pr-0.5">
        {segments.map((item, idx) => {
          const isHovered = resolvedIdx === idx;
          return (
            <div
              key={item.name}
              onMouseEnter={() => handleEnter(idx, item.name)}
              onMouseLeave={handleLeave}
              onClick={() => handleEnter(idx, item.name)}
              className={`flex items-center justify-between px-2 py-1.5 rounded-xl text-xs transition-colors cursor-pointer gap-2 ${
                isHovered ? 'bg-slate-800/90 border border-slate-700/80' : 'hover:bg-slate-900/60 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <PlatformIcon name={item.name} color={item.color || '#6366f1'} size="sm" />
                <span
                  dir={isLatinStart(item.name) ? 'ltr' : 'rtl'}
                  className={`truncate font-bold text-xs ${isHovered ? 'text-white' : 'text-slate-300'}`}
                >
                  {item.name}
                </span>
              </div>

              <div className="flex items-center gap-2 font-sans tabular-nums font-bold text-[11px] shrink-0">
                <span className="text-slate-400 text-[10px]">{item.totalSeats} مقعد</span>
                <span className="text-white min-w-8 text-left">%{item.displayPct}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
