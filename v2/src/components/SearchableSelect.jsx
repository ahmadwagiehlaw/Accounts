import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, ChevronDown, Check, X } from 'lucide-react';

// Arabic text normalizer for fast, flexible matching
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

export const SearchableSelect = ({
  options = [],
  value = '',
  onChange,
  placeholder = 'اختر أو ابحث...',
  searchPlaceholder = 'ابحث بالاسم، اللقب، الهاتف...',
  emptyMessage = 'لا توجد نتائج مطابقة',
  className = '',
  disabled = false,
  required = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
      document.addEventListener('touchstart', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, [isOpen]);

  // Focus input on open
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setSearch('');
    }
  }, [isOpen]);

  // Find currently selected option
  const selectedOption = useMemo(() => {
    return options.find(opt => String(opt.value) === String(value)) || null;
  }, [options, value]);

  // Pre-normalize options search blobs once to prevent heavy CPU work on every keystroke
  const preparedOptions = useMemo(() => {
    return options.map(opt => {
      const searchBlob = [
        opt.label || '',
        opt.sublabel || '',
        opt.phone || '',
        opt.extra || '',
        ...(opt.searchTerms || [])
      ].join(' ');
      return {
        ...opt,
        _normalizedBlob: normalizeArabic(searchBlob)
      };
    });
  }, [options]);

  // Fast filtered options using pre-computed normalized blobs
  const filteredOptions = useMemo(() => {
    if (!search.trim()) return preparedOptions;

    const normalizedQuery = normalizeArabic(search);
    const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);

    return preparedOptions.filter(opt => {
      return queryTokens.every(token => opt._normalizedBlob.includes(token));
    });
  }, [preparedOptions, search]);

  const handleSelect = (val) => {
    onChange?.(val);
    setIsOpen(false);
    setSearch('');
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.('');
    setSearch('');
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {/* Selected Box / Toggle Button */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) {
            e.preventDefault();
            setIsOpen(true);
          }
        }}
        className={`w-full min-h-[42px] bg-slate-900/90 border rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer transition-all ${
          isOpen
            ? 'border-indigo-500 ring-2 ring-indigo-500/20 shadow-lg shadow-indigo-500/10'
            : 'border-slate-700/80 hover:border-slate-600'
        } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <div className="flex items-center gap-2.5 overflow-hidden flex-1">
          {selectedOption ? (
            <>
              {selectedOption.icon ? (
                <div className="shrink-0">{selectedOption.icon}</div>
              ) : (
                <div className="w-6 h-6 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center text-[10px] font-bold shrink-0">
                  {selectedOption.label?.slice(0, 1)}
                </div>
              )}
              <div className="truncate text-right flex-1">
                <span className="text-xs font-black text-white block truncate leading-tight">
                  {selectedOption.label}
                </span>
                {selectedOption.sublabel && (
                  <span className="text-[10px] text-slate-400 block truncate font-sans">
                    {selectedOption.sublabel}
                  </span>
                )}
              </div>
            </>
          ) : (
            <span className="text-xs text-slate-400 font-bold">{placeholder}</span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {selectedOption && !required && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="إلغاء التحديد"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-indigo-400' : ''
            }`}
          />
        </div>
      </div>

      {/* Dropdown Floating Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-[#0c121e]/95 backdrop-blur-2xl border border-indigo-500/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-72 animate-fadeIn">
          {/* Instant Search Input */}
          <div className="p-2.5 border-b border-slate-800 bg-slate-900/60 sticky top-0 z-10">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-indigo-400 absolute right-3 top-2.5" />
              <input
                ref={inputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pr-8 pl-8 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors font-sans"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute left-2.5 top-2.5 text-slate-400 hover:text-white p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* List of Options */}
          <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
            {filteredOptions.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 font-bold">
                {emptyMessage}
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full text-right px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600/25 text-white font-black border border-indigo-500/40'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/80 font-bold'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 overflow-hidden flex-1">
                      {opt.icon ? (
                        <div className="shrink-0">{opt.icon}</div>
                      ) : (
                        <div
                          className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-bold shrink-0 ${
                            isSelected
                              ? 'bg-indigo-500 text-white'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {opt.label?.slice(0, 1)}
                        </div>
                      )}
                      <div className="truncate flex-1">
                        <div className="leading-tight truncate">{opt.label}</div>
                        {opt.sublabel && (
                          <div className="text-[10px] text-slate-400 font-sans truncate mt-0.5">
                            {opt.sublabel}
                          </div>
                        )}
                      </div>
                    </div>

                    {isSelected && (
                      <Check className="w-4 h-4 text-indigo-400 shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Quick Counter Footer */}
          <div className="px-3 py-1.5 bg-slate-950/80 border-t border-slate-800/60 flex items-center justify-between text-[10px] text-slate-500 font-sans">
            <span>{filteredOptions.length} عنصر متاح</span>
            {selectedOption && <span>محدد: {selectedOption.label}</span>}
          </div>
        </div>
      )}
    </div>
  );
};

