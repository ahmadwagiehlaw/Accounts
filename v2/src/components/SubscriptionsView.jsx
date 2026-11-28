import React, { useState, useMemo, useEffect, useCallback, memo } from 'react';
import {
  Search,
  Trash2,
  Edit3,
  Calendar,
  Layers,
  MessageCircle,
  X,
  AlertTriangle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Plus,
  KeyRound,
  Download,
  Copy
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { SearchableSelect } from './SearchableSelect';
import { ModalSheet } from './ModalSheet';
import { PlatformIcon } from './PlatformIcon';
import { RenewContractModal } from './RenewContractModal';
import { DURATION_PRESETS, getPlanSeatPrice, getPlanPriceLabel, resolvePlatformInfo } from '../services/financials';
import {
  formatArabicDays,
  isLatinStart,
  computeAccountEndDate,
  formatCredentialsSummary,
  formatPaymentReceipt,
  buildWhatsAppLink,
  exportExcelCSV
} from '../utils/uiFormatters';

const ContractCard = memo(function ContractCard({
  acc,
  cust,
  plan,
  platInfo,
  st,
  whatsappTemplates,
  onViewCustomer,
  onViewPlan,
  onQuickRenew,
  onCopyCredentials,
  onEdit,
  onDelete
}) {
  const isExpired = st.status === 'expired';
  const isWarning = st.status === 'warning';
  const seats = parseInt(acc.seatsCount) || 1;
  const amount = parseFloat(acc.price ?? acc.revenue ?? 0);
  const totalDur = Math.max(1, parseInt(acc.durationDays || 30));
  const remainPct = isExpired ? 0 : Math.min(100, Math.max(4, Math.round(((st.daysLeft || 0) / totalDur) * 100)));
  const endDate = computeAccountEndDate(acc.startDate, totalDur);

  const isPartial =
    acc.isPaid !== false &&
    acc.paidAmount !== undefined &&
    acc.paidAmount !== '' &&
    Number(acc.paidAmount) > 0 &&
    Number(acc.paidAmount) < amount;

  const chosenTemplate = acc.isPaid === false
    ? whatsappTemplates?.payment
    : (st.daysLeft <= 15 ? whatsappTemplates?.reminder : whatsappTemplates?.welcome);

  const waLink = buildWhatsAppLink({
    phone: cust?.phone,
    template: chosenTemplate,
    customerName: cust?.name || acc.customerName,
    platformName: platInfo.name || plan?.name,
    endDate,
    amount
  });

  return (
    <div className="glass-panel p-5 rounded-2xl flex flex-col justify-between hover:border-slate-700 transition-colors space-y-3.5">
      <div className="space-y-3">
        {/* Customer & Status */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <PlatformIcon name={platInfo.name} color={platInfo.color} size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3
                  onClick={() => cust && onViewCustomer?.(cust)}
                  className={`font-black text-white text-sm sm:text-base leading-snug truncate ${
                    cust && onViewCustomer ? 'cursor-pointer hover:text-indigo-300 transition-colors' : ''
                  }`}
                >
                  {cust?.name || acc.customerName || 'مشترك'}
                </h3>
                {seats > 1 && (
                  <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25 font-sans tabular-nums">
                    {seats} مقاعد
                  </span>
                )}
              </div>
              <span
                dir={isLatinStart(plan?.name || '') ? 'ltr' : 'rtl'}
                onClick={() => plan && onViewPlan?.(plan)}
                className={`text-xs font-bold text-indigo-400 truncate block mt-0.5 ${
                  isLatinStart(plan?.name || '') ? 'text-right' : ''
                } ${plan && onViewPlan ? 'cursor-pointer hover:text-indigo-300 hover:underline' : ''}`}
              >
                {plan?.name || 'خطة غير محددة'}
              </span>
            </div>
          </div>

          <span className={`text-xs px-2.5 py-1 rounded-full font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
            isExpired
              ? 'bg-rose-500/12 text-rose-300 border border-rose-500/25'
              : isWarning
              ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
              : 'bg-emerald-500/12 text-emerald-300 border border-emerald-500/25'
          }`}>
            <span className={`w-2 h-2 rounded-full ${isExpired ? 'bg-rose-400' : isWarning ? 'bg-amber-400' : 'bg-emerald-400'}`} />
            <span>{isExpired ? 'منتهي' : formatArabicDays(st.daysLeft)}</span>
          </span>
        </div>

        {/* Duration Progress Bar */}
        <div className="space-y-1.5">
          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                isExpired ? 'bg-rose-500' : isWarning ? 'bg-amber-400' : 'bg-emerald-500'
              }`}
              style={{ width: `${remainPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400 font-sans tabular-nums">
            <span className="flex items-center gap-1.5 whitespace-nowrap">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>{acc.startDate || '—'} ← {endDate}</span>
            </span>
            <span className="font-cairo whitespace-nowrap">{formatArabicDays(totalDur)}</span>
          </div>
        </div>
      </div>

      {/* Price, Payment Badge & Actions */}
      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-sans tabular-nums flex-wrap">
          <span className="text-base sm:text-lg font-black text-white whitespace-nowrap">
            {amount.toLocaleString()} <span className="text-xs font-cairo text-slate-400">ج.م</span>
          </span>
          {acc.isPaid === false ? (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 font-cairo font-bold whitespace-nowrap">
              غير مسدد
            </span>
          ) : isPartial ? (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-cairo font-bold whitespace-nowrap">
              محصّل {Number(acc.paidAmount).toLocaleString()}
            </span>
          ) : (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-cairo font-bold whitespace-nowrap">
              مسدد
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onQuickRenew(acc);
            }}
            className="touch-target p-2 rounded-xl text-indigo-400 hover:text-white hover:bg-indigo-600/20 flex items-center justify-center transition-colors cursor-pointer"
            title="تجديد العقد"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {(plan?.email || plan?.password) && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onCopyCredentials(plan, platInfo, endDate);
              }}
              className="touch-target p-2 rounded-xl text-slate-300 hover:text-indigo-300 hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
              title="نسخ بيانات الدخول"
            >
              <KeyRound className="w-4 h-4" />
            </button>
          )}

          {waLink && (
            <a
              href={waLink}
              target="_blank"
              rel="noreferrer"
              className="touch-target p-2 rounded-xl text-emerald-400 hover:bg-emerald-500/15 flex items-center justify-center transition-colors"
              title="مراسلة واتساب"
            >
              <MessageCircle className="w-4 h-4" />
            </a>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onEdit(acc);
            }}
            className="touch-target p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title="تعديل العقد"
          >
            <Edit3 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDelete(acc);
            }}
            className="touch-target p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 flex items-center justify-center transition-colors cursor-pointer"
            title="حذف العقد"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
});

