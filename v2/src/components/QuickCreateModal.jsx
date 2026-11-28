import React, { useState, useMemo, useEffect } from 'react';
import { 
  X, 
  CreditCard, 
  UserPlus, 
  Layers, 
  Check, 
  AlertTriangle, 
  Plus, 
  Calendar, 
  DollarSign, 
  Sparkles,
  ArrowRight,
  Briefcase,
  Building2
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { SearchableSelect } from './SearchableSelect';
import { LookupSelector } from './LookupSelector';
import { DURATION_PRESETS, getPlanSeatPrice, getPlanExpiryInfo, getPlanPriceLabel, getAccountStatus } from '../services/financials';

export const QuickCreateModal = ({ 
  isOpen, 
  onClose, 
  initialTab = 'subscription', // 'subscription' | 'customer' | 'plan'
  preselectedCustomer = null,
  preselectedPlan = null 
}) => {
  const { 
    customers = [], 
    plans = [], 
    accounts = [],
    platforms = [], 
    jobTitles = [],
    workplaces = [],
    saveAccount, 
    saveCustomer, 
    savePlan 
  } = useData();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [isSaving, setIsSaving] = useState(false);
  const [successToast, setSuccessToast] = useState('');

  // --------------------------------------------------------------------------
  // Tab 1: Subscription Form State
  // --------------------------------------------------------------------------
  const [subForm, setSubForm] = useState({
    customerId: '',
    servicePlanId: '',
    startDate: new Date().toISOString().split('T')[0],
    durationDays: 30,
    durationPreset: 'monthly',
    seatsCount: 1,
    price: '',
    isPaid: true,
    notes: ''
  });

  // --------------------------------------------------------------------------
  // Tab 2: Customer Form State
  // --------------------------------------------------------------------------
  const [custForm, setCustForm] = useState({
    name: '',
    phone: '',
    job: '',
    workplace: '',
    notes: ''
  });

  // --------------------------------------------------------------------------
  // Tab 3: Plan Form State
  // --------------------------------------------------------------------------
  const [planForm, setPlanForm] = useState({
    platformId: '',
    name: '',
    billingCycle: 'monthly',
    monthlyCost: '',
    yearlyCost: '',
    priceMonthly: '',
    priceYearly: '',
    maxMembers: 5,
    email: '',
    notes: '',
    startDate: new Date().toISOString().split('T')[0],
    renewalDays: 30
  });

  // Sync initial tab and preselected values when opening
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      if (preselectedCustomer) {
        setSubForm(prev => ({ ...prev, customerId: preselectedCustomer.id }));
      }
      if (preselectedPlan) {
        const unitPrice = getPlanSeatPrice(preselectedPlan, 'monthly');
        setSubForm(prev => ({ 
          ...prev, 
          servicePlanId: preselectedPlan.id,
          price: unitPrice || prev.price
        }));
      }
      if (!planForm.platformId && platforms.length > 0) {
        setPlanForm(prev => ({ ...prev, platformId: platforms[0].id }));
      }
    }
  }, [isOpen, initialTab, preselectedCustomer, preselectedPlan, platforms]);

  // Options for Dropdowns
  const customerOptions = useMemo(() => {
    return customers.map(c => ({
      value: c.id,
      label: c.name || 'بدون اسم',
      sublabel: [c.phone, c.workplace || c.job].filter(Boolean).join(' • '),
      phone: c.phone || '',
      extra: [c.job, c.workplace].filter(Boolean).join(' ')
    }));
  }, [customers]);

  const planOptions = useMemo(() => {
    return plans
      .filter(p => !p.isArchived && p.status !== 'archived')
      .map(p => {
        const plat = platforms.find(pl => pl.id === p.platformId);
        const priceLabel = getPlanPriceLabel(p);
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
            priceLabel
          ].filter(Boolean).join(' • '),
          extra: [plat?.name, p.email].filter(Boolean).join(' ')
        };
      });
  }, [plans, platforms, accounts]);

  const platformOptions = useMemo(() => {
    return platforms.filter(p => !p.isHidden).map(p => ({
      value: p.id,
      label: p.name,
      sublabel: p.category || '',
      extra: p.name
    }));
  }, [platforms]);

  // Auto calculate end date
  const subEndDate = useMemo(() => {
    if (!subForm.startDate || !subForm.durationDays) return '';
    const d = new Date(subForm.startDate);
    d.setDate(d.getDate() + parseInt(subForm.durationDays));
    return !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : '';
  }, [subForm.startDate, subForm.durationDays]);

  // Selected Plan info & Over-duration Check
  const selectedPlanInfo = useMemo(() => {
    if (!subForm.servicePlanId) return null;
    const plan = plans.find(p => p.id === subForm.servicePlanId);
    if (!plan) return null;
    const expiry = getPlanExpiryInfo(plan);
    let isOver = false;
    let overDays = 0;
    let remainingDaysInPlan = 0;

    if (subForm.startDate && expiry.hasDates && expiry.expiryDate) {
      const subStart = new Date(subForm.startDate);
      const subEnd = new Date(subStart);
      subEnd.setDate(subEnd.getDate() + parseInt(subForm.durationDays || 30));
      const planEnd = new Date(expiry.expiryDate);

      if (subEnd > planEnd) {
        isOver = true;
        overDays = Math.ceil((subEnd.getTime() - planEnd.getTime()) / 86400000);
        remainingDaysInPlan = Math.max(1, Math.ceil((planEnd.getTime() - subStart.getTime()) / 86400000));
      }
    }

    const activeSeatsUsed = accounts
      .filter(a => a.servicePlanId === plan.id && getAccountStatus(a).status !== 'expired')
      .reduce((sum, a) => sum + (parseInt(a.seatsCount) || 1), 0);
    const maxCapacity = parseInt(plan.maxMembers || 0);
    const requestedSeats = parseInt(subForm.seatsCount) || 1;
    const willOverbook = maxCapacity > 0 && (activeSeatsUsed + requestedSeats) > maxCapacity;

    return { plan, expiry, isOver, overDays, remainingDaysInPlan, activeSeatsUsed, maxCapacity, willOverbook };
  }, [subForm.servicePlanId, subForm.startDate, subForm.durationDays, subForm.seatsCount, plans, accounts]);

  // --------------------------------------------------------------------------
  // Handlers
  // --------------------------------------------------------------------------

  // Select Plan -> auto-fill price
  const handleSelectPlan = (planId) => {
    const selPlan = plans.find(p => p.id === planId);
    const unitPrice = selPlan ? getPlanSeatPrice(selPlan, subForm.durationPreset || 'monthly') : 0;
    const seats = parseInt(subForm.seatsCount) || 1;
    setSubForm(prev => ({
      ...prev,
      servicePlanId: planId,
      price: unitPrice ? unitPrice * seats : prev.price
    }));
  };

  // Select Duration Preset
  const handleSelectPreset = (preset) => {
    const selPlan = plans.find(p => p.id === subForm.servicePlanId);
    const unitPrice = getPlanSeatPrice(selPlan, preset.id);
    const seats = parseInt(subForm.seatsCount) || 1;
    setSubForm(prev => ({
      ...prev,
      durationPreset: preset.id,
      durationDays: preset.days,
      price: unitPrice ? unitPrice * seats : prev.price
    }));
  };

  // Adjust Seats
  const handleSeatsChange = (delta) => {
    const next = Math.max(1, (parseInt(subForm.seatsCount) || 1) + delta);
    const selPlan = plans.find(p => p.id === subForm.servicePlanId);
    const unitPrice = getPlanSeatPrice(selPlan, subForm.durationPreset || 'monthly');
    setSubForm(prev => ({
      ...prev,
      seatsCount: next,
      price: unitPrice ? unitPrice * next : prev.price
    }));
  };

  // Submit Subscription
  const handleSubmitSubscription = async (e) => {
    e.preventDefault();
    if (!subForm.customerId) {
      alert('يرجى اختيار العميل');
      return;
    }
    if (!subForm.servicePlanId) {
      alert('يرجى اختيار الخطة');
      return;
    }

    setIsSaving(true);
    try {
      const cust = customers.find(c => c.id === subForm.customerId);
      const seats = parseInt(subForm.seatsCount) || 1;
      const priceVal = parseFloat(subForm.price || 0);

      const payload = {
        customerId: subForm.customerId,
        customerName: cust?.name || '',
        servicePlanId: subForm.servicePlanId,
        startDate: subForm.startDate,
        durationDays: parseInt(subForm.durationDays || 30),
        seatsCount: seats,
        price: priceVal,
        revenue: priceVal,
        isPaid: subForm.isPaid !== false,
        notes: subForm.notes || '',
        createdAt: new Date().toISOString()
      };

      await saveAccount(payload);
      setSuccessToast('تم تسجيل الاشتراك بنجاح ✨');
      setTimeout(() => {
        setSuccessToast('');
        onClose();
      }, 700);
    } catch (err) {
      alert('خطأ أثناء الحفظ: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Submit Customer (and immediately link into subscription tab)
  const handleSubmitCustomer = async (e) => {
    e.preventDefault();
    if (!custForm.name.trim()) return;

    setIsSaving(true);
    try {
      const newCustId = 'cust_' + Date.now();
      const payload = {
        id: newCustId,
        ...custForm,
        createdAt: new Date().toISOString()
      };
      await saveCustomer(payload);

      // Auto switch to subscription tab with this customer selected!
      setSubForm(prev => ({ ...prev, customerId: newCustId }));
      setCustForm({ name: '', phone: '', job: '', workplace: '', notes: '' });
      setSuccessToast(`تمت إضافة العميل "${payload.name}"! تم التحويل للاشتراك...`);
      setTimeout(() => {
        setSuccessToast('');
        setActiveTab('subscription');
      }, 800);
    } catch (err) {
      alert('خطأ أثناء إضافة العميل: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  // Submit Plan (and immediately link into subscription tab)
  const handleSubmitPlan = async (e) => {
    e.preventDefault();
    if (!planForm.name.trim() || !planForm.platformId) return;

    setIsSaving(true);
    try {
      const newPlanId = 'plan_' + Date.now();
      const monthlyCost = parseFloat(planForm.monthlyCost || 0);
      const yearlyCost = parseFloat(planForm.yearlyCost || (monthlyCost * 12));
      const priceMonthly = parseFloat(planForm.priceMonthly || 0);
      const priceYearly = parseFloat(planForm.priceYearly || (priceMonthly * 12));

      const payload = {
        id: newPlanId,
        platformId: planForm.platformId,
        name: planForm.name,
        billingCycle: planForm.billingCycle,
        monthlyCost,
        yearlyCost,
        priceMonthly,
        priceYearly,
        maxMembers: parseInt(planForm.maxMembers || 5),
        email: planForm.email || '',
        notes: planForm.notes || '',
        startDate: planForm.startDate,
        renewalDays: parseInt(planForm.renewalDays || 30),
        status: 'active',
        isArchived: false,
        createdAt: new Date().toISOString()
      };

      await savePlan(payload);

      // Auto switch to subscription tab with this plan selected!
      setSubForm(prev => ({ 
        ...prev, 
        servicePlanId: newPlanId,
        price: priceMonthly || prev.price
      }));
      setPlanForm({
        platformId: platforms[0]?.id || '',
        name: '',
        billingCycle: 'monthly',
        monthlyCost: '',
        yearlyCost: '',
        priceMonthly: '',
        priceYearly: '',
        maxMembers: 5,
        email: '',
        notes: '',
        startDate: new Date().toISOString().split('T')[0],
        renewalDays: 30
      });
      setSuccessToast(`تمت إضافة الخطة "${payload.name}"! تم التحويل للاشتراك...`);
      setTimeout(() => {
        setSuccessToast('');
        setActiveTab('subscription');
      }, 800);
    } catch (err) {
      alert('خطأ أثناء إضافة الخطة: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/90 select-none animate-in">
      <div 
        className="fixed inset-0 -z-10" 
        onClick={onClose} 
      />

      <div className="w-full max-w-lg bg-[#0a0f1d] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Header & iOS-Style Segmented Tabs */}
        <div className="p-4 sm:p-5 border-b border-slate-800/80 bg-slate-900/70 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center text-xs font-black shadow-inner">
                +
              </span>
              <h3 className="text-base font-black text-white">إضافة سريعة</h3>
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Segmented Control Pills */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950/80 rounded-2xl border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('subscription')}
              className={`py-2 px-1.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'subscription'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>اشتراك جديد</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('customer')}
              className={`py-2 px-1.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'customer'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>عميل جديد</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('plan')}
              className={`py-2 px-1.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'plan'
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>خطة جديدة</span>
            </button>
          </div>
        </div>

        {/* Success Toast Banner */}
        {successToast && (
          <div className="bg-emerald-500/15 border-b border-emerald-500/30 px-4 py-2.5 flex items-center gap-2 text-emerald-300 text-xs font-bold animate-pulse">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successToast}</span>
          </div>
        )}

        {/* Forms Body Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* ================================================================ */}
          {/* TAB 1: NEW SUBSCRIPTION (Ultra Fast) */}
          {/* ================================================================ */}
          {activeTab === 'subscription' && (
            <form onSubmit={handleSubmitSubscription} className="space-y-3.5">
              {/* Customer Selector with quick create button */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-black text-slate-300">العميل *</label>
                  <button
                    type="button"
                    onClick={() => setActiveTab('customer')}
                    className="text-[10px] text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-2.5 h-2.5" />
                    <span>عميل غير موجود؟ أنشئه الآن</span>
                  </button>
                </div>
                <SearchableSelect
                  options={customerOptions}
                  value={subForm.customerId}
                  onChange={(val) => setSubForm({ ...subForm, customerId: val })}
                  placeholder="ابحث بالاسم أو الهاتف..."
                  searchPlaceholder="اكتب اسم العميل أو رقمه..."
                  emptyMessage="لا يوجد عميل بهذا الاسم"
                  required
                />
              </div>

              {/* Plan Selector with quick create button */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-black text-slate-300">الخطة / الحساب *</label>
                  <button
                    type="button"
                    onClick={() => setActiveTab('plan')}
                    className="text-[10px] text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-2.5 h-2.5" />
                    <span>خطة جديدة؟</span>
                  </button>
                </div>
                <SearchableSelect
                  options={planOptions}
                  value={subForm.servicePlanId}
                  onChange={handleSelectPlan}
                  placeholder="اختر المنصة / الخطة..."
                  searchPlaceholder="ابحث باسم الخطة أو المنصة..."
                  emptyMessage="لا توجد خطة مطابقة"
                  required
                />
              </div>

              {/* Quick Duration Presets - 4 Instant Buttons */}
              <div>
                <label className="block text-[11px] font-black text-slate-300 mb-1.5">المدة المقترحة</label>
                <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-900/90 rounded-2xl border border-slate-800">
                  {DURATION_PRESETS.filter(p => p.id !== 'custom').map(preset => {
                    const isSelected = subForm.durationPreset === preset.id || (!subForm.durationPreset && parseInt(subForm.durationDays) === preset.days);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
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

              {/* Overbooking Capacity Alert */}
              {selectedPlanInfo?.willOverbook && (
                <div className="p-2.5 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-[11px] font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>
                    تنبيه تجاوز السعة: المحجوز حالياً ({selectedPlanInfo.activeSeatsUsed}) + المطلوب ({subForm.seatsCount || 1}) يتجاوز سعة الخطة ({selectedPlanInfo.maxCapacity} مقعد).
                  </span>
                </div>
              )}

              {/* Seats Counter & Stepper */}
              <div className="p-2.5 rounded-2xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black text-white">عدد المقاعد:</span>
                  <span className="text-[10px] text-indigo-300 font-bold font-sans">
                    {(subForm.seatsCount || 1) > 1 ? `${subForm.seatsCount} حسابات` : 'حساب واحد'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSeatsChange(-1)}
                    className="w-7 h-7 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center text-sm cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={subForm.seatsCount || 1}
                    onChange={(e) => {
                      const count = Math.max(1, parseInt(e.target.value) || 1);
                      const selPlan = plans.find(p => p.id === subForm.servicePlanId);
                      const unitPrice = getPlanSeatPrice(selPlan, subForm.durationPreset || 'monthly');
                      setSubForm(prev => ({
                        ...prev,
                        seatsCount: count,
                        price: unitPrice ? unitPrice * count : prev.price
                      }));
                    }}
                    className="w-12 bg-slate-950 border border-slate-700 rounded-xl py-1 text-center text-xs font-black text-white font-sans focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleSeatsChange(1)}
                    className="w-7 h-7 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center text-sm cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Start Date & Days */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">تاريخ البدء</label>
                  <input
                    type="date"
                    required
                    value={subForm.startDate}
                    onChange={(e) => setSubForm({ ...subForm, startDate: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-300">المدة (أيام)</label>
                    {subEndDate && (
                      <span className="text-[9px] text-emerald-400 font-bold font-sans">
                        ينتهي: {subEndDate}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    value={subForm.durationDays || 30}
                    onChange={(e) => setSubForm({ 
                      ...subForm, 
                      durationDays: parseInt(e.target.value || 30),
                      durationPreset: 'custom'
                    })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>
              </div>

              {/* Start Date & Days End */}

              {/* Amount & Paid Checkbox */}
              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-[11px] font-black text-slate-300 mb-1">المبلغ المطلوب (ج.م) *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={subForm.price}
                    onChange={(e) => setSubForm({ ...subForm, price: e.target.value })}
                    placeholder="0"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans font-bold"
                  />
                </div>

                <div className="pt-4 flex items-center">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-black text-slate-200">
                    <input
                      type="checkbox"
                      checked={subForm.isPaid}
                      onChange={(e) => setSubForm({ ...subForm, isPaid: e.target.checked })}
                      className="w-4 h-4 rounded text-indigo-600 bg-slate-900 border-slate-700 focus:ring-0"
                    />
                    <span>تم تحصيل المبلغ</span>
                  </label>
                </div>
              </div>

              {/* Notes / Profile */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">ملاحظات / البروفايل (اختياري)</label>
                <input
                  type="text"
                  value={subForm.notes}
                  onChange={(e) => setSubForm({ ...subForm, notes: e.target.value })}
                  placeholder="بروفايل 2، اكونت رقم كذا..."
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-black shadow-lg shadow-indigo-600/30 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSaving ? 'جارِ الحفظ...' : 'حفظ الاشتراك الآن'}
                </button>
              </div>
            </form>
          )}

          {/* ================================================================ */}
          {/* TAB 2: NEW CUSTOMER */}
          {/* ================================================================ */}
          {activeTab === 'customer' && (
            <form onSubmit={handleSubmitCustomer} className="space-y-3.5">
              <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0 text-indigo-400" />
                <span>بعد حفظ العميل، سيتم نقله فوراً لنموذج الاشتراك لتسجيله دون خطوات إضافية.</span>
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-300 mb-1">اسم العميل *</label>
                <input
                  type="text"
                  required
                  value={custForm.name}
                  onChange={(e) => setCustForm({ ...custForm, name: e.target.value })}
                  placeholder="الاسم بالكامل..."
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-300 mb-1">رقم الهاتف (واتساب)</label>
                <input
                  type="tel"
                  dir="ltr"
                  value={custForm.phone}
                  onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })}
                  placeholder="01xxxxxxxxx"
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                />
              </div>

              {/* Multi-Select Job Title with Settings Lookups */}
              <LookupSelector
                label="المسمى الوظيفي"
                icon={Briefcase}
                options={jobTitles}
                value={custForm.job}
                onChange={(val) => setCustForm({ ...custForm, job: val })}
                placeholder="اختر مسمى وظيفي أو اكتب..."
              />

              {/* Multi-Select Workplace with Settings Lookups */}
              <LookupSelector
                label="جهة العمل / المؤسسة"
                icon={Building2}
                options={workplaces}
                value={custForm.workplace}
                onChange={(val) => setCustForm({ ...custForm, workplace: val })}
                placeholder="اختر جهة العمل أو اكتب..."
              />

              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">ملاحظات العميل</label>
                <input
                  type="text"
                  value={custForm.notes}
                  onChange={(e) => setCustForm({ ...custForm, notes: e.target.value })}
                  placeholder="أي ملاحظات إضافية..."
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-black shadow-lg shadow-indigo-600/30 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSaving ? 'جارِ الحفظ...' : 'حفظ العميل والانتقال للاشتراك'}
                </button>
              </div>
            </form>
          )}

          {/* ================================================================ */}
          {/* TAB 3: NEW PLAN */}
          {/* ================================================================ */}
          {activeTab === 'plan' && (
            <form onSubmit={handleSubmitPlan} className="space-y-3.5">
              <div className="p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0 text-indigo-400" />
                <span>بعد حفظ الخطة، سيتم تحديدها فوراً لتسجيل اشتراكات العملاء عليها.</span>
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-300 mb-1">المنصة التابعة لها *</label>
                <SearchableSelect
                  options={platformOptions}
                  value={planForm.platformId}
                  onChange={(val) => setPlanForm({ ...planForm, platformId: val })}
                  placeholder="اختر المنصة..."
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-black text-slate-300 mb-1">اسم الخطة / الحساب *</label>
                <input
                  type="text"
                  required
                  value={planForm.name}
                  onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                  placeholder="مثال: حساب برو سنوي - 5 مقاعد"
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">دورة دفع المنصة</label>
                  <select
                    value={planForm.billingCycle}
                    onChange={(e) => setPlanForm({ ...planForm, billingCycle: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="monthly">أدفع شهرياً</option>
                    <option value="yearly">أدفع سنوياً</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    {planForm.billingCycle === 'yearly' ? 'التكلفة السنوية عليك (ج.م)' : 'التكلفة الشهرية عليك (ج.م)'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={planForm.billingCycle === 'yearly' ? planForm.yearlyCost : planForm.monthlyCost}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (planForm.billingCycle === 'yearly') {
                        setPlanForm({ ...planForm, yearlyCost: val, monthlyCost: val ? Math.round(val / 12) : '' });
                      } else {
                        setPlanForm({ ...planForm, monthlyCost: val, yearlyCost: val ? Math.round(val * 12) : '' });
                      }
                    }}
                    placeholder="ما تدفعه فعلياً"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">سعر البيع الشهري للمقعد</label>
                  <input
                    type="number"
                    step="any"
                    value={planForm.priceMonthly}
                    onChange={(e) => setPlanForm({ ...planForm, priceMonthly: e.target.value })}
                    placeholder="اختياري (مثلاً 120)"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">سعر البيع السنوي للمقعد</label>
                  <input
                    type="number"
                    step="any"
                    value={planForm.priceYearly}
                    onChange={(e) => setPlanForm({ ...planForm, priceYearly: e.target.value })}
                    placeholder="اختياري (مثلاً 1200)"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">الحد الأقصى للمقاعد</label>
                  <input
                    type="number"
                    min="1"
                    value={planForm.maxMembers}
                    onChange={(e) => setPlanForm({ ...planForm, maxMembers: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">إيميل الأكونت المرجعي</label>
                  <input
                    type="email"
                    dir="ltr"
                    value={planForm.email}
                    onChange={(e) => setPlanForm({ ...planForm, email: e.target.value })}
                    placeholder="account@gmail.com"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-black shadow-lg shadow-indigo-600/30 cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isSaving ? 'جارِ الحفظ...' : 'حفظ الخطة والانتقال للاشتراك'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

