import React, { useState, useMemo } from 'react';
import { 
  X, 
  Plus, 
  Calendar, 
  CreditCard, 
  RefreshCw, 
  MessageCircle, 
  Trash2, 
  Edit3, 
  Phone, 
  Building2, 
  Briefcase, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Layers, 
  ExternalLink,
  ChevronLeft
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { SearchableSelect } from './SearchableSelect';
import { ModalSheet } from './ModalSheet';
import { DURATION_PRESETS, getPlanSeatPrice, getPlanPriceLabel } from '../services/financials';
import { formatArabicDays } from '../utils/uiFormatters';

export const CustomerSubscriptionsModal = ({ 
  isOpen, 
  onClose, 
  customer, 
  onNavigateToSubscriptions,
  onViewPlan,
  onOpenQuickCreate 
}) => {
  const { 
    accounts = [], 
    plans = [], 
    platforms = [], 
    getAccountStatus, 
    saveAccount,
    renewAccountWithHistory,
    deleteAccount 
  } = useData();

  const [activeFilter, setActiveFilter] = useState('all'); // all | active | expired
  const [editingAcc, setEditingAcc] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Searchable plan options for adding/editing
  const planOptions = useMemo(() => {
    return plans.map(p => {
      const plat = platforms.find(pl => pl.id === p.platformId);
      const priceLabel = getPlanPriceLabel(p);
      return {
        value: p.id,
        label: p.name || 'خطة بدون اسم',
        sublabel: [plat?.name, priceLabel].filter(Boolean).join(' • '),
        extra: plat?.name || ''
      };
    });
  }, [plans, platforms]);

  if (!isOpen || !customer) return null;

  // Filter accounts belonging to this customer
  const customerAccounts = accounts.filter(a => a.customerId === customer.id);

  // Enrich with status and plan info
  const enrichedAccounts = customerAccounts.map(acc => {
    const plan = plans.find(p => p.id === acc.servicePlanId);
    const platform = platforms.find(pl => pl.id === plan?.platformId);
    const statusInfo = getAccountStatus ? getAccountStatus(acc) : { label: 'نشط', status: 'active', daysLeft: 30 };
    const priceVal = parseFloat(acc.price || acc.revenue || 0);

    return {
      ...acc,
      plan,
      platform,
      statusInfo,
      priceVal
    };
  });

  const filteredAccounts = enrichedAccounts.filter(acc => {
    if (activeFilter === 'active') return acc.statusInfo.status !== 'expired';
    if (activeFilter === 'expired') return acc.statusInfo.status === 'expired';
    return true;
  });

  // Calculate metrics
  const totalSubs = customerAccounts.length;
  const activeSubs = enrichedAccounts.filter(a => a.statusInfo.status !== 'expired').length;
  const expiredSubs = enrichedAccounts.filter(a => a.statusInfo.status === 'expired').length;
  const totalPaid = enrichedAccounts.reduce((sum, a) => sum + a.priceVal, 0);
  const totalSeats = customerAccounts.reduce((sum, a) => sum + (parseInt(a.seatsCount) || 1), 0);

  // Handle Quick 1-Click Renewal
  const handleQuickRenew = async (acc) => {
    const plan = acc.plan;
    const currentPrice = acc.priceVal;
    const durationDays = parseInt(acc.durationDays) || 30;

    const confirmMsg = `تجديد سريع لاشتراك: ${plan?.name || 'الخدمة'}\nالمدة: ${durationDays} يوم\nالقيمة: ${currentPrice} ج.م\n\nهل ترغب في بدء التجديد من اليوم وتأكيد الدفع؟`;
    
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
  };

  // Handle Delete
  const handleDelete = async (acc) => {
    if (confirm(`حذف هذا الاشتراك (${acc.plan?.name || 'الاشتراك'}) نهائياً؟`)) {
      await deleteAccount(acc.id);
    }
  };

  // Handle Save
  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (!editingAcc) return;
    setIsSaving(true);
    try {
      const seats = parseInt(editingAcc.seatsCount) || 1;
      const price = parseFloat(editingAcc.price || editingAcc.revenue || 0);
      await saveAccount({
        ...editingAcc,
        customerId: customer.id,
        customerName: customer.name,
        seatsCount: seats,
        price,
        revenue: price,
        durationDays: parseInt(editingAcc.durationDays || 30)
      });
      setEditingAcc(null);
    } catch (err) {
      alert('خطأ أثناء الحفظ: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // WhatsApp formatted subscription sharing
  const getWhatsAppShareUrl = (acc) => {
    if (!customer.phone) return null;
    const cleanPhone = customer.phone.replace(/[^0-9]/g, '');
    const planName = acc.plan?.name || 'الاشتراك';
    const statusText = acc.statusInfo.status === 'expired' 
      ? `منتهي الصلاحية` 
      : `نشط (متبقي ${acc.statusInfo.daysLeft || 0} يوم)`;

    const text = encodeURIComponent(
      `أهلاً بك أ. ${customer.name} 👋\n` +
      `تفاصيل اشتراككم في: *${planName}*\n` +
      `• تاريخ البدء: ${acc.startDate || '—'}\n` +
      `• الحالة: ${statusText}\n` +
      `• القيمة: ${acc.priceVal.toLocaleString()} ج.م\n\n` +
      `شكراً لثقتكم بنا ✨`
    );

    return `https://wa.me/${cleanPhone}?text=${text}`;
  };

  return (
    <>
      <ModalSheet
        isOpen={isOpen && !!customer}
        onClose={onClose}
        maxWidthClass="max-w-3xl"
        zIndexClass="z-[80]"
      >
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Top Header */}
          <div className="p-4 sm:p-5 border-b border-slate-800/80 bg-slate-900/60 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5">
            {/* Avatar Initial Ring */}
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-violet-500/30 border border-indigo-500/30 flex items-center justify-center text-indigo-300 font-black text-base shadow-lg shrink-0">
              {customer.name?.slice(0, 2) || 'عم'}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-white">{customer.name}</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-sans">
                  {totalSubs} اشتراك • {totalSeats} مقعد
                </span>
              </div>

              {/* Subtitle details: Phone, Job, Workplace */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-400">
                {customer.phone && (
                  <div className="flex items-center gap-1.5 font-sans">
                    <a 
                      href={`tel:${customer.phone}`} 
                      dir="ltr"
                      className="hover:text-white transition-colors"
                    >
                      {customer.phone}
                    </a>
                    <a
                      href={`https://wa.me/${customer.phone.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-400 hover:text-emerald-300 inline-flex items-center"
                      title="مراسلة واتساب"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}

                {customer.job && (
                  <span className="flex items-center gap-1 text-slate-400">
                    <Briefcase className="w-3 h-3 text-slate-500" />
                    <span>{customer.job}</span>
                  </span>
                )}

                {customer.workplace && (
                  <span className="flex items-center gap-1 text-slate-400">
                    <Building2 className="w-3 h-3 text-slate-500" />
                    <span>{customer.workplace}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (onOpenQuickCreate) {
                  onClose();
                  onOpenQuickCreate('subscription', customer);
                } else {
                  setEditingAcc({
                    customerId: customer.id,
                    customerName: customer.name,
                    servicePlanId: plans[0]?.id || '',
                    startDate: new Date().toISOString().split('T')[0],
                    durationDays: 30,
                    seatsCount: 1,
                    price: plans[0]?.priceMonthly || 0,
                    revenue: plans[0]?.priceMonthly || 0,
                    isPaid: true,
                    notes: ''
                  });
                }
              }}
              className="px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl text-xs font-black flex items-center gap-1 transition-all shadow-md shadow-indigo-600/30 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">اشتراك جديد</span>
            </button>

            <button 
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Financial KPI Summary for this Customer */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-4 bg-slate-900/40 border-b border-slate-800/80">
          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col">
            <span className="text-[10px] text-slate-400 font-bold">إجمالي الاشتراكات</span>
            <span className="text-base font-black text-white font-sans">{totalSubs}</span>
          </div>

          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex flex-col">
            <span className="text-[10px] text-emerald-400 font-bold">الاشتراكات النشطة</span>
            <span className="text-base font-black text-emerald-400 font-sans">{activeSubs}</span>
          </div>

          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 flex flex-col">
            <span className="text-[10px] text-rose-400 font-bold">الاشتراكات المنتهية</span>
            <span className="text-base font-black text-rose-400 font-sans">{expiredSubs}</span>
          </div>

          <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex flex-col">
            <span className="text-[10px] text-indigo-400 font-bold">إجمالي المدفوعات</span>
            <span className="text-base font-black text-indigo-300 font-sans">{totalPaid.toLocaleString()} ج.م</span>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="px-5 pt-3 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setActiveFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeFilter === 'all'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              الكل ({totalSubs})
            </button>
            <button
              onClick={() => setActiveFilter('active')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeFilter === 'active'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              النشطة ({activeSubs})
            </button>
            <button
              onClick={() => setActiveFilter('expired')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeFilter === 'expired'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              المنتهية ({expiredSubs})
            </button>
          </div>

          {onNavigateToSubscriptions && (
            <button
              onClick={() => onNavigateToSubscriptions(customer.name)}
              className="text-[11px] text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1 cursor-pointer"
            >
              <span>فتح في جدول الاشتراكات</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Subscriptions List Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filteredAccounts.length === 0 ? (
            <div className="py-12 text-center text-slate-500 text-xs font-bold space-y-3">
              <p>لا توجد اشتراكات في هذا التصنيف</p>
              <button
                onClick={() => setEditingAcc({
                  customerId: customer.id,
                  customerName: customer.name,
                  servicePlanId: plans[0]?.id || '',
                  startDate: new Date().toISOString().split('T')[0],
                  durationDays: 30,
                  seatsCount: 1,
                  price: plans[0]?.priceMonthly || 0,
                  revenue: plans[0]?.priceMonthly || 0,
                  isPaid: true,
                  notes: ''
                })}
                className="px-4 py-2 rounded-xl bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600 hover:text-white border border-indigo-500/30 text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة أول اشتراك لهذا العميل</span>
              </button>
            </div>
          ) : (
            filteredAccounts.map(acc => {
              const isExpired = acc.statusInfo.status === 'expired';
              const waUrl = getWhatsAppShareUrl(acc);

              return (
                <div 
                  key={acc.id}
                  className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isExpired 
                      ? 'bg-rose-950/10 border-rose-900/30 hover:border-rose-700/40' 
                      : 'bg-slate-900/60 border-slate-800/80 hover:border-indigo-500/30'
                  }`}
                >
                  {/* Left info: Plan name, Platform, Dates, Notes */}
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {acc.platform && (
                        <span 
                          className="w-2.5 h-2.5 rounded-full shrink-0" 
                          style={{ backgroundColor: acc.platform.color || '#6366f1' }}
                          title={acc.platform.name}
                        />
                      )}
                      <h4 className="font-black text-white text-xs sm:text-sm truncate">
                        {acc.plan?.name || 'خدمة غير محددة'}
                      </h4>

                      {/* Interactive Plan components link */}
                      {acc.plan && onViewPlan && (
                        <button
                          onClick={() => {
                            onClose();
                            onViewPlan(acc.plan);
                          }}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 font-bold flex items-center gap-1 cursor-pointer transition-colors"
                          title="عرض مقاعد ومكونات هذه الخطة"
                        >
                          <Layers className="w-2.5 h-2.5" />
                          <span>مكونات الخطة</span>
                        </button>
                      )}

                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        isExpired 
                          ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30' 
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      }`}>
                        {acc.statusInfo.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 font-sans">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-500" />
                        <span>بدأ: {acc.startDate || '—'}</span>
                      </span>
                      <span>•</span>
                      <span>المدة: {formatArabicDays(acc.durationDays || 30)}</span>
                      {acc.seatsCount > 1 && (
                        <>
                          <span>•</span>
                          <span className="text-amber-400 font-bold">{acc.seatsCount} مقاعد</span>
                        </>
                      )}
                      <span>•</span>
                      <span className="font-bold text-emerald-400 font-sans">{acc.priceVal.toLocaleString()} ج.م</span>
                    </div>

                    {acc.notes && (
                      <p className="text-[10px] text-slate-400 bg-slate-950/50 px-2 py-1 rounded-lg border border-slate-800/60 inline-block">
                        {acc.notes}
                      </p>
                    )}
                  </div>

                  {/* Right actions: 1-Click Renew, WhatsApp, Edit, Delete */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    {/* Quick 1-Click Renew */}
                    <button
                      onClick={() => handleQuickRenew(acc)}
                      disabled={isSaving}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-600/15 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                      title="تجديد سريع للاشتراك"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>تجديد</span>
                    </button>

                    {/* WhatsApp share */}
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 rounded-xl bg-slate-800 hover:bg-emerald-600/20 text-slate-300 hover:text-emerald-400 transition-colors"
                        title="إرسال تفاصيل الاشتراك بالواتساب"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </a>
                    )}

                    {/* Edit */}
                    <button
                      onClick={() => setEditingAcc(acc)}
                      className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                      title="تعديل الاشتراك"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => handleDelete(acc)}
                      className="p-1.5 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                      title="حذف الاشتراك"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
        </div>
      </ModalSheet>

      {/* Edit / Create Subscription Nested Sheet (z-[90]) */}
      <ModalSheet
        isOpen={!!editingAcc}
        onClose={() => setEditingAcc(null)}
        maxWidthClass="max-w-md"
        zIndexClass="z-[90]"
      >
        {editingAcc && (
          <div className="p-6 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h4 className="text-sm font-black text-white">
                {editingAcc.id ? 'تعديل اشتراك العميل' : 'إضافة اشتراك جديد'}
              </h4>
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
                <label className="block text-[11px] font-bold text-slate-300 mb-1">الخطة / الحساب *</label>
                <SearchableSelect
                  options={planOptions}
                  value={editingAcc.servicePlanId || ''}
                  onChange={(val) => {
                    const selPlan = plans.find(p => p.id === val);
                    if (editingAcc.id) {
                      setEditingAcc({ ...editingAcc, servicePlanId: val });
                    } else {
                      const suggestedPrice = selPlan ? getPlanSeatPrice(selPlan, 'yearly') : 0;
                      setEditingAcc({
                        ...editingAcc,
                        servicePlanId: val,
                        price: suggestedPrice || editingAcc.price || 0,
                        revenue: suggestedPrice || editingAcc.price || 0
                      });
                    }
                  }}
                  placeholder="اختر الخطة..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">تاريخ البدء *</label>
                  <input
                    type="date"
                    required
                    value={editingAcc.startDate || ''}
                    onChange={(e) => setEditingAcc({ ...editingAcc, startDate: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">المدة (أيام)</label>
                  <select
                    value={editingAcc.durationDays || 30}
                    onChange={(e) => setEditingAcc({ ...editingAcc, durationDays: parseInt(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  >
                    {DURATION_PRESETS.map(preset => (
                      <option key={preset.days} value={preset.days}>
                        {preset.label} ({preset.days} يوم)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">عدد المقاعد</label>
                  <input
                    type="number"
                    min="1"
                    value={editingAcc.seatsCount || 1}
                    onChange={(e) => setEditingAcc({ ...editingAcc, seatsCount: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">المبلغ المطلوب (ج.م)</label>
                  <input
                    type="number"
                    step="any"
                    value={editingAcc.price ?? editingAcc.revenue ?? ''}
                    onChange={(e) => setEditingAcc({ ...editingAcc, price: e.target.value, revenue: e.target.value })}
                    placeholder="0"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">ملاحظات / اسم البروفايل</label>
                <input
                  type="text"
                  value={editingAcc.notes || ''}
                  onChange={(e) => setEditingAcc({ ...editingAcc, notes: e.target.value })}
                  placeholder="بروفايل 2، حساب خاص، إلخ..."
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isPaidSubModal"
                  checked={editingAcc.isPaid !== false}
                  onChange={(e) => setEditingAcc({ ...editingAcc, isPaid: e.target.checked })}
                  className="w-4 h-4 rounded text-indigo-600 bg-slate-900 border-slate-700"
                />
                <label htmlFor="isPaidSubModal" className="text-xs text-slate-300 font-bold cursor-pointer">
                  تم استلام المبلغ (مدفوع)
                </label>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAcc(null)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? 'جارِ الحفظ...' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        )}
      </ModalSheet>
    </>
  );
};

