import React, { useState, useMemo } from 'react';
import { 
  Coins, 
  Receipt, 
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
  AlertTriangle,
  Award,
  ArrowUpRight,
  TrendingUp,
  TrendingDown
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { 
  calculatePortfolioFinancials, 
  calculatePlanCostDetails,
  getPlanCostAtDate,
  getPlanCost,
  getPlanExpiryInfo
} from '../services/financials';
import { DonutChart } from './DonutChart';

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
  const [activeTab, setActiveTab] = useState('platforms'); // 'platforms' | 'health' | 'recent'

  const now = new Date();

  // Financial & Subscription Calculations (Focusing on SEATS & CLIENTS)
  const {
    totalRevenue,
    totalCost,
    netProfit,
    profitMargin,
    totalSeats,
    activeSeats,
    warningSeats,
    expiredSeats,
    uniqueCustomersCount,
    uniqueActiveCustomersCount,
    displayedSeatsCount,
    platformFinancials,
    recentAccounts,
    expiringSoonAccounts,
    activePlansWithExpiry
  } = useMemo(() => {
    let totSeats = 0;
    let actSeats = 0;
    let warnSeats = 0;
    let expSeats = 0;

    let actAcc = 0;
    let warnAcc = 0;
    let expAcc = 0;

    const allCustomerIds = new Set();
    const activeCustomerIds = new Set();
    const expiringSoon = [];

    accounts.forEach(acc => {
      const seats = parseInt(acc.seatsCount) || 1;
      const custId = acc.customerId || acc.customerName || 'unknown';
      allCustomerIds.add(custId);
      totSeats += seats;

      const statusObj = getAccountStatus ? getAccountStatus(acc) : { status: 'active', daysLeft: 30 };
      if (statusObj.status === 'expired') {
        expSeats += seats;
        expAcc++;
      } else if (statusObj.status === 'warning') {
        warnSeats += seats;
        warnAcc++;
        actSeats += seats;
        actAcc++;
        activeCustomerIds.add(custId);
        expiringSoon.push({ ...acc, ...statusObj, seats });
      } else {
        actSeats += seats;
        actAcc++;
        activeCustomerIds.add(custId);
        if (statusObj.daysLeft <= 7) {
          expiringSoon.push({ ...acc, ...statusObj, seats });
        }
      }
    });

    const portfolio = calculatePortfolioFinancials(accounts, plans, platforms, dashboardMode);

    const platMap = {};
    const targetAccounts = dashboardMode === 'active' 
      ? accounts.filter(a => getAccountStatus(a).status !== 'expired')
      : accounts;

    let targetSeatsCount = 0;
    targetAccounts.forEach(a => {
      targetSeatsCount += parseInt(a.seatsCount) || 1;
    });

    const activePlans = plans.filter(p => !p.isArchived && p.status !== 'archived');

    activePlans.forEach(plan => {
      let plat = platforms.find(p => p.id === plan.platformId);
      if (!plat) {
        const lower = (plan.name || '').toLowerCase();
        if (lower.includes('جيميناي') || lower.includes('gemini')) plat = { name: 'Gemini', color: '#3b82f6' };
        else if (lower.includes('كلود') || lower.includes('claude')) plat = { name: 'Claude', color: '#ea580c' };
        else if (lower.includes('preplexity') || lower.includes('perplexity')) plat = { name: 'Perplexity', color: '#06b6d4' };
        else if (lower.includes('office') || lower.includes('365')) plat = { name: 'Microsoft Office 365', color: '#d97706' };
        else if (lower.includes('شرق')) plat = { name: 'قوانين الشرق', color: '#10b981' };
        else plat = { name: plan.name, color: '#6366f1' };
      }

      const pName = plat.name || 'أخرى';
      if (!platMap[pName]) {
        platMap[pName] = {
          name: pName,
          color: plat.color || '#6366f1',
          revenue: 0,
          cost: 0,
          totalSeats: 0,
          activeSeats: 0,
          totalAccounts: 0,
          activeAccounts: 0,
          customerIds: new Set()
        };
      }

      if (dashboardMode === 'active') {
        platMap[pName].cost += getPlanCost(plan);
      } else {
        const costDetails = calculatePlanCostDetails(plan);
        const totalCycles = Math.max(1, costDetails.cyclesElapsed);
        const isYearly = plan.billingCycle === 'yearly' || parseInt(plan.renewalDays) >= 360;
        const cycleMs = (isYearly ? 365 : 30) * 86400000;
        const planStart = plan.startDate ? new Date(plan.startDate) : now;

        let planCumCost = 0;
        for (let i = 0; i < totalCycles; i++) {
          const cycleDate = new Date(planStart.getTime() + (i * cycleMs));
          const rate = getPlanCostAtDate(plan, cycleDate);
          planCumCost += isYearly ? rate.yearlyCost : rate.monthlyCost;
        }
        platMap[pName].cost += planCumCost;
      }
    });

    targetAccounts.forEach(acc => {
      const plan = plans.find(p => p.id === acc.servicePlanId);
      const plat = platforms.find(p => p.id === plan?.platformId);
      let pName = plat?.name;
      if (!pName) {
        const lower = (plan?.name || '').toLowerCase();
        if (lower.includes('جيميناي') || lower.includes('gemini')) pName = 'Gemini';
        else if (lower.includes('كلود') || lower.includes('claude')) pName = 'Claude';
        else if (lower.includes('preplexity') || lower.includes('perplexity')) pName = 'Perplexity';
        else if (lower.includes('office') || lower.includes('365')) pName = 'Microsoft Office 365';
        else if (lower.includes('شرق')) pName = 'قوانين الشرق';
        else pName = plan?.name || 'أخرى';
      }

      if (!platMap[pName]) {
        platMap[pName] = { 
          name: pName, 
          color: '#6366f1', 
          revenue: 0, 
          cost: 0, 
          totalSeats: 0,
          activeSeats: 0,
          totalAccounts: 0,
          activeAccounts: 0,
          customerIds: new Set() 
        };
      }

      const revenue = getAccountRevenue ? getAccountRevenue(acc) : parseFloat(acc.revenue ?? acc.price ?? 0);
      const seats = parseInt(acc.seatsCount) || 1;
      const custId = acc.customerId || acc.customerName || 'unknown';

      platMap[pName].revenue += revenue;
      platMap[pName].totalSeats += seats;
      platMap[pName].totalAccounts++;
      platMap[pName].customerIds.add(custId);

      const st = getAccountStatus ? getAccountStatus(acc) : { status: 'active' };
      if (st.status !== 'expired') {
        platMap[pName].activeSeats += seats;
        platMap[pName].activeAccounts++;
      }
    });

    const platformList = Object.values(platMap)
      .map(p => ({
        ...p,
        uniqueCustomersCount: p.customerIds ? p.customerIds.size : 0,
        netProfit: p.revenue - p.cost,
        profitMargin: p.revenue > 0 ? Math.round(((p.revenue - p.cost) / p.revenue) * 100) : 0
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const plansWithExpiry = activePlans.map(p => ({
      ...p,
      expiryInfo: getPlanExpiryInfo(p)
    })).sort((a, b) => (a.expiryInfo.daysLeft || 999) - (b.expiryInfo.daysLeft || 999));

    const recent = [...accounts]
      .sort((a, b) => new Date(b.startDate || 0) - new Date(a.startDate || 0))
      .slice(0, 10);

    return {
      totalRevenue: portfolio.totalRevenue,
      totalCost: portfolio.totalCost,
      netProfit: portfolio.netProfit,
      profitMargin: portfolio.profitMargin,
      totalSeats: totSeats,
      activeSeats: actSeats,
      warningSeats: warnSeats,
      expiredSeats: expSeats,
      uniqueCustomersCount: allCustomerIds.size,
      uniqueActiveCustomersCount: activeCustomerIds.size,
      displayedSeatsCount: targetSeatsCount,
      platformFinancials: platformList,
      recentAccounts: recent,
      expiringSoonAccounts: expiringSoon.slice(0, 8),
      activePlansWithExpiry: plansWithExpiry
    };
  }, [accounts, plans, platforms, dashboardMode]);

  const maxPlatformRev = Math.max(...platformFinancials.map(p => Math.max(p.revenue, p.cost)), 1);
  const activePercent = totalSeats > 0 ? Math.round((activeSeats / totalSeats) * 100) : 0;
  const expiredPercent = totalSeats > 0 ? Math.round((expiredSeats / totalSeats) * 100) : 0;
  
  const avgRevenuePerSeat = displayedSeatsCount > 0 ? Math.round(totalRevenue / displayedSeatsCount) : 0;

  const uncoveredPlatforms = platformFinancials.filter(p => p.cost > 0 && p.netProfit < 0);
  const coverageRatio = totalCost > 0 ? Math.round((totalRevenue / totalCost) * 100) : 100;
  const roi = totalCost > 0 ? Math.round((netProfit / totalCost) * 100) : 0;

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-10">
      {/* 1. Perspective Switcher & Real-time Indicator - Zero Repetition */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2">
        {/* Compact Perspective Switcher (Zero text cutoff on mobile) */}
        <div className="flex items-center p-1 bg-slate-900/90 rounded-2xl border border-slate-800 text-xs font-bold w-full sm:w-auto shadow-inner">
          <button
            onClick={() => setDashboardMode('active')}
            className={`flex-1 sm:flex-none px-3 sm:px-4 py-1.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              dashboardMode === 'active'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5 shrink-0" />
            <span>النشط ({activeSeats} مقعد)</span>
          </button>

          <button
            onClick={() => setDashboardMode('cumulative')}
            className={`flex-1 sm:flex-none px-3 sm:px-4 py-1.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              dashboardMode === 'cumulative'
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5 shrink-0" />
            <span>الشامل ({totalSeats} مقعد)</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500 font-sans justify-end">
          <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            LIVE
          </span>
          <span>{new Date().toLocaleDateString('ar-EG', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
        </div>
      </div>

      {/* 2. Urgent Attention Strip (Only shown when action is needed) */}
      {(uncoveredPlatforms.length > 0 || expiringSoonAccounts.length > 0) && (
        <div className="flex flex-col sm:flex-row gap-2">
          {uncoveredPlatforms.length > 0 && (
            <button
              onClick={() => setActiveTab('platforms')}
              className="flex-1 px-3.5 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs font-bold flex items-center justify-between cursor-pointer group hover:bg-rose-500/15 transition-colors"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>عجز تغطية في: {uncoveredPlatforms.map(p => p.name).join('، ')}</span>
              </div>
              <span className="text-[10px] font-sans font-bold bg-rose-950/80 px-2 py-0.5 rounded border border-rose-500/30">
                مراجعة
              </span>
            </button>
          )}
          {expiringSoonAccounts.length > 0 && (
            <button
              onClick={() => setActiveTab('health')}
              className="flex-1 px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-bold flex items-center justify-between cursor-pointer group hover:bg-amber-500/15 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0 text-amber-400" />
                <span>{expiringSoonAccounts.length} عقود تشارف على الانتهاء</span>
              </div>
              <span className="text-[10px] font-sans font-bold bg-amber-950/80 px-2 py-0.5 rounded border border-amber-500/30">
                تجديد
              </span>
            </button>
          )}
        </div>
      )}

      {/* 3. Executive KPI Cards (High Contrast, Zero Wordy Fluff) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Net Profit */}
        <div className="kpi-card relative overflow-hidden group hover:border-emerald-500/40 transition-all flex flex-col justify-between h-32">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-400">صافي الأرباح</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border font-sans ${
                netProfit >= 0 
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                  : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
              }`}>
                {netProfit >= 0 ? `+${profitMargin}%` : `${profitMargin}%`}
              </span>
            </div>
            <div className={`text-2xl sm:text-3xl font-black font-sans tracking-tight ${netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {netProfit.toLocaleString()} <span className="text-xs font-bold font-cairo text-slate-500">ج.م</span>
            </div>
          </div>
          <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1.5 border-t border-slate-800/60 font-sans">
            <span>عائد الاستثمار (ROI):</span>
            <strong className={roi >= 0 ? 'text-emerald-400' : 'text-rose-400'}>%{roi}</strong>
          </div>
        </div>

        {/* Total Revenue */}
        <div className="kpi-card relative overflow-hidden group hover:border-indigo-500/40 transition-all flex flex-col justify-between h-32">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-400">الإيرادات المحصلة</span>
              <Coins className="w-3.5 h-3.5 text-indigo-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black font-sans text-white tracking-tight">
              {totalRevenue.toLocaleString()} <span className="text-xs font-bold font-cairo text-slate-500">ج.م</span>
            </div>
          </div>
          <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1.5 border-t border-slate-800/60 font-sans">
            <span>متوسط المقعد (ARPU):</span>
            <strong className="text-slate-200">{avgRevenuePerSeat.toLocaleString()} ج.م</strong>
          </div>
        </div>

        {/* Operating Costs */}
        <div className="kpi-card relative overflow-hidden group hover:border-amber-500/40 transition-all flex flex-col justify-between h-32">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-400">التكاليف التشغيلية</span>
              <Receipt className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black font-sans text-amber-400 tracking-tight">
              {totalCost.toLocaleString()} <span className="text-xs font-bold font-cairo text-slate-500">ج.م</span>
            </div>
          </div>
          <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1.5 border-t border-slate-800/60 font-sans">
            <span>نسبة التغطية:</span>
            <strong className={coverageRatio >= 100 ? 'text-emerald-400' : 'text-amber-400'}>%{coverageRatio}</strong>
          </div>
        </div>

        {/* Total Seats & Customers */}
        <div className="kpi-card relative overflow-hidden group hover:border-sky-500/40 transition-all flex flex-col justify-between h-32">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-slate-400">المقاعد المحجوزة</span>
              <Layers className="w-3.5 h-3.5 text-sky-400" />
            </div>
            <div className="flex items-baseline justify-between">
              <div className="text-2xl sm:text-3xl font-black font-sans text-white tracking-tight">
                {totalSeats} <span className="text-xs font-bold font-cairo text-slate-500">مقعد</span>
              </div>
              <div className="text-[10px] font-sans font-bold flex items-center gap-1">
                <span className="text-emerald-400">{activeSeats} نشط</span>
                <span className="text-slate-600">/</span>
                <span className="text-rose-400">{expiredSeats} منتهي</span>
              </div>
            </div>
          </div>

          <div className="pt-1.5 border-t border-slate-800/60">
            <div className="w-full bg-slate-900 rounded-full h-1 overflow-hidden flex mb-1">
              <div className="bg-emerald-500 h-full transition-all" style={{ width: `${activePercent}%` }}></div>
              <div className="bg-rose-500 h-full transition-all" style={{ width: `${expiredPercent}%` }}></div>
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-sans">
              <span>{uniqueCustomersCount} عميل</span>
              <span className="text-indigo-300 font-bold">
                {(totalSeats / Math.max(1, uniqueCustomersCount)).toFixed(1)} مقعد/عميل
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Sub-Tab Switcher (Organized & Sleek) */}
      <div className="flex items-center gap-2 border-b border-slate-800/80 pb-1 pt-1 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('platforms')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'platforms'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 font-black'
              : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-slate-800/60'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>المنصات والمقاعد</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-white/10 font-sans">{platformFinancials.length}</span>
        </button>

        <button
          onClick={() => setActiveTab('health')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'health'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 font-black'
              : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-slate-800/60'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>المتابعة والتجديد</span>
          {warningSeats > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-sans font-bold border border-amber-500/30">
              {warningSeats} تنبيه
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('recent')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'recent'
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 font-black'
              : 'bg-slate-900/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-slate-800/60'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>العمليات الأخيرة</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-white/10 font-sans">{recentAccounts.length}</span>
        </button>
      </div>

      {/* 5. Sub-Tab Content Views */}

      {/* TAB 1: Platform Performance & Seats Breakdown */}
      {activeTab === 'platforms' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 animate-in fade-in duration-200">
          {/* Main Visual Comparison Bars (2 Cols) */}
          <div className="glass-panel p-4 sm:p-5 lg:col-span-2 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-black text-white">تحليل أداء المنصات المالي</h3>
              </div>
              <div className="flex items-center gap-3 text-[10px] text-slate-400 font-sans">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-500"></span> إيراد
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400"></span> تكلفة
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              {platformFinancials.map((plat) => {
                const revPercent = Math.round((plat.revenue / maxPlatformRev) * 100);
                const costPercent = Math.round((plat.cost / maxPlatformRev) * 100);
                const isProfitable = plat.netProfit >= 0;

                return (
                  <div key={plat.name} className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800/80 hover:border-slate-700 transition-all">
                    {/* Header line of platform */}
                    <div className="flex items-center justify-between text-xs font-bold mb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: plat.color }}></span>
                        <span className="text-white font-black text-xs sm:text-sm">{plat.name}</span>
                        
                        <div className="flex items-center gap-1.5 font-sans">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 flex items-center gap-1">
                            <Layers className="w-3 h-3 text-indigo-400" />
                            <span>{plat.totalSeats} مقعد</span>
                            {plat.activeSeats !== plat.totalSeats && (
                              <span className="text-emerald-400 font-normal">({plat.activeSeats})</span>
                            )}
                          </span>
                          <span className="text-[10px] text-slate-400 px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800">
                            {plat.uniqueCustomersCount} عميل
                          </span>
                        </div>
                      </div>

                      {/* Net profit badge */}
                      <span className={`text-[11px] font-black px-2 py-0.5 rounded-lg border font-sans ${
                        isProfitable 
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                          : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                      }`}>
                        {isProfitable ? `+${plat.netProfit.toLocaleString()}` : plat.netProfit.toLocaleString()} ج.م
                      </span>
                    </div>

                    {/* Dual Comparative Visual Bars */}
                    <div className="space-y-1.5 pt-1">
                      {/* Revenue Bar */}
                      <div className="flex items-center gap-2 text-[10px] font-sans">
                        <span className="w-12 text-slate-400 shrink-0">إيراد:</span>
                        <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden flex items-center">
                          <div 
                            className="h-full rounded-full transition-all duration-500" 
                            style={{ width: `${Math.max(revPercent, 3)}%`, backgroundColor: plat.color }}
                          ></div>
                        </div>
                        <span className="w-16 text-left font-bold text-white shrink-0">
                          {plat.revenue.toLocaleString()}
                        </span>
                      </div>

                      {/* Cost Bar */}
                      <div className="flex items-center gap-2 text-[10px] font-sans">
                        <span className="w-12 text-slate-500 shrink-0">تكلفة:</span>
                        <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden flex items-center">
                          <div 
                            className="h-full rounded-full transition-all duration-500 bg-amber-400/80" 
                            style={{ width: `${Math.max(costPercent, 2)}%` }}
                          ></div>
                        </div>
                        <span className="w-16 text-left text-amber-400/90 shrink-0 font-medium">
                          {plat.cost.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Donut Chart for Market Share (1 Col) */}
          <div className="glass-panel p-4 sm:p-5 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <PieChart className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-sm font-black text-white">توزيع الحصص السوقية</h3>
                </div>
                <span className="text-[10px] text-slate-400 font-bold font-sans">حسب الإيراد</span>
              </div>

              {/* Pure SVG Donut Chart */}
              <DonutChart data={platformFinancials} totalRevenue={totalRevenue} />
            </div>

            {/* Top Performer Card */}
            {platformFinancials[0] && (
              <div className="pt-3 border-t border-slate-800">
                <div className="p-3 rounded-xl bg-gradient-to-r from-amber-500/10 to-indigo-500/10 border border-amber-500/20 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold shrink-0">
                      <Award className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 block font-bold">الأكثر ربحية</span>
                      <strong className="text-xs text-white block">{platformFinancials[0].name}</strong>
                    </div>
                  </div>
                  <span className="text-xs font-black text-emerald-400 font-sans">
                    +{platformFinancials[0].netProfit.toLocaleString()} ج.م
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Contract Health & Provider Renewals */}
      {activeTab === 'health' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <div className="glass-panel p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span className="font-black text-sm">مؤشر سلامة المقاعد والاشتراكات</span>
              </span>
              <div className="flex items-center gap-3 text-xs font-sans font-bold">
                <span className="text-emerald-400">🟢 {activeSeats} ساري</span>
                {warningSeats > 0 && <span className="text-amber-400">🟡 {warningSeats} للتجديد</span>}
                <span className="text-rose-400">🔴 {expiredSeats} منتهي</span>
              </div>
            </div>

            <div className="w-full bg-slate-900 rounded-full h-2.5 overflow-hidden flex shadow-inner">
              <div className="bg-emerald-500 h-full transition-all" style={{ width: `${activePercent}%` }}></div>
              <div className="bg-amber-400 h-full transition-all" style={{ width: `${totalSeats > 0 ? Math.round((warningSeats / totalSeats) * 100) : 0}%` }}></div>
              <div className="bg-rose-500 h-full transition-all" style={{ width: `${expiredPercent}%` }}></div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Priority Renewals / Warning Contracts */}
            <div className="glass-panel p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-black text-white">مقاعد تتطلب التجديد</h3>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 font-bold border border-amber-500/20 font-sans">
                  {expiringSoonAccounts.length} عقود
                </span>
              </div>

              <div className="space-y-2">
                {expiringSoonAccounts.length === 0 ? (
                  <div className="text-center py-8 text-slate-500 text-xs font-bold flex flex-col items-center gap-1">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400/60" />
                    <span>جميع مقاعد المشتركين مستقرة</span>
                  </div>
                ) : (
                  expiringSoonAccounts.map(acc => {
                    const plan = plans.find(p => p.id === acc.servicePlanId);
                    const cust = customers.find(c => c.id === acc.customerId);
                    const phone = cust?.phone || acc.customerPhone || '';
                    const seats = acc.seats || parseInt(acc.seatsCount) || 1;

                    return (
                      <div 
                        key={acc.id}
                        className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-all flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <div 
                            onClick={() => cust && onViewCustomer?.(cust)}
                            className={`w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs shrink-0 ${
                              cust && onViewCustomer ? 'cursor-pointer hover:bg-amber-500/30 transition-all' : ''
                            }`}
                            title={cust && onViewCustomer ? 'عرض اشتراكات هذا العضو' : ''}
                          >
                            {cust?.name ? cust.name.slice(0, 1) : 'م'}
                          </div>
                          <div className="truncate">
                            <div className="flex items-center gap-1.5">
                              <h4 
                                onClick={() => cust && onViewCustomer?.(cust)}
                                className={`text-xs font-black text-white truncate ${
                                  cust && onViewCustomer ? 'cursor-pointer hover:text-indigo-300 hover:underline transition-colors' : ''
                                }`}
                                title={cust && onViewCustomer ? 'عرض اشتراكات هذا العضو' : ''}
                              >
                                {cust?.name || acc.customerName || 'مشترك'}
                              </h4>
                              {seats > 1 && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-bold font-sans">
                                  {seats} مقاعد
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-slate-400">
                              <span 
                                onClick={() => plan && onViewPlan?.(plan)}
                                className={`text-indigo-400 ${
                                  plan && onViewPlan ? 'cursor-pointer hover:text-indigo-300 hover:underline transition-colors' : ''
                                }`}
                                title={plan && onViewPlan ? 'عرض مكونات وأعضاء الخطة' : ''}
                              >
                                {plan?.name || 'خدمة'}
                              </span>
                              <span>•</span>
                              <span className="text-amber-400 font-bold font-sans">
                                {acc.daysLeft <= 0 ? 'انتهى' : `متبقي ${acc.daysLeft} يوم`}
                              </span>
                            </div>
                          </div>
                        </div>

                        {phone && (
                          <button
                            onClick={() => window.open(`https://wa.me/${phone.replace(/[^0-9]/g, '')}`, '_blank')}
                            className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 transition-all cursor-pointer flex items-center gap-1 text-[11px] font-bold shrink-0"
                            title="تواصل عبر واتساب للتجديد"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">تجديد</span>
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Provider Plans Health Tracker */}
            <div className="glass-panel p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-sm font-black text-white">خطط المزودين الأساسية</h3>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-900 text-slate-400 font-bold font-sans">
                  {activePlansWithExpiry.length} خطط
                </span>
              </div>

              <div className="space-y-2">
                {activePlansWithExpiry.slice(0, 6).map(plan => {
                  const expiry = plan.expiryInfo;

                  return (
                    <div 
                      key={plan.id}
                      className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-all flex items-center justify-between gap-3"
                    >
                      <div className="truncate">
                        <h4 className="text-xs font-black text-white truncate">{plan.name}</h4>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 font-sans">
                          <span className="font-bold text-amber-400">{getPlanCost(plan).toLocaleString()} ج.م</span>
                          <span>•</span>
                          <span className="text-indigo-300 font-bold">{plan.maxMembers || 4} مقاعد</span>
                        </div>
                      </div>

                      <div className="text-left font-sans shrink-0">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                          expiry.status === 'expired'
                            ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                            : expiry.status === 'warning'
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        }`}>
                          {expiry.daysLeft < 900 ? `${expiry.daysLeft} يوم` : 'نشطة'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Recent Activity & New Subscribers */}
      {activeTab === 'recent' && (
        <div className="glass-panel p-4 sm:p-5 space-y-3.5 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-black text-white">العمليات الأخيرة</h3>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-900 text-slate-400 font-bold font-sans">
              {recentAccounts.length} عمليات
            </span>
          </div>

          <div className="space-y-2">
            {recentAccounts.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs font-bold">
                لا توجد عقود مسجلة
              </div>
            ) : (
              recentAccounts.map(acc => {
                const plan = plans.find(p => p.id === acc.servicePlanId);
                const cust = customers.find(c => c.id === acc.customerId);
                const statusObj = getAccountStatus ? getAccountStatus(acc) : { label: 'نشط', status: 'active' };
                const isExpired = statusObj.status === 'expired';
                const priceVal = getAccountRevenue ? getAccountRevenue(acc) : parseFloat(acc.revenue ?? acc.price ?? 0);
                const seats = parseInt(acc.seatsCount) || 1;

                return (
                  <div
                    key={acc.id}
                    className="p-3 rounded-xl bg-slate-900/50 border border-slate-800/80 hover:border-slate-700 transition-all flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <div 
                        onClick={() => cust && onViewCustomer?.(cust)}
                        className={`w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-xs shrink-0 ${
                          cust && onViewCustomer ? 'cursor-pointer hover:bg-indigo-500/30 transition-all' : ''
                        }`}
                        title={cust && onViewCustomer ? 'عرض اشتراكات هذا العضو' : ''}
                      >
                        {cust?.name ? cust.name.slice(0, 1) : 'م'}
                      </div>
                      <div className="truncate">
                        <div className="flex items-center gap-1.5">
                          <h4 
                            onClick={() => cust && onViewCustomer?.(cust)}
                            className={`text-xs font-black text-white truncate ${
                              cust && onViewCustomer ? 'cursor-pointer hover:text-indigo-300 hover:underline transition-colors' : ''
                            }`}
                            title={cust && onViewCustomer ? 'عرض اشتراكات هذا العضو' : ''}
                          >
                            {cust?.name || acc.customerName || 'مشترك'}
                          </h4>
                          {seats > 1 && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-300 font-bold font-sans shrink-0">
                              {seats} مقاعد
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 font-medium">
                          <span 
                            onClick={() => plan && onViewPlan?.(plan)}
                            className={`text-indigo-400 font-bold ${
                              plan && onViewPlan ? 'cursor-pointer hover:text-indigo-300 hover:underline transition-colors' : ''
                            }`}
                            title={plan && onViewPlan ? 'عرض مكونات وأعضاء الخطة' : ''}
                          >
                            {plan?.name || 'خدمة'}
                          </span>
                          <span>•</span>
                          <span dir="ltr" className="font-sans">{acc.startDate || '—'}</span>
                          <span>•</span>
                          <span className="font-sans">{acc.durationDays || 30} يوم</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-left font-sans">
                        <span className="text-xs font-black text-white">{priceVal.toLocaleString()} ج.م</span>
                      </div>

                      <span
                        className={`text-[9px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                          isExpired
                            ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        <span className={`w-1 h-1 rounded-full ${isExpired ? 'bg-rose-400' : 'bg-emerald-400'}`}></span>
                        <span>{statusObj.label}</span>
                      </span>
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
