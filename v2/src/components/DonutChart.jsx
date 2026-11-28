import React, { useState, useMemo } from 'react';

// Constants for SVG calculations
const SIZE = 160;
const STROKE_WIDTH = 24;
const RADIUS = (SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = SIZE / 2;

/**
 * High-performance, lightweight pure SVG Donut Chart
 * Renders sleek circular market share segments with interactive hover/touch tooltips.
 */
export const DonutChart = ({ data = [], totalRevenue = 0 }) => {
  const [hoveredIndex, setHoveredIndex] = useState(null);

  // Precompute segment offsets immutably - MUST ALWAYS run unconditionally
  const segments = useMemo(() => {
    if (!data || data.length === 0 || totalRevenue <= 0) return [];
    let accumulated = 0;
    return data.map(item => {
      const itemPercent = totalRevenue > 0 ? (item.revenue || 0) / totalRevenue : 0;
      const strokeDasharray = `${itemPercent * CIRCUMFERENCE} ${CIRCUMFERENCE}`;
      const strokeDashoffset = -(accumulated * CIRCUMFERENCE);
      accumulated += itemPercent;
      return {
        ...item,
        itemPercent,
        strokeDasharray,
        strokeDashoffset
      };
    });
  }, [data, totalRevenue]);

  // Early return if no data - Placed safely AFTER all hooks are called
  if (!data || data.length === 0 || totalRevenue <= 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-slate-500 text-xs font-bold">
        لا توجد بيانات كافية للرسم
      </div>
    );
  }

  const activeItem = hoveredIndex !== null ? data[hoveredIndex] : data[0];
  const activePercent = totalRevenue > 0 && activeItem 
    ? Math.round(((activeItem.revenue || 0) / totalRevenue) * 100) 
    : 0;

  return (
    <div className="flex flex-col items-center select-none">
      <div className="relative w-40 h-40 flex items-center justify-center">
        <svg 
          width={SIZE} 
          height={SIZE} 
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="transform -rotate-90"
        >
          {/* Base track circle */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="transparent"
            stroke="#0f172a"
            strokeWidth={STROKE_WIDTH}
          />

          {/* Slices */}
          {segments.map((item, idx) => {
            const isHovered = hoveredIndex === idx;

            return (
              <circle
                key={item.name}
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="transparent"
                stroke={item.color || '#6366f1'}
                strokeWidth={isHovered ? STROKE_WIDTH + 4 : STROKE_WIDTH}
                strokeDasharray={item.strokeDasharray}
                strokeDashoffset={item.strokeDashoffset}
                className="transition-all duration-300 cursor-pointer"
                style={{
                  opacity: hoveredIndex === null || isHovered ? 1 : 0.45,
                  filter: isHovered ? 'drop-shadow(0 0 6px rgba(99, 102, 241, 0.6))' : 'none'
                }}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                onTouchStart={() => setHoveredIndex(idx)}
              />
            );
          })}
        </svg>

        {/* Center Dynamic Metric */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none p-2">
          <span className="text-[10px] font-bold text-slate-400 truncate max-w-[80px]">
            {activeItem?.name || 'المنصة'}
          </span>
          <span className="text-lg font-black font-sans text-white leading-tight">
            %{activePercent}
          </span>
          <span className="text-[9px] font-sans text-indigo-400 font-bold">
            {activeItem?.totalSeats || 0} مقعد
          </span>
        </div>
      </div>

      {/* Micro Legend */}
      <div className="w-full mt-3.5 space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
        {data.map((item, idx) => {
          const pct = Math.round(((item.revenue || 0) / totalRevenue) * 100);
          const isHovered = hoveredIndex === idx;

          return (
            <div
              key={item.name}
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
              className={`flex items-center justify-between p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                isHovered ? 'bg-slate-800/80' : 'hover:bg-slate-900/50'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <span 
                  className="w-2.5 h-2.5 rounded-full shrink-0" 
                  style={{ backgroundColor: item.color || '#6366f1' }}
                />
                <span className={`truncate font-bold text-[11px] ${isHovered ? 'text-white' : 'text-slate-300'}`}>
                  {item.name}
                </span>
              </div>

              <div className="flex items-center gap-2 font-sans font-bold text-[11px]">
                <span className="text-slate-400 text-[10px]">{item.totalSeats} مقعد</span>
                <span className="text-white min-w-7 text-left">%{pct}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
