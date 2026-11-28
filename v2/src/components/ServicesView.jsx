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
  AlertTriangle
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { PlanModal } from './PlanModal';
import { PlanMembersModal } from './PlanMembersModal';
import { InfoTip } from './InfoTip';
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
    getAccountRevenue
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
    setTimeout(() => setCopiedEmailId(null), 1500);
  };

  const getPlanDetails = (plan) => {
    const attached = accounts.filter(a => a.servicePlanId === plan.id);
    const now = new Date();

    let activeSeats = 0;
    let totalSeats = 0;
    let activeCount = 0;
    let expiredCount = 0;
    let unpaidCount = 0;
    let unpaidAmount = 0;
    let activeCollected = 0;
    let totalCollected = 0;

    attached.forEach(acc => {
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

    // Full-term commitment awareness:
    // If provider is monthly, dynamicCommitmentCost evaluates if active subscriber contracts extend over multiple months.
    // If provider is yearly or already paid (operationalCost), coverage is strictly relevantRevenue vs total required cost.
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
  };

  const enrichedPlans = useMemo(() => plans.map(getPlanDetails), [plans, accounts, platforms]);

  const serviceFolders = useMemo(() => {
    const map = {};

    enrichedPlans.forEach(plan => {
      const folderKey = plan.platform?.name || 'أخرى';

      if (!map[folderKey]) {
        map[folderKey] = {
          name: folderKey,
          platform: plan.platform,
          plans: [],
          totalPlansCount: 0,
          activeMembersCount: 0,
          totalNetProfit: 0,
          totalFullTermProfit: 0,
          overbookedPlansCount: 0
        };
      }

      map[folderKey].plans.push(plan);
      map[folderKey].totalPlansCount++;
      if (!plan.isArchived && plan.activeSeats > 0) {
        map[folderKey].activeMembersCount += plan.activeSeats;
        map[folderKey].totalNetProfit += (plan.activeCollected - plan.operationalCost);
        map[folderKey].totalFullTermProfit += plan.fullTermNetProfit;
        if (plan.isOverbooked) map[folderKey].overbookedPlansCount++;
      }
    });

    return Object.values(map).sort((a, b) => b.activeMembersCount - a.activeMembersCount);
  }, [enrichedPlans]);

  const currentPlansPool = useMemo(() => {
    if (!selectedFolder) return enrichedPlans;
    return enrichedPlans.filter(p => p.platform?.name === selectedFolder);
  }, [enrichedPlans, selectedFolder]);

  const filteredPlans = useMemo(() => {
    return currentPlansPool.filter(p => {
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

  const activePlansCount = currentPlansPool.filter(p => !p.isArchived && (p.activeSeats > 0 || p.totalCount === 0)).length;
  const expiredPlansCount = currentPlansPool.filter(p => !p.isArchived && p.totalCount > 0 && p.activeSeats === 0).length;
  const archivedPlansCount = currentPlansPool.filter(p => p.isArchived).length;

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
      {/* Sub-Toolbar */}
      {selectedFolder ? (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedFolder(null)}
              className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <h2 className="text-base md:text-lg font-black text-white flex items-center gap-2">
              <span>{selectedFolder}</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-sans font-bold">
                {currentPlansPool.filter(p => !p.isArchived).length}
              </span>
            </h2>
          </div>

          {currentPlansPool.length > 0 && (
            <button
              onClick={() => handleDuplicatePlan(currentPlansPool[0])}
              title="نسخ إعدادات المنصة لإنشاء أكونت جديد بسرعة"
              className="px-3 py-1.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-300 text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>+ أكونت شقيق</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center p-0.5 bg-slate-900 rounded-xl border border-slate-800 text-xs font-bold">
            <button
              onClick={() => setDisplayMode('folders')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                displayMode === 'folders'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Folder className="w-3.5 h-3.5" />
              <span>المجموعات</span>
            </button>
            <button
              onClick={() => setDisplayMode('flat')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                displayMode === 'flat'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>الكل</span>
            </button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 1. FOLDERS VIEW */}
      {/* ============================================================== */}
      {!selectedFolder && displayMode === 'folders' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {serviceFolders.map((folder) => {
            const isProfitable = folder.totalNetProfit >= 0;

            return (
              <div
                key={folder.name}
                onClick={() => setSelectedFolder(folder.name)}
                className="glass-panel p-4 rounded-2xl flex flex-col justify-between hover:border-indigo-500/40 hover:bg-slate-900/50 transition-all cursor-pointer group space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-black group-hover:scale-105 transition-transform">
                        <Folder className="w-4 h-4 text-indigo-400" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-white group-hover:text-indigo-300 transition-colors">
                          {folder.name}
                        </h3>
                        <span className="text-[10px] text-slate-400 font-bold block font-sans">
                          {folder.totalPlansCount} {folder.totalPlansCount === 1 ? 'أكونت' : 'أكونتات'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {folder.overbookedPlansCount > 0 && (
                        <span title="يوجد أكونت بحاجة لتوزيع الفائض" className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          ⚠️ فائض
                        </span>
                      )}
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-sans">
                        {folder.activeMembersCount} نشط
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1 mt-2.5">
                    {folder.plans.filter(p => !p.isArchived).map(p => (
                      <span
                        key={p.id}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900/90 text-slate-300 border border-slate-800 flex items-center gap-1"
                      >
                        <span>{p.name}</span>
                        <span className="text-indigo-400 font-bold">({p.activeSeats} من {p.maxCapacity})</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-xs font-sans">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-400 font-cairo">الصافي:</span>
                    <span className={`font-black ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {isProfitable ? `+${folder.totalNetProfit.toLocaleString()}` : folder.totalNetProfit.toLocaleString()} ج.م
                    </span>
                    <InfoTip text={`التدفق النقدي حتى اليوم: ${folder.totalNetProfit.toLocaleString()} ج.م • الصافي المضمون بعد تغطية كامل الشهور المتبقية للعقود: ${folder.totalFullTermProfit.toLocaleString()} ج.م`} />
                  </div>

                  <div className="flex items-center gap-1 text-[11px] font-bold text-indigo-400 group-hover:translate-x-[-2px] transition-transform">
                    <span>فتح</span>
                    <ChevronRight className="w-3.5 h-3.5 rotate-180" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. MINIMAL ACCOUNT CARDS VIEW */}
      {/* ============================================================== */}
      {(selectedFolder || displayMode === 'flat') && (
        <div className="space-y-3">
          {/* Filter & Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <div className="flex items-center p-0.5 bg-slate-900 rounded-xl border border-slate-800 overflow-x-auto text-[11px] font-bold">
              <button
                onClick={() => setActiveFilter('all')}
                className={`px-3 py-1.5 rounded-lg transition-all shrink-0 cursor-pointer ${
                  activeFilter === 'all' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                الكل ({currentPlansPool.filter(p => !p.isArchived).length})
              </button>

              <button
                onClick={() => setActiveFilter('active')}
                className={`px-3 py-1.5 rounded-lg transition-all shrink-0 cursor-pointer ${
                  activeFilter === 'active' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                نشط ({activePlansCount})
              </button>

              {expiredPlansCount > 0 && (
                <button
                  onClick={() => setActiveFilter('expired')}
                  className={`px-3 py-1.5 rounded-lg transition-all shrink-0 cursor-pointer ${
                    activeFilter === 'expired' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  منتهي ({expiredPlansCount})
                </button>
              )}

              {archivedPlansCount > 0 && (
                <button
                  onClick={() => setActiveFilter('archived')}
                  className={`px-3 py-1.5 rounded-lg transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                    activeFilter === 'archived' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Archive className="w-3 h-3" />
                  <span>مؤرشف ({archivedPlansCount})</span>
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
              <input
                type="text"
                placeholder="بحث بالاسم أو الإيميل..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-52 bg-slate-900 border border-slate-800 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Cards Grid */}
          {filteredPlans.length === 0 ? (
            <div className="glass-panel p-10 text-center text-slate-500 text-xs font-bold">
              لا توجد أكونتات مطابقة
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredPlans.map((plan) => {
                const allExpired = plan.totalCount > 0 && plan.activeCount === 0;
                const isProfitable = plan.netProfit >= 0;
                const cycleShort = plan.costDetails?.cycleType === 'yearly' ? 'سنة' : 'ش';
                const isMonthlyCoveringLongTerm = plan.costDetails?.cycleType === 'monthly' && plan.fullTermCost > plan.operationalCost;

                const detailedTooltip = plan.totalCount === 0
                  ? `لم يبدأ الصرف بعد (0 مشتركين) • سعر البيع: ${plan.salePriceLabel || '—'}`
                  : [
                      `بداية الأكونت: ${plan.planExpiry?.startDate || '—'}`,
                      `المدفوع حتى اليوم: ${plan.operationalCost.toLocaleString()} ج.م (${plan.costDetails?.cyclesElapsed || 0} دورات × ${(plan.costDetails?.costPerCycle || 0).toLocaleString()})`,
                      isMonthlyCoveringLongTerm
                        ? `التزام كامل مدة العقود (${plan.coverage?.activeCyclesNeeded || 1} ش): ${plan.fullTermCost.toLocaleString()} ج.م • الصافي النهائي المضمون: ${plan.fullTermNetProfit >= 0 ? '+' : ''}${plan.fullTermNetProfit.toLocaleString()} ج.م`
                        : null,
                      plan.salePriceLabel ? `سعر المقعد: ${plan.salePriceLabel}` : null
                    ].filter(Boolean).join(' | ');

                return (
                  <div
                    key={plan.id}
                    className={`glass-panel p-4 rounded-2xl flex flex-col justify-between transition-all space-y-3 ${
                      plan.isOverbooked ? 'border-amber-500/40' : 'hover:border-slate-700'
                    }`}
                  >
                    <div className="space-y-2.5">
                      {/* 1. Clean Header: Name + Capacity Badge */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-slate-800 border border-slate-700 text-indigo-400 flex items-center justify-center font-black text-xs shrink-0">
                            {plan.platform?.name ? plan.platform.name.slice(0, 1) : 'S'}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h3 className="text-xs font-black text-white truncate">{plan.name}</h3>
                              <InfoTip text={detailedTooltip} />
                            </div>
                            <span className="text-[10px] text-slate-400 font-sans font-bold block">
                              {(plan.costDetails?.costPerCycle || 0).toLocaleString()} ج.م/{cycleShort}
                            </span>
                          </div>
                        </div>

                        {plan.isArchived ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-800 text-slate-300">مؤرشف</span>
                        ) : plan.isOverbooked ? (
                          <button
                            onClick={() => setViewingMembersPlan(plan)}
                            title={`مسجل ${plan.activeSeats} مقاعد بينما السعة المحددة للأكونت هي ${plan.maxCapacity} فقط — اضغط للمراجعة أو رفع السعة`}
                            className="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1 cursor-pointer hover:bg-amber-500/30"
                          >
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>{plan.activeSeats} من {plan.maxCapacity}</span>
                          </button>
                        ) : allExpired ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                            منتهي
                          </span>
                        ) : (
                          <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${
                            plan.activeSeats === 0
                              ? 'bg-slate-900 text-slate-400 border-slate-800'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          }`}>
                            {plan.activeSeats} من {plan.maxCapacity}
                          </span>
                        )}
                      </div>

                      {/* 2. Clean Email Reference (Click to Copy) */}
                      <div
                        onClick={(e) => handleCopyEmail(e, plan.id, plan.email)}
                        title={plan.email ? 'اضغط لنسخ الإيميل' : 'بدون إيميل مرجعي'}
                        className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-[11px] font-mono ${
                          plan.email
                            ? 'bg-slate-900/90 border-slate-800 hover:border-indigo-500/40 text-indigo-200 cursor-pointer'
                            : 'bg-slate-900/40 border-slate-800/60 text-slate-600'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 truncate" dir="ltr">
                          <Mail className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span className="truncate">{plan.email || '—'}</span>
                        </div>
                        {copiedEmailId === plan.id && (
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        )}
                      </div>

                      {/* 3. Crisp 3-Column Numbers Strip (Zero Clutter) */}
                      <div className="grid grid-cols-3 gap-1.5 pt-1 text-center font-sans">
                        <div className="p-2 rounded-xl bg-slate-900/70 border border-slate-800/80" title="إجمالي المحصّل من المشتركين">
                          <span className="text-[9px] text-slate-400 font-cairo block">المحصّل</span>
                          <span className="text-xs font-black text-white">
                            {plan.relevantRevenue.toLocaleString()}
                          </span>
                        </div>

                        <div
                          className="p-2 rounded-xl bg-slate-900/70 border border-slate-800/80"
                          title={
                            plan.totalCount === 0
                              ? 'لم يبدأ الصرف بعد'
                              : `المدفوع حتى اليوم (${plan.costDetails?.cyclesElapsed || 0} دورات)${isMonthlyCoveringLongTerm ? ` • كامل التزام العقود: ${plan.fullTermCost.toLocaleString()} ج.م` : ''}`
                          }
                        >
                          <span className="text-[9px] text-slate-400 font-cairo block">المدفوع</span>
                          <span className="text-xs font-black text-amber-300">
                            {plan.operationalCost.toLocaleString()}
                          </span>
                        </div>

                        <div
                          className="p-2 rounded-xl bg-slate-900/70 border border-slate-800/80"
                          title={
                            isMonthlyCoveringLongTerm
                              ? `النقدي الحالي: +${plan.netProfit.toLocaleString()} ج.م • الصافي بعد خصم كل الشهور المتبقية للعقود: ${plan.fullTermNetProfit >= 0 ? '+' : ''}${plan.fullTermNetProfit.toLocaleString()} ج.م`
                              : 'صافي الربح الفعلي حتى اليوم'
                          }
                        >
                          <span className="text-[9px] text-slate-400 font-cairo block">الصافي</span>
                          <span className={`text-xs font-black ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {isProfitable ? `+${plan.netProfit.toLocaleString()}` : plan.netProfit.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Subtle Full-Term Coverage & Collection Status */}
                      {plan.totalCount > 0 && (
                        <div className="flex items-center justify-between text-[10px] px-1 flex-wrap gap-1">
                          <span className="text-slate-400 flex items-center gap-1">
                            {plan.unpaidCount > 0 ? (
                              <span className="text-rose-400 font-bold">
                                ⚠️ {plan.unpaidCount} غير مسدد ({plan.unpaidAmount.toLocaleString()} ج.م)
                              </span>
                            ) : plan.fullTermRatio >= 100 ? (
                              <span className="text-emerald-400 font-bold">
                                ✓ الأرباح مغطاة بالكامل ({plan.fullTermRatio}%)
                              </span>
                            ) : (
                              <span className="text-amber-400 font-bold">
                                نسبة التغطية: %{plan.fullTermRatio}
                              </span>
                            )}
                          </span>
                          {isMonthlyCoveringLongTerm && (
                            <span
                              title="صافي الربح النهائي المضمون بعد سداد جميع الأقساط الشهرية القادمة حتى نهاية عقود المشتركين"
                              className={`font-sans font-bold ${plan.fullTermNetProfit >= 0 ? 'text-indigo-300' : 'text-rose-400'}`}
                            >
                              نهاية المدة: {plan.fullTermNetProfit >= 0 ? '+' : ''}{plan.fullTermNetProfit.toLocaleString()}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* 4. Compact Action Row */}
                    <div className="pt-2 border-t border-slate-800/80 flex items-center gap-1.5">
                      <button
                        onClick={() => setViewingMembersPlan(plan)}
                        title={`إجمالي المقاعد: ${plan.totalSeats} (${plan.activeSeats} نشط) • عدد العملاء: ${plan.totalCount}`}
                        className="flex-1 py-1.5 px-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-200 text-[11px] font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-sans"
                      >
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-cairo">
                          {plan.totalCount === 0
                            ? '0 مقاعد'
                            : (plan.activeSeats || plan.totalSeats) !== plan.totalCount
                            ? `${plan.activeSeats || plan.totalSeats} مقاعد · ${plan.totalCount} عملاء`
                            : `${plan.activeSeats || plan.totalSeats} مقاعد`}
                        </span>
                      </button>

                      <button
                        onClick={() => handleDuplicatePlan(plan)}
                        className="p-1.5 rounded-xl bg-slate-800 hover:bg-indigo-600/30 text-slate-300 hover:text-indigo-200 transition-colors cursor-pointer"
                        title="نسخ كأكونت شقيق"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => {
                          setTemplatePlan(null);
                          setEditingPlan(plan);
                          setIsPlanModalOpen(true);
                        }}
                        className="p-1.5 rounded-xl bg-slate-100 hover:bg-white text-slate-900 text-xs font-bold transition-colors cursor-pointer"
                        title="تعديل الأكونت"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => archivePlan(plan.id, !plan.isArchived)}
                        title={plan.isArchived ? 'إلغاء الأرشفة' : 'أرشفة'}
                        className="p-1.5 rounded-xl bg-slate-800 hover:bg-amber-600/30 text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
                      >
                        {plan.isArchived ? <ArchiveRestore className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                      </button>

                      <button
                        onClick={() => handleDelete(plan)}
                        title="حذف"
                        className="p-1.5 rounded-xl bg-slate-800 hover:bg-rose-600/30 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
