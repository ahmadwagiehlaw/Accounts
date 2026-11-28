import React, { useState, useMemo, useEffect } from 'react';
import {
  Users,
  Trash2,
  Edit3,
  Archive,
  ArchiveRestore,
  Search,
  ChevronRight,
  Folder,
  ArrowRight,
  LayoutGrid,
  Copy,
  Check,
  Mail,
  KeyRound,
  AlertTriangle,
  Plus
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { PlanModal } from './PlanModal';
import { PlanMembersModal } from './PlanMembersModal';
import { InfoTip } from './InfoTip';
import { PlatformIcon } from './PlatformIcon';
import { isLatinStart, formatCredentialsSummary } from '../utils/uiFormatters';
import {
  calculatePlanCostDetails,
  calculateDynamicPlanCoverage,
  getPlanExpiryInfo,
  getPlanPriceLabel,
  resolvePlatformInfo,
  getAccountStatus
} from '../services/financials';

export const ServicesView = ({ initialSearch = '', onViewCustomer }) => {
  const {
    plans = [],
    platforms = [],
    accounts = [],
    archivePlan,
    deletePlan,
    getAccountRevenue,
    showToast
  } = useData();

  const [selectedFolder, setSelectedFolder] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'active' | 'expired' | 'archived'
  const [displayMode, setDisplayMode] = useState('folders'); // 'folders' | 'flat'
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [copiedEmailId, setCopiedEmailId] = useState(null);

  useEffect(() => {
    if (initialSearch) {
      setSearchQuery(initialSearch);
      setDisplayMode('flat');
    }
  }, [initialSearch]);

  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [templatePlan, setTemplatePlan] = useState(null);
  const [viewingMembersPlan, setViewingMembersPlan] = useState(null);

  const handleCopyEmail = (e, planId, email) => {
    e.stopPropagation();
    if (!email) return;
    navigator.clipboard?.writeText(email);
    setCopiedEmailId(planId);
    showToast?.('تم نسخ الإيميل ✓');
    setTimeout(() => setCopiedEmailId(null), 1500);
  };

  const handleCopyCredentials = (e, plan) => {
    e.stopPropagation();
    const text = formatCredentialsSummary({
      platformName: plan.platform?.name,
      planName: plan.name,
      email: plan.email,
      password: plan.password
    });
    navigator.clipboard?.writeText(text);
    showToast?.('تم نسخ بيانات الدخول ✓');
  };

  const enrichedPlans = useMemo(() => {
    const now = new Date();
    return plans.map((plan) => {
      const attached = accounts.filter((a) => a.servicePlanId === plan.id);

      let activeSeats = 0;
      let totalSeats = 0;
      let activeCount = 0;
      let expiredCount = 0;
      let unpaidCount = 0;
      let unpaidAmount = 0;
      let activeCollected = 0;
      let totalCollected = 0;

      attached.forEach((acc) => {
        const seats = parseInt(acc.seatsCount) || 1;
        const rev = getAccountRevenue ? getAccountRevenue(acc) : parseFloat(acc.revenue ?? acc.price ?? 0);
        const isPaid = acc.isPaid !== false;
        totalSeats += seats;
        if (isPaid) {
          totalCollected += rev;
        } else {
          unpaidCount++;
          unpaidAmount += rev;
        }
        const st = getAccountStatus(acc, now);
        if (st.status !== 'expired') {
          activeCount++;
          activeSeats += seats;
          if (isPaid) activeCollected += rev;
        } else {
          expiredCount++;
        }
      });

      const costDetails = calculatePlanCostDetails(plan, attached, now);
      const coverage = calculateDynamicPlanCoverage(plan, attached, now);
      const planExpiry = getPlanExpiryInfo(plan, attached, now);
      const salePriceLabel = getPlanPriceLabel(plan);

      const operationalCost = costDetails.totalCostPaid;
      const relevantRevenue = activeSeats > 0 ? activeCollected : totalCollected;
      const netProfit = relevantRevenue - operationalCost;

      const isMonthlyProvider = costDetails.cycleType === 'monthly';
      const fullTermCost = isMonthlyProvider
        ? Math.max(operationalCost, coverage.dynamicCommitmentCost)
        : operationalCost;
      const fullTermNetProfit = relevantRevenue - fullTermCost;
      const fullTermRatio = fullTermCost > 0
        ? Math.round((relevantRevenue / fullTermCost) * 100)
        : (relevantRevenue > 0 ? 100 : 0);

      const maxCapacity = parseInt(plan.maxMembers || 5);
      const isOverbooked = activeSeats > maxCapacity;
      const overbookedBy = Math.max(0, activeSeats - maxCapacity);
      const isArchived = plan.status === 'archived' || plan.isArchived === true;
      const platform = resolvePlatformInfo(plan, platforms);

      return {
        ...plan,
        platform,
        costDetails,
        coverage,
        planExpiry,
        salePriceLabel,
        operationalCost,
        fullTermCost,
        fullTermNetProfit,
        fullTermRatio,
        attachedAccounts: attached,
        activeCount,
        expiredCount,
        unpaidCount,
        unpaidAmount,
        activeSeats,
        totalSeats,
        totalCount: attached.length,
        maxCapacity,
        isOverbooked,
        overbookedBy,
        activeCollected,
        totalCollected,
        relevantRevenue,
        netProfit,
        isArchived
      };
    });
  }, [plans, accounts, platforms, getAccountRevenue]);

  // Page-specific operational metrics (no duplicate portfolio cash totals)
  const summaryStats = useMemo(() => {
    const nonArchived = enrichedPlans.filter((p) => !p.isArchived);
    let totalCap = 0;
    let usedSeats = 0;
    let overbookedCount = 0;

    nonArchived.forEach((p) => {
      totalCap += p.maxCapacity;
      usedSeats += p.activeSeats;
      if (p.isOverbooked) overbookedCount++;
    });

    const occupancyPct = totalCap > 0 ? Math.min(100, Math.round((usedSeats / totalCap) * 100)) : 0;
    return {
      activePlansCount: nonArchived.length,
      usedSeats,
      totalCap,
      freeSeats: Math.max(0, totalCap - usedSeats),
      occupancyPct,
      overbookedCount
    };
  }, [enrichedPlans]);

  const serviceFolders = useMemo(() => {
    const map = {};

    enrichedPlans.forEach((plan) => {
      const folderKey = plan.platform?.name || 'أخرى';

      if (!map[folderKey]) {
        map[folderKey] = {
          name: folderKey,
          platform: plan.platform,
          plans: [],
          totalPlansCount: 0,
          activePlansCount: 0,
          activeMembersCount: 0,
          totalCapacity: 0,
          totalCollected: 0,
          totalNetProfit: 0,
          totalFullTermProfit: 0,
          overbookedPlansCount: 0
        };
      }

      map[folderKey].plans.push(plan);
      map[folderKey].totalPlansCount++;
      if (!plan.isArchived) {
        map[folderKey].activePlansCount++;
        map[folderKey].totalCapacity += plan.maxCapacity;
      }
      if (!plan.isArchived && plan.activeSeats > 0) {
        map[folderKey].activeMembersCount += plan.activeSeats;
        map[folderKey].totalCollected += plan.activeCollected;
        map[folderKey].totalNetProfit += (plan.activeCollected - plan.operationalCost);
        map[folderKey].totalFullTermProfit += plan.fullTermNetProfit;
        if (plan.isOverbooked) map[folderKey].overbookedPlansCount++;
      }
    });

    return Object.values(map).sort((a, b) => b.activeMembersCount - a.activeMembersCount);
  }, [enrichedPlans]);

  const currentPlansPool = useMemo(() => {
    if (!selectedFolder) return enrichedPlans;
    return enrichedPlans.filter((p) => p.platform?.name === selectedFolder);
  }, [enrichedPlans, selectedFolder]);

  const filteredPlans = useMemo(() => {
    return currentPlansPool.filter((p) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = p.name?.toLowerCase().includes(q);
        const matchPlat = p.platform?.name?.toLowerCase().includes(q);
        const matchEmail = p.email?.toLowerCase().includes(q);
        if (!matchName && !matchPlat && !matchEmail) return false;
      }

      if (activeFilter === 'archived') return p.isArchived;
      if (p.isArchived) return false;
      if (activeFilter === 'active') return p.activeSeats > 0 || p.totalCount === 0;
      if (activeFilter === 'expired') return p.totalCount > 0 && p.activeSeats === 0;

      return true;
    });
  }, [currentPlansPool, searchQuery, activeFilter]);

  const activePlansCount = currentPlansPool.filter((p) => !p.isArchived && (p.activeSeats > 0 || p.totalCount === 0)).length;
  const expiredPlansCount = currentPlansPool.filter((p) => !p.isArchived && p.totalCount > 0 && p.activeSeats === 0).length;
  const archivedPlansCount = currentPlansPool.filter((p) => p.isArchived).length;

  const handleDelete = async (plan) => {
    const msg = plan.totalCount > 0
      ? `الأكونت "${plan.name}" مرتبط به ${plan.totalCount} مشترك. هل تريد الحذف النهائي؟`
      : `حذف الأكونت "${plan.name}"؟`;
    if (confirm(msg)) {
      await deletePlan(plan.id);
    }
  };

  const handleDuplicatePlan = (plan) => {
    setEditingPlan(null);
    setTemplatePlan(plan);
    setIsPlanModalOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* 1. Operational Header Bar (Replaces Duplicate Portfolio Financial Cards) */}
      {selectedFolder ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSelectedFolder(null)}
              className="touch-target p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer flex items-center justify-center shrink-0"
            >
              <ArrowRight className="w-4.5 h-4.5" />
            </button>
            <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2 min-w-0">
              <span dir={isLatinStart(selectedFolder) ? 'ltr' : 'rtl'} className="truncate">{selectedFolder}</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-sans font-bold tabular-nums shrink-0">
                {currentPlansPool.filter((p) => !p.isArchived).length} أكونت
              </span>
            </h2>
          </div>

          {currentPlansPool.length > 0 && (
            <button
              type="button"
              onClick={() => handleDuplicatePlan(currentPlansPool[0])}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-black flex items-center gap-2 shadow-md transition-colors cursor-pointer shrink-0"
            >
              <Copy className="w-4 h-4" />
              <span>+ أكونت شقيق</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 glass-panel px-4 py-3 rounded-2xl">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center p-1 bg-slate-900 rounded-xl border border-slate-800 text-xs sm:text-sm font-bold">
              <button
                type="button"
                onClick={() => setDisplayMode('folders')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                  displayMode === 'folders'
                    ? 'bg-indigo-600 text-white font-black shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Folder className="w-4 h-4" />
                <span>المجموعات</span>
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('flat')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                  displayMode === 'flat'
                    ? 'bg-indigo-600 text-white font-black shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
                <span>الكل</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 font-sans tabular-nums">
              <span className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-800">
                <b className="text-white">{serviceFolders.length}</b> منصات · <b className="text-white">{summaryStats.activePlansCount}</b> أكونت نشط
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-800">
                إشغال <b className="text-emerald-400">{summaryStats.usedSeats}/{summaryStats.totalCap}</b> ({summaryStats.occupancyPct}%) · <b className="text-indigo-300">{summaryStats.freeSeats}</b> شاغر
              </span>
              {summaryStats.overbookedCount > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">
                  {summaryStats.overbookedCount} تجاوز سعة
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setTemplatePlan(null);
              setEditingPlan(null);
              setIsPlanModalOpen(true);
            }}
            className="min-h-[38px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>أكونت جديد</span>
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* 1. PLATFORM FOLDERS VIEW */}
      {/* ============================================================== */}
      {!selectedFolder && displayMode === 'folders' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {serviceFolders.map((folder) => {
            const isProfitable = folder.totalNetProfit >= 0;
            const fillPct = folder.totalCapacity > 0
              ? Math.min(100, Math.round((folder.activeMembersCount / folder.totalCapacity) * 100))
              : 0;

            return (
              <div
                key={folder.name}
                onClick={() => setSelectedFolder(folder.name)}
                className="glass-panel p-5 rounded-2xl flex flex-col justify-between hover:border-indigo-500/45 transition-all cursor-pointer group space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <PlatformIcon name={folder.name} color={folder.platform?.color || '#6366f1'} size="lg" />
                      <div className="min-w-0 flex-1">
                        <h3
                          dir={isLatinStart(folder.name) ? 'ltr' : 'rtl'}
                          className={`text-base sm:text-lg font-black text-white truncate group-hover:text-indigo-300 transition-colors ${
                            isLatinStart(folder.name) ? 'text-right' : ''
                          }`}
                        >
                          {folder.name}
                        </h3>
                        <span className="text-xs text-slate-400 font-bold block font-sans tabular-nums">
                          {folder.activePlansCount} {folder.activePlansCount === 1 ? 'أكونت نشط' : 'أكونتات نشطة'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {folder.overbookedPlansCount > 0 && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          فائض
                        </span>
                      )}
                      <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-emerald-500/12 text-emerald-300 border border-emerald-500/25 font-sans tabular-nums whitespace-nowrap">
                        {folder.activeMembersCount} / {folder.totalCapacity}
                      </span>
                    </div>
                  </div>

                  {/* Visual Occupancy Bar */}
                  <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${fillPct}%`, backgroundColor: folder.platform?.color || '#6366f1' }}
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {folder.plans.filter((p) => !p.isArchived).map((p) => (
                      <span
                        key={p.id}
                        className="text-xs px-2.5 py-1 rounded-lg bg-slate-900/90 text-slate-200 border border-slate-800 flex items-center gap-1.5"
                      >
                        <span dir={isLatinStart(p.name) ? 'ltr' : 'rtl'} className="font-semibold">{p.name}</span>
                        <span className="text-indigo-400 font-sans font-bold tabular-nums">({p.activeSeats}/{p.maxCapacity})</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-2 font-sans tabular-nums">
                    <span className="text-xs text-slate-400 font-cairo">الصافي:</span>
                    <span className={`text-base font-black whitespace-nowrap ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {isProfitable ? `+${folder.totalNetProfit.toLocaleString()}` : folder.totalNetProfit.toLocaleString()} ج.م
                    </span>
                    <InfoTip text={`التدفق النقدي حتى اليوم: ${folder.totalNetProfit.toLocaleString()} ج.م · الصافي بنهاية العقود: ${folder.totalFullTermProfit.toLocaleString()} ج.م`} />
                  </div>

                  <div className="flex items-center gap-1 text-xs sm:text-sm font-bold text-indigo-400 group-hover:translate-x-[-3px] transition-transform">
                    <span>عرض</span>
                    <ChevronRight className="w-4 h-4 rotate-180" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. ACCOUNT CARDS VIEW */}
      {/* ============================================================== */}
      {(selectedFolder || displayMode === 'flat') && (
        <div className="space-y-4">
          {/* Filter & Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <div className="flex items-center p-1 bg-slate-900 rounded-2xl border border-slate-800 overflow-x-auto no-scrollbar text-xs sm:text-sm font-bold">
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-xl transition-colors shrink-0 cursor-pointer ${
                  activeFilter === 'all' ? 'bg-indigo-600 text-white font-black shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                الكل ({currentPlansPool.filter((p) => !p.isArchived).length})
              </button>

              <button
                type="button"
                onClick={() => setActiveFilter('active')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-xl transition-colors shrink-0 cursor-pointer ${
                  activeFilter === 'active' ? 'bg-emerald-600 text-white font-black shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                نشط ({activePlansCount})
              </button>

              {expiredPlansCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveFilter('expired')}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-xl transition-colors shrink-0 cursor-pointer ${
                    activeFilter === 'expired' ? 'bg-rose-600 text-white font-black shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  منتهي ({expiredPlansCount})
                </button>
              )}

              {archivedPlansCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveFilter('archived')}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-xl transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    activeFilter === 'archived' ? 'bg-amber-600 text-white font-black shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>مؤرشف ({archivedPlansCount})</span>
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
              <input
                type="text"
                placeholder="بحث بالاسم أو الإيميل..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-64 bg-slate-900 border border-slate-800 rounded-xl pr-10 pl-4 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {filteredPlans.length === 0 ? (
            <div className="glass-panel p-12 text-center text-slate-400 text-sm font-bold">
              لا توجد أكونتات مطابقة
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPlans.map((plan) => {
                const allExpired = plan.totalCount > 0 && plan.activeCount === 0;
                const isProfitable = plan.netProfit >= 0;
                const cycleShort = plan.costDetails?.cycleType === 'yearly' ? 'سنة' : 'شهر';
                const isMonthlyCoveringLongTerm = plan.costDetails?.cycleType === 'monthly' && plan.fullTermCost > plan.operationalCost;
                const seatFillPct = plan.maxCapacity > 0 ? Math.min(100, Math.round((plan.activeSeats / plan.maxCapacity) * 100)) : 0;

                const detailedTooltip = plan.totalCount === 0
                  ? `لم يبدأ الصرف بعد · سعر البيع: ${plan.salePriceLabel || '—'}`
                  : [
                      `بداية الأكونت: ${plan.planExpiry?.startDate || '—'}`,
                      `المدفوع حتى اليوم: ${plan.operationalCost.toLocaleString()} ج.م (${plan.costDetails?.cyclesElapsed || 0} دورات × ${(plan.costDetails?.costPerCycle || 0).toLocaleString()})`,
                      isMonthlyCoveringLongTerm
                        ? `التزام كامل مدة العقود (${plan.coverage?.activeCyclesNeeded || 1} ش): ${plan.fullTermCost.toLocaleString()} ج.م · الصافي النهائي: ${plan.fullTermNetProfit >= 0 ? '+' : ''}${plan.fullTermNetProfit.toLocaleString()} ج.م`
                        : null,
                      plan.salePriceLabel ? `سعر المقعد: ${plan.salePriceLabel}` : null
                    ].filter(Boolean).join(' | ');

                return (
                  <div
                    key={plan.id}
                    className={`glass-panel p-5 rounded-2xl flex flex-col justify-between transition-colors space-y-4 ${
                      plan.isOverbooked ? 'border-amber-500/45' : 'hover:border-slate-700'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Header */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <PlatformIcon name={plan.platform?.name || plan.name} color={plan.platform?.color || '#6366f1'} size="lg" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <h3
                                dir={isLatinStart(plan.name) ? 'ltr' : 'rtl'}
                                className="text-sm sm:text-base font-black text-white truncate"
                              >
                                {plan.name}
                              </h3>
                              <InfoTip text={detailedTooltip} />
                            </div>
                            <span className="text-xs text-slate-400 font-sans tabular-nums font-bold block whitespace-nowrap">
                              {(plan.costDetails?.costPerCycle || 0).toLocaleString()} ج.م / {cycleShort}
                            </span>
                          </div>
                        </div>

                        {plan.isArchived ? (
                          <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-slate-800 text-slate-300 shrink-0">مؤرشف</span>
                        ) : plan.isOverbooked ? (
                          <button
                            type="button"
                            onClick={() => setViewingMembersPlan(plan)}
                            className="text-xs px-2.5 py-1 rounded-full font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1 cursor-pointer hover:bg-amber-500/30 shrink-0 whitespace-nowrap"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{plan.activeSeats} / {plan.maxCapacity}</span>
                          </button>
                        ) : allExpired ? (
                          <span className="text-xs px-2.5 py-1 rounded-full font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 shrink-0">
                            منتهي
                          </span>
                        ) : (
                          <span className={`text-xs px-2.5 py-1 rounded-full font-bold border shrink-0 font-sans tabular-nums whitespace-nowrap ${
                            plan.activeSeats === 0
                              ? 'bg-slate-900 text-slate-400 border-slate-800'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          }`}>
                            {plan.activeSeats} / {plan.maxCapacity}
                          </span>
                        )}
                      </div>

                      {/* Visual Seat Capacity Progress Bar */}
                      <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            plan.isOverbooked ? 'bg-amber-400' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${seatFillPct}%` }}
                        />
                      </div>

                      {/* Copyable Master Email + 1-Click Credentials Copy */}
                      <div className="flex items-center gap-1.5">
                        <div
                          onClick={(e) => handleCopyEmail(e, plan.id, plan.email)}
                          title={plan.email ? 'نسخ الإيميل' : 'بدون إيميل مرجعي'}
                          className={`flex-1 min-w-0 px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs font-mono ${
                            plan.email
                              ? 'bg-slate-900/90 border-slate-800 hover:border-indigo-500/40 text-indigo-200 cursor-pointer'
                              : 'bg-slate-900/40 border-slate-800/60 text-slate-500'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate" dir="ltr">
                            <Mail className="w-4 h-4 text-indigo-400 shrink-0" />
                            <span className="truncate">{plan.email || 'بدون إيميل'}</span>
                          </div>
                          {copiedEmailId === plan.id && (
                            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                          )}
                        </div>

                        {(plan.email || plan.password) && (
                          <button
                            type="button"
                            onClick={(e) => handleCopyCredentials(e, plan)}
                            title="نسخ بيانات الدخول (الإيميل + كلمة المرور)"
                            className="h-[34px] px-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/40 text-slate-300 hover:text-indigo-300 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* 3-Column Crisp Financial Numbers */}
                      <div className="grid grid-cols-3 gap-2 pt-0.5 text-center font-sans tabular-nums">
                        <div className="p-2.5 rounded-xl bg-slate-900/75 border border-slate-800/80">
                          <span className="text-[11px] text-slate-400 font-cairo block mb-0.5">المحصّل</span>
                          <span className="text-sm sm:text-base font-black text-white whitespace-nowrap">
                            {plan.relevantRevenue.toLocaleString()}
                          </span>
                        </div>

                        <div className="p-2.5 rounded-xl bg-slate-900/75 border border-slate-800/80">
                          <span className="text-[11px] text-slate-400 font-cairo block mb-0.5">المدفوع</span>
                          <span className="text-sm sm:text-base font-black text-amber-300 whitespace-nowrap">
                            {plan.operationalCost.toLocaleString()}
                          </span>
                        </div>

                        <div className="p-2.5 rounded-xl bg-slate-900/75 border border-slate-800/80">
                          <span className="text-[11px] text-slate-400 font-cairo block mb-0.5">الصافي</span>
                          <span className={`text-sm sm:text-base font-black whitespace-nowrap ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {isProfitable ? `+${plan.netProfit.toLocaleString()}` : plan.netProfit.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Actionable Status Line ONLY when needed (No "✓ الأرباح مغطاة" fluff) */}
                      {plan.totalCount > 0 && (plan.unpaidCount > 0 || plan.fullTermRatio < 100 || isMonthlyCoveringLongTerm) && (
                        <div className="flex items-center justify-between text-xs px-1 flex-wrap gap-1">
                          {plan.unpaidCount > 0 ? (
                            <span className="text-rose-400 font-bold">
                              {plan.unpaidCount} غير مسدد ({plan.unpaidAmount.toLocaleString()} ج.م)
                            </span>
                          ) : plan.fullTermRatio < 100 ? (
                            <span className="text-amber-400 font-bold font-sans tabular-nums">
                              تغطية التكلفة: %{plan.fullTermRatio}
                            </span>
                          ) : (
                            <span />
                          )}

                          {isMonthlyCoveringLongTerm && (
                            <span className={`font-sans tabular-nums font-bold whitespace-nowrap ${plan.fullTermNetProfit >= 0 ? 'text-indigo-300' : 'text-rose-400'}`}>
                              نهاية المدة: {plan.fullTermNetProfit >= 0 ? '+' : ''}{plan.fullTermNetProfit.toLocaleString()}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Action Row */}
                    <div className="pt-3 border-t border-slate-800/80 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewingMembersPlan(plan)}
                        className="flex-1 min-h-[40px] py-2 px-3 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-200 text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Users className="w-4 h-4 shrink-0" />
                        <span>
                          {plan.totalCount === 0
                            ? '0 مقاعد'
                            : (plan.activeSeats || plan.totalSeats) !== plan.totalCount
                            ? `${plan.activeSeats || plan.totalSeats} مقاعد · ${plan.totalCount} عملاء`
                            : `${plan.activeSeats || plan.totalSeats} مقاعد`}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDuplicatePlan(plan)}
                        className="touch-target p-2 rounded-xl bg-slate-800 hover:bg-indigo-600/30 text-slate-300 hover:text-indigo-200 flex items-center justify-center transition-colors cursor-pointer"
                        title="نسخ كأكونت شقيق"
                      >
                        <Copy className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTemplatePlan(null);
                          setEditingPlan(plan);
                          setIsPlanModalOpen(true);
                        }}
                        className="touch-target p-2 rounded-xl bg-slate-100 hover:bg-white text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
                        title="تعديل الأكونت"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => archivePlan(plan.id, !plan.isArchived)}
                        title={plan.isArchived ? 'إلغاء الأرشفة' : 'أرشفة'}
                        className="touch-target p-2 rounded-xl bg-slate-800 hover:bg-amber-600/30 text-slate-400 hover:text-amber-300 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        {plan.isArchived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(plan)}
                        title="حذف"
                        className="touch-target p-2 rounded-xl bg-slate-800 hover:bg-rose-600/30 text-slate-400 hover:text-rose-300 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <PlanModal
        isOpen={isPlanModalOpen}
        onClose={() => {
          setIsPlanModalOpen(false);
          setEditingPlan(null);
          setTemplatePlan(null);
        }}
        editingPlan={editingPlan}
        templatePlan={templatePlan}
      />

      <PlanMembersModal
        isOpen={!!viewingMembersPlan}
        onClose={() => setViewingMembersPlan(null)}
        plan={viewingMembersPlan}
        onViewCustomer={onViewCustomer}
      />
    </div>
  );
};
