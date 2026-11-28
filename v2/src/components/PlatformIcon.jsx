import React from 'react';

/**
 * Unified lightweight inline SVG Platform Brand Icons (0 KB external assets)
 */
export const PlatformIcon = ({ name = '', color = '#6366f1', size = 'md' }) => {
  const lower = (name || '').toLowerCase();
  const dims = size === 'sm' ? 'w-7 h-7 rounded-lg' : size === 'lg' ? 'w-10 h-10 rounded-2xl' : 'w-8 h-8 rounded-xl';
  const svgSize = size === 'sm' ? 14 : size === 'lg' ? 20 : 16;

  const renderMark = () => {
    if (lower.includes('gemini') || lower.includes('جيميناي')) {
      return (
        <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none">
          <path
            d="M12 2C12.5 7.4 16.6 11.5 22 12C16.6 12.5 12.5 16.6 12 22C11.5 16.6 7.4 12.5 2 12C7.4 11.5 11.5 7.4 12 2Z"
            fill="currentColor"
          />
        </svg>
      );
    }

    if (lower.includes('claude') || lower.includes('كلود')) {
      return (
        <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <line x1="12" y1="3" x2="12" y2="21" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="5.6" y1="5.6" x2="18.4" y2="18.4" />
          <line x1="18.4" y1="5.6" x2="5.6" y2="18.4" />
        </svg>
      );
    }

    if (lower.includes('perplexity') || lower.includes('preplexity') || lower.includes('بربلكسيتي')) {
      return (
        <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <polygon points="12 2 20 8 12 14 4 8 12 2" />
          <polyline points="4 14 12 20 20 14" />
          <line x1="12" y1="2" x2="12" y2="22" />
        </svg>
      );
    }

    if (lower.includes('office') || lower.includes('365') || lower.includes('microsoft') || lower.includes('مايكروسوفت')) {
      return (
        <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="currentColor">
          <rect x="3" y="3" width="8" height="8" rx="1.5" />
          <rect x="13" y="3" width="8" height="8" rx="1.5" opacity="0.8" />
          <rect x="3" y="13" width="8" height="8" rx="1.5" opacity="0.65" />
          <rect x="13" y="13" width="8" height="8" rx="1.5" opacity="0.9" />
        </svg>
      );
    }

    if (lower.includes('gpt') || lower.includes('openai')) {
      return (
        <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="8.5" />
          <polygon points="12 6.5 16.8 9.2 16.8 14.8 12 17.5 7.2 14.8 7.2 9.2" />
        </svg>
      );
    }

    if (lower.includes('شرق') || lower.includes('قوانين')) {
      return (
        <svg width={svgSize} height={svgSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="3" x2="12" y2="21" />
          <path d="M5 7h14" />
          <path d="M5 7l-2 6h6l-2-6z" />
          <path d="M19 7l-2 6h6l-2-6z" />
          <line x1="8" y1="21" x2="16" y2="21" />
        </svg>
      );
    }

    return (
      <span className="font-black text-xs leading-none select-none">
        {(name || 'S').trim().slice(0, 1).toUpperCase()}
      </span>
    );
  };

  return (
    <div
      className={`${dims} flex items-center justify-center shrink-0 border transition-transform`}
      style={{
        backgroundColor: `${color}1a`,
        borderColor: `${color}40`,
        color
      }}
    >
      {renderMark()}
    </div>
  );
};
