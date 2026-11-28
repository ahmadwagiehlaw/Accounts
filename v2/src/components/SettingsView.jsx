import React, { useState, useMemo } from 'react';
import { 
  Settings, 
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
  Zap
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { getSavedFirebaseConfig, saveFirebaseConfig } from '../services/firebase';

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
    saveJobTitles,
    saveWorkplaces
  } = useData();

  const [activeTab, setActiveTab] = useState('platforms'); // 'platforms' | 'lookups' | 'preferences' | 'cloud'
  const [platformViewMode, setPlatformViewMode] = useState('unique'); // 'unique' | 'all' | 'hidden'
  const [isCleaning, setIsCleaning] = useState(false);
  const [cleanupMessage, setCleanupMessage] = useState(null);

  // Platform Modal state
  const [isPlatformModalOpen, setIsPlatformModalOpen] = useState(false);
  const [editingPlatform, setEditingPlatform] = useState(null);
  const [platformName, setPlatformName] = useState('');
  const [platformColor, setPlatformColor] = useState('#6366f1');

  // Lookups state synced with DataContext & localStorage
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

  // Distinct Unique Platforms list
  const uniquePlatforms = useMemo(() => {
    const map = {};
    platforms.forEach(p => {
      const key = (p.name || '').trim().toLowerCase();
      // Keep the one with linked plans if duplicate
      if (!map[key]) {
        map[key] = p;
      } else {
        const existingPlansCount = plans.filter(pl => pl.platformId === map[key].id).length;
        const currentPlansCount = plans.filter(pl => pl.platformId === p.id).length;
        if (currentPlansCount > existingPlansCount) {
          map[key] = p;
        }
      }
    });
    return Object.values(map);
  }, [platforms, plans]);

  // Count detected duplicates
  const duplicateCount = platforms.length - uniquePlatforms.length;

  // Filtered platforms for display
  const displayedPlatforms = useMemo(() => {
    if (platformViewMode === 'unique') return uniquePlatforms;
    if (platformViewMode === 'hidden') return platforms.filter(p => p.isHidden);
    return platforms;
  }, [platformViewMode, uniquePlatforms, platforms]);

  // Execute Cleanup
  const handleRunCleanup = async () => {
    if (!cleanupDuplicatePlatforms) return;
    setIsCleaning(true);
    setCleanupMessage(null);
    try {
      const deleted = await cleanupDuplicatePlatforms();
      setCleanupMessage({
        type: 'success',
        text: deleted > 0 
          ? `تم بنجاح حذف ودمج ${deleted} منصة مكررة وتوحيد كافة الخطط على المنصات الأساسية!`
          : 'جميع المنصات موحدة بالفعل ولا توجد سجلات مكررة.'
      });
    } catch (err) {
      setCleanupMessage({ type: 'error', text: 'حدث خطأ: ' + err.message });
    } finally {
      setIsCleaning(false);
    }
  };

  // Save Platform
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
  };

  // Add/Remove Job Title
  const handleAddJob = async (e) => {
    e.preventDefault();
    if (!newJob.trim() || jobs.includes(newJob.trim())) return;
    const updated = [...jobs, newJob.trim()];
    if (saveJobTitles) {
      await saveJobTitles(updated);
    } else {
      localStorage.setItem('submaster_job_titles', JSON.stringify(updated));
    }
    setNewJob('');
  };

  const handleRemoveJob = async (j) => {
    const updated = jobs.filter(item => item !== j);
    if (saveJobTitles) {
      await saveJobTitles(updated);
    } else {
      localStorage.setItem('submaster_job_titles', JSON.stringify(updated));
    }
  };

  // Add/Remove Workplace
  const handleAddWork = async (e) => {
    e.preventDefault();
    if (!newWork.trim() || workplaces.includes(newWork.trim())) return;
    const updated = [...workplaces, newWork.trim()];
    if (saveWorkplaces) {
      await saveWorkplaces(updated);
    } else {
      localStorage.setItem('submaster_workplaces', JSON.stringify(updated));
    }
    setNewWork('');
  };

  const handleRemoveWork = async (w) => {
    const updated = workplaces.filter(item => item !== w);
    if (saveWorkplaces) {
      await saveWorkplaces(updated);
    } else {
      localStorage.setItem('submaster_workplaces', JSON.stringify(updated));
    }
  };

  // Save Preferences
  const handleSavePreferences = () => {
    localStorage.setItem('submaster_currency', currency);
    localStorage.setItem('submaster_alert_days', alertDays);
    alert('تم حفظ التفضيلات بنجاح!');
  };

  // Export JSON backup
  const handleExportBackup = () => {
    const bundle = {
      platforms,
      servicePlans: plans,
      accounts,
      customers,
      jobTitles: jobs,
      workplaces,
      exportDate: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `submaster_full_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const colorPresets = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ea580c', '#3b82f6'];

  return (
    <div className="space-y-6 max-w-4xl animate-fadeIn">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30">
            <Settings className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-black text-white">إعدادات النظام والمنصات</h2>
            <p className="text-xs md:text-sm text-slate-400 mt-0.5 font-medium">
              تخصيص المنصات، الوظائف، تفضيلات التنبيهات، وحساب الإدارة السحابي.
            </p>
          </div>
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="flex items-center p-1 bg-slate-900 rounded-2xl border border-slate-800 text-xs md:text-sm font-bold overflow-x-auto">
        <button
          onClick={() => setActiveTab('platforms')}
          className={`flex-1 min-w-[130px] py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'platforms'
              ? 'bg-indigo-600 text-white shadow-md font-black'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>المنصات والخدمات ({uniquePlatforms.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('lookups')}
          className={`flex-1 min-w-[130px] py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'lookups'
              ? 'bg-indigo-600 text-white shadow-md font-black'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>الوظائف وجهات العمل</span>
        </button>

        <button
          onClick={() => setActiveTab('preferences')}
          className={`flex-1 min-w-[130px] py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'preferences'
              ? 'bg-indigo-600 text-white shadow-md font-black'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>التنبيهات والعملة</span>
        </button>

        <button
          onClick={() => setActiveTab('cloud')}
          className={`flex-1 min-w-[130px] py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'cloud'
              ? 'bg-indigo-600 text-white shadow-md font-black'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Cloud className="w-4 h-4" />
          <span>الحساب والمزامنة</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* 1. PLATFORMS MANAGEMENT */}
      {/* ============================================================== */}
      {activeTab === 'platforms' && (
        <div className="space-y-4">
          {/* Cleanup Status Banner */}
          {cleanupMessage && (
            <div className={`p-4 rounded-2xl flex items-center justify-between border ${
              cleanupMessage.type === 'success' 
                ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300' 
                : 'bg-rose-950/40 border-rose-500/30 text-rose-300'
            }`}>
              <span className="text-xs font-bold">{cleanupMessage.text}</span>
              <button onClick={() => setCleanupMessage(null)} className="text-xs underline cursor-pointer">إغلاق</button>
            </div>
          )}

          {/* Action Row: Auto Cleanup & Add Platform & Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center p-0.5 bg-slate-900 rounded-xl border border-slate-800 text-xs font-bold">
              <button
                onClick={() => setPlatformViewMode('unique')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  platformViewMode === 'unique' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                الفريدة ({uniquePlatforms.length})
              </button>
              <button
                onClick={() => setPlatformViewMode('all')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  platformViewMode === 'all' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                الكل ({platforms.length})
              </button>
              <button
                onClick={() => setPlatformViewMode('hidden')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  platformViewMode === 'hidden' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                المخفية من القوائم
              </button>
            </div>

            <div className="flex items-center gap-2">
              {/* One Click Cloud Cleanup Button */}
              {duplicateCount > 0 && (
                <button
                  onClick={handleRunCleanup}
                  disabled={isCleaning}
                  className="px-3.5 py-2 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
                  title="دمج وحذف السجلات المكررة من فايربيس"
                >
                  <Zap className="w-4 h-4 text-amber-400" />
                  <span>{isCleaning ? 'جارِ الدمج...' : `تنظيف ودمج ${duplicateCount} مكرر`}</span>
                </button>
              )}

              <button
                onClick={() => {
                  setEditingPlatform(null);
                  setPlatformName('');
                  setPlatformColor('#6366f1');
                  setIsPlatformModalOpen(true);
                }}
                className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white rounded-xl text-xs md:text-sm font-black flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة منصة</span>
              </button>
            </div>
          </div>

          {/* Platforms Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {displayedPlatforms.map((plat) => {
              const platPlans = plans.filter(p => p.platformId === plat.id);
              const isHidden = !!plat.isHidden;

              return (
                <div
                  key={plat.id}
                  className={`glass-panel p-4 rounded-2xl flex items-center justify-between border-slate-800 transition-all ${
                    isHidden ? 'opacity-60 bg-slate-950/60 border-dashed' : 'hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-base text-white shadow shrink-0"
                      style={{ backgroundColor: plat.color || '#6366f1' }}
                    >
                      {plat.name.slice(0, 1)}
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white flex items-center gap-1.5">
                        <span>{plat.name}</span>
                        {isHidden && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                            مخفية
                          </span>
                        )}
                      </h4>
                      <span className="text-xs text-slate-400 font-sans font-bold block">
                        {platPlans.length} خطط اشتراك مسجلة
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {/* Toggle Visibility in Dropdown List */}
                    <button
                      onClick={() => togglePlatformVisibility(plat.id, !isHidden)}
                      className={`p-2 rounded-xl transition-colors cursor-pointer ${
                        isHidden 
                          ? 'text-rose-400 bg-rose-500/10 hover:bg-rose-500/20' 
                          : 'text-slate-400 hover:text-indigo-400 hover:bg-slate-800'
                      }`}
                      title={isHidden ? 'إظهار في قائمة إضافة الخطط' : 'إخفاء من قائمة إضافة الخطط'}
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
                      title="تعديل المنصة"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    <button
                      onClick={async () => {
                        if (confirm(`هل أنت متأكد من حذف المنصة "${plat.name}"؟`)) {
                          await deletePlatform(plat.id);
                        }
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="حذف المنصة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Edit/Create Platform Modal */}
          {isPlatformModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 select-none">
              <div className="w-full max-w-md bg-[#0a0f1d] rounded-3xl p-6 border border-slate-700/80 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <h3 className="text-sm font-black text-white">
                    {editingPlatform ? 'تعديل المنصة' : 'إضافة منصة جديدة'}
                  </h3>
                  <button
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
                      placeholder="مثال: ChatGPT, Midjourney, Canva..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                      <Palette className="w-4 h-4 text-indigo-400" />
                      <span>لون المنصة المميز:</span>
                    </label>
                    <div className="flex items-center gap-2 mb-2">
                      {colorPresets.map(c => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setPlatformColor(c)}
                          className={`w-7 h-7 rounded-full transition-transform ${platformColor === c ? 'scale-125 ring-2 ring-white' : ''}`}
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
                      className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black shadow-md cursor-pointer"
                    >
                      حفظ المنصة
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. JOB TITLES & WORKPLACES */}
      {/* ============================================================== */}
      {activeTab === 'lookups' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Job Titles */}
          <div className="glass-panel p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <Briefcase className="w-5 h-5 text-indigo-400" />
              <h3 className="text-base font-black text-white">المسميات الوظيفية المقترحة</h3>
            </div>

            <form onSubmit={handleAddJob} className="flex gap-2">
              <input
                type="text"
                value={newJob}
                onChange={(e) => setNewJob(e.target.value)}
                placeholder="إضافة مسمى وظيفي جديد..."
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                إضافة
              </button>
            </form>

            <div className="flex flex-wrap gap-2 pt-2">
              {jobs.map(j => (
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

          {/* Workplaces */}
          <div className="glass-panel p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-5 h-5 text-indigo-400" />
              <h3 className="text-base font-black text-white">جهات العمل والمؤسسات</h3>
            </div>

            <form onSubmit={handleAddWork} className="flex gap-2">
              <input
                type="text"
                value={newWork}
                onChange={(e) => setNewWork(e.target.value)}
                placeholder="إضافة جهة عمل جديدة..."
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                إضافة
              </button>
            </form>

            <div className="flex flex-wrap gap-2 pt-2">
              {workplaces.map(w => (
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
      {/* 3. PREFERENCES & ALERTS */}
      {/* ============================================================== */}
      {activeTab === 'preferences' && (
        <div className="glass-panel p-6 space-y-6 max-w-xl">
          <div className="flex items-center gap-2.5 border-b border-slate-800 pb-3">
            <Bell className="w-5 h-5 text-indigo-400" />
            <h3 className="text-base font-black text-white">تفضيلات العملة والتنبيهات</h3>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">العملة الافتراضية للتطبيق</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="ج.م">الجنيه المصري (ج.م)</option>
                <option value="$">الدولار الأمريكي ($)</option>
                <option value="ر.س">الريال السعودي (ر.س)</option>
                <option value="د.إ">الدرهم الإماراتي (د.إ)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                تنبيه قرب انتهاء الاشتراك (قبل كم يوم)
              </label>
              <select
                value={alertDays}
                onChange={(e) => setAlertDays(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
              >
                <option value="3">3 أيام قبل الانتهاء</option>
                <option value="5">5 أيام قبل الانتهاء</option>
                <option value="7">7 أيام (أسبوع كامل)</option>
                <option value="14">14 يوماً</option>
              </select>
            </div>

            <button
              onClick={handleSavePreferences}
              className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs shadow-md cursor-pointer transition-all"
            >
              حفظ التفضيلات
            </button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. ADMIN & CLOUD SYNC */}
      {/* ============================================================== */}
      {activeTab === 'cloud' && (
        <div className="space-y-5 max-w-2xl">
          {/* Admin Profile Card */}
          <div className="glass-panel p-6 rounded-3xl space-y-4 border-indigo-500/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-black">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-black text-white">حساب المدير النشط</h4>
                  <p className="text-xs text-emerald-400 font-bold font-sans">
                    متصل بقاعدة البيانات السحابية الحية 🟢
                  </p>
                </div>
              </div>

              <button
                onClick={logout}
                className="px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>تسجيل الخروج</span>
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 space-y-1 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">البريد الإلكتروني:</span>
                <span className="font-mono text-white font-bold" dir="ltr">{currentUser?.email || 'admin'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400 font-bold">معرف المشروع السحابي:</span>
                <span className="font-mono text-indigo-400 font-bold">accountsmanager-8c4d2</span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={handleExportBackup}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 cursor-pointer"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                <span>تحميل نسخة احتياطية كاملة (JSON)</span>
              </button>
            </div>
          </div>

          {/* Advanced Collapsible Accordion for Firebase */}
          <div className="glass-panel rounded-2xl overflow-hidden border-slate-800">
            <button
              onClick={() => setShowAdvancedFirebase(!showAdvancedFirebase)}
              className="w-full p-4 flex items-center justify-between text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Key className="w-4 h-4 text-slate-500" />
                <span>إعدادات متقدمة للربط بمشروع فايربيس آخر (اختياري)</span>
              </div>
              {showAdvancedFirebase ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showAdvancedFirebase && (
              <div className="p-5 pt-0 space-y-3 border-t border-slate-800/60 animate-fadeIn">
                <p className="text-[11px] text-slate-500">
                  التطبيق متصل بالفعل بقاعدة بياناتك الرسمية. لا تعدل هذه القيم إلا إذا أردت الانتقال لمشروع آخر مستقبلاً.
                </p>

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

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={() => saveFirebaseConfig(firebaseConfig)}
                      className="px-4 py-1.5 rounded-xl bg-indigo-600 text-white font-bold text-xs"
                    >
                      حفظ وتحديث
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
