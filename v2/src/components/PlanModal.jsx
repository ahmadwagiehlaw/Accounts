import React, { useState, useEffect, useMemo } from 'react';
import { X, Check, Layers, DollarSign, Eye, EyeOff, Clock, TrendingUp, RotateCcw, Trash2 } from 'lucide-react';
import { useData } from '../context/DataContext';
import { SearchableSelect } from './SearchableSelect';
import { InfoTip } from './InfoTip';
import { ModalSheet } from './ModalSheet';
import { resolvePlatformInfo, getPlanBillingCycle } from '../services/financials';

export const PlanModal = ({ isOpen, onClose, editingPlan = null, templatePlan = null }) => {
  const { platforms = [], savePlan } = useData();

  const [activeTab, setActiveTab] = useState('plan'); // 'plan' | 'pricing'
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [showRateChangeBox, setShowRateChangeBox] = useState(false);
  const [rateChangeForm, setRateChangeForm] = useState({
    newCost: '',
    billingCycle: 'monthly',
    effectiveDate: new Date().toISOString().split('T')[0],
    note: ''
  });

  const [costHistory, setCostHistory] = useState([]);
  const [costPeriods, setCostPeriods] = useState([]);

  const [formData, setFormData] = useState({
    platformId: '',
    name: '',
    planType: 'family',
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

  // Available unique & non-hidden platforms for dropdown
  const availablePlatforms = useMemo(() => {
    const seen = new Set();
    const currentPlatId = formData.platformId;
    return platforms.filter((p) => {
      if (p.isHidden && p.id !== currentPlatId) return false;
      const key = (p.name || '').trim().toLowerCase();
      if (seen.has(key) && p.id !== currentPlatId) return false;
      seen.add(key);
      return true;
    });
  }, [platforms, formData.platformId]);

  const platformOptions = useMemo(() => {
    return availablePlatforms.map((p) => ({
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
      // Accurate cycle detection (supports billingCycle, providerPaymentCycle, renewalDays >= 360, yearlyCost)
      const detectedCycle = getPlanBillingCycle(source);
      const cycle = detectedCycle === 'yearly' ? 'yearly' : 'monthly';
      const rawCost = cycle === 'yearly'
        ? (parseFloat(source.yearlyCost || 0) || parseFloat(source.cost || 0) || (parseFloat(source.monthlyCost || 0) ? Math.round(parseFloat(source.monthlyCost) * 12) : ''))
        : (parseFloat(source.monthlyCost || 0) || parseFloat(source.cost || 0) || (parseFloat(source.yearlyCost || 0) ? Math.round(parseFloat(source.yearlyCost) / 12) : ''));

      // Match platform reliably even if templatePlan used an older duplicate platformId
      let matchedPlatId = source.platformId || '';
      const directMatch = platforms.find((p) => p.id === matchedPlatId && !p.isHidden);
      if (!directMatch) {
        const resolvedName = resolvePlatformInfo(source, platforms).name.trim().toLowerCase();
        const byName = platforms.find(
          (p) => !p.isHidden && (p.name || '').trim().toLowerCase() === resolvedName
        ) || platforms.find(
          (p) => (p.name || '').trim().toLowerCase() === resolvedName
        );
        if (byName) matchedPlatId = byName.id;
      }
      if (!matchedPlatId && platforms[0]?.id) {
        matchedPlatId = platforms[0].id;
      }

      const cleanSale = (val) => (val !== undefined && val !== null && Number(val) > 0 ? String(val) : '');

      setFormData({
        platformId: matchedPlatId,
        name: editingPlan ? (source.name || '') : `${source.name || 'خطة'} (2)`,
        planType: source.planType || 'family',
        maxMembers: parseInt(source.maxMembers || 5),
        status: editingPlan ? (source.status || (source.isArchived ? 'archived' : 'active')) : 'active',
        isArchived: editingPlan ? Boolean(source.isArchived || source.status === 'archived') : false,

        billingCycle: cycle,
        activeCostInput: rawCost !== '' && rawCost !== undefined ? String(rawCost) : '',

        priceMonthly: cleanSale(source.priceMonthly || source.pricePerMember),
        priceQuarterly: cleanSale(source.priceQuarterly),
        priceSemiAnnual: cleanSale(source.priceSemiAnnual),
        priceYearly: cleanSale(source.priceYearly),

        email: editingPlan ? (source.email || '') : '',
        password: source.password || '',
        notes: editingPlan ? (source.notes || '') : ''
      });

      setCostHistory(editingPlan && Array.isArray(editingPlan.costHistory) ? [...editingPlan.costHistory] : []);
      setCostPeriods(editingPlan && Array.isArray(editingPlan.costPeriods) ? [...editingPlan.costPeriods] : []);
      setRateChangeForm({
        newCost: '',
        billingCycle: cycle,
        effectiveDate: new Date().toISOString().split('T')[0],
        note: ''
      });
    } else {
      const defaultPlat = platforms.find((p) => !p.isHidden) || platforms[0];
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

  const handlePlatformChange = (platId) => {
    const plat = platforms.find((p) => p.id === platId);
    const lower = (plat?.name || '').toLowerCase();
    const isGemini = lower.includes('gemini') || lower.includes('جيميناي');
    setFormData((prev) => ({
      ...prev,
      platformId: platId,
      planType: !editingPlan && !templatePlan && isGemini ? 'family' : prev.planType,
      maxMembers: !editingPlan && !templatePlan && isGemini ? 5 : prev.maxMembers
    }));
  };

  const handleApplyRateChange = () => {
    const newVal = parseFloat(rateChangeForm.newCost || 0);
    if (!newVal || newVal <= 0) {
      alert('أدخل قيمة التكلفة الجديدة');
      return;
    }
    if (!rateChangeForm.effectiveDate) {
      alert('حدد تاريخ البدء');
      return;
    }

    const oldCycle = formData.billingCycle;
    const oldVal = parseFloat(formData.activeCostInput || 0);
    const newCycle = rateChangeForm.billingCycle;
    const effDate = rateChangeForm.effectiveDate;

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
        notes: 'التكلفة السابقة'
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
      notes: rateChangeForm.note || 'تحديث تكلفة'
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
      note: rateChangeForm.note || `${newVal.toLocaleString()} ج.م/${newCycle === 'yearly' ? 'سنة' : 'شهر'}`
    });

    setCostPeriods(nextPeriods);
    setCostHistory(nextHistory);
    setFormData((prev) => ({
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

  const handleClearCostHistory = () => {
    setCostHistory([]);
    setCostPeriods([]);
  };

  const handleRemoveHistoryItem = (idx) => {
    setCostHistory(costHistory.filter((_, i) => i !== idx));
    setCostPeriods(costPeriods.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!formData.name.trim()) {
      alert('أدخل اسم الأكونت');
      return;
    }

    setIsSaving(true);
    try {
      const enteredCost = parseFloat(formData.activeCostInput || 0);
      const isYearly = formData.billingCycle === 'yearly';
      const finalMonthly = isYearly ? Math.round(enteredCost / 12) : enteredCost;
      const finalYearly = isYearly ? enteredCost : Math.round(enteredCost * 12);

      const syncedPeriods = [...costPeriods];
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
        costHistory,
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
      alert('خطأ أثناء الحفظ: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const numericCost = parseFloat(formData.activeCostInput || 0);
  const platPreview = resolvePlatformInfo({ platformId: formData.platformId, name: formData.name }, platforms);

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      zIndexClass="z-[85]"
    >
      <div className="flex flex-col flex-1 min-h-0 overflow-y-auto relative">
        <div className="h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500 shrink-0" />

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
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{isSaving ? '...' : 'حفظ'}</span>
            </button>
          </div>

          <div className="text-right">
            <h2 className="text-base sm:text-lg font-black text-white flex items-center justify-end gap-1.5">
              <InfoTip text="تاريخ بداية الأكونت يُستنتج تلقائياً من تاريخ أقدم مشترك مسجل عليه." />
              <span>
                {editingPlan
                  ? 'تعديل الأكونت'
                  : templatePlan
                  ? 'نسخ أكونت شقيق'
                  : 'أكونت جديد'}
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
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>الأكونت والمقاعد</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pricing')}
              className={`py-2 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'pricing'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>التكلفة وأسعار البيع</span>
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {activeTab === 'plan' && (
            <div className="space-y-4">
              {templatePlan && (
                <div className="px-3.5 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-xs text-indigo-200 flex items-center justify-between">
                  <span>تم نسخ الإعدادات والأسعار من <b>{templatePlan.name}</b> — أدخل الإيميل الجديد فقط.</span>
                </div>
              )}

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
                    searchPlaceholder="بحث عن منصة..."
                    emptyMessage="لا توجد منصة مطابقة"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    اسم الأكونت <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="مثال: Gemini 2"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-2xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder-slate-500"
                  />
                </div>
              </div>

              {/* Master Email & Password */}
              <div className="p-3.5 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-indigo-300">بيانات الدخول المرجعية</span>
                  <span className="text-[11px] text-slate-400">قابلة للنسخ بنقرة واحدة</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">الإيميل (Master Email)</label>
                    <input
                      type="email"
                      dir="ltr"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="account@gmail.com"
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder-slate-500 font-sans"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">كلمة المرور</label>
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

              {/* Plan Type & Max Seats (pl-8 on RTL <select> prevents chevron clipping) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">نظام المشاركة</label>
                    <select
                      value={formData.planType}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setFormData((prev) => ({
                          ...prev,
                          planType: nextType,
                          maxMembers: nextType === 'family' && prev.maxMembers === 4 ? 5 : nextType === 'private' ? 1 : prev.maxMembers
                        }));
                      }}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-2xl pr-3.5 pl-8 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="family">عائلي – دعوات مستقلة (Gemini)</option>
                      <option value="group">مشترك – حساب جماعي</option>
                      <option value="private">خاص – عميل واحد</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">الحالة</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value, isArchived: e.target.value === 'archived' })}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-2xl pr-3.5 pl-8 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="active">نشط ومتاح للتسكين</option>
                      <option value="archived">مؤرشف</option>
                    </select>
                  </div>
                </div>

                {/* Seat Capacity Selector */}
                <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-300">سعة المقاعد</label>
                    <span className="text-xs font-black font-sans text-indigo-300 bg-indigo-500/15 px-2.5 py-0.5 rounded-xl border border-indigo-500/30">
                      {formData.maxMembers} مقاعد
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, maxMembers: Math.max(1, (parseInt(prev.maxMembers) || 1) - 1) }))}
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
                      onClick={() => setFormData((prev) => ({ ...prev, maxMembers: Math.min(100, (parseInt(prev.maxMembers) || 1) + 1) }))}
                      className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center text-sm cursor-pointer shrink-0"
                    >
                      +
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[1, 4, 5, 6, 8, 10, 15, 20].map((cnt) => (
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
                <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات</label>
                <input
                  type="text"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="البطاقة المربوطة أو ملاحظة..."
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-2xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder-slate-500"
                />
              </div>
            </div>
          )}

          {activeTab === 'pricing' && (
            <div className="space-y-4">
              {/* Real Provider Payment Box */}
              <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-indigo-300">تكلفة المزود ({platPreview.name})</span>
                  <span className="text-[11px] text-slate-400">الدفع الفعلي للمنصة</span>
                </div>

                {/* Cycle Toggle: Monthly vs Yearly */}
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, billingCycle: 'monthly' }))}
                    className={`py-2 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      formData.billingCycle === 'monthly'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    شهري (كل 30 يوم)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, billingCycle: 'yearly' }))}
                    className={`py-2 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      formData.billingCycle === 'yearly'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    سنوي (كل 365 يوم)
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>{formData.billingCycle === 'monthly' ? 'التكلفة الشهرية (ج.م) *' : 'التكلفة السنوية (ج.م) *'}</span>
                      <InfoTip text="تعديل هذا الرقم يحدث التكلفة الأساسية للأكونت مباشرة." />
                    </label>
                    {numericCost > 0 && (
                      <span className="text-[11px] text-slate-400 font-sans tabular-nums">
                        {formData.billingCycle === 'monthly'
                          ? `${(numericCost * 12).toLocaleString()} / سنة`
                          : `${Math.round(numericCost / 12).toLocaleString()} / شهر`}
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="any"
                    placeholder={formData.billingCycle === 'monthly' ? '179' : '2800'}
                    value={formData.activeCostInput}
                    onChange={(e) => setFormData({ ...formData, activeCostInput: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-2xl px-4 py-2.5 text-sm font-black font-sans tabular-nums text-white focus:outline-none focus:border-indigo-500 placeholder-slate-600"
                  />
                </div>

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
                        <span>تسجيل تغيير سعر من تاريخ محدد</span>
                      </button>
                    ) : (
                      <div className="p-3.5 rounded-2xl bg-indigo-950/30 border border-indigo-500/30 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-indigo-300 flex items-center gap-1.5">
                            <TrendingUp className="w-3.5 h-3.5" />
                            <span>سعر جديد مع حفظ الفترات السابقة</span>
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
                            <label className="block text-[10px] font-bold text-slate-300 mb-1">السعر الجديد</label>
                            <input
                              type="number"
                              step="any"
                              placeholder="220"
                              value={rateChangeForm.newCost}
                              onChange={(e) => setRateChangeForm({ ...rateChangeForm, newCost: e.target.value })}
                              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-sans font-bold focus:outline-none focus:border-indigo-500"
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-300 mb-1">الدورة</label>
                            <select
                              value={rateChangeForm.billingCycle}
                              onChange={(e) => setRateChangeForm({ ...rateChangeForm, billingCycle: e.target.value })}
                              className="w-full bg-slate-950 border border-slate-700 rounded-xl pr-2.5 pl-7 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                            >
                              <option value="monthly">شهري</option>
                              <option value="yearly">سنوي</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-bold text-slate-300 mb-1">تاريخ البدء</label>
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
                          تأكيد السعر الجديد
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {(costHistory.length > 0 || costPeriods.length > 0) && (
                  <div className="pt-2.5 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                        <Clock className="w-3.5 h-3.5" />
                        <span>سجل الأسعار ({costHistory.length})</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleClearCostHistory}
                        className="text-[10px] px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-bold flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>مسح السجل</span>
                      </button>
                    </div>

                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {costHistory.map((item, idx) => (
                        <div
                          key={idx}
                          className="px-3 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 text-[11px] flex items-center justify-between gap-2 font-sans"
                        >
                          <span className="text-slate-400">{item.date}</span>
                          <span className="text-white font-bold whitespace-nowrap">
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
                            title="حذف"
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
                  <span className="text-xs font-black text-emerald-400">أسعار بيع المقعد للمشترك</span>
                  <span className="text-[11px] text-slate-400">تعبئة تلقائية قابلة للتعديل</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">شهري</label>
                    <input
                      type="number"
                      placeholder="120"
                      value={formData.priceMonthly}
                      onChange={(e) => setFormData({ ...formData, priceMonthly: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white font-sans tabular-nums focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">ربع سنوي</label>
                    <input
                      type="number"
                      placeholder="350"
                      value={formData.priceQuarterly}
                      onChange={(e) => setFormData({ ...formData, priceQuarterly: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white font-sans tabular-nums focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">نصف سنوي</label>
                    <input
                      type="number"
                      placeholder="650"
                      value={formData.priceSemiAnnual}
                      onChange={(e) => setFormData({ ...formData, priceSemiAnnual: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white font-sans tabular-nums focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">سنوي</label>
                    <input
                      type="number"
                      placeholder="1200"
                      value={formData.priceYearly}
                      onChange={(e) => setFormData({ ...formData, priceYearly: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white font-sans tabular-nums focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </form>
      </div>
    </ModalSheet>
  );
};
