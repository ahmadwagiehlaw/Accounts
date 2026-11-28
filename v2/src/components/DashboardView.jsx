import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Clock,
  Sparkles,
  PieChart,
  BarChart3,
  Layers,
  ShieldCheck,
  Activity,
  History,
  MessageCircle,
  Award
} from 'lucide-react';
import { useData } from '../context/DataContext';
import {
  calculatePortfolioFinancials,
  getPlanCost
} from '../services/financials';
import { DonutChart } from './DonutChart';
import { MonthlyTrendChart, MiniSparkline } from './MonthlyTrendChart';
import { PlatformIcon } from './PlatformIcon';
import { InfoTip } from './InfoTip';
import { formatArabicDays, buildMonthlyFinancialSeries } from '../utils/uiFormatters';

export const DashboardView = ({ onViewCustomer, onViewPlan }) => {
  const {
    plans = [],
    accounts = [],
    customers = [],
    platforms = [],
    getAccountStatus,
    getAccountRevenue
  } = useData();

  const [dashboardMode, setDashboardMode] = useState('active'); // 'active' | 'cumulative'
  const [accountingBasis, setAccountingBasis] = useState('cash'); // 'cash' | 'accrual' | 'projected'
  const [activeTab, setActiveTab] = useState('platforms'); // 'platforms' | 'health' | 'recent'
  const [highlightedPlatform, setHighlightedPlatform] = useState(null);
  const [hoveredPlatform, setHoveredPlatform] = useState(null);

  // 1. Unified Financial Engine (100% Untouched Formulas)
  const {
    totalRevenue,
    totalCost,
    netProfit,
    profitMargin,
    cashFlow,
    accrual,
    projected,
    totalSeats,
    activeSeats,
    warningSeats,
    expiredSeats,
    uniqueCustomersCount,
    uniqueActiveCustomersCount,
    displayedSeatsCount,
    platformFinancials,
    topProfitablePlatform,
    recentAccounts,
    expiringSoonAccounts,
    activePlansWithExpiry
  } = useMemo(
    () => calculatePortfolioFinancials(accounts, plans, platforms, dashboardMode, accountingBasis),
    [accounts, plans, platforms, dashboardMode, accountingBasis]
  );

  // 2. Read-only 12-month trend series for Bento Sparklines & Full-Width Interactive SVG Chart
  const monthlySeries = useMemo(
    () => buildMonthlyFinancialSeries(accounts, plans, 12),
    [accounts, plans]
  );

  const recent6Months = useMemo(() => monthlySeries.slice(-6), [monthlySeries]);

  const sparklines = useMemo(() => ({
    profit: recent6Months.map((m) => m.netProfit),
    revenue: recent6Months.map((m) => m.revenue),
    cost: recent6Months.map((m) => m.cost),
    seats: recent6Months.map((m) => m.activeSeats)
  }), [recent6Months]);

  const maxPlatformRev = Math.max(...platformFinancials.map((p) => Math.max(p.revenue, p.cost)), 1);
  const activePercent = totalSeats > 0 ? Math.round((activeSeats / totalSeats) * 100) : 0;
  const expiredPercent = totalSeats > 0 ? Math.round((expiredSeats / totalSeats) * 100) : 0;
  const avgRevenuePerSeat = displayedSeatsCount > 0 ? Math.round(totalRevenue / displayedSeatsCount) : 0;

  const uncoveredPlatforms = platformFinancials.filter((p) => p.cost > 0 && p.netProfit < 0);
  const coverageRatio = totalCost > 0 ? Math.round((totalRevenue / totalCost) * 100) : 100;
  const roi = totalCost > 0 ? Math.round((netProfit / totalCost) * 100) : 0;

  // Dynamic Basis Labels
  const revenueCardTitle =
    accountingBasis === 'accrual'
      ? 'الإيرادات المستحقة'
      : accountingBasis === 'projected'
      ? 'الإيرادات المتوقعة'
      : 'الإيرادات المحصلة';

  const costCardTitle =
    accountingBasis === 'accrual'
      ? 'التكاليف المستحقة'
      : accountingBasis === 'projected'
      ? 'التكاليف الملتزم بها'
      : 'التكاليف المدفوعة';

  const directoryTotalCount = Math.max(customers.length, uniqueCustomersCount);
  const inactiveCustomersCount = Math.max(0, directoryTotalCount - uniqueActiveCustomersCount);

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* 1. Scope & Accounting Basis Controls */}
      <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-2">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Active vs Comprehensive */}
          <div className="flex items-center p-1 bg-slate-900/90 rounded-2xl border border-slate-800 text-xs font-bold">
            <button
              type="button"
              onClick={() => setDashboardMode('active')}
              className={`flex-1 sm:flex-none min-h-[38px] px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                dashboardMode === 'active'
                  ? 'bg-emerald-600 text-white shadow-sm font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">النشط ({activeSeats})</span>
            </button>

            <button
              type="button"
              onClick={() => setDashboardMode('cumulative')}
              className={`flex-1 sm:flex-none min-h-[38px] px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                dashboardMode === 'cumulative'
                  ? 'bg-indigo-600 text-white shadow-sm font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">الشامل ({totalSeats})</span>
            </button>
          </div>

          {/* Cash | Accrual | Projected */}
          <div className="flex items-center p-1 bg-slate-900/90 rounded-2xl border border-slate-800 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setAccountingBasis('cash')}
              title="التدفق النقدي الفعلي: المحصل نقداً - المدفوع فعلياً للمزود حتى اليوم"
              className={`flex-1 sm:flex-none min-h-[38px] px-2.5 py-1.5 rounded-xl transition-all cursor-pointer tabular-nums ${
                accountingBasis === 'cash'
                  ? 'bg-indigo-600 text-white shadow-sm font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              نقدي ({cashFlow.netCashFlow >= 0 ? '+' : ''}{cashFlow.netCashFlow.toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => setAccountingBasis('accrual')}
              title="الربح المستحق: الإيراد المكتسب زمنياً - التكلفة المستحقة حتى اليوم"
              className={`flex-1 sm:flex-none min-h-[38px] px-2.5 py-1.5 rounded-xl transition-all cursor-pointer tabular-nums ${
                accountingBasis === 'accrual'
                  ? 'bg-indigo-600 text-white shadow-sm font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              مستحق ({accrual.netAccruedProfit >= 0 ? '+' : ''}{accrual.netAccruedProfit.toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => setAccountingBasis('projected')}
              title="الربح المتوقع بنهاية العقود: إجمالي العقود - كامل التزامات المزود لتغطيتها"
              className={`flex-1 sm:flex-none min-h-[38px] px-2.5 py-1.5 rounded-xl transition-all cursor-pointer tabular-nums ${
                accountingBasis === 'projected'
                  ? 'bg-indigo-600 text-white shadow-sm font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              متوقع ({projected.netProjectedProfit >= 0 ? '+' : ''}{projected.netProjectedProfit.toLocaleString()})
            </button>
          </div>
        </div>

        {/* Calm Live Status Pill */}
        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 font-sans justify-end">
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300 text-[10px] font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>محدث لحظياً</span>
          </span>
          <span>{new Date().toLocaleDateString('ar-EG', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
        </div>
      </div>

      {/* 2. Unified Calm Priority Radar (Replaces competing loud alert bars) */}
      {(uncoveredPlatforms.length > 0 || expiringSoonAccounts.length > 0) && (
        <div className="glass-panel px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-300 font-bold">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <span className="text-[11px] text-slate-400">رادار الأولويات:</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {uncoveredPlatforms.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('platforms');
                  const targetName = uncoveredPlatforms[0]?.name;
                  if (targetName) {
                    setHighlightedPlatform(targetName);
                    setTimeout(() => {
                      const el = document.getElementById(`platform-card-${targetName}`);
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }, 60);
                    setTimeout(() => setHighlightedPlatform(null), 3200);
                  }
                }}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                <span>عجز تغطية: {uncoveredPlatforms.map((p) => p.name).join('، ')}</span>
              </button>
            )}

            {expiringSoonAccounts.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('health')}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-300 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                <span>{expiringSoonAccounts.length} عقود قريبة التجديد</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. Adaptive Bento KPI Strip (2x2 Compact on Mobile, 4 Columns on Desktop + Larger Crisp Typography) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Net Profit */}
        <div className="kpi-card flex flex-col justify-between min-h-[132px]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-sm font-bold text-slate-300 truncate">صافي الأرباح</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full font-sans tabular-nums ${
              netProfit >= 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
            }`}>
              {netProfit >= 0 ? `+${profitMargin}%` : `${profitMargin}%`}
            </span>
          </div>

          <div className="flex items-end justify-between gap-2 my-1.5">
            <div className={`text-2xl sm:text-3xl font-black font-sans tabular-nums tracking-tight leading-none ${
              netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}>
              {netProfit.toLocaleString()}
              <span className="text-xs font-bold font-cairo text-slate-400 mr-1">ج.م</span>
            </div>
            <div className="hidden sm:block">
              <MiniSparkline values={sparklines.profit} color={netProfit >= 0 ? '#10b981' : '#f43f5e'} idSuffix="profit" />
            </div>
          </div>

          <div className="text-xs text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800/70 font-sans tabular-nums">
            <span className="font-cairo">عائد التكلفة (ROI)</span>
            <strong className={roi >= 0 ? 'text-emerald-400' : 'text-rose-400'}>%{roi}</strong>
          </div>
        </div>

        {/* Card 2: Dynamic Revenue */}
        <div className="kpi-card flex flex-col justify-between min-h-[132px]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-sm font-bold text-slate-300 truncate">{revenueCardTitle}</span>
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-400 shrink-0" />
          </div>

          <div className="flex items-end justify-between gap-2 my-1.5">
            <div className="text-2xl sm:text-3xl font-black font-sans tabular-nums text-white tracking-tight leading-none">
              {totalRevenue.toLocaleString()}
              <span className="text-xs font-bold font-cairo text-slate-400 mr-1">ج.م</span>
            </div>
            <div className="hidden sm:block">
              <MiniSparkline values={sparklines.revenue} color="#6366f1" idSuffix="rev" />
            </div>
          </div>

          <div className="text-xs text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800/70 font-sans tabular-nums">
            <span className="font-cairo">متوسط المقعد</span>
            <strong className="text-slate-200">{avgRevenuePerSeat.toLocaleString()} ج.م</strong>
          </div>
        </div>

        {/* Card 3: Dynamic Costs */}
        <div className="kpi-card flex flex-col justify-between min-h-[132px]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-sm font-bold text-slate-300 truncate">{costCardTitle}</span>
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
          </div>

          <div className="flex items-end justify-between gap-2 my-1.5">
            <div className="text-2xl sm:text-3xl font-black font-sans tabular-nums text-amber-300 tracking-tight leading-none">
              {totalCost.toLocaleString()}
              <span className="text-xs font-bold font-cairo text-slate-400 mr-1">ج.م</span>
            </div>
            <div className="hidden sm:block">
              <MiniSparkline values={sparklines.cost} color="#fbbf24" idSuffix="cost" />
            </div>
          </div>

          <div className="text-xs text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800/70 font-sans tabular-nums">
            <span className="font-cairo">تغطية التكاليف</span>
            <strong className={coverageRatio >= 100 ? 'text-emerald-400' : 'text-amber-400'}>%{coverageRatio}</strong>
          </div>
        </div>

        {/* Card 4: Seats & Active vs Directory Customers Tooltip */}
        <div className="kpi-card flex flex-col justify-between min-h-[132px]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-sm font-bold text-slate-300 truncate">المقاعد والعملاء</span>
            <InfoTip
              text={`أصحاب مقاعد نشطة حالياً: ${uniqueActiveCustomersCount} عميل • إجمالي المسجلين في الدليل: ${directoryTotalCount} عميل (${inactiveCustomersCount} انتهت عقودهم أو بدون عقد نشط).`}
            />
          </div>

          <div className="flex items-end justify-between gap-2 my-1.5">
            <div className="text-2xl sm:text-3xl font-black font-sans tabular-nums text-white tracking-tight leading-none">
              {dashboardMode === 'active' ? activeSeats : totalSeats}
              <span className="text-xs font-bold font-cairo text-slate-400 mr-1">مقعد</span>
            </div>
            <div className="hidden sm:block">
              <MiniSparkline values={sparklines.seats} color="#38bdf8" idSuffix="seats" />
            </div>
          </div>

          <div className="text-xs text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800/70 font-sans tabular-nums">
            <span className="font-cairo">
              <strong className="text-emerald-400 font-sans">{uniqueActiveCustomersCount}</strong> نشط / {directoryTotalCount} عميل
            </span>
            <span className="text-slate-300">{activeSeats} ساري</span>
          </div>
        </div>
      </div>

      {/* 4. Full-Width Interactive 12-Month SVG Trend Chart */}
      <MonthlyTrendChart fullYearSeries={monthlySeries} />

      {/* 5. Sub-Tab Switcher */}
      <div className="flex items-center gap-2 border-b border-slate-800/80 pb-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('platforms')}
          className={`min-h-[40px] flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'platforms'
              ? 'bg-indigo-600 text-white font-black shadow-sm'
              : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800/60'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>المنصات والحصص</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-white/10 font-sans tabular-nums">{platformFinancials.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('health')}
          className={`min-h-[40px] flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'health'
              ? 'bg-indigo-600 text-white font-black shadow-sm'
              : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800/60'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>المتابعة والتجديد</span>
          {warningSeats > 0 && (
            <span className="w-2 h-2 rounded-full bg-amber-400" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('recent')}
          className={`min-h-[40px] flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'recent'
              ? 'bg-indigo-600 text-white font-black shadow-sm'
              : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800/60'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>أحدث العقود</span>
        </button>
      </div>

      {/* TAB 1: Two-Way Interactive Platform Performance + Exact-100% Donut */}
      {activeTab === 'platforms' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Platform Bars (2 Cols) */}
          <div className="glass-panel p-4 sm:p-5 lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-black text-white">أداء المنصات</h3>
              </div>
              <div className="flex items-center gap-3 text-[10px] text-slate-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-500" /> إيراد
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400" /> تكلفة
                </span>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              {platformFinancials.map((plat) => {
                const revPercent = Math.round((plat.revenue / maxPlatformRev) * 100);
                const costPercent = Math.round((plat.cost / maxPlatformRev) * 100);
                const isProfitable = plat.netProfit >= 0;
                const isSyncedHover = hoveredPlatform === plat.name;

                return (
                  <div
                    key={plat.name}
                    id={`platform-card-${plat.name}`}
                    onMouseEnter={() => setHoveredPlatform(plat.name)}
                    onMouseLeave={() => setHoveredPlatform(null)}
                    onTouchStart={() => setHoveredPlatform(plat.name)}
                    className={`p-3 rounded-2xl bg-slate-900/70 border transition-colors ${
                      highlightedPlatform === plat.name
                        ? 'border-rose-500 ring-2 ring-rose-500/40 bg-rose-950/20'
                        : isSyncedHover
                        ? 'border-indigo-500/60 bg-slate-800/75'
                        : 'border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-sm font-bold mb-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <PlatformIcon name={plat.name} color={plat.color} size="lg" />
                        <div className="min-w-0">
                          <span className="text-white font-black text-sm sm:text-base block truncate">{plat.name}</span>
                          <span className="text-xs text-slate-400 font-sans tabular-nums">
                            {plat.activeSeats} مقعد نشط • {plat.uniqueCustomersCount} عميل
                          </span>
                        </div>
                      </div>

                      <span className={`text-xs sm:text-sm font-black px-3 py-1 rounded-xl border font-sans tabular-nums shrink-0 ${
                        isProfitable
                          ? 'bg-emerald-500/12 text-emerald-400 border-emerald-500/25'
                          : 'bg-rose-500/12 text-rose-400 border-rose-500/25'
                      }`}>
                        {isProfitable ? `+${plat.netProfit.toLocaleString()}` : plat.netProfit.toLocaleString()} ج.م
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center gap-2.5 text-xs font-sans tabular-nums">
                        <span className="w-11 text-slate-300 font-cairo shrink-0">إيراد</span>
                        <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${Math.max(revPercent, 2)}%`, backgroundColor: plat.color }}
                          />
                        </div>
                        <span className="w-16 text-left font-bold text-white shrink-0">
                          {plat.revenue.toLocaleString()}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 text-xs font-sans tabular-nums">
                        <span className="w-11 text-slate-400 font-cairo shrink-0">تكلفة</span>
                        <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300 bg-amber-400/85"
                            style={{ width: `${Math.max(costPercent, 2)}%` }}
                          />
                        </div>
                        <span className="w-16 text-left text-amber-300 shrink-0 font-semibold">
                          {plat.cost.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Market Share Donut + Top Profitable Card (1 Col) */}
          <div className="glass-panel p-4 sm:p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-sm font-black text-white">توزيع الحصص السوقية</h3>
                </div>
                <span className="text-[10px] text-slate-400 font-bold">100% دقيقة</span>
              </div>

              <DonutChart
                data={platformFinancials}
                totalRevenue={totalRevenue}
                activePlatformName={hoveredPlatform}
                onHoverPlatform={setHoveredPlatform}
              />
            </div>

            {topProfitablePlatform && (
              <div className="pt-3 border-t border-slate-800">
                <div
                  onMouseEnter={() => setHoveredPlatform(topProfitablePlatform.name)}
                  onMouseLeave={() => setHoveredPlatform(null)}
                  className="p-3 rounded-2xl bg-slate-900/90 border border-amber-500/25 flex items-center justify-between cursor-pointer hover:border-amber-500/45 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                      <Award className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-slate-400 block font-bold">الأكثر ربحية</span>
                      <strong className="text-xs text-white block truncate">{topProfitablePlatform.name}</strong>
                    </div>
                  </div>
                  <span className={`text-xs font-black font-sans tabular-nums shrink-0 ${
                    topProfitablePlatform.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}>
                    {topProfitablePlatform.netProfit >= 0 ? '+' : ''}{topProfitablePlatform.netProfit.toLocaleString()} ج.م
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Contract Health & Provider Renewals */}
      {activeTab === 'health' && (
        <div className="space-y-4">
          <div className="glass-panel p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span className="font-black text-sm">سلامة المقاعد</span>
              </span>
              <div className="flex items-center gap-3 text-xs font-sans tabular-nums font-bold">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> {activeSeats} ساري
                </span>
                {warningSeats > 0 && (
                  <span className="flex items-center gap-1.5 text-amber-400">
                    <span className="w-2 h-2 rounded-full bg-amber-400" /> {warningSeats} قريب الانتهاء
                  </span>
                )}
                <span className="flex items-center gap-1.5 text-rose-400">
                  <span className="w-2 h-2 rounded-full bg-rose-400" /> {expiredSeats} منتهي
                </span>
              </div>
            </div>

            <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden flex">
              <div className="bg-emerald-500 h-full transition-all" style={{ width: `${activePercent}%` }} />
              <div className="bg-amber-400 h-full transition-all" style={{ width: `${totalSeats > 0 ? Math.round((warningSeats / totalSeats) * 100) : 0}%` }} />
              <div className="bg-rose-500 h-full transition-all" style={{ width: `${expiredPercent}%` }} />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Expiring Soon Subscriber Contracts */}
            <div className="glass-panel p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-black text-white">عقود تتطلب التجديد</h3>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-900 text-amber-300 font-bold border border-slate-800 font-sans tabular-nums">
                  {expiringSoonAccounts.length}
                </span>
              </div>

              <div className="space-y-2">
                {expiringSoonAccounts.length === 0 ? (
                  <div className="text-center py-8 text-slate-500 text-xs font-bold flex flex-col items-center gap-1.5">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400/60" />
                    <span>جميع المقاعد مستقرة</span>
                  </div>
                ) : (
                  expiringSoonAccounts.map((acc) => {
                    const plan = plans.find((p) => p.id === acc.servicePlanId);
                    const cust = customers.find((c) => c.id === acc.customerId);
                    const phone = cust?.phone || acc.customerPhone || '';
                    const seats = acc.seats || parseInt(acc.seatsCount) || 1;

                    return (
                      <div
                        key={acc.id}
                        className="p-3 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => cust && onViewCustomer?.(cust)}
                            className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 flex items-center justify-center font-bold text-xs shrink-0 cursor-pointer"
                          >
                            {cust?.name ? cust.name.slice(0, 1) : 'م'}
                          </button>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h4
                                onClick={() => cust && onViewCustomer?.(cust)}
                                className="text-xs font-black text-white truncate cursor-pointer hover:text-indigo-300"
                              >
                                {cust?.name || acc.customerName || 'مشترك'}
                              </h4>
                              {seats > 1 && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-bold font-sans">
                                  {seats} مقاعد
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                              <span
                                onClick={() => plan && onViewPlan?.(plan)}
                                className="text-indigo-400 truncate cursor-pointer hover:underline"
                              >
                                {plan?.name || 'خدمة'}
                              </span>
                              <span>•</span>
                              <span className="text-amber-400 font-bold">
                                {acc.daysLeft <= 0 ? 'انتهى اليوم' : `متبقي ${formatArabicDays(acc.daysLeft)}`}
                              </span>
                            </div>
                          </div>
                        </div>

                        {phone && (
                          <a
                            href={`https://wa.me/${phone.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-400 hover:bg-emerald-500/20 transition-colors flex items-center gap-1.5 text-[11px] font-bold shrink-0"
                            title="تواصل عبر واتساب للتجديد"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">واتساب</span>
                          </a>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Active Provider Plans */}
            <div className="glass-panel p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-sm font-black text-white">دورات تجديد الأكونتات</h3>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-900 text-slate-400 font-bold font-sans tabular-nums">
                  {activePlansWithExpiry.length}
                </span>
              </div>

              <div className="space-y-2">
                {activePlansWithExpiry.slice(0, 6).map((plan) => {
                  const expiry = plan.expiryInfo;
                  return (
                    <div
                      key={plan.id}
                      onClick={() => onViewPlan?.(plan)}
                      className="p-3 rounded-2xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <h4 className="text-xs font-black text-white truncate">{plan.name}</h4>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 font-sans tabular-nums mt-0.5">
                          <span className="font-bold text-amber-300">{getPlanCost(plan).toLocaleString()} ج.م</span>
                          <span>•</span>
                          <span className="text-slate-400">سعة {plan.maxMembers || 5} مقاعد</span>
                        </div>
                      </div>

                      <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold border shrink-0 ${
                        expiry.status === 'expired'
                          ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                          : expiry.status === 'warning'
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                          : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      }`}>
                        {expiry.daysLeft < 900 ? formatArabicDays(expiry.daysLeft) : 'جاهز'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Recent Contracts (Stacked Clean Cards) */}
      {activeTab === 'recent' && (
        <div className="glass-panel p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-black text-white">أحدث العقود المسجلة</h3>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-900 text-slate-400 font-bold font-sans tabular-nums">
              {recentAccounts.length}
            </span>
          </div>

          <div className="space-y-2">
            {recentAccounts.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs font-bold">
                لا توجد عقود مسجلة
              </div>
            ) : (
              recentAccounts.map((acc) => {
                const plan = plans.find((p) => p.id === acc.servicePlanId);
                const cust = customers.find((c) => c.id === acc.customerId);
                const statusObj = getAccountStatus ? getAccountStatus(acc) : { label: 'نشط', status: 'active' };
                const isExpired = statusObj.status === 'expired';
                const priceVal = getAccountRevenue ? getAccountRevenue(acc) : parseFloat(acc.revenue ?? acc.price ?? 0);
                const seats = parseInt(acc.seatsCount) || 1;

                return (
                  <div
                    key={acc.id}
                    className="p-3 rounded-2xl bg-slate-900/55 border border-slate-800/80 hover:border-slate-700 transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => cust && onViewCustomer?.(cust)}
                        className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-xs shrink-0 cursor-pointer"
                      >
                        {cust?.name ? cust.name.slice(0, 1) : 'م'}
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4
                            onClick={() => cust && onViewCustomer?.(cust)}
                            className="text-xs font-black text-white truncate cursor-pointer hover:text-indigo-300"
                          >
                            {cust?.name || acc.customerName || 'مشترك'}
                          </h4>
                          {seats > 1 && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 font-bold font-sans">
                              {seats} مقاعد
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5 font-sans tabular-nums">
                          <span
                            onClick={() => plan && onViewPlan?.(plan)}
                            className="text-indigo-400 font-cairo truncate cursor-pointer hover:underline"
                          >
                            {plan?.name || 'خدمة'}
                          </span>
                          <span>•</span>
                          <span>{acc.startDate || '—'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 font-sans tabular-nums">
                      <span className="text-xs font-black text-white">
                        {priceVal.toLocaleString()} ج.م
                      </span>
                      <span className={`w-2 h-2 rounded-full ${isExpired ? 'bg-rose-400' : 'bg-emerald-400'}`} title={statusObj.label} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
