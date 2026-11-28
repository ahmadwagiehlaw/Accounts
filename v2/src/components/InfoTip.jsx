import React from 'react';
import { Info } from 'lucide-react';

export const InfoTip = ({ text, position = 'bottom', className = '' }) => {
  if (!text) return null;
  const posClasses = position === 'top'
    ? 'bottom-full mb-2'
    : 'top-full mt-2';

  return (
    <span
      title={text}
      tabIndex={0}
      className={`relative inline-flex items-center justify-center group/tip cursor-help align-middle focus:outline-none ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      <Info className="w-3.5 h-3.5 text-slate-400 hover:text-indigo-400 transition-colors" />
      <span className={`pointer-events-none opacity-0 group-hover/tip:opacity-100 group-focus/tip:opacity-100 transition-opacity duration-150 z-[70] absolute ${posClasses} right-0 w-64 p-2.5 rounded-xl bg-[#060913] border border-slate-700 text-[11px] leading-relaxed font-normal font-cairo text-slate-200 shadow-2xl text-right`}>
        {text}
      </span>
    </span>
  );
};
