import React, { useState, useMemo, useEffect } from 'react';
import {
  Layers,
  Briefcase,
  Building2,
  Bell,
  ShieldCheck,
  LogOut,
  Plus,
  Trash2,
  Edit3,
  X,
  Cloud,
  Download,
  ChevronDown,
  ChevronUp,
  Key,
  Palette,
  Eye,
  EyeOff,
  Zap,
  MessageCircle,
  RotateCcw,
  Check
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { getSavedFirebaseConfig, saveFirebaseConfig } from '../services/firebase';
import { ModalSheet } from './ModalSheet';
import { PlatformIcon } from './PlatformIcon';
import { DEFAULT_WHATSAPP_TEMPLATES, isLatinStart } from '../utils/uiFormatters';

const TEMPLATE_VARIABLES = ['{العميل}', '{المنصة}', '{تاريخ_الانتهاء}', '{المبلغ}'];

export const SettingsView = () => {
  const {
    platforms = [],
    savePlatform,
    deletePlatform,
    togglePlatformVisibility,
    cleanupDuplicatePlatforms,
    currentUser,
    logout,
    plans = [],
    accounts = [],
    customers = [],
    jobTitles: ctxJobs = [],
    workplaces: ctxWorks = [],
    whatsappTemplates = DEFAULT_WHATSAPP_TEMPLATES,
    saveJobTitles,
    saveWorkplaces,
    saveWhatsappTemplates,
    showToast
  } = useData();

  const [activeTab, setActiveTab] = useState('platforms'); // 'platforms' | 'whatsapp' | 'lookups' | 'preferences' | 'cloud'
  const [platformViewMode, setPlatformViewMode] = useState('unique'); // 'unique' | 'all' | 'hidden'
  const [isCleaning, setIsCleaning] = useState(false);

  // Platform Modal state
  const [isPlatformModalOpen, setIsPlatformModalOpen] = useState(false);
  const [editingPlatform, setEditingPlatform] = useState(null);
  const [platformName, setPlatformName] = useState('');
  const [platformColor, setPlatformColor] = useState('#6366f1');

  // WhatsApp Templates state
  const [templatesDraft, setTemplatesDraft] = useState({
    ...DEFAULT_WHATSAPP_TEMPLATES,
    ...whatsappTemplates
  });

  useEffect(() => {
    setTemplatesDraft({
      ...DEFAULT_WHATSAPP_TEMPLATES,
      ...whatsappTemplates
    });
  }, [whatsappTemplates]);

  // Lookups state
  const jobs = ctxJobs && ctxJobs.length > 0 ? ctxJobs : ['مستشار', 'محامي', 'باحث أكاديمي', 'مهندس برمجيات', 'طبيب', 'مدير أعمال', 'محاسب قانوني'];
  const workplaces = ctxWorks && ctxWorks.length > 0 ? ctxWorks : ['هيئة قضايا الدولة', 'مجلس الدولة', 'النيابة العامة', 'جامعة القاهرة', 'وزارة العدل', 'مكتب استشارات'];

  const [newJob, setNewJob] = useState('');
  const [newWork, setNewWork] = useState('');

  // Preferences
  const [currency, setCurrency] = useState(() => localStorage.getItem('submaster_currency') || 'ج.م');
  const [alertDays, setAlertDays] = useState(() => localStorage.getItem('submaster_alert_days') || '3');

  // Advanced Firebase Collapsible
  const [showAdvancedFirebase, setShowAdvancedFirebase] = useState(false);
  const [firebaseConfig, setFirebaseConfig] = useState(getSavedFirebaseConfig());

  const uniquePlatforms = useMemo(() => {
    const map = {};
    platforms.forEach((p) => {
      const key = (p.name || '').trim().toLowerCase();
      if (!map[key]) {
        map[key] = p;
      } else {
        const existingPlansCount = plans.filter((pl) => pl.platformId === map[key].id).length;
        const currentPlansCount = plans.filter((pl) => pl.platformId === p.id).length;
        if (currentPlansCount > existingPlansCount) {
          map[key] = p;
        }
      }
    });
    return Object.values(map);
  }, [platforms, plans]);

  const duplicateCount = platforms.length - uniquePlatforms.length;

  const displayedPlatforms = useMemo(() => {
    if (platformViewMode === 'unique') return uniquePlatforms;
    if (platformViewMode === 'hidden') return platforms.filter((p) => p.isHidden);
    return platforms;
  }, [platformViewMode, uniquePlatforms, platforms]);

  const handleRunCleanup = async () => {
    if (!cleanupDuplicatePlatforms) return;
    setIsCleaning(true);
    try {
      const deleted = await cleanupDuplicatePlatforms();
      showToast?.(deleted > 0 ? `تم دمج ${deleted} منصة مكررة ✓` : 'لا توجد منصات مكررة');
    } catch (err) {
      alert('خطأ: ' + err.message);
    } finally {
      setIsCleaning(false);
    }
  };

  const handleSavePlatform = async (e) => {
    e.preventDefault();
    if (!platformName.trim()) return;

    await savePlatform({
      id: editingPlatform?.id || undefined,
      name: platformName.trim(),
      color: platformColor,
      icon: 'fa-solid fa-layer-group',
      updatedAt: new Date().toISOString()
    });

    setEditingPlatform(null);
    setPlatformName('');
    setIsPlatformModalOpen(false);
    showToast?.('تم حفظ المنصة ✓');
  };

  const handleSaveTemplates = async () => {
    if (saveWhatsappTemplates) {
      await saveWhatsappTemplates(templatesDraft);
    }
    showToast?.('تم حفظ قوالب الواتساب ✓');
  };

  const handleResetTemplates = async () => {
    setTemplatesDraft(DEFAULT_WHATSAPP_TEMPLATES);
    if (saveWhatsappTemplates) {
      await saveWhatsappTemplates(DEFAULT_WHATSAPP_TEMPLATES);
    }
    showToast?.('تمت استعادة القوالب الافتراضية');
  };

  const insertVariableIntoTemplate = (key, variable) => {
    setTemplatesDraft((prev) => ({
      ...prev,
      [key]: `${prev[key] || ''}${prev[key]?.endsWith(' ') || !prev[key] ? '' : ' '}${variable}`
    }));
  };

  const handleAddJob = async (e) => {
    e.preventDefault();
    if (!newJob.trim() || jobs.includes(newJob.trim())) return;
    const updated = [...jobs, newJob.trim()];
    if (saveJobTitles) await saveJobTitles(updated);
    setNewJob('');
  };

  const handleRemoveJob = async (j) => {
    const updated = jobs.filter((item) => item !== j);
    if (saveJobTitles) await saveJobTitles(updated);
  };

  const handleAddWork = async (e) => {
    e.preventDefault();
    if (!newWork.trim() || workplaces.includes(newWork.trim())) return;
    const updated = [...workplaces, newWork.trim()];
    if (saveWorkplaces) await saveWorkplaces(updated);
    setNewWork('');
  };

  const handleRemoveWork = async (w) => {
    const updated = workplaces.filter((item) => item !== w);
    if (saveWorkplaces) await saveWorkplaces(updated);
  };

  const handleSavePreferences = () => {
    localStorage.setItem('submaster_currency', currency);
    localStorage.setItem('submaster_alert_days', alertDays);
    showToast?.('تم حفظ التفضيلات ✓');
  };

  const handleExportBackup = () => {
    const bundle = {
      platforms,
      servicePlans: plans,
      accounts,
      customers,
      jobTitles: jobs,
      workplaces,
      whatsappTemplates: templatesDraft,
      exportDate: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `submaster_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const colorPresets = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ea580c', '#3b82f6'];

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Settings Navigation Tabs */}
      <div className="flex items-center p-1 bg-slate-900 rounded-2xl border border-slate-800 text-xs sm:text-sm font-bold overflow-x-auto no-scrollbar">
        {[
          { id: 'platforms', label: `المنصات (${uniquePlatforms.length})`, icon: Layers },
          { id: 'whatsapp', label: 'قوالب الواتساب', icon: MessageCircle },
          { id: 'lookups', label: 'الوظائف والجهات', icon: Briefcase },
          { id: 'preferences', label: 'التفضيلات', icon: Bell },
          { id: 'cloud', label: 'الحساب السحابي', icon: Cloud }
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex-1 min-w-[120px] py-2 px-3.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-indigo-600 text-white shadow-sm font-black'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ============================================================== */}
      {/* 1. PLATFORMS MANAGEMENT */}
      {/* ============================================================== */}
      {activeTab === 'platforms' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center p-0.5 bg-slate-900 rounded-xl border border-slate-800 text-xs font-bold">
              <button
                onClick={() => setPlatformViewMode('unique')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  platformViewMode === 'unique' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                الفريدة ({uniquePlatforms.length})
              </button>
              <button
                onClick={() => setPlatformViewMode('all')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  platformViewMode === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                الكل ({platforms.length})
              </button>
              <button
                onClick={() => setPlatformViewMode('hidden')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  platformViewMode === 'hidden' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                المخفية
              </button>
            </div>

            <div className="flex items-center gap-2">
              {duplicateCount > 0 && (
                <button
                  onClick={handleRunCleanup}
                  disabled={isCleaning}
                  className="px-3.5 py-2 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
                >
                  <Zap className="w-4 h-4 text-amber-400" />
                  <span>{isCleaning ? '...' : `دمج ${duplicateCount} مكرر`}</span>
                </button>
              )}

              <button
                onClick={() => {
                  setEditingPlatform(null);
                  setPlatformName('');
                  setPlatformColor('#6366f1');
                  setIsPlatformModalOpen(true);
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>منصة جديدة</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {displayedPlatforms.map((plat) => {
              const platPlans = plans.filter((p) => p.platformId === plat.id);
              const isHidden = !!plat.isHidden;

              return (
                <div
                  key={plat.id}
                  className={`glass-panel p-4 rounded-2xl flex items-center justify-between border-slate-800 transition-all ${
                    isHidden ? 'opacity-60 bg-slate-950/60 border-dashed' : 'hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlatformIcon name={plat.name} color={plat.color || '#6366f1'} size="lg" />
                    <div className="min-w-0">
                      <h4 className="text-sm font-black text-white flex items-center gap-1.5">
                        <span dir={isLatinStart(plat.name) ? 'ltr' : 'rtl'} className="truncate">{plat.name}</span>
                        {isHidden && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold shrink-0">
                            مخفية
                          </span>
                        )}
                      </h4>
                      <span className="text-xs text-slate-400 font-sans font-bold tabular-nums block">
                        {platPlans.length} أكونت
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => togglePlatformVisibility(plat.id, !isHidden)}
                      className={`p-2 rounded-xl transition-colors cursor-pointer ${
                        isHidden
                          ? 'text-rose-400 bg-rose-500/10 hover:bg-rose-500/20'
                          : 'text-slate-400 hover:text-indigo-400 hover:bg-slate-800'
                      }`}
                      title={isHidden ? 'إظهار' : 'إخفاء'}
                    >
                      {isHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>

                    <button
                      onClick={() => {
                        setEditingPlatform(plat);
                        setPlatformName(plat.name);
                        setPlatformColor(plat.color || '#6366f1');
                        setIsPlatformModalOpen(true);
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                      title="تعديل"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={async () => {
                        if (confirm(`حذف المنصة "${plat.name}"؟`)) {
                          await deletePlatform(plat.id);
                        }
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <ModalSheet
            isOpen={isPlatformModalOpen}
            onClose={() => {
              setIsPlatformModalOpen(false);
              setEditingPlatform(null);
              setPlatformName('');
            }}
            maxWidthClass="max-w-md"
            zIndexClass="z-[85]"
          >
            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-sm font-black text-white">
                  {editingPlatform ? 'تعديل المنصة' : 'منصة جديدة'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlatformModalOpen(false);
                    setEditingPlatform(null);
                    setPlatformName('');
                  }}
                  className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSavePlatform} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">اسم المنصة *</label>
                  <input
                    type="text"
                    required
                    value={platformName}
                    onChange={(e) => setPlatformName(e.target.value)}
                    placeholder="ChatGPT, Claude, Gemini..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                    <Palette className="w-4 h-4 text-indigo-400" />
                    <span>اللون</span>
                  </label>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    {colorPresets.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setPlatformColor(c)}
                        className={`w-8 h-8 rounded-full transition-transform cursor-pointer ${platformColor === c ? 'scale-115 ring-2 ring-white' : ''}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <input
                    type="color"
                    value={platformColor}
                    onChange={(e) => setPlatformColor(e.target.value)}
                    className="w-full h-10 rounded-xl bg-slate-900 border border-slate-700 cursor-pointer"
                  />
                </div>

                <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlatformModalOpen(false);
                      setEditingPlatform(null);
                      setPlatformName('');
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black cursor-pointer"
                  >
                    حفظ
                  </button>
                </div>
              </form>
            </div>
          </ModalSheet>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. WHATSAPP TEMPLATES */}
      {/* ============================================================== */}
      {activeTab === 'whatsapp' && (
        <div className="glass-panel p-5 sm:p-6 space-y-5 max-w-3xl">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
            <div>
              <h3 className="text-base font-black text-white">قوالب رسائل الواتساب</h3>
              <p className="text-xs text-slate-400 mt-0.5">تُملأ تلقائياً ببيانات العميل عند الضغط على أيقونة واتساب</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetTemplates}
                className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>الافتراضي</span>
              </button>
              <button
                type="button"
                onClick={handleSaveTemplates}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>حفظ</span>
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {[
              { key: 'welcome', title: 'ترحيب وتفعيل اشتراك', subtitle: 'للعقود النشطة المسددة' },
              { key: 'reminder', title: 'تذكير بقرب الانتهاء', subtitle: 'للعقود التي تنتهي خلال 15 يوماً' },
              { key: 'payment', title: 'تذكير بالسداد', subtitle: 'للعقود غير المسددة' }
            ].map((item) => (
              <div key={item.key} className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs sm:text-sm font-black text-white">{item.title}</span>
                    <span className="text-[11px] text-slate-400 mr-2">· {item.subtitle}</span>
                  </div>
                  <div className="flex items-center gap-1 flex-wrap">
                    {TEMPLATE_VARIABLES.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => insertVariableIntoTemplate(item.key, v)}
                        className="px-2 py-0.5 rounded-lg bg-slate-950 hover:bg-indigo-600/25 border border-slate-800 text-[11px] font-mono text-indigo-300 cursor-pointer"
                        title="إدراج المتغير"
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={templatesDraft[item.key] || ''}
                  onChange={(e) => setTemplatesDraft((prev) => ({ ...prev, [item.key]: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-indigo-500 leading-relaxed resize-y"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. JOB TITLES & WORKPLACES */}
      {/* ============================================================== */}
      {activeTab === 'lookups' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="glass-panel p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4.5 h-4.5 text-indigo-400" />
              <h3 className="text-sm sm:text-base font-black text-white">المسميات الوظيفية</h3>
            </div>

            <form onSubmit={handleAddJob} className="flex gap-2">
              <input
                type="text"
                value={newJob}
                onChange={(e) => setNewJob(e.target.value)}
                placeholder="مسمى وظيفي جديد..."
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                إضافة
              </button>
            </form>

            <div className="flex flex-wrap gap-2 pt-1">
              {jobs.map((j) => (
                <span
                  key={j}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 flex items-center gap-2"
                >
                  <span>{j}</span>
                  <button
                    onClick={() => handleRemoveJob(j)}
                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="glass-panel p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Building2 className="w-4.5 h-4.5 text-indigo-400" />
              <h3 className="text-sm sm:text-base font-black text-white">جهات العمل</h3>
            </div>

            <form onSubmit={handleAddWork} className="flex gap-2">
              <input
                type="text"
                value={newWork}
                onChange={(e) => setNewWork(e.target.value)}
                placeholder="جهة عمل جديدة..."
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                إضافة
              </button>
            </form>

            <div className="flex flex-wrap gap-2 pt-1">
              {workplaces.map((w) => (
                <span
                  key={w}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-200 flex items-center gap-2"
                >
                  <span>{w}</span>
                  <button
                    onClick={() => handleRemoveWork(w)}
                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. PREFERENCES & ALERTS */}
      {/* ============================================================== */}
      {activeTab === 'preferences' && (
        <div className="glass-panel p-6 space-y-5 max-w-xl">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Bell className="w-4.5 h-4.5 text-indigo-400" />
            <h3 className="text-base font-black text-white">العملة والتنبيهات</h3>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">العملة</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl pr-4 pl-8 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="ج.م">الجنيه المصري (ج.م)</option>
                <option value="$">الدولار الأمريكي ($)</option>
                <option value="ر.س">الريال السعودي (ر.س)</option>
                <option value="د.إ">الدرهم الإماراتي (د.إ)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                تنبيه الانتهاء المسبق
              </label>
              <select
                value={alertDays}
                onChange={(e) => setAlertDays(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl pr-4 pl-8 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
              >
                <option value="3">قبل 3 أيام</option>
                <option value="5">قبل 5 أيام</option>
                <option value="7">قبل 7 أيام</option>
                <option value="14">قبل 14 يوماً</option>
              </select>
            </div>

            <button
              onClick={handleSavePreferences}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs cursor-pointer transition-all"
            >
              حفظ
            </button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 5. ADMIN & CLOUD SYNC */}
      {/* ============================================================== */}
      {activeTab === 'cloud' && (
        <div className="space-y-4 max-w-2xl">
          <div className="glass-panel p-6 rounded-2xl space-y-4 border-indigo-500/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-black text-white">حساب المدير</h4>
                  <p className="text-xs text-emerald-400 font-bold">متصل بالسحابة</p>
                </div>
              </div>

              <button
                onClick={logout}
                className="px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج</span>
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">البريد:</span>
                <span className="font-mono text-white font-bold" dir="ltr">{currentUser?.email || 'admin'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">المشروع:</span>
                <span className="font-mono text-indigo-400 font-bold" dir="ltr">accountsmanager-8c4d2</span>
              </div>
            </div>

            <button
              onClick={handleExportBackup}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>تصدير نسخة احتياطية JSON</span>
            </button>
          </div>

          <div className="glass-panel rounded-2xl overflow-hidden border-slate-800">
            <button
              onClick={() => setShowAdvancedFirebase(!showAdvancedFirebase)}
              className="w-full p-4 flex items-center justify-between text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Key className="w-4 h-4 text-slate-500" />
                <span>إعدادات Firebase المتقدمة</span>
              </div>
              {showAdvancedFirebase ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showAdvancedFirebase && (
              <div className="p-5 pt-0 space-y-3 border-t border-slate-800/60">
                <p className="text-[11px] text-slate-500">لا تعدل هذه القيم إلا للانتقال لمشروع آخر.</p>
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Project ID</label>
                    <input
                      type="text"
                      value={firebaseConfig.projectId || ''}
                      onChange={(e) => setFirebaseConfig({ ...firebaseConfig, projectId: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">API Key</label>
                    <input
                      type="text"
                      value={firebaseConfig.apiKey || ''}
                      onChange={(e) => setFirebaseConfig({ ...firebaseConfig, apiKey: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                    />
                  </div>
                  <div className="flex justify-end pt-2">
                    <button
                      onClick={() => saveFirebaseConfig(firebaseConfig)}
                      className="px-4 py-1.5 rounded-xl bg-indigo-600 text-white font-bold text-xs cursor-pointer"
                    >
                      حفظ
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
