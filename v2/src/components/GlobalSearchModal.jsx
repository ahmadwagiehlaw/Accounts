import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, X, Users, CreditCard, Layers, MessageCircle, ExternalLink } from 'lucide-react';
import { useData } from '../context/DataContext';
import { ModalSheet } from './ModalSheet';
import { getPlanPriceLabel } from '../services/financials';
import { formatArabicDays } from '../utils/uiFormatters';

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
      const t = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
    setQuery('');
  }, [isOpen]);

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

  const totalResults = results.customers.length + results.plans.length + results.accounts.length;

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      zIndexClass="z-[100]"
      alignTop
    >
      {/* Search Bar Input */}
      <div className="p-4 border-b border-slate-800 flex items-center gap-3 bg-slate-900/60 shrink-0">
        <Search className="w-5 h-5 text-indigo-400 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          placeholder="ابحث عن عميل، خطة، إيميل، أو رقم هاتف..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full bg-transparent text-white placeholder-slate-500 text-sm md:text-base font-bold focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="p-1.5 rounded-full text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="min-h-[36px] text-xs font-bold text-slate-300 hover:text-white px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 shrink-0 cursor-pointer"
        >
          إغلاق
        </button>
      </div>

      {/* Results Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {!query.trim() ? (
          <div className="py-10 text-center text-slate-400 text-xs font-bold space-y-2">
            <p>اكتب اسم العميل، رقم الهاتف، الإيميل، أو اسم الخطة للوصول الفوري</p>
            <span className="inline-block text-[10px] text-slate-500 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800 font-sans">
              Ctrl + K
            </span>
          </div>
        ) : totalResults === 0 ? (
          <div className="py-10 text-center text-slate-500 text-xs font-bold">
            لا توجد نتائج مطابقة لـ «{query}»
          </div>
        ) : (
          <>
            {/* Customers Group */}
            {results.customers.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-black text-slate-400 flex items-center gap-1.5 px-2">
                  <Users className="w-3.5 h-3.5 text-indigo-400" />
                  <span>العملاء ({results.customers.length})</span>
                </span>
                <div className="space-y-1.5">
                  {results.customers.map(c => {
                    const custSubs = accounts.filter(a => a.customerId === c.id);
                    const custSeats = custSubs.reduce((s, a) => s + (parseInt(a.seatsCount) || 1), 0);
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
                        className="p-3 rounded-2xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 hover:border-indigo-500/35 transition-colors flex items-center justify-between cursor-pointer group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/25 text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0">
                            {c.name?.slice(0, 1) || 'ع'}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs font-black text-white truncate group-hover:text-indigo-300 transition-colors">
                                {c.name}
                              </h4>
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-800 text-indigo-300 font-sans tabular-nums">
                                {custSeats} مقعد
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400 font-sans truncate block">
                              {c.phone || c.workplace || '—'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          {c.phone && (
                            <a
                              href={`https://wa.me/${c.phone.replace(/[^0-9]/g, '')}`}
                              target="_blank"
                              rel="noreferrer"
                              className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-colors"
                              title="مراسلة واتساب"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              onNavigate?.('customers', c.name);
                              onClose();
                            }}
                            className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                            title="فتح في دليل العملاء"
                          >
                            <ExternalLink className="w-4 h-4" />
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
                <span className="text-[11px] font-black text-slate-400 flex items-center gap-1.5 px-2">
                  <Layers className="w-3.5 h-3.5 text-emerald-400" />
                  <span>الخطط والأكونتات ({results.plans.length})</span>
                </span>
                <div className="space-y-1.5">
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
                        className="p-3 rounded-2xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 hover:border-emerald-500/35 transition-colors flex items-center justify-between cursor-pointer group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: plat?.color || '#10b981' }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h4 className="text-xs font-black text-white truncate group-hover:text-emerald-300 transition-colors">
                                {p.name}
                              </h4>
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-300 font-sans tabular-nums">
                                {totalSeats} من {p.maxMembers || 5}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400 font-sans truncate block" dir="ltr">
                              {p.email || plat?.name || '—'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] font-sans font-bold text-indigo-300 tabular-nums">
                            {getPlanPriceLabel(p) || '—'}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onNavigate?.('services', p.name);
                              onClose();
                            }}
                            className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
                            title="فتح في الخطط"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Contracts Group */}
            {results.accounts.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-black text-slate-400 flex items-center gap-1.5 px-2">
                  <CreditCard className="w-3.5 h-3.5 text-amber-400" />
                  <span>عقود المشتركين ({results.accounts.length})</span>
                </span>
                <div className="space-y-1.5">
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
                        className="p-3 rounded-2xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/35 transition-colors flex items-center justify-between cursor-pointer group"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-xs font-black text-white truncate group-hover:text-amber-300 transition-colors">
                              {cust?.name || acc.customerName || 'مشترك'}
                            </h4>
                            <span className="text-[10px] text-indigo-400 font-bold truncate">• {plan?.name || 'خدمة'}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 font-sans tabular-nums">
                            بدأ: {acc.startDate || '—'} ({formatArabicDays(acc.durationDays || 30)})
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-sans font-bold text-white tabular-nums">
                            {(parseFloat(acc.price || acc.revenue || 0)).toLocaleString()} ج.م
                          </span>
                          <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold ${
                            isExpired ? 'bg-rose-500/15 text-rose-300' : 'bg-emerald-500/15 text-emerald-300'
                          }`}>
                            {st.label}
                          </span>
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
    </ModalSheet>
  );
};
