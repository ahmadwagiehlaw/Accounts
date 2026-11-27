import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, X, Users, CreditCard, Layers, MessageCircle, ExternalLink, ChevronLeft } from 'lucide-react';
import { useData } from '../context/DataContext';

export const GlobalSearchModal = ({ 
  isOpen, 
  onClose, 
  onNavigate,
  onViewCustomer,
  onViewPlan
}) => {
  const { customers = [], accounts = [], plans = [], platforms = [], getAccountStatus } = useData();
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  // Keyboard shortcut ESC to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) onClose();
      // Ctrl+K or Cmd+K
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
        else onNavigate?.(null, 'openSearch');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, onNavigate]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { customers: [], plans: [], accounts: [] };

    const matchedCustomers = customers.filter(c => 
      c.name?.toLowerCase().includes(q) || 
      c.phone?.includes(q) || 
      c.workplace?.toLowerCase().includes(q)
    ).slice(0, 5);

    const matchedPlans = plans.filter(p => 
      p.name?.toLowerCase().includes(q) || 
      p.email?.toLowerCase().includes(q)
    ).slice(0, 4);

    const matchedAccounts = accounts.filter(acc => {
      const cust = customers.find(c => c.id === acc.customerId);
      const plan = plans.find(p => p.id === acc.servicePlanId);
      return (
        cust?.name?.toLowerCase().includes(q) ||
        cust?.phone?.includes(q) ||
        plan?.name?.toLowerCase().includes(q) ||
        acc.notes?.toLowerCase().includes(q)
      );
    }).slice(0, 6);

    return {
      customers: matchedCustomers,
      plans: matchedPlans,
      accounts: matchedAccounts
    };
  }, [query, customers, plans, accounts]);

  if (!isOpen) return null;

  const totalResults = results.customers.length + results.plans.length + results.accounts.length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 md:pt-20 bg-black/80 backdrop-blur-md animate-in">
      <div 
        className="fixed inset-0 -z-10" 
        onClick={onClose} 
      />

      <div className="w-full max-w-2xl bg-[#0b1120] border border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Search Bar Input */}
        <div className="p-4 border-b border-slate-800 flex items-center gap-3 bg-slate-900/50">
          <Search className="w-5 h-5 text-indigo-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="ابحث عن عميل، خطة، رقم هاتف، أو اشتراك..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent text-white placeholder-slate-500 text-sm md:text-base font-bold focus:outline-none"
          />
          {query && (
            <button 
              onClick={() => setQuery('')}
              className="p-1 rounded-full text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button 
            onClick={onClose}
            className="text-xs font-bold text-slate-400 hover:text-white px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 shrink-0"
          >
            إغلاق
          </button>
        </div>

        {/* Results Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {!query.trim() ? (
            <div className="py-12 text-center text-slate-500 text-xs font-bold space-y-2">
              <p>اكتب اسم العميل، رقم الهاتف، أو اسم الخطة للبحث السريع</p>
              <span className="inline-block text-[10px] text-slate-600 bg-slate-900 px-2.5 py-1 rounded-md border border-slate-800 font-sans">
                اختصار الكيبورد: Ctrl + K
              </span>
            </div>
          ) : totalResults === 0 ? (
            <div className="py-12 text-center text-slate-500 text-xs font-bold">
              لا توجد نتائج مطابقة لـ "{query}"
            </div>
          ) : (
            <>
              {/* Customers Group */}
              {results.customers.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-black text-slate-400 flex items-center justify-between px-2">
                    <span className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-indigo-400" />
                      <span>العملاء ({results.customers.length})</span>
                    </span>
                    <span className="text-[10px] text-indigo-400/80">انقر لعرض الاشتراكات</span>
                  </span>
                  <div className="space-y-1">
                    {results.customers.map(c => {
                      const custSubs = accounts.filter(a => a.customerId === c.id);
                      return (
                        <div
                          key={c.id}
                          onClick={() => {
                            if (onViewCustomer) {
                              onViewCustomer(c);
                              onClose();
                            } else {
                              onNavigate?.('customers', c.name);
                              onClose();
                            }
                          }}
                          className="p-3 rounded-2xl bg-slate-900/60 hover:bg-indigo-600/10 border border-slate-800/80 hover:border-indigo-500/30 transition-all flex items-center justify-between cursor-pointer group"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0">
                              {c.name?.slice(0, 1) || 'ع'}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-xs font-black text-white group-hover:text-indigo-300 transition-colors">
                                  {c.name}
                                </h4>
                                <span className="text-[10px] px-2 py-0.2 rounded-full font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/20 font-sans">
                                  {custSubs.length} اشتراك
                                </span>
                              </div>
                              <span className="text-[11px] text-slate-400 font-sans">
                                {c.phone || c.workplace || 'بدون بيانات إضافية'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            {c.phone && (
                              <a
                                href={`https://wa.me/${c.phone.replace(/[^0-9]/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-colors"
                                title="مراسلة واتساب"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              onClick={() => {
                                onNavigate?.('customers', c.name);
                                onClose();
                              }}
                              className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition-colors"
                              title="فتح في صفحة العملاء"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Plans Group */}
              {results.plans.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-black text-slate-400 flex items-center justify-between px-2">
                    <span className="flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-emerald-400" />
                      <span>الخطط والخدمات ({results.plans.length})</span>
                    </span>
                    <span className="text-[10px] text-emerald-400/80">انقر لعرض المشتركين والمكونات</span>
                  </span>
                  <div className="space-y-1">
                    {results.plans.map(p => {
                      const plat = platforms.find(pl => pl.id === p.platformId);
                      const planAccounts = accounts.filter(a => a.servicePlanId === p.id);
                      const totalSeats = planAccounts.reduce((sum, a) => sum + (parseInt(a.seatsCount) || 1), 0);

                      return (
                        <div
                          key={p.id}
                          onClick={() => {
                            if (onViewPlan) {
                              onViewPlan(p);
                              onClose();
                            } else {
                              onNavigate?.('services', p.name);
                              onClose();
                            }
                          }}
                          className="p-3 rounded-2xl bg-slate-900/60 hover:bg-emerald-600/10 border border-slate-800/80 hover:border-emerald-500/30 transition-all flex items-center justify-between cursor-pointer group"
                        >
                          <div className="flex items-center gap-3">
                            <span 
                              className="w-3 h-3 rounded-full shrink-0" 
                              style={{ backgroundColor: plat?.color || '#10b981' }} 
                            />
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-xs font-black text-white group-hover:text-emerald-300 transition-colors">
                                  {p.name}
                                </h4>
                                <span className="text-[10px] px-2 py-0.2 rounded-full font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/20 font-sans">
                                  {totalSeats} مقعد
                                </span>
                              </div>
                              <span className="text-[11px] text-slate-400 font-sans">
                                {plat?.name || 'منصة'} • {p.email || 'بدون إيميل'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-xs font-sans font-bold text-emerald-400">
                              {p.priceMonthly || p.pricePerMember || 0} ج.م
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onNavigate?.('services', p.name);
                                onClose();
                              }}
                              className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition-colors"
                              title="فتح في صفحة الخطط"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Subscriptions / Accounts Group */}
              {results.accounts.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-black text-slate-400 flex items-center justify-between px-2">
                    <span className="flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-amber-400" />
                      <span>عقود المشتركين ({results.accounts.length})</span>
                    </span>
                    <span className="text-[10px] text-amber-400/80">انقر لعرض تفاصيل العقد</span>
                  </span>
                  <div className="space-y-1">
                    {results.accounts.map(acc => {
                      const cust = customers.find(c => c.id === acc.customerId);
                      const plan = plans.find(p => p.id === acc.servicePlanId);
                      const st = getAccountStatus(acc);
                      const isExpired = st.status === 'expired';

                      return (
                        <div
                          key={acc.id}
                          onClick={() => {
                            if (cust && onViewCustomer) {
                              onViewCustomer(cust);
                              onClose();
                            } else {
                              onNavigate?.('subscriptions', cust?.name || acc.customerName);
                              onClose();
                            }
                          }}
                          className="p-3 rounded-2xl bg-slate-900/60 hover:bg-amber-600/10 border border-slate-800/80 hover:border-amber-500/30 transition-all flex items-center justify-between cursor-pointer group"
                        >
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h4 className="text-xs font-black text-white group-hover:text-amber-300 transition-colors">
                                {cust?.name || acc.customerName || 'مشترك'}
                              </h4>
                              <span className="text-[10px] text-indigo-400 font-bold">• {plan?.name || 'خدمة'}</span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-sans">
                              بدأ: {acc.startDate || '—'} ({acc.durationDays || 30} يوم)
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-sans font-bold text-white">
                              {acc.price || acc.revenue || 0} ج.م
                            </span>
                            <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${
                              isExpired ? 'bg-rose-500/15 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'
                            }`}>
                              {st.label}
                            </span>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onNavigate?.('subscriptions', cust?.name || acc.customerName);
                                onClose();
                              }}
                              className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition-colors"
                              title="فتح في جدول الاشتراكات"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
