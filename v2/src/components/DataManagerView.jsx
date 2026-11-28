import React, { useState } from 'react';
import {
  Upload,
  Download,
  FileJson,
  CheckCircle2,
  AlertCircle,
  Database
} from 'lucide-react';
import { useData } from '../context/DataContext';

export const DataManagerView = () => {
  const {
    plans = [],
    accounts = [],
    customers = [],
    platforms = [],
    importFullBackup
  } = useData();

  const [status, setStatus] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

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

  const totalSeats = accounts.reduce((s, a) => s + (parseInt(a.seatsCount) || 1), 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Database Live Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="kpi-card flex flex-col justify-between">
          <span className="text-xs sm:text-sm font-bold text-slate-400">خطط وأكونتات</span>
          <span className="text-2xl sm:text-3xl font-black text-white font-sans tabular-nums my-1">{plans.length}</span>
          <span className="text-xs text-indigo-300 font-bold">مسجلة في السحابة</span>
        </div>
        <div className="kpi-card flex flex-col justify-between">
          <span className="text-xs sm:text-sm font-bold text-slate-400">إجمالي المقاعد</span>
          <span className="text-2xl sm:text-3xl font-black text-emerald-400 font-sans tabular-nums my-1">{totalSeats}</span>
          <span className="text-xs text-slate-400 font-sans tabular-nums">{accounts.length} عقد اشتراك</span>
        </div>
        <div className="kpi-card flex flex-col justify-between">
          <span className="text-xs sm:text-sm font-bold text-slate-400">دليل العملاء</span>
          <span className="text-2xl sm:text-3xl font-black text-white font-sans tabular-nums my-1">{customers.length}</span>
          <span className="text-xs text-slate-400">جهة اتصال محفوظة</span>
        </div>
        <div className="kpi-card flex flex-col justify-between">
          <span className="text-xs sm:text-sm font-bold text-slate-400">المنصات</span>
          <span className="text-2xl sm:text-3xl font-black text-amber-300 font-sans tabular-nums my-1">{platforms.length}</span>
          <span className="text-xs text-slate-400">خدمة مسجلة</span>
        </div>
      </div>

      {status && (
        <div className={`p-4 rounded-2xl flex items-center gap-3 border ${
          status.type === 'success'
            ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
            : 'bg-rose-950/40 border-rose-500/30 text-rose-300'
        }`}>
          {status.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
          <div className="text-sm font-bold leading-relaxed">{status.msg}</div>
        </div>
      )}

      {/* Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="glass-panel p-6 sm:p-7 space-y-4 border-indigo-500/30">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
            <Upload className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-black text-white text-lg">استيراد نسخة احتياطية (JSON)</h3>
            <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
              ارفع ملف النسخة الاحتياطية لمزامنة كافة الخطط، العقود، المنصات، والعملاء إلى قاعدة البيانات السحابية دفعة واحدة عبر الحزم السريعة (Batched Writes).
            </p>
          </div>
          <div className="pt-1">
            <label className="min-h-[44px] inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-sm cursor-pointer transition-colors shadow-lg shadow-indigo-600/30">
              <FileJson className="w-4.5 h-4.5" />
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

        <div className="glass-panel p-6 sm:p-7 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <Download className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-black text-white text-lg">تصدير نسخة احتياطية كاملة</h3>
            <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
              حفظ نسخة محلية شاملة بصيغة JSON تضم جميع حساباتك، سجلات التكلفة، المشتركين، وبيانات العملاء بأمان تام.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={handleExport}
              className="min-h-[44px] inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-black text-sm cursor-pointer transition-colors border border-slate-700"
            >
              <Database className="w-4.5 h-4.5 text-emerald-400" />
              <span>تحميل النسخة الاحتياطية (JSON)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
