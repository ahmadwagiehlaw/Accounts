import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Unified Isolated Modal (Desktop) & Swipeable Bottom Sheet (Mobile PWA)
 * - Renders via Portal to document.body to eliminate stacking-context bleed.
 * - Solid opaque #0f172a surface + backdrop-blur-xl strictly on overlay.
 * - 60fps touch drag-to-dismiss on mobile viewports.
 */
export const ModalSheet = ({
  isOpen,
  onClose,
  children,
  maxWidthClass = 'max-w-2xl',
  zIndexClass = 'z-[80]',
  alignTop = false
}) => {
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ y: 0, time: 0, active: false });

  useEffect(() => {
    if (!isOpen) {
      setDragY(0);
      setIsDragging(false);
      return;
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleTouchStart = (e) => {
    if (window.innerWidth >= 768) return;
    const touch = e.touches?.[0];
    if (!touch) return;
    dragStartRef.current = { y: touch.clientY, time: Date.now(), active: true };
    setIsDragging(true);
  };

  const handleTouchMove = (e) => {
    if (!dragStartRef.current.active) return;
    const touch = e.touches?.[0];
    if (!touch) return;
    const deltaY = touch.clientY - dragStartRef.current.y;
    if (deltaY > 0) {
      setDragY(deltaY);
    } else {
      setDragY(0);
    }
  };

  const handleTouchEnd = () => {
    if (!dragStartRef.current.active) return;
    const elapsed = Math.max(1, Date.now() - dragStartRef.current.time);
    const velocity = dragY / elapsed;
    dragStartRef.current.active = false;
    setIsDragging(false);

    if (dragY > 95 || (dragY > 40 && velocity > 0.55)) {
      setDragY(0);
      onClose?.();
    } else {
      setDragY(0);
    }
  };

  const alignmentClasses = alignTop
    ? 'items-end md:items-start md:pt-16'
    : 'items-end md:items-center';

  return createPortal(
    <div
      dir="rtl"
      className={`fixed inset-0 ${zIndexClass} flex justify-center ${alignmentClasses} p-0 md:p-4 select-none`}
      role="dialog"
      aria-modal="true"
    >
      {/* Strictly Isolated Backdrop Overlay */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-xl transition-opacity duration-200"
        aria-hidden="true"
      />

      {/* Solid Opaque Surface Container (bg-[#0f172a]) */}
      <div
        style={{
          transform: dragY > 0 ? `translate3d(0, ${dragY}px, 0)` : undefined,
          transition: isDragging ? 'none' : 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)'
        }}
        className={`relative z-10 w-full ${maxWidthClass} bg-[#0f172a] border-t md:border border-slate-700/85 rounded-t-3xl md:rounded-3xl shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col max-h-[92dvh] md:max-h-[90dvh] pb-safe md:pb-0 overflow-hidden animate-sheetIn will-change-transform`}
      >
        {/* Mobile Swipe-to-Dismiss Handle Zone */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="md:hidden w-full pt-2.5 pb-1 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none shrink-0"
          aria-label="اسحب للأسفل للإغلاق"
        >
          <span className="w-10 h-1.5 rounded-full bg-slate-700/90" />
        </div>

        {children}
      </div>
    </div>,
    document.body
  );
};
