import React, { useState, useMemo } from 'react';
import { CalendarClock, RefreshCw, MessageCircle, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import { PlatformIcon } from './PlatformIcon';
import { formatArabicDays, buildWhatsAppLink, isLatinStart } from '../utils/uiFormatters';

/**
 * Analytical 30-Day Financial Horizon (Replaces 3-day-only alert view)
 * Compares 30-day expected client renewals vs 30-day upcoming provider bills.
 */
export const Horizon30DayPanel = ({
  horizon,
  whatsappTemplates,
  onOpenRenew,
  onViewCustomer,
  onViewPlan
}) => {
  const [windowDays, setWindowDays] = useState(30); // 7 | 15 | 30

  const filteredExpiring = useMemo(() => {
    if (!horizon?.expiringContracts) return [];
    return horizon.expiringContracts.filter((item) => item.daysLeft <= windowDays);
  }, [horizon, windowDays]);

  const filteredProvider = useMemo(() => {
    if (!horizon?.providerRenewals) return [];
    return horizon.providerRenewals.filter((item) => item.daysLeft <= windowDays);
  }, [horizon, windowDays]);

  if (!horizon) return null;

  const inflowWindow = filteredExpiring.reduce((s, x) => s + x.amount, 0);
  const outflowWindow = filteredProvider.reduce((s, x) => s + x.dueCost, 0);
  const netWindow = inflowWindow - outflowWindow;
  const maxBar = Math.max(inflowWindow, outflowWindow, 1);

  return (
    <div className="space-y-4">
      {/* Analytical 30-Day Cash Horizon Bar */}
      <div className="glass-panel p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="w-5 h-5 text-indigo-400 shrink-0" />
            <div>
              <h3 className="text-base font-black text-white">أفق السيولة والالتزامات القادمة</h3>
              <p className="text-xs text-slate-400">مقارنة التجديدات المتوقعة بمستحقات المزودين</p>
            </div>
          </div>

          {/* 7 / 15 / 30 Days Horizon Switcher */}
          <div className="flex items-center p-1 bg-slate-900 rounded-xl border border-slate-800 text-xs font-bold self-start sm:self-auto">
            {[
              { d: 7, label: '7 أيام' },
              { d: 15, label: '15 يوماً' },
              { d: 30, label: '30 يوماً' }
            ].map((opt) => (
              <button
                key={opt.d}
                type="button"
                onClick={() => setWindowDays(opt.d)}
                className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  windowDays === opt.d ? 'bg-indigo-600 text-white font-black' : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Comparative Analytical Bars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-bold flex items-center gap-1">
                <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400" />
                <span>تحصيلات تجديد متوقعة ({filteredExpiring.length})</span>
              </span>
              <strong className="font-sans tabular-nums text-emerald-400 whitespace-nowrap">
                {inflowWindow.toLocaleString()} ج.م
              </strong>
            </div>
            <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.round((inflowWindow / maxBar) * 100)}%` }}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-bold flex items-center gap-1">
                <ArrowUpRight className="w-3.5 h-3.5 text-amber-400" />
                <span>مستحقات مزودين قادمة ({filteredProvider.length})</span>
              </span>
              <strong className="font-sans tabular-nums text-amber-300 whitespace-nowrap">
                {outflowWindow.toLocaleString()} ج.م
              </strong>
            </div>
            <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden">
              <div
                className="bg-amber-400 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.round((outflowWindow / maxBar) * 100)}%` }}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/75 border border-slate-800 flex flex-col justify-between">
            <span className="text-xs text-slate-400 font-bold">صافي السيولة المتوقعة ({windowDays}ي)</span>
            <div className={`text-xl font-black font-sans tabular-nums whitespace-nowrap ${
              netWindow >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}>
              {netWindow >= 0 ? `+${netWindow.toLocaleString()}` : netWindow.toLocaleString()} ج.م
            </div>
          </div>
        </div>
      </div>

      {/* Side-by-Side Lists: Client Renewals & Provider Commitments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. Expiring Client Contracts */}
        <div className="glass-panel p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-white">عقود عملاء تنتهي خلال {windowDays} يوماً</h4>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-900 text-slate-300 font-sans tabular-nums border border-slate-800">
              {filteredExpiring.length}
            </span>
          </div>

          {filteredExpiring.length === 0 ? (
            <p className="py-8 text-center text-slate-500 text-xs font-bold">
              لا توجد عقود تنتهي خلال هذه الفترة
            </p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-0.5">
              {filteredExpiring.map(({ acc, plan, cust, plat, daysLeft, endDate, amount, seats }) => {
                const phone = cust?.phone || acc.customerPhone || '';
                const waUrl = buildWhatsAppLink({
                  phone,
                  template: whatsappTemplates?.reminder,
                  customerName: cust?.name || acc.customerName,
                  platformName: plan?.name || plat.name,
                  endDate,
                  amount
                });

                return (
                  <div
                    key={acc.id}
                    className="p-3 rounded-xl bg-slate-900/65 border border-slate-800 hover:border-slate-700 transition-colors flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlatformIcon name={plat.name} color={plat.color} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            onClick={() => cust && onViewCustomer?.(cust)}
                            className="text-xs sm:text-sm font-black text-white truncate cursor-pointer hover:text-indigo-300"
                          >
                            {cust?.name || acc.customerName || 'مشترك'}
                          </span>
                          {seats > 1 && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-amber-300 font-sans font-bold">
                              {seats} مقاعد
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                          <span
                            onClick={() => plan && onViewPlan?.(plan)}
                            className="text-indigo-400 truncate cursor-pointer hover:underline"
                          >
                            {plan?.name || plat.name}
                          </span>
                          <span>·</span>
                          <span className={daysLeft <= 5 ? 'text-amber-400 font-bold' : 'text-slate-300'}>
                            {formatArabicDays(daysLeft)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-sans font-bold text-white tabular-nums whitespace-nowrap ml-1">
                        {amount.toLocaleString()} ج.م
                      </span>

                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="touch-target p-2 rounded-xl bg-emerald-500/12 text-emerald-400 hover:bg-emerald-500/20 flex items-center justify-center transition-colors"
                          title="إرسال تذكير واتساب"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => onOpenRenew?.(acc)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/30 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>تجديد</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 2. Upcoming Provider Bills */}
        <div className="glass-panel p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-white">مستحقات مزودين خلال {windowDays} يوماً</h4>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-900 text-slate-300 font-sans tabular-nums border border-slate-800">
              {filteredProvider.length}
            </span>
          </div>

          {filteredProvider.length === 0 ? (
            <p className="py-8 text-center text-slate-500 text-xs font-bold">
              لا توجد دفعات مزودين مستحقة خلال هذه الفترة
            </p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-0.5">
              {filteredProvider.map(({ plan, plat, daysLeft, dueDate, dueCost, cycleLabel, activeSeats }) => (
                <div
                  key={plan.id}
                  onClick={() => onViewPlan?.(plan)}
                  className="p-3 rounded-xl bg-slate-900/65 border border-slate-800 hover:border-slate-700 transition-colors flex items-center justify-between gap-2.5 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlatformIcon name={plat.name} color={plat.color} size="sm" />
                    <div className="min-w-0">
                      <span
                        dir={isLatinStart(plan.name) ? 'ltr' : 'rtl'}
                        className="text-xs sm:text-sm font-black text-white block truncate text-right"
                      >
                        {plan.name}
                      </span>
                      <span className="text-xs text-slate-400 font-sans tabular-nums">
                        {dueDate} · {activeSeats} مقعد نشط · {cycleLabel}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs sm:text-sm font-black font-sans tabular-nums text-amber-300 whitespace-nowrap">
                      {dueCost.toLocaleString()} ج.م
                    </span>
                    <span className={`text-[11px] px-2.5 py-1 rounded-full font-bold border whitespace-nowrap ${
                      daysLeft <= 5
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}>
                      {formatArabicDays(daysLeft)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
