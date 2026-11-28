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
  Plus
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { SearchableSelect } from './SearchableSelect';
import { ModalSheet } from './ModalSheet';
import { PlatformIcon } from './PlatformIcon';
import { DURATION_PRESETS, getPlanSeatPrice, getPlanPriceLabel, resolvePlatformInfo } from '../services/financials';
import { formatArabicDays } from '../utils/uiFormatters';

const ContractCard = memo(function ContractCard({
  acc,
  cust,
  plan,
  platInfo,
  st,
  onViewCustomer,
  onViewPlan,
  onQuickRenew,
  onEdit,
  onDelete
}) {
  const isExpired = st.status === 'expired';
  const isWarning = st.status === 'warning';
  const seats = parseInt(acc.seatsCount) || 1;
  const amount = parseFloat(acc.price ?? acc.revenue ?? 0);
  const totalDur = Math.max(1, parseInt(acc.durationDays || 30));
  const remainPct = isExpired ? 0 : Math.min(100, Math.max(4, Math.round(((st.daysLeft || 0) / totalDur) * 100)));

  return (
    <div className="glass-panel p-5 rounded-2xl flex flex-col justify-between hover:border-slate-700 transition-colors space-y-3.5">
      <div className="space-y-3">
        {/* Customer & Status */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <PlatformIcon name={platInfo.name} color={platInfo.color} size="md" />
            <div className="min-w-0">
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
                onClick={() => plan && onViewPlan?.(plan)}
                className={`text-xs font-bold text-indigo-400 truncate block mt-0.5 ${
                  plan && onViewPlan ? 'cursor-pointer hover:text-indigo-300 hover:underline' : ''
                }`}
              >
                {plan?.name || 'خطة غير محددة'}
              </span>
            </div>
          </div>

          <span className={`text-xs px-2.5 py-1 rounded-full font-bold flex items-center gap-1.5 shrink-0 ${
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
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>بدأ: {acc.startDate || '—'}</span>
            </span>
            <span className="font-cairo">المدة: {formatArabicDays(totalDur)}</span>
          </div>
        </div>
      </div>

      {/* Price, Payment Badge & Actions */}
      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-sans tabular-nums">
          <span className="text-base sm:text-lg font-black text-white">
            {amount.toLocaleString()} <span className="text-xs font-cairo text-slate-400">ج.م</span>
          </span>
          {acc.isPaid === false ? (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 font-cairo font-bold">
              غير مسدد
            </span>
          ) : (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-cairo font-bold">
              مسدد
            </span>
          )}
        </div>

        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onQuickRenew(acc);
            }}
            className="touch-target p-2 rounded-xl text-indigo-400 hover:text-white hover:bg-indigo-600/20 flex items-center justify-center transition-colors cursor-pointer"
            title="تجديد سريع للاشتراك"
            aria-label="تجديد الاشتراك"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {cust?.phone && (
            <a
              href={`https://wa.me/${cust.phone.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noreferrer"
              className="touch-target p-2 rounded-xl text-emerald-400 hover:bg-emerald-500/15 flex items-center justify-center transition-colors"
              title="واتساب"
              aria-label="مراسلة واتساب"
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
            aria-label="تعديل العقد"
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
            aria-label="حذف العقد"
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
    saveAccount,
    renewAccountWithHistory,
    deleteAccount,
    getAccountStatus
  } = useData();

  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState('all'); // all, active, expired, unpaid
  const [editingAcc, setEditingAcc] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 24;

  useEffect(() => {
    if (initialSearch) setSearchQuery(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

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

  const customerOptions = useMemo(() => {
    return customers.map(c => ({
      value: c.id,
      label: c.name || 'عميل بدون اسم',
      sublabel: [c.phone, c.workplace || c.job].filter(Boolean).join(' • '),
      phone: c.phone || '',
      extra: [c.job, c.workplace, c.email].filter(Boolean).join(' ')
    }));
  }, [customers]);

  const planOptions = useMemo(() => {
    return plans
      .filter(p => !p.isArchived && p.status !== 'archived')
      .map(p => {
        const plat = platforms.find(pl => pl.id === p.platformId);
        const usedSeats = accounts
          .filter(a => a.servicePlanId === p.id && getAccountStatus(a).status !== 'expired')
          .reduce((s, a) => s + (parseInt(a.seatsCount) || 1), 0);
        const maxSeats = parseInt(p.maxMembers || 5);
        return {
          value: p.id,
          label: p.name || 'خطة بدون اسم',
          sublabel: [
            plat?.name,
            p.email || null,
            `${usedSeats} من ${maxSeats} مقاعد`,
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
    let activeRevenue = 0;
    let unpaidAmount = 0;

    accounts.forEach(a => {
      const s = parseInt(a.seatsCount) || 1;
      const amt = parseFloat(a.price ?? a.revenue ?? 0);
      allSeats += s;
      if (getAccountStatus(a).status === 'expired') {
        expiredSeats += s;
      } else {
        activeSeats += s;
        if (a.isPaid !== false) activeRevenue += amt;
      }
      if (a.isPaid === false) {
        unpaidSeats += s;
        unpaidAmount += amt;
      }
    });
    return { allSeats, activeSeats, expiredSeats, unpaidSeats, activeRevenue, unpaidAmount };
  }, [accounts, getAccountStatus]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return accounts.filter(acc => {
      const cust = customerById.get(acc.customerId);
      const plan = planById.get(acc.servicePlanId);
      const st = getAccountStatus(acc);

      if (q) {
        const matchesSearch =
          cust?.name?.toLowerCase().includes(q) ||
          cust?.phone?.includes(q) ||
          plan?.name?.toLowerCase().includes(q) ||
          acc.customerName?.toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }

      if (statusFilter === 'active') return st.status !== 'expired';
      if (statusFilter === 'expired') return st.status === 'expired';
      if (statusFilter === 'unpaid') return acc.isPaid === false;
      return true;
    });
  }, [accounts, customerById, planById, getAccountStatus, searchQuery, statusFilter]);

  const totalPages = Math.ceil(filteredAccounts.length / pageSize) || 1;
  const paginatedAccounts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAccounts.slice(start, start + pageSize);
  }, [filteredAccounts, currentPage]);

  const handleOpenEdit = useCallback((acc) => {
    const days = parseInt(acc.durationDays || 30);
    const matchedPreset =
      days === 365 || days === 360 ? 'yearly'
        : days === 180 ? 'semiAnnual'
        : days === 90 ? 'quarterly'
        : days === 30 ? 'monthly'
        : 'custom';
    const val = parseFloat(acc.price ?? acc.revenue ?? 0);

    setEditingAcc({
      ...acc,
      seatsCount: Math.max(1, parseInt(acc.seatsCount) || 1),
      durationDays: days,
      durationPreset: matchedPreset,
      price: val,
      revenue: val,
      isPaid: acc.isPaid !== false
    });
  }, []);

  const handleQuickRenew = useCallback(async (acc) => {
    const cust = customerById.get(acc.customerId);
    const plan = planById.get(acc.servicePlanId);
    const currentPrice = parseFloat(acc.price ?? acc.revenue ?? 0);
    const durationDays = parseInt(acc.durationDays) || 30;

    const confirmMsg = `تجديد سريع لاشتراك: ${cust?.name || acc.customerName || 'المشترك'}\nالخطة: ${plan?.name || 'خدمة'}\nالمدة: ${formatArabicDays(durationDays)}\nالقيمة: ${currentPrice.toLocaleString()} ج.م\n\nهل ترغب في تمديد الاشتراك من اليوم وتأكيد السداد؟`;

    if (confirm(confirmMsg)) {
      setIsSaving(true);
      try {
        const todayStr = new Date().toISOString().split('T')[0];
        if (renewAccountWithHistory) {
          await renewAccountWithHistory(acc, {
            newStartDate: todayStr,
            newDurationDays: durationDays,
            newAmount: currentPrice,
            isPaid: true
          });
        } else {
          await saveAccount({
            ...acc,
            startDate: todayStr,
            isPaid: true
          });
        }
      } catch (err) {
        alert('خطأ أثناء التجديد: ' + err.message);
      } finally {
        setIsSaving(false);
      }
    }
  }, [customerById, planById, renewAccountWithHistory, saveAccount]);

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
      await saveAccount({
        ...editingAcc,
        seatsCount: seats,
        price: val,
        revenue: val,
        durationDays: parseInt(editingAcc.durationDays || 30)
      });
      setEditingAcc(null);
    } catch (err) {
      alert('خطأ أثناء الحفظ: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (pendingAdd) {
      onOpenQuickCreate?.('subscription');
      onAddHandled?.();
    }
  }, [pendingAdd, onOpenQuickCreate, onAddHandled]);

  return (
    <div className="space-y-5">
      {/* 1. Interactive Clickable Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          onClick={() => setStatusFilter('all')}
          className={`kpi-card cursor-pointer flex flex-col justify-between ${statusFilter === 'all' ? 'border-indigo-500/60' : ''}`}
        >
          <span className="text-xs sm:text-sm font-bold text-slate-400">إجمالي المقاعد المسجلة</span>
          <div className="text-2xl sm:text-3xl font-black font-sans tabular-nums text-white my-1">
            {seatStats.allSeats}
            <span className="text-xs font-cairo font-bold text-slate-400 mr-1.5">مقعد</span>
          </div>
          <span className="text-xs text-indigo-300 font-bold">{accounts.length} عقد اشتراك</span>
        </div>

        <div
          onClick={() => setStatusFilter('active')}
          className={`kpi-card cursor-pointer flex flex-col justify-between ${statusFilter === 'active' ? 'border-emerald-500/60' : ''}`}
        >
          <span className="text-xs sm:text-sm font-bold text-slate-400">المقاعد السارية</span>
          <div className="text-2xl sm:text-3xl font-black font-sans tabular-nums text-emerald-400 my-1">
            {seatStats.activeSeats}
            <span className="text-xs font-cairo font-bold text-slate-400 mr-1.5">نشط</span>
          </div>
          <span className="text-xs text-slate-300 font-sans tabular-nums">المحصّل: {seatStats.activeRevenue.toLocaleString()} ج.م</span>
        </div>

        <div
          onClick={() => setStatusFilter('expired')}
          className={`kpi-card cursor-pointer flex flex-col justify-between ${statusFilter === 'expired' ? 'border-rose-500/60' : ''}`}
        >
          <span className="text-xs sm:text-sm font-bold text-slate-400">مقاعد منتهية</span>
          <div className="text-2xl sm:text-3xl font-black font-sans tabular-nums text-rose-400 my-1">
            {seatStats.expiredSeats}
            <span className="text-xs font-cairo font-bold text-slate-400 mr-1.5">منتهي</span>
          </div>
          <span className="text-xs text-slate-400">متاحة لإعادة التجديد</span>
        </div>

        <div
          onClick={() => setStatusFilter('unpaid')}
          className={`kpi-card cursor-pointer flex flex-col justify-between ${statusFilter === 'unpaid' ? 'border-amber-500/60' : ''}`}
        >
          <span className="text-xs sm:text-sm font-bold text-slate-400">بانتظار السداد</span>
          <div className="text-2xl sm:text-3xl font-black font-sans tabular-nums text-amber-300 my-1">
            {seatStats.unpaidSeats}
            <span className="text-xs font-cairo font-bold text-slate-400 mr-1.5">مقعد</span>
          </div>
          <span className="text-xs text-amber-300 font-sans tabular-nums">
            {seatStats.unpaidAmount > 0 ? `${seatStats.unpaidAmount.toLocaleString()} ج.م مستحق` : '✓ لا توجد متأخرات'}
          </span>
        </div>
      </div>

      {/* 2. Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="flex items-center p-1 bg-slate-900 rounded-2xl border border-slate-800 text-xs sm:text-sm font-bold overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: `الكل (${seatStats.allSeats})` },
            { id: 'active', label: `نشط (${seatStats.activeSeats})`, dot: 'bg-emerald-400' },
            { id: 'expired', label: `منتهي (${seatStats.expiredSeats})`, dot: 'bg-rose-400' },
            { id: 'unpaid', label: `غير مسدد (${seatStats.unpaidSeats})`, dot: 'bg-amber-400' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 ${
                statusFilter === tab.id ? 'bg-indigo-600 text-white shadow-sm font-black' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.dot && <span className={`w-2 h-2 rounded-full ${tab.dot}`} />}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
            <input
              type="text"
              placeholder="بحث بالعميل أو الخطة..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-64 bg-slate-900 border border-slate-800 rounded-xl pr-10 pl-4 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {onOpenQuickCreate && (
            <button
              type="button"
              onClick={() => onOpenQuickCreate('subscription')}
              className="hidden sm:flex min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-black items-center gap-1.5 cursor-pointer shrink-0 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>عقد جديد</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Memoized Contracts Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredAccounts.length === 0 ? (
          <div className="col-span-full glass-panel p-12 text-center text-slate-400 text-sm font-bold">
            لا توجد عقود مطابقة للبحث
          </div>
        ) : (
          paginatedAccounts.map(acc => {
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
                onViewCustomer={onViewCustomer}
                onViewPlan={onViewPlan}
                onQuickRenew={handleQuickRenew}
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
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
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
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <span className="hidden sm:inline">التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Isolated Contract Edit Modal / Mobile Swipeable Bottom Sheet */}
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
                {editingAcc.id ? 'تعديل عقد اشتراك' : 'تسجيل اشتراك جديد'}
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
                  placeholder="اختر أو ابحث عن العميل..."
                  searchPlaceholder="ابحث بالاسم أو الهاتف..."
                  emptyMessage="لا يوجد عميل مطابق"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">الخطة / الأكونت *</label>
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
                  searchPlaceholder="ابحث باسم الأكونت أو الإيميل..."
                  emptyMessage="لا يوجد أكونت مطابق"
                  required
                />
              </div>

              {/* Seats Counter */}
              <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-400" />
                  <span>عدد المقاعد</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(1, (parseInt(editingAcc.seatsCount) || 1) - 1);
                      const selPlan = planById.get(editingAcc.servicePlanId);
                      const unitPrice = getPlanSeatPrice(selPlan, editingAcc.durationPreset || 'yearly');
                      setEditingAcc(prev => ({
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
                      setEditingAcc(prev => ({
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
                      setEditingAcc(prev => ({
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
                <label className="block text-xs font-bold text-slate-300 mb-1.5">مدة الاشتراك</label>
                <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-900 rounded-2xl border border-slate-800">
                  {DURATION_PRESETS.filter(p => p.id !== 'custom').map(preset => {
                    const isSelected = editingAcc.durationPreset === preset.id || (!editingAcc.durationPreset && parseInt(editingAcc.durationDays) === preset.days);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          const seats = parseInt(editingAcc.seatsCount) || 1;
                          const selPlan = planById.get(editingAcc.servicePlanId);
                          const unitPrice = getPlanSeatPrice(selPlan, preset.id);
                          setEditingAcc(prev => ({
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
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">المدة (أيام)</label>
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
                  .filter(a => a.servicePlanId === selPlan.id && a.id !== editingAcc.id && getAccountStatus(a).status !== 'expired')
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

              {/* Amount & Collected */}
              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">المبلغ (ج.م) *</label>
                  <input
                    type="number"
                    step="any"
                    value={editingAcc.price ?? editingAcc.revenue ?? ''}
                    onChange={(e) => setEditingAcc({
                      ...editingAcc,
                      price: parseFloat(e.target.value || 0),
                      revenue: parseFloat(e.target.value || 0)
                    })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans font-bold tabular-nums"
                  />
                </div>

                <div className="flex items-center pt-5">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs sm:text-sm font-bold text-slate-200">
                    <input
                      type="checkbox"
                      checked={editingAcc.isPaid !== false}
                      onChange={(e) => setEditingAcc({ ...editingAcc, isPaid: e.target.checked })}
                      className="w-4 h-4 rounded bg-slate-900 border-slate-700 text-indigo-600 focus:ring-0"
                    />
                    <span>تم التحصيل</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAcc(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-black shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? 'جارِ الحفظ...' : 'حفظ التعديلات'}
                </button>
              </div>
            </form>
          </div>
        )}
      </ModalSheet>
    </div>
  );
};
