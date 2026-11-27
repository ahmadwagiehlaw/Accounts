import React, { useState, useMemo } from 'react';
import { 
  Users,  
  Plus,  
  Trash2, 
  Edit3, 
  Archive, 
  ArchiveRestore,
  Layers,
  Search,
  ChevronRight,
  Folder,
  ArrowRight,
  LayoutGrid,
  RefreshCw
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { PlanModal } from './PlanModal';
import { PlanMembersModal } from './PlanMembersModal';
import { calculatePlanCostDetails, getPlanExpiryInfo, getPlanCost } from '../services/financials';

export const ServicesView = ({ initialSearch = '', onViewCustomer, onOpenQuickCreate }) => {
  const { 
    plans = [], 
    platforms = [], 
    accounts = [], 
    savePlan,
    archivePlan, 
    deletePlan,
    getAccountRevenue
  } = useData();

  // Selected folder for drill-down view
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'active' | 'expired' | 'archived'
  const [displayMode, setDisplayMode] = useState('folders'); // 'folders' | 'flat'
  const [searchQuery, setSearchQuery] = useState(initialSearch);

  React.useEffect(() => {
    if (initialSearch) {
      setSearchQuery(initialSearch);
      setDisplayMode('flat'); // switch to flat view to see matched plan immediately
    }
  }, [initialSearch]);

  // Modals state
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [viewingMembersPlan, setViewingMembersPlan] = useState(null);

  // Helper: Mask email
  const maskEmail = (email) => {
    if (!email || !email.includes('@')) return email || 'بدون إيميل';
    const parts = email.split('@');
    const name = parts[0];
    const maskedName = name.length > 2 ? name.slice(0, 2) + '***' : name + '***';
    return `${maskedName}@${parts[1]}`;
  };

  // Helper to enrich a plan
  const getPlanDetails = (plan) => {
    const attached = accounts.filter(a => a.servicePlanId === plan.id);
    const now = new Date();
    
    let activeSeats = 0;
    let totalSeats = 0;
    let activeCount = 0;
    let expiredCount = 0;
    let totalCollected = 0;

    attached.forEach(acc => {
      const seats = parseInt(acc.seatsCount) || 1;
      totalSeats += seats;
      totalCollected += getAccountRevenue ? getAccountRevenue(acc) : parseFloat(acc.revenue ?? acc.price ?? 0);
      const start = new Date(acc.startDate || now);
      const end = new Date(start);
      end.setDate(end.getDate() + parseInt(acc.durationDays || 30));
      if (end >= now) {
        activeCount++;
        activeSeats += seats;
      } else {
        expiredCount++;
      }
    });

    const costDetails = calculatePlanCostDetails(plan);
    const planExpiry = getPlanExpiryInfo(plan);
    const isYearlyMatching = plan.billingCycle === 'yearly' || attached.some(a => parseInt(a.durationDays || 30) >= 180);
    
    // The True Operational Cost of this plan (Annual acquisition cost for yearly, or monthly * 12 / monthly)
    const operationalCost = getPlanCost(plan);

    // Real Net Profit: Total Collected from Subscribers minus Plan Cost
    const netProfit = totalCollected - operationalCost;
    const breakEven = operationalCost > 0 ? Math.min(Math.round((totalCollected / operationalCost) * 100), 999) : 100;
    
    // Current in-pocket cash balance (Total Collected minus what was actually paid to provider so far)
    const cashBalance = totalCollected - costDetails.totalCostPaid;

    const maxCapacity = parseInt(plan.maxMembers || 4);
    const availableSlots = Math.max(0, maxCapacity - activeSeats);
    const isArchived = plan.status === 'archived' || plan.isArchived === true;

    // Platform matching
    let platform = platforms.find(p => p.id === plan.platformId);
    if (!platform) {
      const lower = (plan.name || '').toLowerCase();
      if (lower.includes('جيميناي') || lower.includes('gemini')) {
        platform = platforms.find(p => p.name.toLowerCase().includes('gemini')) || { name: 'Gemini', color: '#3b82f6' };
      } else if (lower.includes('كلود') || lower.includes('claude')) {
        platform = platforms.find(p => p.name.toLowerCase().includes('claude')) || { name: 'Claude', color: '#ea580c' };
      } else if (lower.includes('preplexity') || lower.includes('perplexity')) {
        platform = platforms.find(p => p.name.toLowerCase().includes('perplexity')) || { name: 'Perplexity', color: '#06b6d4' };
      } else if (lower.includes('office') || lower.includes('365')) {
        platform = platforms.find(p => p.name.toLowerCase().includes('office')) || { name: 'Microsoft Office 365', color: '#d97706' };
      } else if (lower.includes('شرق')) {
        platform = { name: 'قوانين الشرق', color: '#10b981' };
      } else {
        platform = { name: plan.name, color: '#6366f1' };
      }
    }

    return {
      ...plan,
      platform,
      costDetails,
      planExpiry,
      isYearlyMatching,
      operationalCost,
      cashBalance,
      attachedAccounts: attached,
      activeCount,
      expiredCount,
      activeSeats,
      totalSeats,
      totalCount: attached.length,
      maxCapacity,
      availableSlots,
      costBasis: operationalCost,
      totalCollected,
      netProfit,
      breakEven,
      isArchived
    };
  };

  const enrichedPlans = useMemo(() => plans.map(getPlanDetails), [plans, accounts, platforms]);

  // Group plans into Service Folders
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
          activePlansCount: 0,
          totalMembersCount: 0,
          activeMembersCount: 0,
          expiredMembersCount: 0,
          totalCost: 0,
          totalCollected: 0,
          totalNetProfit: 0,
          masterEmails: []
        };
      }

      map[folderKey].plans.push(plan);
      map[folderKey].totalPlansCount++;
      if (!plan.isArchived && plan.activeCount > 0) map[folderKey].activePlansCount++;
      map[folderKey].totalMembersCount += plan.totalCount;
      map[folderKey].activeMembersCount += plan.activeCount;
      map[folderKey].expiredMembersCount += plan.expiredCount;
      map[folderKey].totalCost += plan.costBasis;
      map[folderKey].totalCollected += plan.totalCollected;
      map[folderKey].totalNetProfit += plan.netProfit;
      if (plan.email && !map[folderKey].masterEmails.includes(plan.email)) {
        map[folderKey].masterEmails.push(plan.email);
      }
    });

    return Object.values(map).sort((a, b) => b.totalMembersCount - a.totalMembersCount);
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
      if (activeFilter === 'active') return p.activeCount > 0;
      if (activeFilter === 'expired') return p.totalCount > 0 && p.activeCount === 0;

      return true;
    });
  }, [currentPlansPool, searchQuery, activeFilter]);

  const activePlansCount = currentPlansPool.filter(p => !p.isArchived && p.activeCount > 0).length;
  const expiredPlansCount = currentPlansPool.filter(p => !p.isArchived && p.totalCount > 0 && p.activeCount === 0).length;
  const archivedPlansCount = currentPlansPool.filter(p => p.isArchived).length;

  const handleDelete = async (plan) => {
    if (confirm(`حذف الخطة "${plan.name}"؟`)) {
      await deletePlan(plan.id);
    }
  };

  const handleToggleArchive = async (plan) => {
    await archivePlan(plan.id, !plan.isArchived);
  };

  const handleRenewPlan = async (plan) => {
    const isYearly = plan.billingCycle === 'yearly' || (parseInt(plan.renewalDays) >= 360);
    const cycleLabel = isYearly ? 'سنة إضافية' : 'شهر إضافي';
    const cycleDays = isYearly ? 365 : 30;
    const cost = getPlanCost(plan);

    if (confirm(`تجديد الخطة لدى المزود:\nهل ترغب في تجديد الخطة "${plan.name}" لدى المزود لـ ${cycleLabel} بتكلفة ${cost.toLocaleString()} ج.م؟\nسيتم تحديث تاريخ البدء وتمديد فترة الصلاحية تلقائياً.`)) {
      const currentExpiry = plan.planExpiry?.hasDates ? new Date(plan.planExpiry.expiryDate) : new Date();
      const newStart = currentExpiry > new Date() ? currentExpiry : new Date();
      const updatedStartDate = newStart.toISOString().split('T')[0];

      await savePlan({
        ...plan,
        startDate: updatedStartDate,
        renewalDays: cycleDays,
        updatedAt: new Date().toISOString()
      });
      alert(`تم تجديد الخطة بنجاح لدى المزود لـ ${cycleLabel}`);
    }
  };

  const currentFolderData = serviceFolders.find(f => f.name === selectedFolder);

  return (
    <div className="space-y-4">
      {/* Sub-Toolbar: Compact & Space-saving without repeating the page title */}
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
                {currentPlansPool.length} خطط
              </span>
            </h2>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          {/* iOS Segmented Toggle for Display Mode */}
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
      {/* 1. FOLDERS / GROUPS VIEW (Compact & Elegant) */}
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
                  {/* Top Row: Icon, Name, Active Members Badge */}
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
                          {folder.totalPlansCount} {folder.totalPlansCount === 1 ? 'خطة' : 'خطط'}
                        </span>
                      </div>
                    </div>

                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-sans">
                      {folder.activeMembersCount} نشط
                    </span>
                  </div>

                  {/* Plan Names Minimal Chips */}
                  <div className="flex flex-wrap gap-1 mt-2.5">
                    {folder.plans.map(p => (
                      <span
                        key={p.id}
                        className="text-[9px] px-2 py-0.5 rounded-md bg-slate-900/90 text-slate-300 border border-slate-800"
                      >
                        {p.name}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Financial Footer & Tap indicator */}
                <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-xs font-sans">
                  <div>
                    <span className="text-[10px] text-slate-400 font-cairo block">صافي الأرباح:</span>
                    <span className={`font-black ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {isProfitable ? `+${folder.totalNetProfit.toLocaleString()}` : folder.totalNetProfit.toLocaleString()} ج.م
                    </span>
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
      {/* 2. PLANS CARDS VIEW (Inside Folder or Flat Mode) */}
      {/* ============================================================== */}
      {(selectedFolder || displayMode === 'flat') && (
        <div className="space-y-3">
          {/* iOS Segmented Filter Toggle Bar */}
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
                className={`px-3 py-1.5 rounded-lg transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                  activeFilter === 'active' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                <span>نشط ({activePlansCount})</span>
              </button>

              <button
                onClick={() => setActiveFilter('expired')}
                className={`px-3 py-1.5 rounded-lg transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                  activeFilter === 'expired' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                <span>منتهي ({expiredPlansCount})</span>
              </button>

              <button
                onClick={() => setActiveFilter('archived')}
                className={`px-3 py-1.5 rounded-lg transition-all shrink-0 cursor-pointer flex items-center gap-1 ${
                  activeFilter === 'archived' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Archive className="w-3 h-3" />
                <span>مؤرشف ({archivedPlansCount})</span>
              </button>
            </div>

            {/* Compact Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
              <input
                type="text"
                placeholder="بحث سريع..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-48 bg-slate-900 border border-slate-800 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Cards Grid */}
          {filteredPlans.length === 0 ? (
            <div className="glass-panel p-10 text-center text-slate-500 text-xs font-bold">
              لا توجد خطط مطابقة
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredPlans.map((plan) => {
                const allExpired = plan.totalCount > 0 && plan.activeCount === 0;
                const isProfitable = plan.netProfit >= 0;

                return (
                  <div
                    key={plan.id}
                    className="glass-panel p-4 rounded-2xl flex flex-col justify-between hover:border-slate-700 transition-all space-y-3"
                  >
                    <div>
                      {/* Header Row */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 text-indigo-400 flex items-center justify-center font-bold text-xs">
                            {plan.platform?.name ? plan.platform.name.slice(0, 1) : 'G'}
                          </div>
                          <div>
                            <h3 className="text-xs font-black text-white leading-tight">{plan.name}</h3>
                            <span className="text-[9px] text-slate-400 font-bold block">{plan.platform?.name}</span>
                          </div>
                        </div>

                        {/* Status Badge */}
                        {plan.isArchived ? (
                          <span className="text-[9px] px-2 py-0.5 rounded-full font-bold bg-slate-800 text-slate-300">مؤرشفة</span>
                        ) : allExpired ? (
                          <span className="text-[9px] px-2 py-0.5 rounded-full font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">منتهية</span>
                        ) : (
                          <span className="text-[9px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-sans">
                            {plan.activeCount} نشط
                          </span>
                        )}
                      </div>

                      {/* Plan Type Pill */}
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-[9px] px-2 py-0.5 rounded-md font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          {plan.planType === 'family' ? '👨‍👩‍👧‍👦 عائلة' : plan.planType === 'private' ? '🔒 خاصة' : '👥 مجموعة'}
                        </span>
                        {plan.isArchived ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
                            مكتملة ومؤرشفة
                          </span>
                        ) : plan.planExpiry?.hasDates && (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-sans flex items-center gap-1 ${
                            plan.planExpiry.status === 'expired'
                              ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                              : plan.planExpiry.status === 'warning'
                              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30 animate-pulse'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${
                              plan.planExpiry.status === 'expired' ? 'bg-rose-400' : plan.planExpiry.status === 'warning' ? 'bg-amber-400' : 'bg-emerald-400'
                            }`}></span>
                            <span>{plan.planExpiry.label}</span>
                          </span>
                        )}
                      </div>

                      {/* Concise Data Lines */}
                      <div className="mt-2.5 pt-2 border-t border-slate-800/80 space-y-1.5 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] text-slate-400">تكلفة المزود:</span>
                          <span className="font-sans font-bold text-white text-[11px] text-left">
                            {plan.operationalCost?.toLocaleString()} ج.م
                            <span className="text-[10px] text-indigo-400 font-cairo mr-1">
                              {plan.billingCycle === 'yearly' ? 'سنوياً' : 'شهرياً'}
                            </span>
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] text-slate-400">المقاعد:</span>
                          <span className="font-sans font-bold text-white text-[11px]">
                            {plan.isArchived || (plan.activeCount === 0 && plan.totalCount > 0) ? (
                              <span className="text-slate-300">
                                {plan.totalSeats} مقاعد سابقة <span className="text-slate-400 font-normal">({plan.totalCount} مشترك مكتمل)</span>
                              </span>
                            ) : (
                              <span>
                                {plan.activeSeats} محجوزة / {plan.maxCapacity} مقعد
                                <span className="text-slate-400 font-normal mr-1">({plan.activeCount} عميل)</span>
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] text-slate-400">سعر المقعد:</span>
                          <span className="font-sans font-bold text-emerald-400 text-[11px]">{plan.priceMonthly || plan.pricePerMember || '—'} ج.م</span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] text-slate-400">الإيميل:</span>
                          <span className="font-mono text-[10px] text-slate-400" dir="ltr">{maskEmail(plan.email)}</span>
                        </div>
                      </div>

                      {/* Mini Break-Even Bar */}
                      <div className="mt-2 pt-2 border-t border-slate-800/80">
                        <div className="flex justify-between text-[10px] font-sans font-bold mb-1">
                          <span className="text-slate-400 font-cairo">التعادل:</span>
                          <span className={plan.breakEven >= 100 ? 'text-emerald-400' : 'text-amber-400'}>%{plan.breakEven}</span>
                        </div>
                        <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${plan.breakEven >= 100 ? 'bg-emerald-400' : 'bg-amber-400'}`}
                            style={{ width: `${Math.min(plan.breakEven, 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Actions */}
                    <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                      <div className="flex justify-between items-center text-xs font-sans">
                        <span className="text-[10px] text-slate-400 font-cairo">
                          {plan.billingCycle === 'yearly' ? 'الصافي السنوي المقدر:' : 'الصافي الشهري المقدر:'}
                        </span>
                        <span className={`font-black ${isProfitable ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isProfitable ? `+${plan.netProfit.toLocaleString()}` : plan.netProfit.toLocaleString()} ج.م
                        </span>
                      </div>

                      {/* In-pocket cash vs annual commitment */}
                      {plan.isYearlyMatching && plan.costDetails?.cycleType === 'monthly' && (
                        <div className="flex justify-between items-center text-[10px] bg-slate-900/80 px-2 py-1 rounded-xl border border-slate-800/80 font-sans">
                          <span className="text-slate-400 font-cairo">كاش بيدك الآن:</span>
                          <span className="font-bold text-sky-400">+{plan.cashBalance?.toLocaleString()} ج.م</span>
                        </div>
                      )}

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setViewingMembersPlan(plan)}
                          className="flex-1 py-1.5 px-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-indigo-300 text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        >
                          <Users className="w-3 h-3" />
                          <span>المشتركون ({plan.totalCount})</span>
                        </button>

                        <button
                          onClick={() => handleRenewPlan(plan)}
                          className="p-1.5 rounded-xl bg-slate-800 hover:bg-emerald-600/30 text-slate-400 hover:text-emerald-300 transition-colors cursor-pointer"
                          title="تجديد الخطة لسنة/فترة جديدة لدى المزود"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => {
                            setEditingPlan(plan);
                            setIsPlanModalOpen(true);
                          }}
                          className="p-1.5 rounded-xl bg-slate-100 hover:bg-white text-slate-900 text-xs font-bold transition-colors cursor-pointer"
                          title="تعديل"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleToggleArchive(plan)}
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
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Plan Edit / Create Modal */}
      <PlanModal
        isOpen={isPlanModalOpen}
        onClose={() => {
          setIsPlanModalOpen(false);
          setEditingPlan(null);
        }}
        editingPlan={editingPlan}
      />

      {/* Plan Members Modal */}
      <PlanMembersModal
        isOpen={!!viewingMembersPlan}
        onClose={() => setViewingMembersPlan(null)}
        plan={viewingMembersPlan}
        onViewCustomer={onViewCustomer}
      />
    </div>
  );
};
