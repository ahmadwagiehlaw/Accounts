import React, { useState } from 'react';
import { 
  Upload, 
  Download, 
  FileJson, 
  CheckCircle2, 
  AlertCircle,  
  Sparkles,
  Database
} from 'lucide-react';
import { useData } from '../context/DataContext';

export const DataManagerView = () => {
  const { 
    plans = [], 
    accounts = [], 
    customers = [], 
    platforms = [], 
    importFullBackup,
    mergeLegacyPlans 
  } = useData();

  const [status, setStatus] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Import JSON file
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        setIsProcessing(true);
        setStatus(null);
        const data = JSON.parse(event.target.result);
        const count = await importFullBackup(data);
        setStatus({
          type: 'success',
          msg: `تم بنجاح استيراد ومزامنة ${count} سجلاً إلى السحابة!`
        });
      } catch (err) {
        console.error(err);
        setStatus({
          type: 'error',
          msg: `فشل استيراد الملف: ${err.message}`
        });
      } finally {
        setIsProcessing(false);
      }
    };
    reader.readAsText(file);
    e.target.value = null;
  };

  // Import from LocalStorage (if ran in the same browser as v1)
  const handleImportFromLocalStorage = async () => {
    try {
      setIsProcessing(true);
      setStatus(null);
      const rawPlans = localStorage.getItem('submaster_service_plans');
      const rawAccounts = localStorage.getItem('submaster_accounts');
      const rawCustomers = localStorage.getItem('submaster_customers');
      const rawPlatforms = localStorage.getItem('submaster_platforms');

      if (!rawPlans && !rawAccounts) {
        setStatus({
          type: 'error',
          msg: 'لم يتم العثور على بيانات قديمة مخزنة في هذا المتصفح على هذا النطاق.'
        });
        setIsProcessing(false);
        return;
      }

      const bundle = {
        platforms: rawPlatforms ? JSON.parse(rawPlatforms) : [],
        servicePlans: rawPlans ? JSON.parse(rawPlans) : [],
        accounts: rawAccounts ? JSON.parse(rawAccounts) : [],
        customers: rawCustomers ? JSON.parse(rawCustomers) : []
      };

      const count = await importFullBackup(bundle);
      setStatus({
        type: 'success',
        msg: `تم استيراد ${count} سجلاً محلياً ومزامنتها بنجاح!`
      });
    } catch (err) {
      setStatus({
        type: 'error',
        msg: `حدث خطأ: ${err.message}`
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // Export Data
  const handleExport = () => {
    const bundle = {
      platforms,
      servicePlans: plans,
      accounts,
      customers,
      version: 'v2-ultra',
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

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl md:text-2xl font-black text-white flex items-center gap-2.5">
          <Sparkles className="w-6 h-6 text-indigo-400" />
          <span>مركز إدارة واستيراد الداتا</span>
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          استيراد وتصدير النسخ الاحتياطية ومزامنتها سحابياً بكل أمان.
        </p>
      </div>

      {status && (
        <div className={`p-4 rounded-2xl flex items-center gap-3 border ${
          status.type === 'success' 
            ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300' 
            : 'bg-rose-950/40 border-rose-500/30 text-rose-300'
        }`}>
          {status.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
          <div className="text-xs font-bold leading-relaxed">{status.msg}</div>
        </div>
      )}

      {/* Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Import JSON */}
        <div className="glass-panel p-6 space-y-4 border-indigo-500/30 relative overflow-hidden">
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-white text-base">استيراد نسخة احتياطية (JSON)</h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              ارفع ملف الـ JSON المصدّر من تطبيق SubMaster لرفع كافة الخطط والمشتركين إلى فايربيس دفعة واحدة.
            </p>
          </div>
          <div>
            <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs cursor-pointer transition-all shadow-lg shadow-indigo-600/30">
              <FileJson className="w-4 h-4" />
              <span>{isProcessing ? 'جارِ المعالجة...' : 'اختيار ملف JSON'}</span>
              <input
                type="file"
                accept=".json"
                onChange={handleFileUpload}
                disabled={isProcessing}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Export JSON */}
        <div className="glass-panel p-6 space-y-4">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
            <Download className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-white text-base">تصدير نسخة احتياطية كاملة</h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              تحميل ملف JSON كامل يحتوي على كافة الخطط، المشتركين، المنصات، وجهات الاتصال للرجوع إليه عند الحاجة.
            </p>
          </div>
          <div>
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs cursor-pointer transition-all border border-slate-700 shadow"
            >
              <Download className="w-4 h-4" />
              <span>تصدير الآن (JSON)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Database Summary Box */}
      <div className="glass-panel p-6 space-y-3">
        <h4 className="text-xs font-black text-white flex items-center gap-2">
          <Database className="w-4 h-4 text-indigo-400" />
          <span>إحصائيات السجلات في النظام حالياً:</span>
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3 rounded-2xl bg-slate-900/50 border border-slate-800">
            <span className="text-[10px] text-slate-400 font-bold block">خطط الاشتراكات</span>
            <span className="text-base font-black text-white font-sans">{plans.length}</span>
          </div>
          <div className="p-3 rounded-2xl bg-slate-900/50 border border-slate-800">
            <span className="text-[10px] text-slate-400 font-bold block">عقود المشتركين</span>
            <span className="text-base font-black text-white font-sans">{accounts.length}</span>
          </div>
          <div className="p-3 rounded-2xl bg-slate-900/50 border border-slate-800">
            <span className="text-[10px] text-slate-400 font-bold block">العملاء المسجلون</span>
            <span className="text-base font-black text-white font-sans">{customers.length}</span>
          </div>
          <div className="p-3 rounded-2xl bg-slate-900/50 border border-slate-800">
            <span className="text-[10px] text-slate-400 font-bold block">المنصات</span>
            <span className="text-base font-black text-white font-sans">{platforms.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
