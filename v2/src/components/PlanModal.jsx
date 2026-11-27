import React, { useState, useEffect } from 'react';
import { X, Check, Layers, DollarSign, Key, Eye, EyeOff, Clock } from 'lucide-react';
import { useData } from '../context/DataContext';
import { SearchableSelect } from './SearchableSelect';

export const PlanModal = ({ isOpen, onClose, editingPlan = null }) => {
  const { platforms = [], savePlan } = useData();

  const [activeTab, setActiveTab] = useState('plan'); // 'plan' | 'pricing' | 'account'
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    platformId: '',
    name: '',
    planType: 'group', // 'family' | 'group' | 'private'
    maxMembers: 4,
    status: 'active', // 'active' | 'archived' | 'full'
    isArchived: false,
    
    // Pricing & Costs
    billingCycle: 'monthly', // 'monthly' | 'yearly'
    monthlyCost: '',
    yearlyCost: '',
    registrationCost: '',
    priceMonthly: '',
    priceQuarterly: '',
    priceSemiAnnual: '',
    priceYearly: '',

    // Account & Credentials
    startDate: '',
    renewalDays: 30,
    email: '',
    password: '',
    notes: ''
  });

  // Available unique & non-hidden platforms for dropdown
  const availablePlatforms = React.useMemo(() => {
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

  const platformOptions = React.useMemo(() => {
    return availablePlatforms.map(p => ({
      value: p.id,
      label: p.name,
      sublabel: p.category || '',
      extra: p.name
    }));
  }, [availablePlatforms]);

  useEffect(() => {
    if (editingPlan) {
      setFormData({
        platformId: editingPlan.platformId || (platforms[0]?.id || '1'),
        name: editingPlan.name || '',
        planType: editingPlan.planType || (editingPlan.pricePerMember ? 'group' : 'private'),
        maxMembers: editingPlan.maxMembers || 4,
        status: editingPlan.status || (editingPlan.isArchived ? 'archived' : 'active'),
        isArchived: editingPlan.isArchived || editingPlan.status === 'archived' || false,
        
        billingCycle: editingPlan.billingCycle || 'monthly',
        monthlyCost: editingPlan.monthlyCost || editingPlan.cost || '',
        yearlyCost: editingPlan.yearlyCost || '',
        registrationCost: editingPlan.registrationCost || '',
        priceMonthly: editingPlan.priceMonthly || editingPlan.pricePerMember || '',
        priceQuarterly: editingPlan.priceQuarterly || '',
        priceSemiAnnual: editingPlan.priceSemiAnnual || '',
        priceYearly: editingPlan.priceYearly || '',

        startDate: editingPlan.startDate || '',
        renewalDays: editingPlan.renewalDays || 30,
        email: editingPlan.email || '',
        password: editingPlan.password || '',
        notes: editingPlan.notes || ''
      });
    } else {
      setFormData({
        platformId: platforms[0]?.id || '1',
        name: '',
        planType: 'group',
        maxMembers: 4,
        status: 'active',
        isArchived: false,
        billingCycle: 'monthly',
        monthlyCost: '',
        yearlyCost: '',
        registrationCost: '',
        priceMonthly: '',
        priceQuarterly: '',
        priceSemiAnnual: '',
        priceYearly: '',
        startDate: new Date().toISOString().split('T')[0],
        renewalDays: 30,
        email: '',
        password: '',
        notes: ''
      });
    }
    setActiveTab('plan');
  }, [editingPlan, platforms, isOpen]);

  // Sync monthly/yearly cost automatically when user types
  const handleCostCycleChange = (cycle) => {
    setFormData(prev => {
      const updated = { ...prev, billingCycle: cycle };
      if (cycle === 'monthly' && prev.yearlyCost && !prev.monthlyCost) {
        updated.monthlyCost = Math.round(prev.yearlyCost / 12);
      } else if (cycle === 'yearly' && prev.monthlyCost && !prev.yearlyCost) {
        updated.yearlyCost = Math.round(prev.monthlyCost * 12);
      }
      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert('يرجى إدخال اسم الخطة');
      return;
    }

    setIsSaving(true);
    try {
      let finalYearly = parseFloat(formData.yearlyCost || 0);
      let finalMonthly = parseFloat(formData.monthlyCost || 0);
      const finalReg = parseFloat(formData.registrationCost || 0);

      if (formData.billingCycle === 'yearly') {
        if (finalYearly > 0) {
          finalMonthly = Math.round(finalYearly / 12);
        } else if (finalReg > 0) {
          finalYearly = finalReg;
          finalMonthly = Math.round(finalYearly / 12);
        }
      } else {
        if (finalMonthly > 0) {
          finalYearly = Math.round(finalMonthly * 12);
        }
      }

      const totalPlanCost = finalYearly > 0 ? finalYearly : (finalMonthly * 12);

      // Rate History Evolution (Preserving past cycle costs when price changes)
      const existingHistory = Array.isArray(editingPlan?.costHistory) ? editingPlan.costHistory : [];
      let updatedHistory = [...existingHistory];

      const oldYearly = parseFloat(editingPlan?.yearlyCost || 0);
      const oldMonthly = parseFloat(editingPlan?.monthlyCost || 0);
      const isPriceChanged = editingPlan && (oldYearly !== finalYearly || oldMonthly !== finalMonthly);

      if (isPriceChanged) {
        if (updatedHistory.length === 0 && (oldYearly > 0 || oldMonthly > 0)) {
          updatedHistory.push({
            date: editingPlan.startDate || '2026-01-01',
            monthlyCost: oldMonthly,
            yearlyCost: oldYearly,
            billingCycle: editingPlan.billingCycle || 'monthly',
            note: 'السعر السابق المعتمد'
          });
        }
        updatedHistory.push({
          date: new Date().toISOString().split('T')[0],
          monthlyCost: finalMonthly,
          yearlyCost: finalYearly,
          billingCycle: formData.billingCycle,
          note: `تعديل السعر (${formData.billingCycle === 'yearly' ? finalYearly + ' ج.م/سنة' : finalMonthly + ' ج.م/شهر'})`
        });
      }

      const payload = {
        ...formData,
        id: editingPlan ? editingPlan.id : undefined,
        isArchived: formData.status === 'archived',
        maxMembers: parseInt(formData.maxMembers || 1),
        cost: totalPlanCost,
        monthlyCost: finalMonthly,
        yearlyCost: finalYearly,
        costHistory: updatedHistory,
        registrationCost: finalReg,
        priceMonthly: parseFloat(formData.priceMonthly || 0),
        priceQuarterly: parseFloat(formData.priceQuarterly || 0),
        priceSemiAnnual: parseFloat(formData.priceSemiAnnual || 0),
        priceYearly: parseFloat(formData.priceYearly || 0),
        updatedAt: new Date().toISOString()
      };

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md select-none overflow-y-auto">
      <div className="w-full max-w-2xl glass-panel-heavy rounded-3xl border border-white/10 shadow-2xl relative overflow-hidden my-8">
        {/* Glow Header Accent */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>

        {/* Modal Header */}
        <div className="p-6 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-xs shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{isSaving ? 'جارِ الحفظ...' : 'حفظ'}</span>
            </button>
          </div>

          <h2 className="text-lg font-black text-white">
            {editingPlan ? 'تعديل خطة الاشتراك' : 'إنشاء خطة اشتراك جديدة'}
          </h2>
        </div>

        {/* Nav Tabs */}
        <div className="px-6 pt-4">
          <div className="flex items-center p-1 bg-slate-900/80 rounded-2xl border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('plan')}
              className={`flex-1 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'plan'
                  ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>الخطة</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pricing')}
              className={`flex-1 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'pricing'
                  ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>التسعير</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className={`flex-1 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'account'
                  ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Key className="w-3.5 h-3.5" />
              <span>الحساب</span>
            </button>
          </div>
        </div>

        {/* Modal Form Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* TAB 1: الخطة والنوع */}
          {activeTab === 'plan' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="text-xs font-bold text-indigo-400 mb-2">بيانات الخطة الأساسية والنوع</div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    الخدمة / المنصة <span className="text-rose-500">*</span>
                  </label>
                  <SearchableSelect
                    options={platformOptions}
                    value={formData.platformId}
                    onChange={(val) => setFormData({ ...formData, platformId: val })}
                    placeholder="اختر أو ابحث عن المنصة..."
                    searchPlaceholder="ابحث عن ChatGPT, Claude, Gemini..."
                    emptyMessage="لا توجد منصة مطابقة"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    اسم الخطة <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="مثال: جيميناي السنوي، كلود برو..."
                    className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder-slate-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    نوع الخطة <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.planType}
                    onChange={(e) => setFormData({ ...formData, planType: e.target.value })}
                    className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="group">مجموعة (Group) – حساب مشترك يوزع على أعضاء</option>
                    <option value="family">عائلة (Family) – دعوات لمقاعد منفصلة</option>
                    <option value="private">خاصة (Private) – حساب مخصص لعميل واحد</option>
                  </select>
                </div>

                <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-300">
                      {formData.planType === 'family' ? 'عدد مقاعد العائلة' : 'سعة المقاعد (عدد الأفراد)'}
                    </label>
                    <span className="text-xs font-black font-sans text-indigo-400 bg-indigo-500/10 px-2.5 py-0.5 rounded-xl border border-indigo-500/20">
                      {formData.maxMembers} مقعد
                    </span>
                  </div>

                  {/* Interactive Range Slider + Stepper */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, maxMembers: Math.max(1, (parseInt(prev.maxMembers) || 1) - 1) }))}
                      className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center text-sm cursor-pointer shrink-0"
                    >
                      -
                    </button>
                    <input
                      type="range"
                      min="1"
                      max="30"
                      value={formData.maxMembers || 4}
                      onChange={(e) => setFormData({ ...formData, maxMembers: parseInt(e.target.value) || 1 })}
                      className="flex-1 accent-indigo-500 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, maxMembers: Math.min(100, (parseInt(prev.maxMembers) || 1) + 1) }))}
                      className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center text-sm cursor-pointer shrink-0"
                    >
                      +
                    </button>
                  </div>

                  {/* Quick Preset Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                    {[1, 4, 5, 6, 7, 10, 15, 20].map(cnt => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setFormData({ ...formData, maxMembers: cnt })}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-sans font-bold transition-all cursor-pointer ${
                          parseInt(formData.maxMembers) === cnt
                            ? 'bg-indigo-600 text-white font-black shadow-sm'
                            : 'bg-slate-800/80 text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">حالة الخطة</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value, isArchived: e.target.value === 'archived' })}
                  className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="active">نشطة ومتاحة للاشتراك</option>
                  <option value="full">مكتملة المقاعد (مغلقة مؤقتاً)</option>
                  <option value="archived">مؤرشفة ومغلقة نهائياً</option>
                </select>
              </div>
            </div>
          )}

          {/* TAB 2: التسعير والتكلفة */}
          {activeTab === 'pricing' && (
            <div className="space-y-5 animate-fadeIn">
              <div>
                <div className="text-xs font-bold text-indigo-400 mb-2">التكلفة الأساسية عليك (Cost Basis)</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">دورة دفع التكلفة الأساسية</label>
                    <select
                      value={formData.billingCycle}
                      onChange={(e) => handleCostCycleChange(e.target.value)}
                      className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="monthly">شهرياً (Monthly)</option>
                      <option value="yearly">سنوياً (Yearly)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {formData.billingCycle === 'monthly' ? 'التكلفة الشهرية عليك (ج.م) *' : 'التكلفة السنوية عليك (ج.م) *'}
                    </label>
                    <input
                      type="number"
                      step="any"
                      placeholder="ما تدفعه فعلياً"
                      value={formData.billingCycle === 'monthly' ? formData.monthlyCost : formData.yearlyCost}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (formData.billingCycle === 'monthly') {
                          setFormData({ ...formData, monthlyCost: val, yearlyCost: val ? Math.round(val * 12) : '' });
                        } else {
                          setFormData({ ...formData, yearlyCost: val, monthlyCost: val ? Math.round(val / 12) : '' });
                        }
                      }}
                      className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      {formData.billingCycle === 'monthly' ? 'التكلفة السنوية التقديرية (ج.م)' : 'التكلفة الشهرية المحسوبة (ج.م)'}
                    </label>
                    <input
                      type="number"
                      readOnly
                      value={formData.billingCycle === 'monthly' ? formData.yearlyCost : formData.monthlyCost}
                      className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-4 py-2.5 text-xs text-slate-400 cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">تكلفة تسجيل سابقة / أخرى (اختياري)</label>
                    <input
                      type="number"
                      step="any"
                      placeholder="رسوم لمرة واحدة"
                      value={formData.registrationCost}
                      onChange={(e) => setFormData({ ...formData, registrationCost: e.target.value })}
                      className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800">
                <div className="text-xs font-bold text-emerald-400 mb-2">أسعار البيع المقترحة للمشتركين (سعر المقعد)</div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">الشهري (ج.م)</label>
                    <input
                      type="number"
                      placeholder="120"
                      value={formData.priceMonthly}
                      onChange={(e) => setFormData({ ...formData, priceMonthly: e.target.value })}
                      className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">ربع سنوي (3 شهور)</label>
                    <input
                      type="number"
                      placeholder="350"
                      value={formData.priceQuarterly}
                      onChange={(e) => setFormData({ ...formData, priceQuarterly: e.target.value })}
                      className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">نصف سنوي (6 شهور)</label>
                    <input
                      type="number"
                      placeholder="650"
                      value={formData.priceSemiAnnual}
                      onChange={(e) => setFormData({ ...formData, priceSemiAnnual: e.target.value })}
                      className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">السنوي (ج.م)</label>
                    <input
                      type="number"
                      placeholder="1200"
                      value={formData.priceYearly}
                      onChange={(e) => setFormData({ ...formData, priceYearly: e.target.value })}
                      className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {/* Cost History Timeline if exists */}
              {Array.isArray(editingPlan?.costHistory) && editingPlan.costHistory.length > 0 && (
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                    <span className="flex items-center gap-1.5 text-indigo-400">
                      <Clock className="w-3.5 h-3.5" />
                      <span>سجل تطور أسعار المزود لهذه الخطة</span>
                    </span>
                    <span className="text-[10px] text-slate-500 font-sans">{editingPlan.costHistory.length} تعديلات مسجلة</span>
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {editingPlan.costHistory.map((item, idx) => (
                      <div key={idx} className="p-2 rounded-xl bg-slate-900/60 border border-slate-800 text-[11px] flex items-center justify-between font-sans">
                        <span className="text-slate-400">{item.date}</span>
                        <span className="text-white font-bold">{item.yearlyCost ? `${item.yearlyCost.toLocaleString()} ج.م/سنة` : `${item.monthlyCost} ج.م/شهر`}</span>
                        <span className="text-indigo-400 text-[10px]">{item.note || 'سعر معتمد'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: الحساب والماستر */}
          {activeTab === 'account' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="text-xs font-bold text-indigo-400 mb-2">بيانات الدخول الماستر والتجديد</div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">تاريخ بدء الخطة الفعلي</label>
                  <input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">مدة التجديد التلقائي (بالأيام)</label>
                  <input
                    type="number"
                    value={formData.renewalDays}
                    onChange={(e) => setFormData({ ...formData, renewalDays: e.target.value })}
                    placeholder="365 أو 30"
                    className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                  />
                </div>

                {formData.startDate && (
                  <div className="md:col-span-2 p-3 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-xs flex items-center justify-between font-sans">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-indigo-400" />
                      <span className="font-cairo text-indigo-200">تاريخ انتهاء / تجديد الخطة لدى المزود:</span>
                    </div>
                    <span className="font-bold text-white">
                      {(() => {
                        const d = new Date(formData.startDate);
                        const days = parseInt(formData.renewalDays) || (formData.billingCycle === 'yearly' ? 365 : 30);
                        d.setDate(d.getDate() + days);
                        return !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : '—';
                      })()}
                    </span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">الإيميل الرئيسي / مدير العائلة</label>
                  <input
                    type="email"
                    dir="ltr"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="master@gmail.com"
                    className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder-slate-500 font-sans"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">كلمة المرور الرئيسية</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="كلمة المرور المشتركة"
                      className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-4 py-2.5 pr-10 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder-slate-500 font-sans"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-3 top-3 text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">ملاحظات الخطة</label>
                <textarea
                  rows="3"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="أي ملاحظات خاصة برقم الفيزا، طريقة التفعيل، أو قيود الخطة..."
                  className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 placeholder-slate-500"
                ></textarea>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

