import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Check, Plus, X, Sparkles, ChevronDown } from 'lucide-react';

// Arabic normalizer with tatweel, tashkeel, alef & yaa normalization
export const normalizeArabic = (text) => {
  if (!text) return '';
  return String(text)
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F\u0640]/g, '') // remove tashkeel & tatweel
    .toLowerCase()
    .trim();
};

/**
 * High-performance, iOS-style interactive lookup & multi-select selector with full Autocomplete.
 * Supports:
 * 1. Live Autocomplete floating dropdown as you type (matches Arabic normalized).
 * 2. Instant 1-tap chip toggle below the input.
 * 3. Multi-token selection with tags.
 * 4. Free-form text input with auto-commit on blur/enter.
 * 5. Keyboard navigation (Arrow keys, Enter, Escape).
 */
export const LookupSelector = ({
  label,
  icon: Icon,
  options = [],
  value = '',
  onChange,
  placeholder = 'اختر من المقترحات أو اكتب...',
  className = '',
  maxDisplayChips = 12
}) => {
  const [inputText, setInputText] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Parse current value into array of selected tokens
  const selectedTokens = useMemo(() => {
    if (!value) return [];
    if (Array.isArray(value)) return value;
    return String(value)
      .split(/[•,،/]/)
      .map(s => s.trim())
      .filter(Boolean);
  }, [value]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        // Auto-commit any non-empty input on outside click
        commitInput();
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [inputText, selectedTokens]);

  // Filter options based on typed input
  const filteredOptions = useMemo(() => {
    if (!inputText.trim()) return options;
    const normalizedQuery = normalizeArabic(inputText);
    return options.filter(opt => {
      const normalizedOpt = normalizeArabic(opt);
      return normalizedOpt.includes(normalizedQuery);
    });
  }, [options, inputText]);

  // Commit typed custom input into selected tokens
  const commitInput = (textToCommit = inputText) => {
    const trimmed = textToCommit.trim();
    if (!trimmed) return;
    const exists = selectedTokens.some(t => t.toLowerCase() === trimmed.toLowerCase());
    if (!exists) {
      const nextTokens = [...selectedTokens, trimmed];
      onChange?.(nextTokens.join(' • '));
    }
    setInputText('');
    setActiveIndex(-1);
  };

  // Toggle option selection (Add or Remove)
  const handleToggleOption = (opt) => {
    const isSelected = selectedTokens.some(t => t.toLowerCase() === opt.toLowerCase());
    let nextTokens;
    if (isSelected) {
      nextTokens = selectedTokens.filter(t => t.toLowerCase() !== opt.toLowerCase());
    } else {
      nextTokens = [...selectedTokens, opt];
    }
    onChange?.(nextTokens.join(' • '));
    setInputText('');
    setIsOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  // Remove a specific selected token
  const handleRemoveToken = (tokenToRemove) => {
    const nextTokens = selectedTokens.filter(t => t !== tokenToRemove);
    onChange?.(nextTokens.join(' • '));
  };

  // Keyboard navigation inside input
  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
      } else if (filteredOptions.length > 0) {
        setActiveIndex(prev => (prev + 1) % filteredOptions.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredOptions.length > 0) {
        setActiveIndex(prev => (prev - 1 + filteredOptions.length) % filteredOptions.length);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && activeIndex >= 0 && filteredOptions[activeIndex]) {
        handleToggleOption(filteredOptions[activeIndex]);
      } else if (filteredOptions.length === 1 && inputText.trim()) {
        // Exact or single match -> pick it!
        handleToggleOption(filteredOptions[0]);
      } else if (inputText.trim()) {
        // Commit whatever custom text is typed
        commitInput();
        setIsOpen(false);
      }
    } else if (e.key === 'Tab') {
      if (isOpen && filteredOptions.length > 0) {
        const target = activeIndex >= 0 ? filteredOptions[activeIndex] : filteredOptions[0];
        handleToggleOption(target);
      } else if (inputText.trim()) {
        commitInput();
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    } else if (e.key === 'Backspace' && !inputText && selectedTokens.length > 0) {
      // Remove last tag on backspace when input is empty
      handleRemoveToken(selectedTokens[selectedTokens.length - 1]);
    }
  };

  return (
    <div className={`space-y-1.5 select-none relative ${className}`} ref={containerRef}>
      {/* Label and Clear action */}
      <div className="flex items-center justify-between">
        <label className="text-[11px] font-black text-slate-300 flex items-center gap-1.5">
          {Icon && <Icon className="w-3.5 h-3.5 text-indigo-400" />}
          <span>{label}</span>
        </label>

        {selectedTokens.length > 0 && (
          <button
            type="button"
            onClick={() => {
              onChange?.('');
              setInputText('');
            }}
            className="text-[10px] text-slate-400 hover:text-rose-400 font-bold flex items-center gap-1 transition-colors cursor-pointer"
          >
            <X className="w-2.5 h-2.5" />
            <span>مسح الكل</span>
          </button>
        )}
      </div>

      {/* Selected Box / Combobox Area */}
      <div 
        onClick={() => inputRef.current?.focus()}
        className="min-h-[42px] p-2 rounded-2xl bg-slate-900/90 border border-slate-700/80 focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all flex flex-wrap items-center gap-1.5 cursor-text relative"
      >
        {/* Selected Tokens Pills */}
        {selectedTokens.map(token => (
          <span
            key={token}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-gradient-to-r from-indigo-600/30 to-violet-600/30 text-indigo-200 border border-indigo-500/40 text-xs font-black shadow-sm animate-in"
          >
            <span>{token}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleRemoveToken(token);
              }}
              className="hover:bg-indigo-500/30 p-0.5 rounded-md text-indigo-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}

        {/* Inline Autocomplete Input */}
        <div className="flex-1 min-w-[140px] flex items-center gap-1">
          <input
            ref={inputRef}
            type="text"
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              setIsOpen(true);
              setActiveIndex(0);
            }}
            onFocus={() => {
              if (options.length > 0) setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={selectedTokens.length === 0 ? placeholder : 'أضف أو ابحث عن المزيد...'}
            className="w-full bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none py-1 px-1 font-bold font-sans"
          />
        </div>

        {/* Dropdown toggle arrow */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(!isOpen);
            inputRef.current?.focus();
          }}
          className="p-1 rounded-lg text-slate-500 hover:text-slate-300 transition-colors"
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180 text-indigo-400' : ''}`} />
        </button>
      </div>

      {/* Floating Autocomplete Dropdown Menu */}
      {isOpen && filteredOptions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 z-50 bg-[#0c121e]/98 backdrop-blur-2xl border border-indigo-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-56 animate-in">
          <div className="p-1.5 overflow-y-auto space-y-1 custom-scrollbar">
            {filteredOptions.map((opt, idx) => {
              const isSelected = selectedTokens.some(t => t.toLowerCase() === opt.toLowerCase());
              const isHighlighted = idx === activeIndex;

              return (
                <button
                  key={opt}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleToggleOption(opt)}
                  className={`w-full text-right px-3 py-2 rounded-xl text-xs font-black flex items-center justify-between gap-2 transition-all cursor-pointer ${
                    isHighlighted
                      ? 'bg-indigo-600 text-white shadow-md'
                      : isSelected
                      ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    {isSelected ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Plus className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    )}
                    <span className="truncate">{opt}</span>
                  </div>

                  {isSelected && (
                    <span className="text-[10px] text-indigo-300/80 font-sans">محدد</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Autocomplete helper footer */}
          <div className="px-3 py-1 bg-slate-950 border-t border-slate-800 text-[9px] text-slate-500 flex items-center justify-between font-sans">
            <span>اضغط Enter للاختيار السريع</span>
            <span>{filteredOptions.length} نتيجة</span>
          </div>
        </div>
      )}

      {/* Suggested Chips from Settings (Always accessible below input) */}
      {options && options.length > 0 && (
        <div className="pt-1">
          <div className="flex items-center justify-between mb-1 px-0.5">
            <span className="text-[10px] text-slate-400 font-bold flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5 text-indigo-400" />
              <span>المقترحات السريعة (انقر للاختيار الفوري):</span>
            </span>
            <span className="text-[9px] text-slate-500 font-sans">
              {filteredOptions.length} مطابق
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-0.5 custom-scrollbar">
            {(inputText.trim() ? filteredOptions : options).slice(0, maxDisplayChips).map(opt => {
              const isSelected = selectedTokens.some(t => t.toLowerCase() === opt.toLowerCase());

              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleToggleOption(opt)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 active:scale-95 ${
                    isSelected
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white border border-indigo-400/50 shadow-md shadow-indigo-600/30'
                      : 'bg-slate-900/90 text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {isSelected ? (
                    <Check className="w-3 h-3 text-white" />
                  ) : (
                    <Plus className="w-2.5 h-2.5 text-slate-400" />
                  )}
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
