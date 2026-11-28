import React, { useState, useEffect, useMemo } from 'react';
import { X, Check, Layers, DollarSign, Eye, EyeOff, Clock, TrendingUp, RotateCcw, Trash2 } from 'lucide-react';
import { useData } from '../context/DataContext';
import { SearchableSelect } from './SearchableSelect';
import { InfoTip } from './InfoTip';
import { resolvePlatformInfo } from '../services/financials';

export const PlanModal = ({ isOpen, onClose, editingPlan = null, templatePlan = null }) => {
  const { platforms = [], savePlan } = useData();

  const [activeTab, setActiveTab] = useState('plan'); // 'plan' | 'pricing'
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Dedicated "Provider Price Changed" mini-tool state
  const [showRateChangeBox, setShowRateChangeBox] = useState(false);
  const [rateChangeForm, setRateChangeForm] = useState({
    newCost: '',
    billingCycle: 'monthly',
    effectiveDate: new Date().toISOString().split('T')[0],
    note: ''
  });

  // Local editable costHistory & costPeriods so user can clean mistakes or add official rate changes
  const [costHistory, setCostHistory] = useState([]);
  const [costPeriods, setCostPeriods] = useState([]);

  const [formData, setFormData] = useState({
    platformId: '',
    name: '',
    planType: 'family', // 'family' | 'group' | 'private'
    maxMembers: 5,
    status: 'active',
    isArchived: false,

    // Real Provider Payment
    billingCycle: 'monthly', // 'monthly' | 'yearly'
    activeCostInput: '',

    // Suggested Subscriber Sale Prices (per seat)
    priceMonthly: '',
    priceQuarterly: '',
    priceSemiAnnual: '',
    priceYearly: '',

    // Master Account Reference
    email: '',
    password: '',
    notes: ''
  });

  // Available unique & non-hidden platforms for dropdown
  const availablePlatforms = useMemo(() => {
    const seen = new Set();
    const currentPlatId = formData.platformId;
    return platforms.filter(p => {
      if (p.isHidden && p.id !== currentPlatId) return false;
      const key = (p.name || '').trim().toLowerCase();
      if (seen.has(key) && p.id !== currentPlatId) return false;
      seen.add(key);
      return true;
    });
  }, [platforms, formData.platformId]);

  const platformOptions = useMemo(() => {
    return availablePlatforms.map(p => ({
      value: p.id,
      label: p.name,
      sublabel: p.category || '',
      extra: p.name
    }));
  }, [availablePlatforms]);

  useEffect(() => {
    if (!isOpen) return;

    const source = editingPlan || templatePlan;
    if (source) {
      const cycle = source.billingCycle === 'yearly' ? 'yearly' : 'monthly';
      const rawCost = cycle === 'yearly'
        ? (source.yearlyCost || source.cost || (source.monthlyCost ? source.monthlyCost * 12 : ''))
        : (source.monthlyCost || source.cost || (source.yearlyCost ? Math.round(source.yearlyCost / 12) : ''));

      setFormData({
        platformId: source.platformId || (platforms[0]?.id || '1'),
        name: editingPlan ? (source.name || '') : `${source.name || 'خطة'} (أكونت جديد)`,
        planType: source.planType || 'family',
        maxMembers: source.maxMembers || 5,
        status: editingPlan ? (source.status || (source.isArchived ? 'archived' : 'active')) : 'active',
        isArchived: editingPlan ? Boolean(source.isArchived || source.status === 'archived') : false,

        billingCycle: cycle,
        activeCostInput: rawCost !== '' && rawCost !== undefined ? String(rawCost) : '',

        priceMonthly: source.priceMonthly || source.pricePerMember || '',
        priceQuarterly: source.priceQuarterly || '',
        priceSemiAnnual: source.priceSemiAnnual || '',
        priceYearly: source.priceYearly || '',

        email: editingPlan ? (source.email || '') : '',
        password: source.password || '',
        notes: editingPlan ? (source.notes || '') : ''
      });

      // Only keep history when editing the exact same plan; cloning starts fresh & clean!
      setCostHistory(editingPlan && Array.isArray(editingPlan.costHistory) ? [...editingPlan.costHistory] : []);
      setCostPeriods(editingPlan && Array.isArray(editingPlan.costPeriods) ? [...editingPlan.costPeriods] : []);
      setRateChangeForm({
        newCost: '',
        billingCycle: cycle,
        effectiveDate: new Date().toISOString().split('T')[0],
        note: ''
      });
    } else {
      const defaultPlat = platforms[0];
      const isGemini = (defaultPlat?.name || '').toLowerCase().includes('gemini') || (defaultPlat?.name || '').includes('جيميناي');
      setFormData({
        platformId: defaultPlat?.id || '1',
        name: '',
        planType: isGemini ? 'family' : 'group',
        maxMembers: 5,
        status: 'active',
        isArchived: false,
        billingCycle: 'monthly',
        activeCostInput: '',
        priceMonthly: '',
        priceQuarterly: '',
        priceSemiAnnual: '',
        priceYearly: '',
        email: '',
        password: '',
        notes: ''
      });
      setCostHistory([]);
      setCostPeriods([]);
    }
    setShowRateChangeBox(false);
    setActiveTab('plan');
  }, [editingPlan, templatePlan, platforms, isOpen]);

  // Auto-suggest 5 family seats when choosing Gemini on a new plan
  const handlePlatformChange = (platId) => {
    const plat = platforms.find(p => p.id === platId);
    const lower = (plat?.name || '').toLowerCase();
    const isGemini = lower.includes('gemini') || lower.includes('جيميناي');
    setFormData(prev => ({
      ...prev,
      platformId: platId,
      planType: !editingPlan && isGemini ? 'family' : prev.planType,
      maxMembers: !editingPlan && isGemini ? 5 : prev.maxMembers
    }));
  };

  // Apply scheduled/new provider price change from a specific date without altering past cycles
  const handleApplyRateChange = () => {
    const newVal = parseFloat(rateChangeForm.newCost || 0);
    if (!newVal || newVal <= 0) {
      alert('يرجى إدخال قيمة التكلفة الجديدة بشكل صحيح');
      return;
    }
    if (!rateChangeForm.effectiveDate) {
      alert('يرجى تحديد تاريخ بدء تطبيق التكلفة الجديدة');
      return;
    }

    const oldCycle = formData.billingCycle;
    const oldVal = parseFloat(formData.activeCostInput || 0);
    const newCycle = rateChangeForm.billingCycle;
    const effDate = rateChangeForm.effectiveDate;

    // Day before effectiveDate closes the previous period cleanly
    const prevDayObj = new Date(effDate);
    prevDayObj.setDate(prevDayObj.getDate() - 1);
    const dayBeforeISO = !isNaN(prevDayObj.getTime()) ? prevDayObj.toISOString().split('T')[0] : effDate;

    const nextPeriods = [...costPeriods];
    if (nextPeriods.length === 0 && oldVal > 0) {
      nextPeriods.push({
        id: 'cp_base_' + Date.now(),
        fromDate: '2000-01-01',
        toDate: dayBeforeISO,
        costPerCycle: oldVal,
        billingCycle: oldCycle,
        notes: 'التكلفة السابقة المعتمدة'
      });
    } else if (nextPeriods.length > 0) {
      const lastIdx = nextPeriods.length - 1;
      if (!nextPeriods[lastIdx].toDate) {
        nextPeriods[lastIdx] = { ...nextPeriods[lastIdx], toDate: dayBeforeISO };
      }
    }

    nextPeriods.push({
      id: 'cp_' + Date.now(),
      fromDate: effDate,
      toDate: null,
      costPerCycle: newVal,
      billingCycle: newCycle,
      notes: rateChangeForm.note || 'تحديث تكلفة المنصة'
    });

    const nextHistory = [...costHistory];
    if (nextHistory.length === 0 && oldVal > 0) {
      nextHistory.push({
        date: editingPlan?.startDate || 'السابق',
        monthlyCost: oldCycle === 'yearly' ? Math.round(oldVal / 12) : oldVal,
        yearlyCost: oldCycle === 'yearly' ? oldVal : Math.round(oldVal * 12),
        billingCycle: oldCycle,
        note: 'التكلفة السابقة'
      });
    }
    nextHistory.push({
      date: effDate,
      monthlyCost: newCycle === 'yearly' ? Math.round(newVal / 12) : newVal,
      yearlyCost: newCycle === 'yearly' ? newVal : Math.round(newVal * 12),
      billingCycle: newCycle,
      note: rateChangeForm.note || `تغيير التكلفة إلى ${newVal.toLocaleString()} ج.م/${newCycle === 'yearly' ? 'سنة' : 'شهر'}`
    });

    setCostPeriods(nextPeriods);
    setCostHistory(nextHistory);
    setFormData(prev => ({
      ...prev,
      billingCycle: newCycle,
      activeCostInput: String(newVal)
    }));
    setShowRateChangeBox(false);
    setRateChangeForm({
      newCost: '',
      billingCycle: newCycle,
      effectiveDate: new Date().toISOString().split('T')[0],
      note: ''
    });
  };

  // Reset history so current entered price applies cleanly to the entire plan from day 1
  const handleClearCostHistory = () => {
    setCostHistory([]);
    setCostPeriods([]);
  };

  const handleRemoveHistoryItem = (idx) => {
    const nextH = costHistory.filter((_, i) => i !== idx);
    const nextP = costPeriods.filter((_, i) => i !== idx);
    setCostHistory(nextH);
    setCostPeriods(nextP);
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!formData.name.trim()) {
      alert('يرجى إدخال اسم الخطة / الأكونت');
      return;
    }

    setIsSaving(true);
    try {
      const enteredCost = parseFloat(formData.activeCostInput || 0);
      const isYearly = formData.billingCycle === 'yearly';
      const finalMonthly = isYearly ? Math.round(enteredCost / 12) : enteredCost;
      const finalYearly = isYearly ? enteredCost : Math.round(enteredCost * 12);

      // If user edited activeCostInput directly and there IS an active open costPeriod, sync the latest open period's rate
      let syncedPeriods = [...costPeriods];
      if (syncedPeriods.length > 0) {
        const lastIdx = syncedPeriods.length - 1;
        syncedPeriods[lastIdx] = {
          ...syncedPeriods[lastIdx],
          costPerCycle: enteredCost,
          billingCycle: formData.billingCycle
        };
      }

      const payload = {
        ...(editingPlan ? editingPlan : {}),
        id: editingPlan ? editingPlan.id : undefined,
        platformId: formData.platformId,
        name: formData.name.trim(),
        planType: formData.planType,
        maxMembers: Math.max(1, parseInt(formData.maxMembers || 5)),
        status: formData.status,
        isArchived: formData.status === 'archived',

        billingCycle: formData.billingCycle,
        providerPaymentCycle: formData.billingCycle,
        renewalDays: isYearly ? 365 : 30,
        cost: enteredCost,
        monthlyCost: finalMonthly,
        yearlyCost: finalYearly,
        costHistory: costHistory,
        costPeriods: syncedPeriods,

        priceMonthly: parseFloat(formData.priceMonthly || 0),
        priceQuarterly: parseFloat(formData.priceQuarterly || 0),
        priceSemiAnnual: parseFloat(formData.priceSemiAnnual || 0),
        priceYearly: parseFloat(formData.priceYearly || 0),

        email: formData.email.trim(),
        password: formData.password,
        notes: formData.notes,
        updatedAt: new Date().toISOString()
      };

      if (!editingPlan) {
        payload.createdAt = new Date().toISOString();
      }

      await savePlan(payload);
      onClose();
    } catch (err) {
      console.error(err);
      alert('حدث خطأ أثناء حفظ الخطة: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const numericCost = parseFloat(formData.activeCostInput || 0);
  const platPreview = resolvePlatformInfo({ platformId: formData.platformId, name: formData.name }, platforms);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 select-none overflow-y-auto">
      <div className="w-full max-w-xl bg-[#0a0f1d] rounded-3xl border border-slate-700/80 shadow-2xl relative overflow-hidden my-6">
        {/* Glow Header Accent */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500"></div>

        {/* Modal Header */}
        <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-xs shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{isSaving ? 'جارِ الحفظ...' : 'حفظ الأكونت'}</span>
            </button>
          </div>

          <div className="text-right">
            <h2 className="text-base sm:text-lg font-black text-white flex items-center justify-end gap-1.5">
              <InfoTip text="تاريخ بداية الأكونت يُستنتج تلقائياً من تاريخ أقدم مشترك مسجل عليه دون الحاجة لإدخال تواريخ يدوية." />
              <span>
                {editingPlan
                  ? 'تعديل الأكونت'
                  : templatePlan
                  ? 'نسخ أكونت جديد'
                  : 'إضافة أكونت'}
              </span>
            </h2>
          </div>
        </div>

        {/* 2 Clean Nav Tabs */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-900/90 rounded-2xl border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('plan')}
              className={`py-2 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'plan'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>بيانات الأكونت والمقاعد</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pricing')}
              className={`py-2 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'pricing'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>الدفع الحقيقي وأسعار البيع</span>
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* ============================================================== */}
          {/* TAB 1: ACCOUNT IDENTITY, MASTER EMAIL & SEATS */}
          {/* ============================================================== */}
          {activeTab === 'plan' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    المنصة <span className="text-rose-500">*</span>
                  </label>
                  <SearchableSelect
                    options={platformOptions}
                    value={formData.platformId}
                    onChange={handlePlatformChange}
                    placeholder="اختر المنصة..."
                    searchPlaceholder="ابحث عن Gemini, Claude, ChatGPT..."
                    emptyMessage="لا توجد منصة مطابقة"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    اسم الخطة / الأكونت <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="مثال: جيميناي 1، جيميناي 2..."
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-2xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder-slate-500"
                  />
                </div>
              </div>

              {/* Master Email & Password right up front as primary account reference */}
              <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-indigo-300">الإيميل المرجعي المخصص لهذا الأكونت</span>
                  <span className="text-[10px] text-slate-400">يظهر كمرجع لتسكين المشتركين</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">إيميل الأكونت (Master Email)</label>
                    <input
                      type="email"
                      dir="ltr"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="account1@gmail.com"
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder-slate-500 font-sans"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">كلمة المرور (اختياري)</label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        placeholder="••••••••"
                        className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-3.5 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder-slate-500 font-sans"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute left-2.5 top-2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Plan Type & Max Seats */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">نظام المشاركة</label>
                    <select
                      value={formData.planType}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setFormData(prev => ({
                          ...prev,
                          planType: nextType,
                          maxMembers: nextType === 'family' && prev.maxMembers === 4 ? 5 : nextType === 'private' ? 1 : prev.maxMembers
                        }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-2xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="family">عائلة (Family) – دعوات مستقلة (مثل Gemini)</option>
                      <option value="group">مجموعة (Group) – حساب مشترك للأعضاء</option>
                      <option value="private">خاص (Private) – لعميل واحد فقط</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">حالة الأكونت</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value, isArchived: e.target.value === 'archived' })}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-2xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="active">نشط ومتاح للتسكين</option>
                      <option value="archived">مؤرشف (منتهي ومغلق نهائياً)</option>
                    </select>
                  </div>
                </div>

                {/* Seat Capacity Selector */}
                <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-300">الحد الأقصى للمقاعد</label>
                    <span className="text-xs font-black font-sans text-indigo-300 bg-indigo-500/15 px-2.5 py-0.5 rounded-xl border border-indigo-500/30">
                      {formData.maxMembers} مقاعد
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, maxMembers: Math.max(1, (parseInt(prev.maxMembers) || 1) - 1) }))}
                      className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center text-sm cursor-pointer shrink-0"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={formData.maxMembers}
                      onChange={(e) => setFormData({ ...formData, maxMembers: Math.max(1, parseInt(e.target.value) || 1) })}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded-xl py-1.5 text-center text-xs font-black text-white font-sans focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, maxMembers: Math.min(100, (parseInt(prev.maxMembers) || 1) + 1) }))}
                      className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center text-sm cursor-pointer shrink-0"
                    >
                      +
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[1, 4, 5, 6, 8, 10, 15, 20].map(cnt => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setFormData({ ...formData, maxMembers: cnt })}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-sans font-bold transition-all cursor-pointer ${
                          parseInt(formData.maxMembers) === cnt
                            ? 'bg-indigo-600 text-white font-black shadow-sm'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات (اختياري)</label>
                <input
                  type="text"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="الفيزا المربوطة أو ملاحظة سريعة..."
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-2xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder-slate-500"
                />
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: REAL PROVIDER COST & SUGGESTED SALE PRICES */}
          {/* ============================================================== */}
          {activeTab === 'pricing' && (
            <div className="space-y-4">
              {/* Real Provider Payment Box */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-indigo-300">ما تدفعه فعلياً للمنصة عن هذا الأكونت</span>
                  <span className="text-[10px] text-slate-400">سجل الدفع الحقيقي فقط ({platPreview.name})</span>
                </div>

                {/* Cycle Toggle: Monthly vs Yearly */}
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, billingCycle: 'monthly' }))}
                    className={`py-2 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      formData.billingCycle === 'monthly'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    أدفع شهرياً (كل 30 يوم)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, billingCycle: 'yearly' }))}
                    className={`py-2 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      formData.billingCycle === 'yearly'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    أدفع سنوياً (كل 365 يوم)
                  </button>
                </div>

                {/* Single Clean Cost Input */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>{formData.billingCycle === 'monthly' ? 'التكلفة الشهرية (ج.م) *' : 'التكلفة السنوية (ج.م) *'}</span>
                      <InfoTip text="تعديل هذا الرقم يصحح السعر الأساسي للأكونت مباشرة دون إنشاء سجل تغييرات سابق." />
                    </label>
                    {numericCost > 0 && (
                      <span className="text-[10px] text-slate-400 font-sans">
                        {formData.billingCycle === 'monthly'
                          ? `${(numericCost * 12).toLocaleString()}/سنة`
                          : `${Math.round(numericCost / 12).toLocaleString()}/شهر`}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="any"
                    placeholder={formData.billingCycle === 'monthly' ? '179' : '2160'}
                    value={formData.activeCostInput}
                    onChange={(e) => setFormData({ ...formData, activeCostInput: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-2xl px-4 py-2.5 text-sm font-black font-sans text-white focus:outline-none focus:border-indigo-500 placeholder-slate-600"
                  />
                </div>

                {/* Dedicated Button for Future/Real Rate Changes */}
                {editingPlan && (
                  <div className="pt-1">
                    {!showRateChangeBox ? (
                      <button
                        type="button"
                        onClick={() => {
                          setRateChangeForm({
                            newCost: '',
                            billingCycle: formData.billingCycle,
                            effectiveDate: new Date().toISOString().split('T')[0],
                            note: ''
                          });
                          setShowRateChangeBox(true);
                        }}
                        className="w-full py-2 px-3 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/25 text-indigo-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <TrendingUp className="w-3.5 h-3.5 text-indigo-400" />
                        <span>تغير سعر المنصة عليك؟ سجل السعر الجديد من تاريخ محدد</span>
                      </button>
                    ) : (
                      <div className="p-3.5 rounded-2xl bg-indigo-950/30 border border-indigo-500/30 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-indigo-300 flex items-center gap-1.5">
                            <TrendingUp className="w-3.5 h-3.5" />
                            <span>تسجيل سعر جديد للمنصة (مع الاحتفاظ بالسعر القديم للفترات السابقة)</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowRateChangeBox(false)}
                            className="text-slate-400 hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-300 mb-1">السعر الجديد (ج.م)</label>
                            <input
                              type="number"
                              step="any"
                              placeholder="مثلاً: 220"
                              value={rateChangeForm.newCost}
                              onChange={(e) => setRateChangeForm({ ...rateChangeForm, newCost: e.target.value })}
                              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-sans font-bold focus:outline-none focus:border-indigo-500"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-300 mb-1">دورة الدفع</label>
                            <select
                              value={rateChangeForm.billingCycle}
                              onChange={(e) => setRateChangeForm({ ...rateChangeForm, billingCycle: e.target.value })}
                              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            >
                              <option value="monthly">شهرياً</option>
                              <option value="yearly">سنوياً</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-300 mb-1">يطبق ابتداءً من</label>
                            <input
                              type="date"
                              value={rateChangeForm.effectiveDate}
                              onChange={(e) => setRateChangeForm({ ...rateChangeForm, effectiveDate: e.target.value })}
                              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white font-sans focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleApplyRateChange}
                          className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black cursor-pointer transition-colors"
                        >
                          تأكيد السعر الجديد وبدء الحساب به من هذا التاريخ
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Existing Cost History with 1-Click Clean/Reset */}
                {(costHistory.length > 0 || costPeriods.length > 0) && (
                  <div className="pt-2.5 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                        <Clock className="w-3.5 h-3.5" />
                        <span>سجل تغير أسعار المزود ({costHistory.length})</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleClearCostHistory}
                        className="text-[10px] px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-bold flex items-center gap-1 cursor-pointer transition-colors"
                        title="مسح التعديلات السابقة واعتماد السعر الحالي فقط منذ بداية الأكونت"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>مسح السجل واعتماد السعر الحالي فقط</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {costHistory.map((item, idx) => (
                        <div
                          key={idx}
                          className="px-3 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 text-[11px] flex items-center justify-between gap-2 font-sans"
                        >
                          <span className="text-slate-400">{item.date}</span>
                          <span className="text-white font-bold">
                            {item.billingCycle === 'yearly'
                              ? `${(item.yearlyCost || 0).toLocaleString()} ج.م/سنة`
                              : `${(item.monthlyCost || Math.round((item.yearlyCost || 0) / 12)).toLocaleString()} ج.م/شهر`}
                          </span>
                          <span className="text-indigo-400 text-[10px] font-cairo truncate max-w-[140px]">
                            {item.note || 'سعر مسجل'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveHistoryItem(idx)}
                            className="text-slate-500 hover:text-rose-400 cursor-pointer p-0.5"
                            title="حذف هذا السطر"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Suggested Sale Prices per Seat */}
              <div className="p-4 rounded-2xl bg-slate-900/50 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-emerald-400">أسعار البيع المقترحة للمشتركين (للمقعد الواحد)</span>
                  <span className="text-[10px] text-slate-400">تُملأ تلقائياً عند إضافة مشترك وقابلة للتعديل لكل عميل</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">الشهري (ج.م)</label>
                    <input
                      type="number"
                      placeholder="120"
                      value={formData.priceMonthly}
                      onChange={(e) => setFormData({ ...formData, priceMonthly: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white font-sans focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">ربع سنوي</label>
                    <input
                      type="number"
                      placeholder="350"
                      value={formData.priceQuarterly}
                      onChange={(e) => setFormData({ ...formData, priceQuarterly: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white font-sans focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">نصف سنوي</label>
                    <input
                      type="number"
                      placeholder="650"
                      value={formData.priceSemiAnnual}
                      onChange={(e) => setFormData({ ...formData, priceSemiAnnual: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white font-sans focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">السنوي (ج.م)</label>
                    <input
                      type="number"
                      placeholder="1200"
                      value={formData.priceYearly}
                      onChange={(e) => setFormData({ ...formData, priceYearly: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white font-sans focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
