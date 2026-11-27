import React, { useState, useMemo } from 'react';
import { 
  X, 
  AlertCircle, 
  AlertTriangle, 
  Search, 
  Phone, 
  Calendar, 
  Edit3,
  Trash2,
  MessageCircle,
  Plus,
  Check,
  Layers
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { SearchableSelect } from './SearchableSelect';
import { DURATION_PRESETS, getPlanSeatPrice, getPlanExpiryInfo } from '../services/financials';

export const PlanMembersModal = ({ isOpen, onClose, plan, onViewCustomer }) => {
  const { 
    customers = [], 
    accounts = [], 
    getAccountStatus, 
    getAccountRevenue,
    saveAccount, 
    deleteAccount 
  } = useData();

  const [filter, setFilter] = useState('all'); // 'all' | 'active' | 'expired'
  const [search, setSearch] = useState('');
  const [editingAcc, setEditingAcc] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Fast searchable customer options
  const customerOptions = useMemo(() => {
    return customers.map(c => ({
      value: c.id,
      label: c.name || 'مشترك بدون اسم',
      sublabel: [c.phone, c.workplace || c.job].filter(Boolean).join(' • '),
      phone: c.phone || '',
      extra: [c.job, c.workplace, c.email].filter(Boolean).join(' ')
    }));
  }, [customers]);

  const planExpiry = useMemo(() => {
    return plan ? getPlanExpiryInfo(plan) : null;
  }, [plan]);

  if (!isOpen || !plan) return null;

  // Always get live accounts attached to this plan from the global state
  const attachedAccounts = accounts.filter(a => a.servicePlanId === plan.id);

  const enrichedAccounts = attachedAccounts.map(acc => {
    const cust = customers.find(c => c.id === acc.customerId);
    const statusObj = getAccountStatus ? getAccountStatus(acc) : { label: 'نشط', status: 'active', daysLeft: 30 };
    const priceVal = getAccountRevenue ? getAccountRevenue(acc) : parseFloat(acc.revenue ?? acc.price ?? 0);

    return {
      ...acc,
      customer: cust || { name: acc.customerName || 'مشترك', phone: '', email: '' },
      statusInfo: statusObj,
      revenueAmount: priceVal
    };
  });

  const filtered = enrichedAccounts.filter(acc => {
    if (filter === 'active' && acc.statusInfo.status === 'expired') return false;
    if (filter === 'expired' && acc.statusInfo.status !== 'expired') return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = acc.customer?.name?.toLowerCase().includes(q);
      const matchPhone = acc.customer?.phone?.includes(q);
      return matchName || matchPhone;
    }
    return true;
  });

  const totalSeats = attachedAccounts.reduce((sum, a) => sum + (parseInt(a.seatsCount) || 1), 0);
  const activeSeats = enrichedAccounts.filter(a => a.statusInfo.status !== 'expired').reduce((sum, a) => sum + (parseInt(a.seatsCount) || 1), 0);
  const activeCount = enrichedAccounts.filter(a => a.statusInfo.status !== 'expired').length;
  const expiredCount = enrichedAccounts.filter(a => a.statusInfo.status === 'expired').length;
  const zeroRevenueAccounts = enrichedAccounts.filter(a => (parseFloat(a.revenueAmount) || 0) === 0);
  const defaultSeatPrice = getPlanSeatPrice(plan, (plan.renewalDays >= 360 || plan.billingCycle === 'yearly') ? 'yearly' : 'monthly');

  const handleFixZeroRevenue = async () => {
    if (!defaultSeatPrice || defaultSeatPrice <= 0) {
      alert('يرجى تحديد سعر المقعد في إعدادات الخطة أولاً');
      return;
    }
    if (confirm(`هل ترغب في تحديث قيمة اشتراك ${zeroRevenueAccounts.length} مشترك من 0 ج.م إلى سعر الخطة المقترح (${defaultSeatPrice.toLocaleString()} ج.م)؟`)) {
      setIsSaving(true);
      try {
        for (const acc of zeroRevenueAccounts) {
          const seats = parseInt(acc.seatsCount) || 1;
          const totalVal = defaultSeatPrice * seats;
          await saveAccount({
            ...acc,
            revenue: totalVal,
            price: totalVal,
            updatedAt: new Date().toISOString()
          });
        }
        alert('تم تحديث قيم الاشتراكات بنجاح!');
      } catch (err) {
        alert('حدث خطأ: ' + err.message);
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
      const payload = {
        ...editingAcc,
        seatsCount: seats,
        revenue: parseFloat(editingAcc.revenue ?? editingAcc.price ?? 0),
        price: parseFloat(editingAcc.revenue ?? editingAcc.price ?? 0),
        durationDays: parseInt(editingAcc.durationDays || 365)
      };
      await saveAccount(payload);
      setEditingAcc(null);
    } catch (err) {
      alert('خطأ أثناء الحفظ: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAccount = async (acc) => {
    if (confirm(`هل أنت متأكد من حذف اشتراك العميل "${acc.customer?.name}" من هذه الخطة؟`)) {
      await deleteAccount(acc.id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md select-none">
      <div className="w-full max-w-3xl glass-panel-heavy rounded-3xl border border-white/10 shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh]">
        {/* Glow Accent */}
        <div className="h-1 bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500"></div>

        {/* Modal Header */}
        <div className="p-4 sm:p-6 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                const initPreset = (plan.renewalDays >= 360 || plan.billingCycle === 'yearly') ? 'yearly' : 'monthly';
                const defaultDays = initPreset === 'yearly' ? 365 : 30;
                const unitPrice = getPlanSeatPrice(plan, initPreset);
                setEditingAcc({
                  customerId: customers[0]?.id || '',
                  servicePlanId: plan.id,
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
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-xs flex items-center gap-1 shadow-md cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة مشترك</span>
            </button>
          </div>

          <div className="text-right">
            <h2 className="text-base sm:text-lg font-black text-white flex items-center justify-end gap-2">
              <span>مشتركو الخطة:</span>
              <span className="text-indigo-400">{plan.name}</span>
            </h2>
            <div className="flex items-center justify-end gap-2 text-[11px] text-slate-400 font-mono mt-0.5">
              <span dir="ltr">{plan.email || 'بدون إيميل ماستر'}</span>
              {planExpiry.hasDates && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-sans font-bold flex items-center gap-1 ${
                  planExpiry.status === 'expired'
                    ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    : planExpiry.status === 'warning'
                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    planExpiry.status === 'expired' ? 'bg-rose-400' : planExpiry.status === 'warning' ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}></span>
                  <span>انتهاء الخطة: {planExpiry.expiryDate}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Sub-header: Stats & Filters */}
        <div className="p-4 sm:p-6 pb-2 space-y-3">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="p-2.5 sm:p-3 rounded-2xl bg-slate-900 border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 font-bold block">المقاعد المشغولة</span>
              <span className="text-base sm:text-lg font-black text-white font-sans">
                {totalSeats} <span className="text-xs text-slate-400 font-normal">/ {plan.maxMembers || 4}</span>
              </span>
            </div>
            <div className="p-2.5 sm:p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-center">
              <span className="text-[10px] text-emerald-300 font-bold block">مقاعد نشطة</span>
              <span className="text-base sm:text-lg font-black text-emerald-400 font-sans">{activeSeats}</span>
            </div>
            <div className="p-2.5 sm:p-3 rounded-2xl bg-slate-900/60 border border-slate-800 text-center">
              <span className="text-[10px] text-slate-400 font-bold block">عدد العملاء</span>
              <span className="text-base sm:text-lg font-black text-indigo-300 font-sans">{attachedAccounts.length}</span>
            </div>
          </div>

          {/* Segmented Filter & Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <div className="flex items-center p-0.5 bg-slate-900 rounded-xl border border-slate-800 text-xs font-bold">
              <button
                onClick={() => setFilter('all')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  filter === 'all' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                الكل ({attachedAccounts.length})
              </button>
              <button
                onClick={() => setFilter('active')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  filter === 'active' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                النشطون ({activeCount})
              </button>
              <button
                onClick={() => setFilter('expired')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  filter === 'expired' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                المنتهون ({expiredCount})
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-2.5" />
              <input
                type="text"
                placeholder="بحث بالاسم أو الهاتف..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full sm:w-56 bg-slate-900 border border-slate-800 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* Members List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-2.5">
          {zeroRevenueAccounts.length > 0 && (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-amber-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>يوجد {zeroRevenueAccounts.length} مشترك بقيمة 0 ج.م (بيانات قديمة مستوردة)</span>
              </div>
              {defaultSeatPrice > 0 && (
                <button
                  type="button"
                  onClick={handleFixZeroRevenue}
                  disabled={isSaving}
                  className="px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/30 rounded-xl text-[11px] font-black cursor-pointer transition-all shrink-0"
                >
                  {isSaving ? 'جارِ التحديث...' : `تطبيق سعر الخطة (${defaultSeatPrice.toLocaleString()} ج.م) للكل`}
                </button>
              )}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs font-bold">
              لا يوجد مشتركون مطابقون
            </div>
          ) : (
            filtered.map((acc) => {
              const isExpired = acc.statusInfo.status === 'expired';
              const isWarning = acc.statusInfo.status === 'warning';

              return (
                <div
                  key={acc.id}
                  className="p-3.5 rounded-2xl bg-slate-900/50 border border-slate-800/80 hover:border-slate-700 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                >
                  {/* Left: Avatar & Customer info */}
                  <div className="flex items-center gap-3">
                    <div 
                      onClick={() => {
                        const targetCust = customers.find(c => c.id === acc.customerId) || (acc.customer?.name ? acc.customer : null);
                        if (onViewCustomer && targetCust) {
                          onClose();
                          onViewCustomer(targetCust);
                        }
                      }}
                      className={`w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-xs shrink-0 ${
                        onViewCustomer ? 'cursor-pointer hover:bg-indigo-500/30 hover:scale-105 transition-all' : ''
                      }`}
                      title={onViewCustomer ? 'عرض كافة اشتراكات هذا العضو' : ''}
                    >
                      {acc.customer?.name ? acc.customer.name.slice(0, 1) : 'م'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 
                          onClick={() => {
                            const targetCust = customers.find(c => c.id === acc.customerId) || (acc.customer?.name ? acc.customer : null);
                            if (onViewCustomer && targetCust) {
                              onClose();
                              onViewCustomer(targetCust);
                            }
                          }}
                          className={`text-xs font-black text-white ${
                            onViewCustomer ? 'cursor-pointer hover:text-indigo-300 hover:underline transition-colors' : ''
                          }`}
                          title={onViewCustomer ? 'عرض كافة اشتراكات هذا العضو' : ''}
                        >
                          {acc.customer?.name || 'مشترك غير معروف'}
                        </h4>
                        {(acc.seatsCount || 1) > 1 && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-300 border border-amber-500/30 font-sans flex items-center gap-1">
                            <span>⭐ {acc.seatsCount} حسابات</span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-0.5 font-sans">
                        {acc.customer?.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-500" />
                            <span dir="ltr">{acc.customer.phone}</span>
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-slate-400">
                          <Calendar className="w-3 h-3 text-slate-500" />
                          <span>بدأ: {acc.startDate || '—'}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Revenue amount, Status Badge, and Action Buttons */}
                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <div className="text-left font-sans">
                      <span className="text-xs font-black text-white font-sans">
                        {acc.revenueAmount.toLocaleString()} ج.م
                      </span>
                      <span className="text-[10px] text-slate-400 block font-normal">
                        المدة: {acc.durationDays || 30} يوم
                        {(acc.seatsCount || 1) > 1 && (
                          <span className="text-indigo-400 font-bold mr-1">
                            ({Math.round(acc.revenueAmount / acc.seatsCount).toLocaleString()} ج.م/حساب)
                          </span>
                        )}
                      </span>
                    </div>

                    <span
                      className={`text-[10px] px-2.5 py-1 rounded-full font-bold flex items-center gap-1 ${
                        isExpired
                          ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                          : isWarning
                          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      <span className={`w-1 h-1 rounded-full ${isExpired ? 'bg-rose-400' : isWarning ? 'bg-amber-400' : 'bg-emerald-400'}`}></span>
                      <span>{acc.statusInfo.label}</span>
                      {!isExpired && <span className="font-sans">({acc.statusInfo.daysLeft}ي)</span>}
                    </span>

                    {/* Action Buttons: Edit, WhatsApp, Delete */}
                    <div className="flex items-center gap-1 pt-1 sm:pt-0">
                      {acc.customer?.phone && (
                        <a
                          href={`https://wa.me/${acc.customer.phone.replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10 transition-colors"
                          title="واتساب"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      )}

                      <button
                        onClick={() => {
                          let matchedPreset = 'custom';
                          const days = parseInt(acc.durationDays || 30);
                          if (days === 365 || days === 360) matchedPreset = 'yearly';
                          else if (days === 180) matchedPreset = 'semiAnnual';
                          else if (days === 90) matchedPreset = 'quarterly';
                          else if (days === 30) matchedPreset = 'monthly';

                          setEditingAcc({
                            ...acc,
                            seatsCount: parseInt(acc.seatsCount) || 1,
                            durationPreset: matchedPreset,
                            revenue: acc.revenueAmount,
                            price: acc.revenueAmount
                          });
                        }}
                        className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                        title="تعديل هذا الاشتراك"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleDeleteAccount(acc)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        title="حذف المشترك"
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
      </div>

      {/* Edit / Add Member Modal */}
      {editingAcc && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none">
          <div className="w-full max-w-md glass-panel-heavy rounded-3xl p-6 border border-white/10 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-black text-white">
                {editingAcc.id ? 'تعديل بيانات اشتراك المشترك' : 'إضافة مشترك جديد للخطة'}
              </h3>
              <button
                onClick={() => setEditingAcc(null)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="space-y-3.5">
              {/* Customer Selector */}
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">العميل *</label>
                <SearchableSelect
                  options={customerOptions}
                  value={editingAcc.customerId}
                  onChange={(val) => setEditingAcc({ ...editingAcc, customerId: val })}
                  placeholder="اختر أو ابحث عن العميل بالاسم أو الهاتف..."
                  searchPlaceholder="ابحث بالاسم الأول، الثاني، أو الهاتف..."
                  emptyMessage="لا يوجد عميل مطابق للبحث"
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
                      const unitPrice = getPlanSeatPrice(plan, editingAcc.durationPreset || 'yearly');
                      setEditingAcc(prev => ({
                        ...prev,
                        seatsCount: next,
                        revenue: unitPrice * next,
                        price: unitPrice * next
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
                      const unitPrice = getPlanSeatPrice(plan, editingAcc.durationPreset || 'yearly');
                      setEditingAcc(prev => ({
                        ...prev,
                        seatsCount: next,
                        revenue: unitPrice * next,
                        price: unitPrice * next
                      }));
                    }}
                    className="w-16 bg-slate-950 border border-slate-700 rounded-xl py-1 text-center text-xs font-bold text-white font-sans focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = (parseInt(editingAcc.seatsCount) || 1) + 1;
                      const unitPrice = getPlanSeatPrice(plan, editingAcc.durationPreset || 'yearly');
                      setEditingAcc(prev => ({
                        ...prev,
                        seatsCount: next,
                        revenue: unitPrice * next,
                        price: unitPrice * next
                      }));
                    }}
                    className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center text-sm cursor-pointer"
                  >
                    +
                  </button>
                  <span className="text-[10px] text-slate-400 mr-2 flex-1 text-left">
                    {(editingAcc.seatsCount || 1) > 1 ? `سيتم حجز ${editingAcc.seatsCount} مقاعد في الخطة` : 'يشغل مقعداً واحداً في الخطة'}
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
                          const unitPrice = getPlanSeatPrice(plan, preset.id);
                          setEditingAcc(prev => ({
                            ...prev,
                            durationPreset: preset.id,
                            durationDays: preset.days,
                            revenue: unitPrice * seats,
                            price: unitPrice * seats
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
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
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
                    value={editingAcc.durationDays || 365}
                    onChange={(e) => {
                      const days = parseInt(e.target.value) || 0;
                      setEditingAcc({ 
                        ...editingAcc, 
                        durationDays: days,
                        durationPreset: 'custom'
                      });
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>
              </div>

              {/* Warning if subscriber contract exceeds plan expiration */}
              {(() => {
                if (!editingAcc.startDate || !planExpiry.hasDates || !planExpiry.expiryDate) return null;
                const subStart = new Date(editingAcc.startDate);
                if (isNaN(subStart.getTime())) return null;
                const subEnd = new Date(subStart);
                subEnd.setDate(subEnd.getDate() + parseInt(editingAcc.durationDays || 30));
                const planEnd = new Date(planExpiry.expiryDate);

                if (subEnd > planEnd) {
                  const overDays = Math.ceil((subEnd.getTime() - planEnd.getTime()) / 86400000);
                  const remainingDaysInPlan = Math.max(1, Math.ceil((planEnd.getTime() - subStart.getTime()) / 86400000));

                  return (
                    <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs space-y-2">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold font-cairo">تنبيه: عقد المشترك يتجاوز مدة الخطة لدى المزود!</div>
                          <div className="text-[11px] text-slate-300 font-sans mt-0.5">
                            ينتهي اشتراك المشترك في <span className="text-white font-bold">{subEnd.toISOString().split('T')[0]}</span>، بينما تنتهي خطتك لدى المزود في <span className="text-white font-bold">{planExpiry.expiryDate}</span> (تجاوز بـ {overDays} يوم).
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAcc(prev => ({
                            ...prev,
                            durationDays: remainingDaysInPlan,
                            durationPreset: 'custom'
                          }));
                        }}
                        className="w-full py-1.5 px-3 rounded-xl bg-amber-600/30 hover:bg-amber-600/40 border border-amber-500/40 text-amber-100 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer font-cairo"
                      >
                        <Check className="w-3.5 h-3.5 text-amber-400" />
                        <span>قص مدة المشترك لتنتهي بدقة مع نهاية الخطة ({remainingDaysInPlan} يوم)</span>
                      </button>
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
                        {Math.round((editingAcc.revenue ?? editingAcc.price ?? 0) / editingAcc.seatsCount)} ج.م/حساب
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="any"
                    value={editingAcc.revenue ?? editingAcc.price ?? ''}
                    onChange={(e) => setEditingAcc({ 
                      ...editingAcc, 
                      revenue: parseFloat(e.target.value || 0),
                      price: parseFloat(e.target.value || 0)
                    })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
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
                    <span>تم التحصيل</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">ملاحظات الاشتراك</label>
                <textarea
                  rows="2"
                  value={editingAcc.notes || ''}
                  onChange={(e) => setEditingAcc({ ...editingAcc, notes: e.target.value })}
                  placeholder="ملاحظات الحساب أو التجديد..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                ></textarea>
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
                  {isSaving ? 'جارِ الحفظ...' : 'حفظ التعديل'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
