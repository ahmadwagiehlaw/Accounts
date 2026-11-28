import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';

/**
 * Isolated Solid Opaque Tooltip (bg-slate-900, z-[140])
 * Prevents any background numbers or text from bleeding through.
 */
export const InfoTip = ({ text, className = '' }) => {
  const [coords, setCoords] = useState(null);
  const triggerRef = useRef(null);

  const openTip = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const tipWidth = Math.min(280, window.innerWidth - 24);
    const idealLeft = rect.left + rect.width / 2 - tipWidth / 2;
    const clampedLeft = Math.max(12, Math.min(window.innerWidth - tipWidth - 12, idealLeft));
    const showAbove = rect.bottom + 140 > window.innerHeight && rect.top > 140;

    setCoords({
      top: showAbove ? rect.top - 8 : rect.bottom + 8,
      left: clampedLeft,
      width: tipWidth,
      above: showAbove
    });
  };

  const closeTip = () => setCoords(null);

  useEffect(() => {
    if (!coords) return;
    const handleOutside = (e) => {
      if (triggerRef.current && !triggerRef.current.contains(e.target)) {
        setCoords(null);
      }
    };
    window.addEventListener('scroll', closeTip, true);
    window.addEventListener('touchstart', handleOutside);
    return () => {
      window.removeEventListener('scroll', closeTip, true);
      window.removeEventListener('touchstart', handleOutside);
    };
  }, [coords]);

  if (!text) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="تفاصيل"
        onMouseEnter={openTip}
        onMouseLeave={closeTip}
        onFocus={openTip}
        onBlur={closeTip}
        onClick={(e) => {
          e.stopPropagation();
          if (coords) closeTip();
          else openTip();
        }}
        className={`inline-flex items-center justify-center p-0.5 rounded-full text-slate-400 hover:text-indigo-400 focus:outline-none cursor-help align-middle ${className}`}
      >
        <Info className="w-4 h-4" />
      </button>

      {coords && typeof document !== 'undefined' && createPortal(
        <div
          dir="rtl"
          style={{
            position: 'fixed',
            top: coords.top,
            left: coords.left,
            width: coords.width,
            transform: coords.above ? 'translateY(-100%)' : 'none',
            backgroundColor: '#0f172a'
          }}
          className="z-[140] pointer-events-none p-3 rounded-xl bg-slate-900 border border-slate-600 text-xs leading-relaxed font-semibold font-cairo text-slate-100 shadow-[0_20px_50px_rgba(0,0,0,0.95)] text-right"
        >
          {text}
        </div>,
        document.body
      )}
    </>
  );
};
