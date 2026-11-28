import React, { useState, useMemo } from 'react';
import {
  PieChart,
  BarChart3,
  Activity,
  History,
  Award,
  CalendarClock,
  Clock
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { calculatePortfolioFinancials } from '../services/financials';
import { DonutChart } from './DonutChart';
import { MonthlyTrendChart } from './MonthlyTrendChart';
import { Horizon30DayPanel } from './Horizon30DayPanel';
import { RenewContractModal } from './RenewContractModal';
import { PlatformIcon } from './PlatformIcon';
import { InfoTip } from './InfoTip';
import {
  buildMonthlyFinancialSeries,
  calculate30DayHorizon,
  isLatinStart
} from '../utils/uiFormatters';

const InteractiveMiniSparkline = ({ series = [], valueKey, color = '#10b981', gradId, unit = '' }) => {
  const [hoverIdx, setHoverIdx] = useState(null);

  const slice = useMemo(() => series.slice(-6), [series]);
  if (slice.length < 2) return null;

  const w = 78;
  const h = 32;
  const padX = 4;
  const padY = 4;

  const vals = slice.map((d) => Number(d[valueKey]) || 0);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const range = Math.max(maxV - minV, 1);

  const pts = slice.map((item, idx) => {
    const val = Number(item[valueKey]) || 0;
    const x = padX + (idx / (slice.length - 1)) * (w - padX * 2);
    const y = padY + (1 - (val - minV) / range) * (h - padY * 2);
    return { x, y, val, label: item.label };
  });

  let linePath = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const cpx = ((pts[i].x + pts[i + 1].x) / 2).toFixed(1);
    linePath += ` C ${cpx} ${pts[i].y.toFixed(1)}, ${cpx} ${pts[i + 1].y.toFixed(1)}, ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`;
  }
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${h} L ${pts[0].x.toFixed(1)} ${h} Z`;

  const activePt = hoverIdx !== null ? pts[hoverIdx] : pts[pts.length - 1];
  const colW = w / pts.length;

  return (
    <div
      className="relative shrink-0 select-none"
      onMouseLeave={() => setHoverIdx(null)}
    >
      {hoverIdx !== null && activePt && (
        <div className="absolute -top-6 left-0 px-1.5 py-0.5 rounded-md bg-slate-950 border border-slate-700 text-[10px] font-sans font-bold text-white tabular-nums whitespace-nowrap pointer-events-none z-20 shadow-md">
          <span className="font-cairo text-slate-400 ml-1">{activePt.label}:</span>
          <span style={{ color }}>
            {valueKey === 'netProfit' && activePt.val > 0 ? '+' : ''}
            {activePt.val.toLocaleString()}
            {unit ? ` ${unit}` : ''}
          </span>
        </div>
      )}

      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible block">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {activePt && (
          <circle
            cx={activePt.x}
            cy={activePt.y}
            r={hoverIdx !== null ? 3.2 : 2.4}
            fill={color}
            stroke="#0f172a"
            strokeWidth="1.2"
          />
        )}
        {pts.map((_, idx) => (
          <rect
            key={idx}
            x={idx * colW}
            y={0}
            width={colW}
            height={h}
            fill="transparent"
            className="cursor-crosshair"
            onMouseEnter={() => setHoverIdx(idx)}
            onTouchStart={() => setHoverIdx(idx)}
          />
        ))}
      </svg>
    </div>
  );
};

export const DashboardView = ({ onViewCustomer, onViewPlan }) => {
  const {
    plans = [],
    accounts = [],
    customers = [],
    platforms = [],
    whatsappTemplates,
    getAccountStatus,
    getAccountRevenue
  } = useData();

  const [dashboardMode, setDashboardMode] = useState('active'); // 'active' | 'cumulative'
  const [accountingBasis, setAccountingBasis] = useState('cash'); // 'cash' | 'accrual' | 'projected'
  const [activeTab, setActiveTab] = useState('platforms'); // 'platforms' | 'horizon' | 'recent'
  const [highlightedPlatform, setHighlightedPlatform] = useState(null);
  const [hoveredPlatform, setHoveredPlatform] = useState(null);
  const [renewingAcc, setRenewingAcc] = useState(null);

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
    uniqueCustomersCount,
    uniqueActiveCustomersCount,
    displayedSeatsCount,
    platformFinancials,
    topProfitablePlatform,
    recentAccounts
  } = useMemo(
    () => calculatePortfolioFinancials(accounts, plans, platforms, dashboardMode, accountingBasis),
    [accounts, plans, platforms, dashboardMode, accountingBasis]
  );

  // 2. Analytical 12-Month Trend & 30-Day Cash/Renewal Horizon
  const monthlySeries = useMemo(
    () => buildMonthlyFinancialSeries(accounts, plans, 12),
    [accounts, plans]
  );

  const horizon30d = useMemo(
    () => calculate30DayHorizon(accounts, plans, platforms, customers),
    [accounts, plans, platforms, customers]
  );

  const maxPlatformRev = Math.max(...platformFinancials.map((p) => Math.max(p.revenue, p.cost)), 1);
  const avgRevenuePerSeat = displayedSeatsCount > 0 ? Math.round(totalRevenue / displayedSeatsCount) : 0;
  const uncoveredPlatforms = platformFinancials.filter((p) => p.cost > 0 && p.netProfit < 0);
  const coverageRatio = totalCost > 0 ? Math.round((totalRevenue / totalCost) * 100) : 100;
  const roi = totalCost > 0 ? Math.round((netProfit / totalCost) * 100) : 0;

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
  const upcomingCount30d = horizon30d.expiringContracts.length + horizon30d.providerRenewals.length;

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      {/* 1. Scope & Accounting Basis Switchers (Clean, Zero Marketing Badges) */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex items-center p-1 bg-slate-900/90 rounded-2xl border border-slate-800 text-xs font-bold">
            <button
              type="button"
              onClick={() => setDashboardMode('active')}
              className={`flex-1 sm:flex-none min-h-[38px] px-3.5 py-1.5 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                dashboardMode === 'active'
                  ? 'bg-emerald-600 text-white font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Activity className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">النشط ({activeSeats})</span>
            </button>

            <button
              type="button"
              onClick={() => setDashboardMode('cumulative')}
              className={`flex-1 sm:flex-none min-h-[38px] px-3.5 py-1.5 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                dashboardMode === 'cumulative'
                  ? 'bg-indigo-600 text-white font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">الشامل ({totalSeats})</span>
            </button>
          </div>

          <div className="flex items-center p-1 bg-slate-900/90 rounded-2xl border border-slate-800 text-xs font-bold">
            <button
              type="button"
              onClick={() => setAccountingBasis('cash')}
              title="المحصل نقداً - المدفوع فعلياً للمزود حتى اليوم"
              className={`flex-1 sm:flex-none min-h-[38px] px-3 py-1.5 rounded-xl transition-colors cursor-pointer tabular-nums ${
                accountingBasis === 'cash'
                  ? 'bg-indigo-600 text-white font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              نقدي ({cashFlow.netCashFlow >= 0 ? '+' : ''}{cashFlow.netCashFlow.toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => setAccountingBasis('accrual')}
              title="الإيراد المكتسب زمنياً - التكلفة المستحقة حتى اليوم"
              className={`flex-1 sm:flex-none min-h-[38px] px-3 py-1.5 rounded-xl transition-colors cursor-pointer tabular-nums ${
                accountingBasis === 'accrual'
                  ? 'bg-indigo-600 text-white font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              مستحق ({accrual.netAccruedProfit >= 0 ? '+' : ''}{accrual.netAccruedProfit.toLocaleString()})
            </button>
            <button
              type="button"
              onClick={() => setAccountingBasis('projected')}
              title="قيمة العقود - كامل التزامات المزود حتى انتهائها"
              className={`flex-1 sm:flex-none min-h-[38px] px-3 py-1.5 rounded-xl transition-colors cursor-pointer tabular-nums ${
                accountingBasis === 'projected'
                  ? 'bg-indigo-600 text-white font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              متوقع ({projected.netProjectedProfit >= 0 ? '+' : ''}{projected.netProjectedProfit.toLocaleString()})
            </button>
          </div>
        </div>

        {/* 30-Day Quick Pulse Pill */}
        {upcomingCount30d > 0 && (
          <button
            type="button"
            onClick={() => setActiveTab('horizon')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-300 flex items-center justify-between sm:justify-end gap-2 cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>خلال 30 يوماً:</span>
            </span>
            <span className="font-sans tabular-nums text-emerald-400">+{horizon30d.expectedInflow30d.toLocaleString()}</span>
            <span className="text-slate-600">/</span>
            <span className="font-sans tabular-nums text-amber-300">-{horizon30d.providerOutflow30d.toLocaleString()}</span>
          </button>
        )}
      </div>

      {/* 2. Actionable Deficit Alert (Only if a platform has negative net) */}
      {uncoveredPlatforms.length > 0 && (
        <div className="glass-panel px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-rose-300 font-bold">
            <span className="w-2 h-2 rounded-full bg-rose-400 shrink-0" />
            <span>عجز تغطية في: {uncoveredPlatforms.map((p) => p.name).join('، ')}</span>
          </div>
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
                setTimeout(() => setHighlightedPlatform(null), 3000);
              }
            }}
            className="px-3 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 font-bold cursor-pointer"
          >
            انتقال للمنصة
          </button>
        </div>
      )}

      {/* 3. High-Contrast Bento KPI Strip with Interactive Mini Sparklines */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Net Profit */}
        <div className="kpi-card flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-sm font-bold text-slate-400 truncate">صافي الأرباح</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-full font-sans tabular-nums ${
              netProfit >= 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
            }`}>
              {netProfit >= 0 ? `+${profitMargin}%` : `${profitMargin}%`}
            </span>
          </div>

          <div className="flex items-end justify-between gap-2 my-2">
            <div className={`text-2xl sm:text-3xl font-black font-sans tabular-nums tracking-tight leading-none whitespace-nowrap ${
              netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}>
              {netProfit.toLocaleString()}
              <span className="text-xs font-bold font-cairo text-slate-500 mr-1">ج.م</span>
            </div>

            <InteractiveMiniSparkline
              series={monthlySeries}
              valueKey="netProfit"
              color={netProfit >= 0 ? '#10b981' : '#f43f5e'}
              gradId="spark-profit"
            />
          </div>

          <div className="text-xs text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800/70 font-sans tabular-nums">
            <span className="font-cairo">عائد التكلفة (ROI)</span>
            <strong className={roi >= 0 ? 'text-emerald-400' : 'text-rose-400'}>%{roi}</strong>
          </div>
        </div>

        {/* Dynamic Revenue */}
        <div className="kpi-card flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-sm font-bold text-slate-400 truncate">{revenueCardTitle}</span>
            <span className="w-2 h-2 rounded-full bg-indigo-400 shrink-0" />
          </div>

          <div className="flex items-end justify-between gap-2 my-2">
            <div className="text-2xl sm:text-3xl font-black font-sans tabular-nums text-white tracking-tight leading-none whitespace-nowrap">
              {totalRevenue.toLocaleString()}
              <span className="text-xs font-bold font-cairo text-slate-500 mr-1">ج.م</span>
            </div>

            <InteractiveMiniSparkline
              series={monthlySeries}
              valueKey="revenue"
              color="#818cf8"
              gradId="spark-revenue"
            />
          </div>

          <div className="text-xs text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800/70 font-sans tabular-nums">
            <span className="font-cairo">متوسط المقعد</span>
            <strong className="text-slate-200 whitespace-nowrap">{avgRevenuePerSeat.toLocaleString()} ج.م</strong>
          </div>
        </div>

        {/* Dynamic Costs */}
        <div className="kpi-card flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-sm font-bold text-slate-400 truncate">{costCardTitle}</span>
            <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
          </div>

          <div className="flex items-end justify-between gap-2 my-2">
            <div className="text-2xl sm:text-3xl font-black font-sans tabular-nums text-amber-300 tracking-tight leading-none whitespace-nowrap">
              {totalCost.toLocaleString()}
              <span className="text-xs font-bold font-cairo text-slate-500 mr-1">ج.م</span>
            </div>

            <InteractiveMiniSparkline
              series={monthlySeries}
              valueKey="cost"
              color="#fbbf24"
              gradId="spark-cost"
            />
          </div>

          <div className="text-xs text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800/70 font-sans tabular-nums">
            <span className="font-cairo">تغطية التكاليف</span>
            <strong className={coverageRatio >= 100 ? 'text-emerald-400' : 'text-amber-400'}>%{coverageRatio}</strong>
          </div>
        </div>

        {/* Seats & Customers */}
        <div className="kpi-card flex flex-col justify-between min-h-[120px]">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs sm:text-sm font-bold text-slate-400 truncate">المقاعد والعملاء</span>
            <InfoTip
              text={`عملاء بمقاعد نشطة: ${uniqueActiveCustomersCount} · إجمالي الدليل: ${directoryTotalCount} (${inactiveCustomersCount} بدون عقد نشط).`}
            />
          </div>

          <div className="flex items-end justify-between gap-2 my-2">
            <div className="text-2xl sm:text-3xl font-black font-sans tabular-nums text-white tracking-tight leading-none whitespace-nowrap">
              {dashboardMode === 'active' ? activeSeats : totalSeats}
              <span className="text-xs font-bold font-cairo text-slate-500 mr-1">مقعد</span>
            </div>

            <InteractiveMiniSparkline
              series={monthlySeries}
              valueKey="activeSeats"
              color="#38bdf8"
              gradId="spark-seats"
              unit="مقعد"
            />
          </div>

          <div className="text-xs text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800/70 font-sans tabular-nums">
            <span className="font-cairo">
              <strong className="text-emerald-400 font-sans">{uniqueActiveCustomersCount}</strong> نشط / {directoryTotalCount} عميل
            </span>
            <span className="text-slate-300">{activeSeats} ساري</span>
          </div>
        </div>
      </div>

      {/* 4. Interactive Full-Width 12-Month Trend Chart */}
      <MonthlyTrendChart fullYearSeries={monthlySeries} />

      {/* 5. Analytical Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800/80 pb-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('platforms')}
          className={`min-h-[40px] flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'platforms'
              ? 'bg-indigo-600 text-white font-black'
              : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800/60'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>أداء المنصات</span>
          <span className="text-xs px-1.5 py-0.2 rounded-md bg-white/10 font-sans tabular-nums">{platformFinancials.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('horizon')}
          className={`min-h-[40px] flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'horizon'
              ? 'bg-indigo-600 text-white font-black'
              : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800/60'
          }`}
        >
          <CalendarClock className="w-4 h-4" />
          <span>أفق الـ 30 يوماً</span>
          {upcomingCount30d > 0 && (
            <span className="text-xs px-1.5 py-0.2 rounded-md bg-amber-500/20 text-amber-300 font-sans tabular-nums">
              {upcomingCount30d}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('recent')}
          className={`min-h-[40px] flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'recent'
              ? 'bg-indigo-600 text-white font-black'
              : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 border border-slate-800/60'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>أحدث العقود</span>
        </button>
      </div>

      {/* TAB 1: Platform Performance & Market Share */}
      {activeTab === 'platforms' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="glass-panel p-4 sm:p-5 lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-black text-white">مقارنة الإيراد والتكلفة</h3>
              <div className="flex items-center gap-3 text-xs text-slate-400">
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
                    className={`p-3.5 rounded-2xl bg-slate-900/70 border transition-colors ${
                      highlightedPlatform === plat.name
                        ? 'border-rose-500 ring-2 ring-rose-500/40 bg-rose-950/20'
                        : isSyncedHover
                        ? 'border-indigo-500/60 bg-slate-800/75'
                        : 'border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-sm font-bold mb-2.5">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <PlatformIcon name={plat.name} color={plat.color} size="lg" />
                        <div className="min-w-0 flex-1">
                          <span
                            dir={isLatinStart(plat.name) ? 'ltr' : 'rtl'}
                            className="text-white font-black text-sm sm:text-base block truncate text-right"
                          >
                            {plat.name}
                          </span>
                          <span className="text-xs text-slate-400 font-sans tabular-nums">
                            {plat.activeSeats} مقعد نشط · {plat.uniqueCustomersCount} عميل
                          </span>
                        </div>
                      </div>

                      <span className={`text-xs sm:text-sm font-black px-3 py-1 rounded-xl border font-sans tabular-nums whitespace-nowrap shrink-0 ${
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

          <div className="glass-panel p-4 sm:p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <PieChart className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm sm:text-base font-black text-white">توزيع الحصص السوقية</h3>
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
                  className="p-3 rounded-2xl bg-slate-900/90 border border-amber-500/25 flex items-center justify-between gap-2 cursor-pointer hover:border-amber-500/45 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                      <Award className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] text-slate-400 block font-bold">الأعلى ربحية</span>
                      <strong
                        dir={isLatinStart(topProfitablePlatform.name) ? 'ltr' : 'rtl'}
                        className="text-xs sm:text-sm text-white block truncate"
                      >
                        {topProfitablePlatform.name}
                      </strong>
                    </div>
                  </div>
                  <span className={`text-xs sm:text-sm font-black font-sans tabular-nums whitespace-nowrap shrink-0 ${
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

      {/* TAB 2: 30-Day Operational & Financial Horizon */}
      {activeTab === 'horizon' && (
        <Horizon30DayPanel
          horizon={horizon30d}
          whatsappTemplates={whatsappTemplates}
          onOpenRenew={(acc) => setRenewingAcc(acc)}
          onViewCustomer={onViewCustomer}
          onViewPlan={onViewPlan}
        />
      )}

      {/* TAB 3: Recent Contracts */}
      {activeTab === 'recent' && (
        <div className="glass-panel p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-black text-white">أحدث العقود</h3>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-900 text-slate-400 font-bold font-sans tabular-nums">
              {recentAccounts.length}
            </span>
          </div>

          <div className="space-y-2">
            {recentAccounts.length === 0 ? (
              <p className="text-center py-8 text-slate-500 text-xs font-bold">
                لا توجد عقود مسجلة
              </p>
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
                            className="text-xs sm:text-sm font-black text-white truncate cursor-pointer hover:text-indigo-300"
                          >
                            {cust?.name || acc.customerName || 'مشترك'}
                          </h4>
                          {seats > 1 && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 font-bold font-sans">
                              {seats} مقاعد
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5 font-sans tabular-nums">
                          <span
                            onClick={() => plan && onViewPlan?.(plan)}
                            className="text-indigo-400 font-cairo truncate cursor-pointer hover:underline"
                          >
                            {plan?.name || 'خدمة'}
                          </span>
                          <span>·</span>
                          <span>{acc.startDate || '—'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 font-sans tabular-nums whitespace-nowrap">
                      <span className="text-xs sm:text-sm font-black text-white">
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

      {/* Unified Renewal Sheet accessible directly from 30-Day Horizon */}
      <RenewContractModal
        isOpen={!!renewingAcc}
        onClose={() => setRenewingAcc(null)}
        account={renewingAcc}
      />
    </div>
  );
};
