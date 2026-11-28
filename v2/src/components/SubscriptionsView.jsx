import React, { useState, useMemo, useEffect } from 'react';
import { 
  Plus, 
  Search, 
  Trash2, 
  Edit3, 
  Calendar, 
  Layers, 
  MessageCircle, 
  X, 
  CreditCard, 
  AlertTriangle, 
  Check,
  RefreshCw,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { SearchableSelect } from './SearchableSelect';
import { DURATION_PRESETS, getPlanSeatPrice, getPlanExpiryInfo, getPlanPriceLabel } from '../services/financials';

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

  // Reset page when search or filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

  // Searchable customer options
  const customerOptions = useMemo(() => {
    return customers.map(c => ({
      value: c.id,
      label: c.name || 'عميل بدون اسم',
      sublabel: [c.phone, c.workplace || c.job].filter(Boolean).join(' • '),
      phone: c.phone || '',
      extra: [c.job, c.workplace, c.email].filter(Boolean).join(' ')
    }));
  }, [customers]);

  // Searchable plan options with Master Email & Seat Capacity reference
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
            `${usedSeats}/${maxSeats} مقاعد`,
            getPlanPriceLabel(p)
          ].filter(Boolean).join(' • '),
          extra: [plat?.name, p.email].filter(Boolean).join(' ')
        };
      });
  }, [plans, platforms, accounts, getAccountStatus]);

  const filteredAccounts = accounts.filter(acc => {
    const cust = customers.find(c => c.id === acc.customerId);
    const plan = plans.find(p => p.id === acc.servicePlanId);
    const st = getAccountStatus(acc);

    const matchesSearch = 
      cust?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cust?.phone?.includes(searchQuery) ||
      plan?.name?.toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    if (statusFilter === 'active') return st.status !== 'expired';
    if (statusFilter === 'expired') return st.status === 'expired';
    if (statusFilter === 'unpaid') return acc.isPaid === false;
    return true;
  });

  const totalPages = Math.ceil(filteredAccounts.length / pageSize) || 1;
  const paginatedAccounts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAccounts.slice(start, start + pageSize);
  }, [filteredAccounts, currentPage, pageSize]);

  // Quick 1-click renewal handler
  const handleQuickRenew = async (acc) => {
    const cust = customers.find(c => c.id === acc.customerId);
    const plan = plans.find(p => p.id === acc.servicePlanId);
    const currentPrice = acc.price || acc.revenue || 0;
    const durationDays = parseInt(acc.durationDays) || 30;

    const confirmMsg = `تجديد سريع لاشتراك: ${cust?.name || acc.customerName || 'المشترك'}\nالخطة: ${plan?.name || 'خدمة'}\nالمدة: ${durationDays} يوم\nالقيمة: ${currentPrice} ج.م\n\nهل ترغب في تمديد الاشتراك وتحديث تاريخ البدء إلى اليوم؟`;
    
    if (confirm(confirmMsg)) {
      setIsSaving(true);
      try {
        const todayStr = new Date().toISOString().split('T')[0];
        const renewedAccount = {
          ...acc,
          startDate: todayStr,
          isPaid: true
        };
        await saveAccount(renewedAccount);
      } catch (err) {
        alert('خطأ أثناء التجديد: ' + err.message);
      } finally {
        setIsSaving(false);
      }
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const seats = parseInt(editingAcc.seatsCount) || 1;
      const payload = {
        ...editingAcc,
        seatsCount: seats,
        price: parseFloat(editingAcc.price ?? editingAcc.revenue ?? 0),
        revenue: parseFloat(editingAcc.price ?? editingAcc.revenue ?? 0),
        durationDays: parseInt(editingAcc.durationDays || 30)
      };
      await saveAccount(payload);
      setEditingAcc(null);
    } catch (err) {
      alert('خطأ أثناء الحفظ: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (acc) => {
    if (confirm('حذف هذا العقد؟')) {
      await deleteAccount(acc.id);
    }
  };

  const openNew = () => {
    if (onOpenQuickCreate) {
      onOpenQuickCreate('subscription');
      return;
    }
    const defaultPlan = plans[0];
    const defaultPreset = (defaultPlan?.renewalDays >= 360 || defaultPlan?.billingCycle === 'yearly') ? 'yearly' : 'monthly';
    const defaultDays = defaultPreset === 'yearly' ? 365 : 30;
    const unitPrice = getPlanSeatPrice(defaultPlan, defaultPreset);
    setEditingAcc({
      customerId: customers[0]?.id || '',
      servicePlanId: defaultPlan?.id || '',
      startDate: new Date().toISOString().split('T')[0],
      durationPreset: defaultPreset,
      durationDays: defaultDays,
      seatsCount: 1,
      price: unitPrice,
      revenue: unitPrice,
      isPaid: true,
      notes: ''
    });
  };

  useEffect(() => {
    if (pendingAdd) {
      if (onOpenQuickCreate) {
        onOpenQuickCreate('subscription');
      } else {
        openNew();
      }
      onAddHandled?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAdd, onOpenQuickCreate]);

  const seatStats = useMemo(() => {
    let allSeats = 0;
    let activeSeats = 0;
    let expiredSeats = 0;
    let unpaidSeats = 0;
    accounts.forEach(a => {
      const s = parseInt(a.seatsCount) || 1;
      allSeats += s;
      if (getAccountStatus(a).status === 'expired') expiredSeats += s;
      else activeSeats += s;
      if (a.isPaid === false) unpaidSeats += s;
    });
    return { allSeats, activeSeats, expiredSeats, unpaidSeats };
  }, [accounts, getAccountStatus]);

  return (
    <div className="space-y-4">
      {/* Segmented Filter & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <div className="flex items-center p-0.5 bg-slate-900 rounded-xl border border-slate-800 text-xs font-bold overflow-x-auto">
          {[
            { id: 'all', label: `الكل: ${seatStats.allSeats} مقعد (${accounts.length})` },
            { id: 'active', label: `🟢 نشط (${seatStats.activeSeats})` },
            { id: 'expired', label: `🔴 منتهي (${seatStats.expiredSeats})` },
            { id: 'unpaid', label: `⚠️ غير مسدد (${seatStats.unpaidSeats})` }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg transition-all shrink-0 cursor-pointer ${
                statusFilter === tab.id ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
          <input
            type="text"
            placeholder="بحث بالاسم أو الخدمة..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full sm:w-56 bg-slate-900 border border-slate-800 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-sans"
          />
        </div>
      </div>

      {/* Contracts Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredAccounts.length === 0 ? (
          <div className="col-span-full glass-panel p-10 text-center text-slate-500 text-xs font-bold">
            لا توجد عقود مطابقة
          </div>
        ) : (
          paginatedAccounts.map(acc => {
            const cust = customers.find(c => c.id === acc.customerId);
            const plan = plans.find(p => p.id === acc.servicePlanId);
            const st = getAccountStatus(acc);
            const isExpired = st.status === 'expired';

            return (
              <div 
                key={acc.id} 
                className="glass-panel p-4 rounded-2xl flex flex-col justify-between hover:border-slate-700 transition-all space-y-3"
              >
                <div>
                  {/* Top: Customer & Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 
                          onClick={() => cust && onViewCustomer?.(cust)}
                          className={`font-black text-white text-sm leading-snug ${
                            cust && onViewCustomer ? 'cursor-pointer hover:text-indigo-300 hover:underline transition-colors' : ''
                          }`}
                          title={cust && onViewCustomer ? 'عرض كافة اشتراكات هذا العميل' : ''}
                        >
                          {cust?.name || acc.customerName || 'مشترك'}
                        </h3>
                        {(acc.seatsCount || 1) > 1 && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-300 border border-amber-500/30 font-sans">
                            ⭐ {acc.seatsCount} حسابات
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-slate-400 text-xs">
                        <span 
                          onClick={() => plan && onViewPlan?.(plan)}
                          className={`font-bold text-indigo-400 ${
                            plan && onViewPlan ? 'cursor-pointer hover:text-indigo-300 hover:underline transition-colors' : ''
                          }`}
                          title={plan && onViewPlan ? 'عرض مكونات وأعضاء الخطة' : ''}
                        >
                          {plan?.name || 'خطة محذوفة'}
                        </span>
                      </div>
                    </div>

                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                      isExpired 
                        ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30' 
                        : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${isExpired ? 'bg-rose-400' : 'bg-emerald-400'}`}></span>
                      <span>{st.label}</span>
                      {!isExpired && <span className="font-sans">({st.daysLeft}ي)</span>}
                    </span>
                  </div>

                  {/* Dates & Duration */}
                  <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 font-sans">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-500" />
                      <span>{acc.startDate || '—'}</span>
                    </span>
                    <span>{acc.durationDays || 30} يوم</span>
                  </div>
                </div>

                {/* Bottom: Price & Quick Actions */}
                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                  <div className="font-sans">
                    <span className="text-xs font-black text-white">{acc.price || acc.revenue || 0} ج.م</span>
                    {acc.isPaid === false && (
                      <span className="text-[9px] text-amber-400 block font-cairo">لم يسدد</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {/* Quick 1-click renewal action */}
                    <button
                      onClick={() => handleQuickRenew(acc)}
                      className="p-1.5 rounded-lg text-indigo-400 hover:text-white hover:bg-indigo-600/20 transition-colors cursor-pointer"
                      title="تجديد سريع للاشتراك"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>

                    {cust?.phone && (
                      <a
                        href={`https://wa.me/${cust.phone.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                        title="واتساب"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      onClick={() => setEditingAcc(acc)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                      title="تعديل"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(acc)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t border-slate-800/80 text-xs font-bold text-slate-400">
          <div>
            عرض {((currentPage - 1) * pageSize) + 1} - {Math.min(currentPage * pageSize, filteredAccounts.length)} من إجمالي {filteredAccounts.length} عقد
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
              <span className="hidden sm:inline">السابق</span>
            </button>

            <span className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-white font-sans">
              {currentPage} / {totalPages}
            </span>

            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <span className="hidden sm:inline">التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Contract Modal */}
      {editingAcc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm select-none">
          <div className="w-full max-w-md glass-panel-heavy rounded-3xl p-6 border border-white/10 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-black text-white">
                {editingAcc.id ? 'تعديل عقد اشتراك' : 'تسجيل اشتراك جديد'}
              </h3>
              <button
                onClick={() => setEditingAcc(null)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">العميل *</label>
                <SearchableSelect
                  options={customerOptions}
                  value={editingAcc.customerId}
                  onChange={(val) => setEditingAcc({ ...editingAcc, customerId: val })}
                  placeholder="اختر أو ابحث عن العميل..."
                  searchPlaceholder="ابحث بالاسم الأول، الثاني، أو الهاتف..."
                  emptyMessage="لا يوجد عميل مطابق للبحث"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">الخطة / الأكونت *</label>
                <SearchableSelect
                  options={planOptions}
                  value={editingAcc.servicePlanId}
                  onChange={(val) => {
                    const selPlan = plans.find(p => p.id === val);
                    // Preserve existing subscriber price when transferring an existing contract to another account!
                    if (editingAcc.id) {
                      setEditingAcc({
                        ...editingAcc,
                        servicePlanId: val
                      });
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
                  placeholder="اختر أو ابحث عن الأكونت أو الإيميل..."
                  searchPlaceholder="ابحث باسم الأكونت أو الإيميل أو المنصة..."
                  emptyMessage="لا يوجد أكونت مطابق"
                  required
                />
              </div>

              {/* Multiple Seats Counter */}
              <div className="p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-black text-white flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-400" />
                    <span>عدد الحسابات / المقاعد لهذا المشترك</span>
                  </label>
                  <span className="text-[10px] text-amber-300 font-bold font-sans">
                    {(editingAcc.seatsCount || 1) > 1 ? `⭐ ${editingAcc.seatsCount} حسابات` : 'حساب واحد'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(1, (parseInt(editingAcc.seatsCount) || 1) - 1);
                      const selPlan = plans.find(p => p.id === editingAcc.servicePlanId);
                      const unitPrice = getPlanSeatPrice(selPlan, editingAcc.durationPreset || 'monthly');
                      setEditingAcc(prev => ({
                        ...prev,
                        seatsCount: next,
                        price: unitPrice * next,
                        revenue: unitPrice * next
                      }));
                    }}
                    className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center text-sm cursor-pointer"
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
                      const selPlan = plans.find(p => p.id === editingAcc.servicePlanId);
                      const unitPrice = getPlanSeatPrice(selPlan, editingAcc.durationPreset || 'monthly');
                      setEditingAcc(prev => ({
                        ...prev,
                        seatsCount: next,
                        price: unitPrice * next,
                        revenue: unitPrice * next
                      }));
                    }}
                    className="w-16 bg-slate-950 border border-slate-700 rounded-xl py-1 text-center text-xs font-bold text-white font-sans focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = (parseInt(editingAcc.seatsCount) || 1) + 1;
                      const selPlan = plans.find(p => p.id === editingAcc.servicePlanId);
                      const unitPrice = getPlanSeatPrice(selPlan, editingAcc.durationPreset || 'monthly');
                      setEditingAcc(prev => ({
                        ...prev,
                        seatsCount: next,
                        price: unitPrice * next,
                        revenue: unitPrice * next
                      }));
                    }}
                    className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center text-sm cursor-pointer"
                  >
                    +
                  </button>
                  <span className="text-[10px] text-slate-400 mr-2 flex-1 text-left">
                    {(editingAcc.seatsCount || 1) > 1 ? `سيتم حجز ${editingAcc.seatsCount} مقاعد` : 'يشغل مقعداً واحداً'}
                  </span>
                </div>
              </div>

              {/* Quick Duration Presets */}
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1.5">مدة الاشتراك السريعة</label>
                <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-900/90 rounded-2xl border border-slate-800">
                  {DURATION_PRESETS.filter(p => p.id !== 'custom').map(preset => {
                    const isSelected = editingAcc.durationPreset === preset.id || (!editingAcc.durationPreset && parseInt(editingAcc.durationDays) === preset.days);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          const seats = parseInt(editingAcc.seatsCount) || 1;
                          const selPlan = plans.find(p => p.id === editingAcc.servicePlanId);
                          const unitPrice = getPlanSeatPrice(selPlan, preset.id);
                          setEditingAcc(prev => ({
                            ...prev,
                            durationPreset: preset.id,
                            durationDays: preset.days,
                            price: unitPrice * seats,
                            revenue: unitPrice * seats
                          }));
                        }}
                        className={`py-1.5 px-1 rounded-xl text-[11px] font-black transition-all cursor-pointer text-center ${
                          isSelected
                            ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-sm'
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
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">تاريخ البدء</label>
                  <input
                    type="date"
                    value={editingAcc.startDate || ''}
                    onChange={(e) => setEditingAcc({ ...editingAcc, startDate: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-300">المدة (بالأيام)</label>
                    {editingAcc.startDate && editingAcc.durationDays && (
                      <span className="text-[9px] text-emerald-400 font-bold font-sans">
                        ينتهي: {(() => {
                          const d = new Date(editingAcc.startDate);
                          d.setDate(d.getDate() + parseInt(editingAcc.durationDays || 30));
                          return !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : '—';
                        })()}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    value={editingAcc.durationDays || 30}
                    onChange={(e) => setEditingAcc({ 
                      ...editingAcc, 
                      durationDays: parseInt(e.target.value || 30),
                      durationPreset: 'custom'
                    })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>
              </div>

              {/* Capacity warning if target account is full */}
              {(() => {
                const selPlan = plans.find(p => p.id === editingAcc.servicePlanId);
                if (!selPlan) return null;
                const usedSeats = accounts
                  .filter(a => a.servicePlanId === selPlan.id && a.id !== editingAcc.id && getAccountStatus(a).status !== 'expired')
                  .reduce((s, a) => s + (parseInt(a.seatsCount) || 1), 0);
                const maxCap = parseInt(selPlan.maxMembers || 5);
                const reqSeats = parseInt(editingAcc.seatsCount) || 1;
                if (usedSeats + reqSeats > maxCap) {
                  return (
                    <div className="p-2.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>تنبيه السعة: الأكونت المختار به {usedSeats}/{maxCap} مقاعد نشطة.</span>
                    </div>
                  );
                }
                return null;
              })()}

              {/* Amount & Collected */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-300">المبلغ المدفوع (ج.م) *</label>
                    {(editingAcc.seatsCount || 1) > 1 && (
                      <span className="text-[9px] text-indigo-400 font-bold font-sans">
                        {Math.round((editingAcc.price ?? editingAcc.revenue ?? 0) / editingAcc.seatsCount)} ج.م/حساب
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    value={editingAcc.price || editingAcc.revenue || ''}
                    onChange={(e) => setEditingAcc({ 
                      ...editingAcc, 
                      price: parseFloat(e.target.value || 0),
                      revenue: parseFloat(e.target.value || 0)
                    })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>

                <div className="flex items-center pt-5">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-300">
                    <input
                      type="checkbox"
                      checked={editingAcc.isPaid !== false}
                      onChange={(e) => setEditingAcc({ ...editingAcc, isPaid: e.target.checked })}
                      className="rounded bg-slate-900 border-slate-700 text-indigo-600 focus:ring-0"
                    />
                    <span>تم تحصيل المبلغ</span>
                  </label>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAcc(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? 'جارِ الحفظ...' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
