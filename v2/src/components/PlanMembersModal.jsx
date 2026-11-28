import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  AlertCircle,
  AlertTriangle,
  Search,
  Calendar,
  Edit3,
  Trash2,
  MessageCircle,
  Plus,
  Layers,
  ArrowLeftRight,
  ArrowUpDown,
  RefreshCw,
  KeyRound
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { SearchableSelect } from './SearchableSelect';
import { InfoTip } from './InfoTip';
import { ModalSheet } from './ModalSheet';
import { RenewContractModal } from './RenewContractModal';
import {
  formatArabicDays,
  isLatinStart,
  formatCredentialsSummary,
  buildWhatsAppLink
} from '../utils/uiFormatters';
import {
  DURATION_PRESETS,
  getPlanSeatPrice,
  resolvePlatformInfo,
  calculatePlanCostDetails,
  calculateDynamicPlanCoverage,
  formatDateISO
} from '../services/financials';

export const PlanMembersModal = ({ isOpen, onClose, plan, onViewCustomer }) => {
  const {
    customers = [],
    accounts = [],
    plans = [],
    platforms = [],
    whatsappTemplates,
    getAccountStatus,
    getAccountRevenue,
    saveAccount,
    savePlan,
    deleteAccount,
    showToast
  } = useData();

  const [currentPlanId, setCurrentPlanId] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'active' | 'unpaid' | 'expired'
  const [sortOrder, setSortOrder] = useState('oldest'); // 'oldest' | 'newest'
  const [search, setSearch] = useState('');
  const [editingAcc, setEditingAcc] = useState(null);
  const [renewingAcc, setRenewingAcc] = useState(null);
  const [splittingAccId, setSplittingAccId] = useState(null);
  const [splitTargetPlanId, setSplitTargetPlanId] = useState('');
  const [splitSeatsCount, setSplitSeatsCount] = useState(1);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen && plan?.id) {
      setCurrentPlanId(plan.id);
      setSplittingAccId(null);
      setEditingAcc(null);
      setRenewingAcc(null);
      setFilter('all');
    }
  }, [isOpen, plan?.id]);

  // Keep ALL hooks strictly above early return
  const customerOptions = useMemo(() => {
    return customers.map((c) => ({
      value: c.id,
      label: c.name || 'مشترك بدون اسم',
      sublabel: [c.phone, c.workplace || c.job].filter(Boolean).join(' • '),
      phone: c.phone || '',
      extra: [c.job, c.workplace, c.email].filter(Boolean).join(' ')
    }));
  }, [customers]);

  const livePlan = useMemo(() => {
    if (!currentPlanId && !plan) return null;
    return plans.find((p) => p.id === (currentPlanId || plan?.id)) || plan || null;
  }, [plans, currentPlanId, plan]);

  const currentPlatform = useMemo(
    () => (livePlan ? resolvePlatformInfo(livePlan, platforms) : { name: '', color: '#6366f1' }),
    [livePlan, platforms]
  );

  const { siblingPlans, otherPlatformPlans } = useMemo(() => {
    if (!livePlan) return { siblingPlans: [], otherPlatformPlans: [] };
    const currentPlatName = currentPlatform.name;
    const activePlans = plans.filter((p) => !p.isArchived && p.status !== 'archived');

    const siblings = [];
    const others = [];

    activePlans.forEach((p) => {
      const platName = resolvePlatformInfo(p, platforms).name;
      const attached = accounts.filter((a) => a.servicePlanId === p.id);
      const usedSeats = attached
        .filter((a) => getAccountStatus(a).status !== 'expired')
        .reduce((sum, a) => sum + (parseInt(a.seatsCount) || 1), 0);
      const maxCap = parseInt(p.maxMembers || 5);
      const earliestDate = attached.map((a) => a.startDate).filter(Boolean).sort()[0] || null;

      const item = {
        plan: p,
        platName,
        usedSeats,
        maxCap,
        freeSeats: Math.max(0, maxCap - usedSeats),
        earliestDate
      };

      if (platName === currentPlatName) {
        siblings.push(item);
      } else {
        others.push(item);
      }
    });

    return { siblingPlans: siblings, otherPlatformPlans: others };
  }, [livePlan, currentPlatform.name, plans, platforms, accounts, getAccountStatus]);

  const attachedAccounts = useMemo(() => {
    if (!livePlan) return [];
    return accounts.filter((a) => a.servicePlanId === livePlan.id);
  }, [accounts, livePlan]);

  const earliestSubscriberDate = useMemo(() => {
    return attachedAccounts.map((a) => a.startDate).filter(Boolean).sort()[0] || null;
  }, [attachedAccounts]);

  const planFinancialSummary = useMemo(() => {
    if (!livePlan) return null;
    const now = new Date();
    const costDetails = calculatePlanCostDetails(livePlan, attachedAccounts, now);
    const coverage = calculateDynamicPlanCoverage(livePlan, attachedAccounts, now);
    return { costDetails, coverage };
  }, [livePlan, attachedAccounts]);

  // Safe early return AFTER all hooks
  if (!isOpen || !livePlan) return null;

  const targetAccounts = [
    ...siblingPlans.filter((s) => s.plan.id !== livePlan.id),
    ...otherPlatformPlans
  ];

  const handleCopyCredentials = (endDateStr = '') => {
    const text = formatCredentialsSummary({
      platformName: currentPlatform.name,
      planName: livePlan.name,
      email: livePlan.email,
      password: livePlan.password,
      endDate: endDateStr
    });
    navigator.clipboard?.writeText(text);
    showToast?.('تم نسخ بيانات الدخول ✓');
  };

  const enrichedAccounts = attachedAccounts.map((acc) => {
    const cust = customers.find((c) => c.id === acc.customerId);
    const statusObj = getAccountStatus ? getAccountStatus(acc) : { label: 'نشط', status: 'active', daysLeft: 30 };
    const priceVal = getAccountRevenue ? getAccountRevenue(acc) : parseFloat(acc.revenue ?? acc.price ?? 0);
    const isPaid = acc.isPaid !== false;

    let endDateStr = '';
    if (acc.startDate) {
      const d = new Date(acc.startDate);
      if (!isNaN(d.getTime())) {
        d.setDate(d.getDate() + parseInt(acc.durationDays || 30));
        endDateStr = formatDateISO(d);
      }
    }

    return {
      ...acc,
      isPaid,
      endDateStr,
      customer: cust || { name: acc.customerName || 'مشترك', phone: '', email: '' },
      statusInfo: statusObj,
      revenueAmount: priceVal
    };
  });

  const filtered = enrichedAccounts
    .filter((acc) => {
      if (filter === 'active' && acc.statusInfo.status === 'expired') return false;
      if (filter === 'expired' && acc.statusInfo.status !== 'expired') return false;
      if (filter === 'unpaid' && acc.isPaid) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = acc.customer?.name?.toLowerCase().includes(q);
        const matchPhone = acc.customer?.phone?.includes(q);
        return matchName || matchPhone;
      }
      return true;
    })
    .sort((a, b) => {
      const da = a.startDate || '9999-99-99';
      const db = b.startDate || '9999-99-99';
      return sortOrder === 'oldest' ? da.localeCompare(db) : db.localeCompare(da);
    });

  const totalSeats = enrichedAccounts.reduce((sum, a) => sum + (parseInt(a.seatsCount) || 1), 0);
  const activeSeats = enrichedAccounts
    .filter((a) => a.statusInfo.status !== 'expired')
    .reduce((sum, a) => sum + (parseInt(a.seatsCount) || 1), 0);
  const expiredSeats = Math.max(0, totalSeats - activeSeats);

  const paidAccounts = enrichedAccounts.filter((a) => a.isPaid);
  const unpaidAccounts = enrichedAccounts.filter((a) => !a.isPaid);
  const unpaidSeats = unpaidAccounts.reduce((sum, a) => sum + (parseInt(a.seatsCount) || 1), 0);

  const collectedTotal = paidAccounts.reduce((sum, a) => sum + a.revenueAmount, 0);
  const unpaidTotal = unpaidAccounts.reduce((sum, a) => sum + a.revenueAmount, 0);

  const maxCapacity = parseInt(livePlan.maxMembers || 5);
  const isOverbooked = activeSeats > maxCapacity;

  const costDetails = planFinancialSummary?.costDetails;
  const coverage = planFinancialSummary?.coverage;
  const paidToProvider = costDetails?.totalCostPaid || 0;
  const netCashNow = collectedTotal - paidToProvider;
  const cycleShort = costDetails?.cycleType === 'yearly' ? 'سنة' : 'شهر';

  const zeroRevenueAccounts = enrichedAccounts.filter((a) => (parseFloat(a.revenueAmount) || 0) === 0);
  const defaultSeatPrice = getPlanSeatPrice(livePlan, parseFloat(livePlan.priceYearly || 0) > 0 ? 'yearly' : 'monthly');

  const handleQuickUpdateCapacity = async (newMax) => {
    setIsSaving(true);
    try {
      await savePlan({
        ...livePlan,
        maxMembers: newMax,
        updatedAt: new Date().toISOString()
      });
      showToast?.(`تم ضبط سعة الأكونت إلى ${newMax} مقاعد ✓`);
    } catch (err) {
      alert('حدث خطأ: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePaid = async (acc) => {
    setIsSaving(true);
    try {
      const { customer, statusInfo, revenueAmount, endDateStr, ...cleanAcc } = acc;
      const nextPaid = !acc.isPaid;
      await saveAccount({
        ...cleanAcc,
        isPaid: nextPaid,
        paidAt: nextPaid ? new Date().toISOString().split('T')[0] : null,
        updatedAt: new Date().toISOString()
      });
      showToast?.(nextPaid ? 'تم تسجيل السداد ✓' : 'تم التحويل لغير مسدد');
    } catch (err) {
      alert('خطأ: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const executeTransfer = async (acc, destPlanId, moveSeats = null) => {
    if (!destPlanId || destPlanId === livePlan.id) return;
    const totalAccSeats = Math.max(1, parseInt(acc.seatsCount) || 1);
    const count = moveSeats ? Math.min(totalAccSeats, Math.max(1, parseInt(moveSeats))) : totalAccSeats;
    const totalPrice = parseFloat(acc.revenueAmount ?? acc.price ?? acc.revenue ?? 0);
    const destPlan = plans.find((p) => p.id === destPlanId);

    setIsSaving(true);
    try {
      const { customer, statusInfo, revenueAmount, endDateStr, ...cleanAcc } = acc;

      if (count === totalAccSeats) {
        await saveAccount({
          ...cleanAcc,
          servicePlanId: destPlanId,
          updatedAt: new Date().toISOString()
        });
      } else {
        const remainingSeats = totalAccSeats - count;
        const unitPrice = totalPrice / totalAccSeats;
        const movedRevenue = Math.round(unitPrice * count);
        const remainingRevenue = Math.max(0, Math.round(totalPrice - movedRevenue));

        await saveAccount({
          ...cleanAcc,
          seatsCount: remainingSeats,
          price: remainingRevenue,
          revenue: remainingRevenue,
          updatedAt: new Date().toISOString()
        });

        await saveAccount({
          customerId: cleanAcc.customerId,
          customerName: cleanAcc.customerName || customer?.name || '',
          servicePlanId: destPlanId,
          startDate: cleanAcc.startDate,
          durationDays: cleanAcc.durationDays,
          durationPreset: cleanAcc.durationPreset,
          seatsCount: count,
          price: movedRevenue,
          revenue: movedRevenue,
          isPaid: cleanAcc.isPaid !== false,
          notes: cleanAcc.notes || '',
          createdAt: new Date().toISOString()
        });
      }

      setSplittingAccId(null);
      showToast?.(`تم النقل إلى ${destPlan?.name || 'الأكونت'} ✓`);
    } catch (err) {
      alert('خطأ أثناء النقل: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleFixZeroRevenue = async () => {
    if (!defaultSeatPrice || defaultSeatPrice <= 0) return;
    if (confirm(`تحديث ${zeroRevenueAccounts.length} مشترك إلى ${defaultSeatPrice.toLocaleString()} ج.م للمقعد؟`)) {
      setIsSaving(true);
      try {
        for (const acc of zeroRevenueAccounts) {
          const seats = parseInt(acc.seatsCount) || 1;
          const totalVal = defaultSeatPrice * seats;
          const { customer, statusInfo, revenueAmount, endDateStr, ...cleanAcc } = acc;
          await saveAccount({
            ...cleanAcc,
            revenue: totalVal,
            price: totalVal,
            updatedAt: new Date().toISOString()
          });
        }
      } finally {
        setIsSaving(false);
      }
    }
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (!editingAcc) return;
    setIsSaving(true);
    try {
      const seats = parseInt(editingAcc.seatsCount) || 1;
      await saveAccount({
        ...editingAcc,
        seatsCount: seats,
        revenue: parseFloat(editingAcc.revenue ?? editingAcc.price ?? 0),
        price: parseFloat(editingAcc.revenue ?? editingAcc.price ?? 0),
        durationDays: parseInt(editingAcc.durationDays || 365)
      });
      setEditingAcc(null);
    } catch (err) {
      alert('خطأ أثناء الحفظ: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAccount = async (acc) => {
    if (confirm(`حذف اشتراك "${acc.customer?.name}"؟`)) {
      await deleteAccount(acc.id);
    }
  };

  return (
    <>
      <ModalSheet
        isOpen={isOpen && !!livePlan}
        onClose={onClose}
        maxWidthClass="max-w-3xl"
        zIndexClass="z-[80]"
      >
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500 shrink-0" />

          {/* Header */}
          <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-xl bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  const initPreset = parseFloat(livePlan.priceYearly || 0) > 0 ? 'yearly' : 'monthly';
                  const defaultDays = initPreset === 'yearly' ? 365 : 30;
                  const unitPrice = getPlanSeatPrice(livePlan, initPreset);
                  setEditingAcc({
                    customerId: customers[0]?.id || '',
                    servicePlanId: livePlan.id,
                    startDate: new Date().toISOString().split('T')[0],
                    durationPreset: initPreset,
                    durationDays: defaultDays,
                    seatsCount: 1,
                    revenue: unitPrice,
                    price: unitPrice,
                    isPaid: true,
                    notes: ''
                  });
                }}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>مشترك</span>
              </button>

              {(livePlan.email || livePlan.password) && (
                <button
                  type="button"
                  onClick={() => handleCopyCredentials()}
                  title="نسخ بيانات الدخول لهذا الأكونت"
                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5 text-indigo-400" />
                  <span className="hidden sm:inline">نسخ الدخول</span>
                </button>
              )}
            </div>

            <div className="text-right min-w-0">
              <div className="flex items-center justify-end gap-2">
                <InfoTip
                  position="bottom"
                  text="يمكنك الضغط على شارة «مسدد / غير مسدد» أمام أي مشترك لتعديل حالة التحصيل، أو تجديد عقده مباشرة."
                />
                <h2
                  dir={isLatinStart(livePlan.name) ? 'ltr' : 'rtl'}
                  className="text-sm sm:text-base font-black text-white truncate"
                >
                  {livePlan.name}
                </h2>
                <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold border whitespace-nowrap font-sans tabular-nums ${
                  isOverbooked
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                }`}>
                  {activeSeats} / {maxCapacity}
                </span>
              </div>
              <div className="flex items-center justify-end gap-2 text-[11px] text-slate-400 font-mono mt-0.5">
                <span className="truncate text-indigo-300" dir="ltr">{livePlan.email || 'بدون إيميل مرجعي'}</span>
                {earliestSubscriberDate && (
                  <span className="text-[10px] text-slate-400 font-sans whitespace-nowrap">
                    · البداية: <b className="text-emerald-400">{earliestSubscriberDate}</b>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Sibling Accounts Quick-Switch Bar */}
          {siblingPlans.length > 1 && (
            <div className="px-4 py-2 bg-slate-900/70 border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="text-[10px] text-slate-400 font-bold shrink-0 ml-1">الأكونتات:</span>
              {siblingPlans.map(({ plan: sp, usedSeats, maxCap, earliestDate }) => {
                const isCurrent = sp.id === livePlan.id;
                const over = usedSeats > maxCap;
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setCurrentPlanId(sp.id)}
                    title={`${sp.email || ''}${earliestDate ? ` · البداية: ${earliestDate}` : ' · فارغ'}`}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1.5 shrink-0 transition-all cursor-pointer border ${
                      isCurrent
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                        : 'bg-slate-950/90 text-slate-300 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <span dir={isLatinStart(sp.name) ? 'ltr' : 'rtl'}>{sp.name}</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-bold font-sans tabular-nums ${
                      over
                        ? 'bg-amber-500/30 text-amber-200'
                        : usedSeats >= maxCap
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}>
                      {usedSeats}/{maxCap}
                    </span>
                  </button>
                );
              })}
              <span className="w-4 shrink-0" aria-hidden="true" />
            </div>
          )}

          {/* Diagnostic Strip */}
          <div className="px-4 py-2.5 bg-slate-950/60 border-b border-slate-800/80 space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800/90">
                <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5">
                  <span>المحصّل الفعلي</span>
                  {unpaidAccounts.length > 0 && (
                    <span className="text-rose-400 font-bold">{unpaidAccounts.length} غير مسدد</span>
                  )}
                </div>
                <div className="font-sans font-black text-emerald-400 text-sm whitespace-nowrap tabular-nums">
                  {collectedTotal.toLocaleString()} <span className="text-[10px] font-cairo text-slate-400">ج.م</span>
                </div>
                {unpaidTotal > 0 && (
                  <div className="text-[10px] text-rose-400 font-sans font-bold whitespace-nowrap tabular-nums">
                    متأخرات: {unpaidTotal.toLocaleString()} ج.م
                  </div>
                )}
              </div>

              <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800/90">
                <div className="text-[10px] text-slate-400 mb-0.5">المدفوع للمنصة</div>
                <div className="font-sans font-black text-amber-300 text-sm whitespace-nowrap tabular-nums">
                  {paidToProvider.toLocaleString()} <span className="text-[10px] font-cairo text-slate-400">ج.م</span>
                </div>
                <div className="text-[10px] text-slate-400 font-sans tabular-nums">
                  {attachedAccounts.length === 0
                    ? 'لم يبدأ الصرف'
                    : `${costDetails?.cyclesElapsed || 0} ${cycleShort} × ${(costDetails?.costPerCycle || 0).toLocaleString()}`}
                </div>
              </div>

              <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800/90">
                <div className="text-[10px] text-slate-400 mb-0.5">صافي الربح</div>
                <div className={`font-sans font-black text-sm whitespace-nowrap tabular-nums ${netCashNow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {netCashNow >= 0 ? `+${netCashNow.toLocaleString()}` : netCashNow.toLocaleString()} <span className="text-[10px] font-cairo text-slate-400">ج.م</span>
                </div>
                {costDetails?.cycleType === 'monthly' && (coverage?.dynamicCommitmentCost || 0) > paidToProvider && (
                  <div className="text-[10px] text-indigo-300 font-sans tabular-nums whitespace-nowrap">
                    نهاية العقود: {(collectedTotal - coverage.dynamicCommitmentCost) >= 0 ? '+' : ''}{(collectedTotal - coverage.dynamicCommitmentCost).toLocaleString()}
                  </div>
                )}
              </div>

              <div className={`p-2 rounded-xl border ${
                isOverbooked ? 'bg-amber-500/10 border-amber-500/30' : 'bg-slate-900/80 border-slate-800/90'
              }`}>
                <div className="text-[10px] text-slate-400 mb-0.5">السعة</div>
                <div className={`font-bold text-sm font-sans tabular-nums ${isOverbooked ? 'text-amber-300' : 'text-white'}`}>
                  {activeSeats} / {maxCapacity}
                </div>
                <div className="text-[10px] text-slate-400">
                  {isOverbooked
                    ? `السعة المسجلة ${maxCapacity}`
                    : `${Math.max(0, maxCapacity - activeSeats)} شاغر`}
                </div>
              </div>
            </div>

            {isOverbooked && (
              <div className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    يوجد <b>{activeSeats} مقاعد نشطة</b> بينما سعة الأكونت مضبوطة على <b>{maxCapacity}</b>.
                  </span>
                </div>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleQuickUpdateCapacity(activeSeats)}
                  className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer shrink-0 transition-colors"
                >
                  ضبط السعة إلى {activeSeats}
                </button>
              </div>
            )}
          </div>

          {/* Filter, Sort & Search Toolbar */}
          <div className="px-4 py-2.5 border-b border-slate-800/60 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <div className="flex items-center p-0.5 bg-slate-900 rounded-xl border border-slate-800 text-[11px] font-bold">
                <button
                  onClick={() => setFilter('all')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    filter === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {totalSeats !== attachedAccounts.length
                    ? `الكل: ${totalSeats} مقاعد (${attachedAccounts.length})`
                    : `الكل (${totalSeats})`}
                </button>
                <button
                  onClick={() => setFilter('active')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                    filter === 'active' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  نشط ({activeSeats})
                </button>
                {unpaidSeats > 0 && (
                  <button
                    onClick={() => setFilter('unpaid')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      filter === 'unpaid' ? 'bg-amber-600 text-white' : 'text-amber-300 hover:text-white'
                    }`}
                  >
                    غير مسدد ({unpaidSeats})
                  </button>
                )}
                {expiredSeats > 0 && (
                  <button
                    onClick={() => setFilter('expired')}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                      filter === 'expired' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    منتهي ({expiredSeats})
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSortOrder((prev) => (prev === 'oldest' ? 'newest' : 'oldest'))}
                className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-[11px] font-bold text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <ArrowUpDown className="w-3 h-3 text-indigo-400" />
                <span>{sortOrder === 'oldest' ? 'الأقدم' : 'الأحدث'}</span>
              </button>
            </div>

            <div className="relative flex-1 sm:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2" />
              <input
                type="text"
                placeholder="بحث..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full sm:w-44 bg-slate-900 border border-slate-800 rounded-xl pr-8 pl-3 py-1 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Subscribers List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {zeroRevenueAccounts.length > 0 && defaultSeatPrice > 0 && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between gap-2 text-xs">
                <span className="text-amber-300 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{zeroRevenueAccounts.length} مشترك بقيمة 0 ج.م</span>
                </span>
                <button
                  type="button"
                  onClick={handleFixZeroRevenue}
                  disabled={isSaving}
                  className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 rounded-lg text-[11px] font-bold cursor-pointer"
                >
                  تطبيق {defaultSeatPrice.toLocaleString()} ج.م
                </button>
              </div>
            )}

            {filtered.length === 0 ? (
              <div className="text-center py-10 text-slate-500 text-xs font-bold">
                لا يوجد مشتركون مطابقون
              </div>
            ) : (
              filtered.map((acc, idx) => {
                const isExpired = acc.statusInfo.status === 'expired';
                const seats = Math.max(1, parseInt(acc.seatsCount) || 1);
                const isOldest = sortOrder === 'oldest' && idx === 0 && acc.startDate === earliestSubscriberDate;
                const isSplitting = splittingAccId === acc.id;

                const chosenTemplate = !acc.isPaid
                  ? whatsappTemplates?.payment
                  : (acc.statusInfo.daysLeft <= 15 ? whatsappTemplates?.reminder : whatsappTemplates?.welcome);

                const waLink = buildWhatsAppLink({
                  phone: acc.customer?.phone,
                  template: chosenTemplate,
                  customerName: acc.customer?.name,
                  platformName: currentPlatform.name || livePlan.name,
                  endDate: acc.endDateStr,
                  amount: acc.revenueAmount
                });

                return (
                  <div
                    key={acc.id}
                    className={`p-3 rounded-2xl border transition-all space-y-2.5 ${
                      !acc.isPaid
                        ? 'bg-rose-950/15 border-rose-500/30'
                        : 'bg-slate-900/60 border-slate-800/90 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          onClick={() => {
                            const targetCust = customers.find((c) => c.id === acc.customerId) || (acc.customer?.name ? acc.customer : null);
                            if (onViewCustomer && targetCust) {
                              onClose();
                              onViewCustomer(targetCust);
                            }
                          }}
                          className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-xs shrink-0 cursor-pointer hover:bg-indigo-500/25"
                        >
                          {acc.customer?.name ? acc.customer.name.slice(0, 1) : 'م'}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-xs sm:text-sm font-black text-white truncate">
                              {acc.customer?.name || 'مشترك'}
                            </h4>
                            <span className={`text-[10px] px-2 py-0.2 rounded-full font-black font-sans border ${
                              seats > 1
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                : 'bg-slate-800/90 text-slate-300 border-slate-700'
                            }`}>
                              {seats === 1 ? '1 مقعد' : `${seats} مقاعد`}
                            </span>

                            <button
                              type="button"
                              onClick={() => handleTogglePaid(acc)}
                              title="تبديل حالة السداد"
                              className={`text-[10px] px-2 py-0.2 rounded-full font-bold border cursor-pointer transition-colors ${
                                acc.isPaid
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                                  : 'bg-rose-500/20 text-rose-300 border-rose-500/40 hover:bg-rose-500/30'
                              }`}
                            >
                              {acc.isPaid ? 'مسدد' : 'غير مسدد'}
                            </button>

                            {isOldest && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 font-bold">
                                أقدم تاريخ
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-1 font-sans tabular-nums flex-wrap">
                            <span className="flex items-center gap-1 text-slate-200 font-bold whitespace-nowrap">
                              <Calendar className="w-3 h-3 text-indigo-400" />
                              <span>{acc.startDate || '—'}</span>
                              {acc.endDateStr && <span className="text-slate-500 font-normal">← {acc.endDateStr}</span>}
                            </span>
                            <span>·</span>
                            <span className={`font-bold whitespace-nowrap ${acc.isPaid ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {acc.revenueAmount.toLocaleString()} ج.م
                            </span>
                            <span className={isExpired ? 'text-rose-400 font-bold' : 'text-slate-400'}>
                              ({isExpired ? 'منتهي' : `متبقي ${formatArabicDays(acc.statusInfo.daysLeft)}`})
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Transfer, Renew, Credentials, WhatsApp, Edit, Delete */}
                      <div className="flex items-center gap-1 self-end sm:self-center flex-wrap">
                        {targetAccounts.length > 0 && (
                          seats === 1 ? (
                            <select
                              disabled={isSaving}
                              value=""
                              onChange={(e) => {
                                if (e.target.value) executeTransfer(acc, e.target.value, 1);
                              }}
                              className="bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/35 rounded-xl pr-2.5 pl-6 py-1 text-[11px] font-bold text-indigo-200 focus:outline-none cursor-pointer"
                            >
                              <option value="" className="bg-slate-900 text-slate-300">⇄ نقل...</option>
                              {targetAccounts.map((t) => (
                                <option key={t.plan.id} value={t.plan.id} className="bg-slate-900 text-white">
                                  {t.plan.name} ({t.usedSeats}/{t.maxCap})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (isSplitting) {
                                  setSplittingAccId(null);
                                } else {
                                  setSplittingAccId(acc.id);
                                  setSplitTargetPlanId(targetAccounts[0]?.plan?.id || '');
                                  setSplitSeatsCount(1);
                                }
                              }}
                              className="px-2.5 py-1 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/35 text-amber-200 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                              <span>توزيع ({seats})</span>
                            </button>
                          )
                        )}

                        <button
                          type="button"
                          onClick={() => setRenewingAcc(acc)}
                          className="p-1.5 rounded-lg text-indigo-400 hover:text-white hover:bg-indigo-600/25 transition-colors cursor-pointer"
                          title="تجديد العقد"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>

                        {(livePlan.email || livePlan.password) && (
                          <button
                            type="button"
                            onClick={() => handleCopyCredentials(acc.endDateStr)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-300 hover:bg-slate-800 transition-colors cursor-pointer"
                            title="نسخ بيانات الدخول للمشترك"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {waLink && (
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/15 transition-colors"
                            title="رسالة واتساب"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                        )}

                        <button
                          onClick={() => {
                            const days = parseInt(acc.durationDays || 30);
                            const matchedPreset = (days === 365 || days === 360) ? 'yearly' : days === 180 ? 'semiAnnual' : days === 90 ? 'quarterly' : days === 30 ? 'monthly' : 'custom';
                            setEditingAcc({
                              ...acc,
                              seatsCount: seats,
                              durationPreset: matchedPreset,
                              revenue: acc.revenueAmount,
                              price: acc.revenueAmount
                            });
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                          title="تعديل"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleDeleteAccount(acc)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Seat Distributor */}
                    {isSplitting && (
                      <div className="pt-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] text-slate-300 font-bold">نقل:</span>
                          {Array.from({ length: seats }, (_, i) => i + 1).map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setSplitSeatsCount(n)}
                              className={`px-2 py-0.5 rounded-lg font-sans font-bold text-[11px] cursor-pointer ${
                                splitSeatsCount === n ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {n === seats ? `الكل (${n})` : `${n} مقعد`}
                            </button>
                          ))}

                          <span className="text-[11px] text-slate-400 mx-1">إلى:</span>
                          <select
                            value={splitTargetPlanId}
                            onChange={(e) => setSplitTargetPlanId(e.target.value)}
                            className="bg-slate-950 border border-slate-700 rounded-xl pr-2.5 pl-7 py-1 text-[11px] text-white focus:outline-none"
                          >
                            {targetAccounts.map((t) => (
                              <option key={t.plan.id} value={t.plan.id}>
                                {t.plan.name} ({t.usedSeats}/{t.maxCap})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isSaving || !splitTargetPlanId}
                            onClick={() => executeTransfer(acc, splitTargetPlanId, splitSeatsCount)}
                            className="px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black cursor-pointer"
                          >
                            تأكيد النقل
                          </button>
                          <button
                            type="button"
                            onClick={() => setSplittingAccId(null)}
                            className="px-2 py-1 rounded-xl bg-slate-800 text-slate-400 text-[11px] cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </ModalSheet>

      {/* Edit / Add Member Nested Sheet */}
      <ModalSheet
        isOpen={!!editingAcc}
        onClose={() => setEditingAcc(null)}
        maxWidthClass="max-w-md"
        zIndexClass="z-[90]"
      >
        {editingAcc && (
          <div className="p-5 space-y-3.5 overflow-y-auto">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <h3 className="text-sm font-black text-white">
                {editingAcc.id ? 'تعديل اشتراك' : 'إضافة مشترك'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingAcc(null)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">العميل *</label>
                <SearchableSelect
                  options={customerOptions}
                  value={editingAcc.customerId}
                  onChange={(val) => setEditingAcc({ ...editingAcc, customerId: val })}
                  placeholder="اختر العميل..."
                  searchPlaceholder="الاسم أو الهاتف..."
                  emptyMessage="غير موجود"
                  required
                />
              </div>

              <div className="p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-indigo-400" />
                  <span>المقاعد</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(1, (parseInt(editingAcc.seatsCount) || 1) - 1);
                      const unitPrice = getPlanSeatPrice(livePlan, editingAcc.durationPreset || 'yearly');
                      setEditingAcc((prev) => ({
                        ...prev,
                        seatsCount: next,
                        revenue: unitPrice ? unitPrice * next : prev.revenue,
                        price: unitPrice ? unitPrice * next : prev.price
                      }));
                    }}
                    className="w-7 h-7 rounded-lg bg-slate-800 text-white font-bold cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={editingAcc.seatsCount || 1}
                    onChange={(e) => {
                      const next = Math.max(1, parseInt(e.target.value) || 1);
                      const unitPrice = getPlanSeatPrice(livePlan, editingAcc.durationPreset || 'yearly');
                      setEditingAcc((prev) => ({
                        ...prev,
                        seatsCount: next,
                        revenue: unitPrice ? unitPrice * next : prev.revenue,
                        price: unitPrice ? unitPrice * next : prev.price
                      }));
                    }}
                    className="w-12 bg-slate-950 border border-slate-700 rounded-lg py-1 text-center text-xs font-bold text-white font-sans"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = (parseInt(editingAcc.seatsCount) || 1) + 1;
                      const unitPrice = getPlanSeatPrice(livePlan, editingAcc.durationPreset || 'yearly');
                      setEditingAcc((prev) => ({
                        ...prev,
                        seatsCount: next,
                        revenue: unitPrice ? unitPrice * next : prev.revenue,
                        price: unitPrice ? unitPrice * next : prev.price
                      }));
                    }}
                    className="w-7 h-7 rounded-lg bg-slate-800 text-white font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-900 rounded-xl border border-slate-800">
                {DURATION_PRESETS.filter((p) => p.id !== 'custom').map((preset) => {
                  const isSelected = editingAcc.durationPreset === preset.id || (!editingAcc.durationPreset && parseInt(editingAcc.durationDays) === preset.days);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        const seats = parseInt(editingAcc.seatsCount) || 1;
                        const unitPrice = getPlanSeatPrice(livePlan, preset.id);
                        setEditingAcc((prev) => ({
                          ...prev,
                          durationPreset: preset.id,
                          durationDays: preset.days,
                          revenue: unitPrice ? unitPrice * seats : prev.revenue,
                          price: unitPrice ? unitPrice * seats : prev.price
                        }));
                      }}
                      className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        isSelected ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">تاريخ البدء</label>
                  <input
                    type="date"
                    value={editingAcc.startDate || ''}
                    onChange={(e) => setEditingAcc({ ...editingAcc, startDate: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-sans"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">الأيام</label>
                  <input
                    type="number"
                    value={editingAcc.durationDays || 365}
                    onChange={(e) => setEditingAcc({ ...editingAcc, durationDays: parseInt(e.target.value) || 0, durationPreset: 'custom' })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-sans"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 items-center">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">المبلغ (ج.م)</label>
                  <input
                    type="number"
                    step="any"
                    value={editingAcc.revenue ?? editingAcc.price ?? ''}
                    onChange={(e) => setEditingAcc({
                      ...editingAcc,
                      revenue: parseFloat(e.target.value || 0),
                      price: parseFloat(e.target.value || 0)
                    })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-sans font-bold"
                  />
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-300 pt-4">
                  <input
                    type="checkbox"
                    checked={editingAcc.isPaid !== false}
                    onChange={(e) => setEditingAcc({ ...editingAcc, isPaid: e.target.checked })}
                    className="rounded bg-slate-900 border-slate-700 text-indigo-600"
                  />
                  <span>مسدد</span>
                </label>
              </div>

              <div className="pt-2.5 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAcc(null)}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[40px] px-5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? '...' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        )}
      </ModalSheet>

      {/* Unified Contract Renewal Sheet */}
      <RenewContractModal
        isOpen={!!renewingAcc}
        onClose={() => setRenewingAcc(null)}
        account={renewingAcc}
        zIndexClass="z-[95]"
      />
    </>
  );
};