export const SubscriptionsView = ({
  pendingAdd = false,
  onAddHandled,
  initialSearch = '',
  onViewCustomer,
  onViewPlan,
  onOpenQuickCreate
}) => {
  const {
    accounts = [],
    plans = [],
    customers = [],
    platforms = [],
    whatsappTemplates,
    saveAccount,
    deleteAccount,
    getAccountStatus,
    showToast
  } = useData();

  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState('all'); // all, active, expired, unpaid
  const [platformFilter, setPlatformFilter] = useState('all');
  const [expiryFilter, setExpiryFilter] = useState('all'); // all, 15d, 30d
  const [sortBy, setSortBy] = useState('expiry'); // expiry, newest, amount
  const [editingAcc, setEditingAcc] = useState(null);
  const [renewingAcc, setRenewingAcc] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 24;

  useEffect(() => {
    if (initialSearch) setSearchQuery(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, platformFilter, expiryFilter, sortBy]);

  const customerById = useMemo(() => {
    const m = new Map();
    customers.forEach((c) => { if (c?.id) m.set(c.id, c); });
    return m;
  }, [customers]);

  const planById = useMemo(() => {
    const m = new Map();
    plans.forEach((p) => { if (p?.id) m.set(p.id, p); });
    return m;
  }, [plans]);

  const distinctPlatformNames = useMemo(() => {
    const set = new Set();
    plans.forEach((p) => {
      const name = resolvePlatformInfo(p, platforms).name;
      if (name) set.add(name);
    });
    return Array.from(set);
  }, [plans, platforms]);

  const customerOptions = useMemo(() => {
    return customers.map((c) => ({
      value: c.id,
      label: c.name || 'عميل بدون اسم',
      sublabel: [c.phone, c.workplace || c.job].filter(Boolean).join(' • '),
      phone: c.phone || '',
      extra: [c.job, c.workplace, c.email].filter(Boolean).join(' ')
    }));
  }, [customers]);

  const planOptions = useMemo(() => {
    return plans
      .filter((p) => !p.isArchived && p.status !== 'archived')
      .map((p) => {
        const plat = resolvePlatformInfo(p, platforms);
        const usedSeats = accounts
          .filter((a) => a.servicePlanId === p.id && getAccountStatus(a).status !== 'expired')
          .reduce((s, a) => s + (parseInt(a.seatsCount) || 1), 0);
        const maxSeats = parseInt(p.maxMembers || 5);
        return {
          value: p.id,
          label: p.name || 'خطة بدون اسم',
          sublabel: [
            plat?.name,
            p.email || null,
            `${usedSeats}/${maxSeats} مقاعد`,
            getPlanPriceLabel(p)
          ].filter(Boolean).join(' • '),
          extra: [plat?.name, p.email].filter(Boolean).join(' ')
        };
      });
  }, [plans, platforms, accounts, getAccountStatus]);

  const seatStats = useMemo(() => {
    let allSeats = 0;
    let activeSeats = 0;
    let expiredSeats = 0;
    let unpaidSeats = 0;
    let unpaidAmount = 0;

    accounts.forEach((a) => {
      const s = parseInt(a.seatsCount) || 1;
      const amt = parseFloat(a.price ?? a.revenue ?? 0);
      allSeats += s;
      if (getAccountStatus(a).status === 'expired') {
        expiredSeats += s;
      } else {
        activeSeats += s;
      }
      if (a.isPaid === false) {
        unpaidSeats += s;
        unpaidAmount += amt;
      }
    });
    return { allSeats, activeSeats, expiredSeats, unpaidSeats, unpaidAmount };
  }, [accounts, getAccountStatus]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = accounts.filter((acc) => {
      const cust = customerById.get(acc.customerId);
      const plan = planById.get(acc.servicePlanId);
      const platName = resolvePlatformInfo(plan, platforms).name;
      const st = getAccountStatus(acc);

      if (q) {
        const matchesSearch =
          cust?.name?.toLowerCase().includes(q) ||
          cust?.phone?.includes(q) ||
          plan?.name?.toLowerCase().includes(q) ||
          platName?.toLowerCase().includes(q) ||
          acc.customerName?.toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }

      if (platformFilter !== 'all' && platName !== platformFilter) return false;

      if (expiryFilter === '15d') {
        if (st.status === 'expired' || st.daysLeft > 15) return false;
      } else if (expiryFilter === '30d') {
        if (st.status === 'expired' || st.daysLeft > 30) return false;
      }

      if (statusFilter === 'active') return st.status !== 'expired';
      if (statusFilter === 'expired') return st.status === 'expired';
      if (statusFilter === 'unpaid') return acc.isPaid === false;
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'amount') {
        return (parseFloat(b.price ?? b.revenue ?? 0)) - (parseFloat(a.price ?? a.revenue ?? 0));
      }
      if (sortBy === 'newest') {
        return (b.startDate || '').localeCompare(a.startDate || '');
      }
      // Default: Nearest expiry first (active expiring soonest on top, then expired)
      const stA = getAccountStatus(a);
      const stB = getAccountStatus(b);
      const expA = stA.status === 'expired' ? 999999 : (stA.daysLeft ?? 9999);
      const expB = stB.status === 'expired' ? 999999 : (stB.daysLeft ?? 9999);
      return expA - expB;
    });
  }, [accounts, customerById, planById, platforms, getAccountStatus, searchQuery, statusFilter, platformFilter, expiryFilter, sortBy]);

  const totalPages = Math.ceil(filteredAccounts.length / pageSize) || 1;
  const paginatedAccounts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAccounts.slice(start, start + pageSize);
  }, [filteredAccounts, currentPage]);

  const handleExportFilteredCSV = () => {
    const headers = [
      'العميل',
      'الهاتف',
      'المنصة',
      'الأكونت',
      'إيميل الأكونت',
      'المقاعد',
      'تاريخ البدء',
      'تاريخ الانتهاء',
      'المبلغ (ج.م)',
      'المحصّل فعلياً',
      'تاريخ التحصيل',
      'الحالة'
    ];
    const rows = filteredAccounts.map((acc) => {
      const cust = customerById.get(acc.customerId);
      const plan = planById.get(acc.servicePlanId);
      const plat = resolvePlatformInfo(plan, platforms);
      const st = getAccountStatus(acc);
      const amt = parseFloat(acc.price ?? acc.revenue ?? 0);
      const paidVal = acc.isPaid === false ? 0 : (acc.paidAmount !== undefined && acc.paidAmount !== '' ? Number(acc.paidAmount) : amt);
      return [
        cust?.name || acc.customerName || 'مشترك',
        cust?.phone || '',
        plat.name,
        plan?.name || '',
        plan?.email || '',
        parseInt(acc.seatsCount) || 1,
        acc.startDate || '',
        computeAccountEndDate(acc.startDate, acc.durationDays || 30),
        amt,
        paidVal,
        acc.paidAt || '',
        st.status === 'expired' ? 'منتهي' : (acc.isPaid === false ? 'غير مسدد' : 'نشط')
      ];
    });
    exportExcelCSV(`عقود_المشتركين_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
    showToast?.('تم تصدير ملف CSV ✓');
  };

  const handleOpenEdit = useCallback((acc) => {
    const days = parseInt(acc.durationDays || 30);
    const matchedPreset =
      days === 365 || days === 360 ? 'yearly'
        : days === 180 ? 'semiAnnual'
        : days === 90 ? 'quarterly'
        : days === 30 ? 'monthly'
        : 'custom';
    const val = parseFloat(acc.price ?? acc.revenue ?? 0);
    const paymentState = acc.isPaid === false
      ? 'unpaid'
      : (acc.paidAmount !== undefined && acc.paidAmount !== '' && Number(acc.paidAmount) < val ? 'partial' : 'paid');

    setEditingAcc({
      ...acc,
      seatsCount: Math.max(1, parseInt(acc.seatsCount) || 1),
      durationDays: days,
      durationPreset: matchedPreset,
      price: val,
      revenue: val,
      isPaid: acc.isPaid !== false,
      paymentState,
      paidAmount: acc.paidAmount !== undefined && acc.paidAmount !== '' ? acc.paidAmount : val,
      paidAt: acc.paidAt || acc.startDate || new Date().toISOString().split('T')[0]
    });
  }, []);

  const handleQuickRenew = useCallback((acc) => {
    setRenewingAcc(acc);
  }, []);

  const handleCopyCredentials = useCallback((plan, platInfo, endDate) => {
    const text = formatCredentialsSummary({
      platformName: platInfo?.name,
      planName: plan?.name,
      email: plan?.email,
      password: plan?.password,
      endDate
    });
    navigator.clipboard?.writeText(text);
    showToast?.('تم نسخ بيانات الدخول ✓');
  }, [showToast]);

  const handleDelete = useCallback(async (acc) => {
    if (confirm('حذف هذا العقد؟')) {
      await deleteAccount(acc.id);
    }
  }, [deleteAccount]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editingAcc) return;
    setIsSaving(true);
    try {
      const seats = parseInt(editingAcc.seatsCount) || 1;
      const val = parseFloat(editingAcc.price ?? editingAcc.revenue ?? 0);
      const isPaid = editingAcc.paymentState ? editingAcc.paymentState !== 'unpaid' : editingAcc.isPaid !== false;
      const paidAmt = editingAcc.paymentState === 'partial'
        ? parseFloat(editingAcc.paidAmount || 0)
        : (isPaid ? val : 0);

      const { paymentState, ...rest } = editingAcc;
      await saveAccount({
        ...rest,
        seatsCount: seats,
        price: val,
        revenue: val,
        isPaid,
        paidAmount: paidAmt,
        paidAt: isPaid ? (editingAcc.paidAt || null) : null,
        durationDays: parseInt(editingAcc.durationDays || 30)
      });
      setEditingAcc(null);
      showToast?.('تم حفظ العقد ✓');
    } catch (err) {
      alert('خطأ أثناء الحفظ: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyEditReceipt = () => {
    if (!editingAcc) return;
    const cust = customerById.get(editingAcc.customerId);
    const plan = planById.get(editingAcc.servicePlanId);
    const val = parseFloat(editingAcc.price ?? editingAcc.revenue ?? 0);
    const paidAmt = editingAcc.paymentState === 'unpaid'
      ? 0
      : (editingAcc.paymentState === 'partial' ? parseFloat(editingAcc.paidAmount || 0) : val);
    const endDate = computeAccountEndDate(editingAcc.startDate, editingAcc.durationDays || 30);

    const receipt = formatPaymentReceipt({
      customerName: cust?.name || editingAcc.customerName,
      serviceName: plan?.name || 'الاشتراك',
      totalAmount: val,
      paidAmount: paidAmt,
      startDate: editingAcc.startDate,
      endDate,
      paidAt: editingAcc.paidAt
    });
    navigator.clipboard?.writeText(receipt);
    showToast?.('تم نسخ الإيصال ✓');
  };

  useEffect(() => {
    if (pendingAdd) {
      onOpenQuickCreate?.('subscription');
      onAddHandled?.();
    }
  }, [pendingAdd, onOpenQuickCreate, onAddHandled]);

  return (
    <div className="space-y-4">
      {/* 1. Dense Linear-Style Operational Filter, Sort & Export Bar (No Duplicate Portfolio KPIs) */}
      <div className="glass-panel p-3.5 rounded-2xl space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Status Pills */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center p-1 bg-slate-900 rounded-xl border border-slate-800 text-xs sm:text-sm font-bold overflow-x-auto no-scrollbar">
              {[
                { id: 'all', label: `الكل (${seatStats.allSeats})` },
                { id: 'active', label: `نشط (${seatStats.activeSeats})`, dot: 'bg-emerald-400' },
                { id: 'expired', label: `منتهي (${seatStats.expiredSeats})`, dot: 'bg-rose-400' },
                { id: 'unpaid', label: `غير مسدد (${seatStats.unpaidSeats})`, dot: 'bg-amber-400' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    statusFilter === tab.id ? 'bg-indigo-600 text-white shadow-sm font-black' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.dot && <span className={`w-2 h-2 rounded-full ${tab.dot}`} />}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {seatStats.unpaidAmount > 0 && (
              <span className="text-xs px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-sans font-bold tabular-nums whitespace-nowrap">
                مستحق: {seatStats.unpaidAmount.toLocaleString()} ج.م
              </span>
            )}
          </div>

          {/* Search, CSV Export & New Contract */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:flex-none">
              <Search className="w-4 h-4 text-slate-500 absolute right-3 top-2.5" />
              <input
                type="text"
                placeholder="بحث بالعميل أو الخطة..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-56 bg-slate-900 border border-slate-800 rounded-xl pr-9 pl-3 py-1.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="button"
              onClick={handleExportFilteredCSV}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              title="تصدير العقود المعروضة بصيغة CSV متوافقة مع Excel"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">CSV</span>
            </button>

            {onOpenQuickCreate && (
              <button
                type="button"
                onClick={() => onOpenQuickCreate('subscription')}
                className="hidden sm:flex min-h-[36px] px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-black items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>عقد جديد</span>
              </button>
            )}
          </div>
        </div>

        {/* Advanced Secondary Filters: Platform, Expiry Window & Sort */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/70 text-xs">
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl pr-3 pl-7 py-1.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="all">كل المنصات</option>
            {distinctPlatformNames.map((pName) => (
              <option key={pName} value={pName}>{pName}</option>
            ))}
          </select>

          <select
            value={expiryFilter}
            onChange={(e) => setExpiryFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl pr-3 pl-7 py-1.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="all">كل تواريخ الانتهاء</option>
            <option value="15d">ينتهي خلال 15 يوماً</option>
            <option value="30d">ينتهي خلال 30 يوماً</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl pr-3 pl-7 py-1.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="expiry">ترتيب: الأقرب انتهاءً</option>
            <option value="newest">ترتيب: الأحدث بدءاً</option>
            <option value="amount">ترتيب: الأعلى مبلغاً</option>
          </select>

          <span className="text-slate-400 font-sans tabular-nums mr-auto">
            {filteredAccounts.length} عقد مطابق
          </span>
        </div>
      </div>

      {/* 2. Memoized Contracts Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredAccounts.length === 0 ? (
          <div className="col-span-full glass-panel p-12 text-center text-slate-400 text-sm font-bold">
            لا توجد عقود مطابقة للفلاتر المحددة
          </div>
        ) : (
          paginatedAccounts.map((acc) => {
            const plan = planById.get(acc.servicePlanId);
            const platInfo = resolvePlatformInfo(plan, platforms);
            return (
              <ContractCard
                key={acc.id}
                acc={acc}
                cust={customerById.get(acc.customerId)}
                plan={plan}
                platInfo={platInfo}
                st={getAccountStatus(acc)}
                whatsappTemplates={whatsappTemplates}
                onViewCustomer={onViewCustomer}
                onViewPlan={onViewPlan}
                onQuickRenew={handleQuickRenew}
                onCopyCredentials={handleCopyCredentials}
                onEdit={handleOpenEdit}
                onDelete={handleDelete}
              />
            );
          })
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t border-slate-800/80 text-xs sm:text-sm font-bold text-slate-400 tabular-nums">
          <div>
            عرض {((currentPage - 1) * pageSize) + 1} - {Math.min(currentPage * pageSize, filteredAccounts.length)} من {filteredAccounts.length}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
              <span className="hidden sm:inline">السابق</span>
            </button>

            <span className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-white font-sans">
              {currentPage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <span className="hidden sm:inline">التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Isolated Contract Edit Modal with Collection Flexibility & Receipt */}
      <ModalSheet
        isOpen={!!editingAcc}
        onClose={() => setEditingAcc(null)}
        maxWidthClass="max-w-md"
        zIndexClass="z-[85]"
      >
        {editingAcc && (
          <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-black text-white">
                {editingAcc.id ? 'تعديل العقد' : 'عقد جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingAcc(null)}
                className="w-9 h-9 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">العميل *</label>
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

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">الأكونت *</label>
                <SearchableSelect
                  options={planOptions}
                  value={editingAcc.servicePlanId}
                  onChange={(val) => {
                    const selPlan = planById.get(val);
                    if (editingAcc.id) {
                      setEditingAcc({ ...editingAcc, servicePlanId: val });
                    } else {
                      const unitPrice = getPlanSeatPrice(selPlan, editingAcc.durationPreset || 'yearly');
                      const seats = parseInt(editingAcc.seatsCount) || 1;
                      setEditingAcc({
                        ...editingAcc,
                        servicePlanId: val,
                        price: unitPrice ? unitPrice * seats : editingAcc.price,
                        revenue: unitPrice ? unitPrice * seats : editingAcc.revenue
                      });
                    }
                  }}
                  placeholder="اختر الأكونت..."
                  searchPlaceholder="اسم الأكونت أو الإيميل..."
                  emptyMessage="غير موجود"
                  required
                />
              </div>

              {/* Seats Counter */}
              <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-400" />
                  <span>المقاعد</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(1, (parseInt(editingAcc.seatsCount) || 1) - 1);
                      const selPlan = planById.get(editingAcc.servicePlanId);
                      const unitPrice = getPlanSeatPrice(selPlan, editingAcc.durationPreset || 'yearly');
                      setEditingAcc((prev) => ({
                        ...prev,
                        seatsCount: next,
                        price: unitPrice ? unitPrice * next : prev.price,
                        revenue: unitPrice ? unitPrice * next : prev.revenue
                      }));
                    }}
                    className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center cursor-pointer"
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
                      const selPlan = planById.get(editingAcc.servicePlanId);
                      const unitPrice = getPlanSeatPrice(selPlan, editingAcc.durationPreset || 'yearly');
                      setEditingAcc((prev) => ({
                        ...prev,
                        seatsCount: next,
                        price: unitPrice ? unitPrice * next : prev.price,
                        revenue: unitPrice ? unitPrice * next : prev.revenue
                      }));
                    }}
                    className="w-16 bg-slate-950 border border-slate-700 rounded-xl py-1.5 text-center text-sm font-bold text-white font-sans tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = (parseInt(editingAcc.seatsCount) || 1) + 1;
                      const selPlan = planById.get(editingAcc.servicePlanId);
                      const unitPrice = getPlanSeatPrice(selPlan, editingAcc.durationPreset || 'yearly');
                      setEditingAcc((prev) => ({
                        ...prev,
                        seatsCount: next,
                        price: unitPrice ? unitPrice * next : prev.price,
                        revenue: unitPrice ? unitPrice * next : prev.revenue
                      }));
                    }}
                    className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Quick Duration Presets */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">المدة</label>
                <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-900 rounded-2xl border border-slate-800">
                  {DURATION_PRESETS.filter((p) => p.id !== 'custom').map((preset) => {
                    const isSelected = editingAcc.durationPreset === preset.id || (!editingAcc.durationPreset && parseInt(editingAcc.durationDays) === preset.days);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          const seats = parseInt(editingAcc.seatsCount) || 1;
                          const selPlan = planById.get(editingAcc.servicePlanId);
                          const unitPrice = getPlanSeatPrice(selPlan, preset.id);
                          setEditingAcc((prev) => ({
                            ...prev,
                            durationPreset: preset.id,
                            durationDays: preset.days,
                            price: unitPrice ? unitPrice * seats : prev.price,
                            revenue: unitPrice ? unitPrice * seats : prev.revenue
                          }));
                        }}
                        className={`py-2 px-1 rounded-xl text-xs font-black transition-colors cursor-pointer text-center ${
                          isSelected
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Start Date & Days */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">تاريخ البدء</label>
                  <input
                    type="date"
                    value={editingAcc.startDate || ''}
                    onChange={(e) => setEditingAcc({ ...editingAcc, startDate: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">الأيام</label>
                  <input
                    type="number"
                    value={editingAcc.durationDays || 30}
                    onChange={(e) => setEditingAcc({
                      ...editingAcc,
                      durationDays: parseInt(e.target.value || 30),
                      durationPreset: 'custom'
                    })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans tabular-nums"
                  />
                </div>
              </div>

              {/* Capacity Warning */}
              {(() => {
                const selPlan = planById.get(editingAcc.servicePlanId);
                if (!selPlan) return null;
                const usedSeats = accounts
                  .filter((a) => a.servicePlanId === selPlan.id && a.id !== editingAcc.id && getAccountStatus(a).status !== 'expired')
                  .reduce((s, a) => s + (parseInt(a.seatsCount) || 1), 0);
                const maxCap = parseInt(selPlan.maxMembers || 5);
                const reqSeats = parseInt(editingAcc.seatsCount) || 1;
                if (usedSeats + reqSeats > maxCap) {
                  return (
                    <div className="p-3 rounded-2xl bg-amber-500/12 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>الأكونت المختار به {usedSeats} من {maxCap} مقاعد نشطة.</span>
                    </div>
                  );
                }
                return null;
              })()}

              {/* Amount & Collection Flexibility */}
              <div className="p-3 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">قيمة العقد (ج.م) *</label>
                  <input
                    type="number"
                    step="any"
                    value={editingAcc.price ?? editingAcc.revenue ?? ''}
                    onChange={(e) => {
                      const nextVal = parseFloat(e.target.value || 0);
                      setEditingAcc((prev) => ({
                        ...prev,
                        price: nextVal,
                        revenue: nextVal,
                        paidAmount: prev.paymentState === 'paid' ? nextVal : prev.paidAmount
                      }));
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans font-bold tabular-nums"
                  />
                </div>

                <div className="grid grid-cols-3 gap-1.5 p-0.5 bg-slate-950 rounded-xl border border-slate-800 text-xs font-bold">
                  {[
                    { id: 'paid', label: 'مسدد بالكامل' },
                    { id: 'partial', label: 'دفع جزئي' },
                    { id: 'unpaid', label: 'غير مسدد' }
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setEditingAcc((prev) => ({
                        ...prev,
                        paymentState: st.id,
                        isPaid: st.id !== 'unpaid',
                        paidAmount: st.id === 'paid' ? prev.price : st.id === 'unpaid' ? 0 : prev.paidAmount
                      }))}
                      className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
                        (editingAcc.paymentState || (editingAcc.isPaid === false ? 'unpaid' : 'paid')) === st.id
                          ? 'bg-indigo-600 text-white font-black'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {editingAcc.paymentState !== 'unpaid' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    {editingAcc.paymentState === 'partial' && (
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">المحصّل فعلياً</label>
                        <input
                          type="number"
                          step="any"
                          value={editingAcc.paidAmount ?? ''}
                          onChange={(e) => setEditingAcc({ ...editingAcc, paidAmount: e.target.value })}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold font-sans tabular-nums text-emerald-400"
                        />
                      </div>
                    )}
                    <div className={editingAcc.paymentState === 'partial' ? '' : 'col-span-2'}>
                      <label className="block text-[11px] font-bold text-slate-400 mb-1">تاريخ التحصيل</label>
                      <input
                        type="date"
                        value={editingAcc.paidAt || ''}
                        onChange={(e) => setEditingAcc({ ...editingAcc, paidAt: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-sans text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleCopyEditReceipt}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-indigo-400" />
                  <span>نسخ إيصال</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingAcc(null)}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 text-slate-300 text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-black shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? '...' : 'حفظ'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </ModalSheet>

      {/* Unified Contract Renewal Modal */}
      <RenewContractModal
        isOpen={!!renewingAcc}
        onClose={() => setRenewingAcc(null)}
        account={renewingAcc}
        zIndexClass="z-[95]"
      />
    </div>
  );
};
