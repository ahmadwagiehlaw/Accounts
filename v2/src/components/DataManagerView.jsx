import React, { useState, useMemo } from 'react';
import {
  Upload,
  Download,
  FileJson,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  History
} from 'lucide-react';
import { useData } from '../context/DataContext';
import {
  calculatePlanCostDetails,
  resolvePlatformInfo,
  getAccountStatus
} from '../services/financials';
import {
  computeAccountEndDate,
  exportExcelCSV
} from '../utils/uiFormatters';

const ACTION_BADGE_MAP = {
  create: { label: 'إضافة', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  update: { label: 'تعديل', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  renew: { label: 'تجديد', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  archive: { label: 'أرشفة', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  delete: { label: 'حذف', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  import: { label: 'استيراد', cls: 'bg-violet-500/15 text-violet-300 border-violet-500/30' }
};

export const DataManagerView = () => {
  const {
    plans = [],
    accounts = [],
    customers = [],
    platforms = [],
    activityLogs = [],
    importFullBackup,
    showToast
  } = useData();

  const [status, setStatus] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [logFilter, setLogFilter] = useState('all'); // 'all' | 'renew' | 'create' | 'update' | 'delete'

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
          msg: `تمت مزامنة ${count} سجلاً بنجاح`
        });
      } catch (err) {
        console.error(err);
        setStatus({
          type: 'error',
          msg: `فشل الاستيراد: ${err.message}`
        });
      } finally {
        setIsProcessing(false);
      }
    };
    reader.readAsText(file);
    e.target.value = null;
  };

  const handleExportJSON = () => {
    const bundle = {
      platforms,
      servicePlans: plans,
      accounts,
      customers,
      exportDate: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `submaster_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast?.('تم تحميل ملف JSON ✓');
  };

  const handleExportContractsCSV = () => {
    const custMap = new Map(customers.map((c) => [c.id, c]));
    const planMap = new Map(plans.map((p) => [p.id, p]));
    const now = new Date();

    const headers = [
      'العميل',
      'الهاتف',
      'الوظيفة',
      'جهة العمل',
      'المنصة',
      'الأكونت',
      'إيميل الأكونت',
      'المقاعد',
      'تاريخ البدء',
      'تاريخ الانتهاء',
      'قيمة العقد (ج.م)',
      'المحصّل فعلياً',
      'تاريخ التحصيل',
      'الحالة'
    ];

    const rows = accounts.map((acc) => {
      const cust = custMap.get(acc.customerId);
      const plan = planMap.get(acc.servicePlanId);
      const plat = resolvePlatformInfo(plan, platforms);
      const st = getAccountStatus(acc, now);
      const amt = parseFloat(acc.price ?? acc.revenue ?? 0);
      const paidVal = acc.isPaid === false
        ? 0
        : (acc.paidAmount !== undefined && acc.paidAmount !== '' ? Number(acc.paidAmount) : amt);

      return [
        cust?.name || acc.customerName || 'مشترك',
        cust?.phone || '',
        cust?.job || '',
        cust?.workplace || '',
        plat.name,
        plan?.name || '',
        plan?.email || '',
        parseInt(acc.seatsCount) || 1,
        acc.startDate || '',
        computeAccountEndDate(acc.startDate, acc.durationDays || 30),
        amt,
        paidVal,
        acc.paidAt || '',
        st.status === 'expired' ? 'منتهي' : (acc.isPaid === false ? 'غير مسدد' : 'نشط')
      ];
    });

    exportExcelCSV(`تقرير_عقود_المشتركين_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
    showToast?.('تم تصدير تقرير العقود CSV ✓');
  };

  const handleExportPlansCSV = () => {
    const now = new Date();
    const headers = [
      'المنصة',
      'اسم الأكونت',
      'الإيميل المرجعي',
      'دورة الدفع',
      'تكلفة الدورة (ج.م)',
      'المقاعد النشطة',
      'السعة القصوى',
      'المحصّل النشط (ج.م)',
      'المدفوع للمنصة (ج.م)',
      'صافي الربح (ج.م)',
      'الحالة'
    ];

    const rows = plans.map((plan) => {
      const attached = accounts.filter((a) => a.servicePlanId === plan.id);
      const plat = resolvePlatformInfo(plan, platforms);
      const costDetails = calculatePlanCostDetails(plan, attached, now);

      let activeSeats = 0;
      let activeCollected = 0;
      attached.forEach((a) => {
        const st = getAccountStatus(a, now);
        if (st.status !== 'expired') {
          activeSeats += parseInt(a.seatsCount) || 1;
          if (a.isPaid !== false) activeCollected += parseFloat(a.price ?? a.revenue ?? 0);
        }
      });

      const paidCost = costDetails.totalCostPaid || 0;
      const net = activeCollected - paidCost;
      const isArchived = plan.isArchived || plan.status === 'archived';

      return [
        plat.name,
        plan.name || '',
        plan.email || '',
        costDetails.cycleType === 'yearly' ? 'سنوي' : 'شهري',
        costDetails.costPerCycle || 0,
        activeSeats,
        parseInt(plan.maxMembers || 5),
        activeCollected,
        paidCost,
        net,
        isArchived ? 'مؤرشف' : 'نشط'
      ];
    });

    exportExcelCSV(`تقرير_المنصات_والأكونتات_${new Date().toISOString().split('T')[0]}.csv`, headers, rows);
    showToast?.('تم تصدير تقرير المنصات CSV ✓');
  };

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return activityLogs;
    return activityLogs.filter((l) => l.action === logFilter);
  }, [activityLogs, logFilter]);

  const totalSeats = accounts.reduce((s, a) => s + (parseInt(a.seatsCount) || 1), 0);

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Compact Database Counts Bar */}
      <div className="glass-panel px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm font-sans tabular-nums">
        <div className="flex flex-wrap items-center gap-3">
          <span className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
            الأكونتات: <b className="text-white">{plans.length}</b>
          </span>
          <span className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
            العقود: <b className="text-white">{accounts.length}</b> (<b className="text-emerald-400">{totalSeats}</b> مقعد)
          </span>
          <span className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
            العملاء: <b className="text-white">{customers.length}</b>
          </span>
          <span className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
            المنصات: <b className="text-amber-300">{platforms.length}</b>
          </span>
        </div>
      </div>

      {status && (
        <div className={`p-3.5 rounded-2xl flex items-center gap-2.5 border text-sm font-bold ${
          status.type === 'success'
            ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
            : 'bg-rose-950/40 border-rose-500/30 text-rose-300'
        }`}>
          {status.type === 'success' ? <CheckCircle2 className="w-4.5 h-4.5 shrink-0" /> : <AlertCircle className="w-4.5 h-4.5 shrink-0" />}
          <span>{status.msg}</span>
        </div>
      )}

      {/* 4 Crisp Export & Backup Cards (De-AI-ified Concise Copy) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel p-5 rounded-2xl flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="font-black text-white text-sm sm:text-base">تصدير العقود (CSV)</h3>
            <p className="text-xs text-slate-400">جدول المشتركين والتواريخ لبرنامج Excel</p>
          </div>
          <button
            type="button"
            onClick={handleExportContractsCSV}
            className="min-h-[40px] w-full rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير العقود</span>
          </button>
        </div>

        <div className="glass-panel p-5 rounded-2xl flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-300 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="font-black text-white text-sm sm:text-base">ملخص المنصات (CSV)</h3>
            <p className="text-xs text-slate-400">تكلفة وأرباح وإشغال كل أكونت</p>
          </div>
          <button
            type="button"
            onClick={handleExportPlansCSV}
            className="min-h-[40px] w-full rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-200 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير الملخص</span>
          </button>
        </div>

        <div className="glass-panel p-5 rounded-2xl flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <Download className="w-5 h-5" />
            </div>
            <h3 className="font-black text-white text-sm sm:text-base">نسخة احتياطية (JSON)</h3>
            <p className="text-xs text-slate-400">حفظ كافة البيانات محلياً</p>
          </div>
          <button
            type="button"
            onClick={handleExportJSON}
            className="min-h-[40px] w-full rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5 text-indigo-400" />
            <span>تصدير JSON</span>
          </button>
        </div>

        <div className="glass-panel p-5 rounded-2xl flex flex-col justify-between space-y-4 border-indigo-500/25">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <Upload className="w-5 h-5" />
            </div>
            <h3 className="font-black text-white text-sm sm:text-base">استيراد نسخة (JSON)</h3>
            <p className="text-xs text-slate-400">استعادة ومزامنة ملف احتياطي</p>
          </div>
          <label className="min-h-[40px] w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{isProcessing ? '...' : 'اختيار ملف'}</span>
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

      {/* Activity Log Panel */}
      <div className="glass-panel p-5 sm:p-6 rounded-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <History className="w-4.5 h-4.5 text-indigo-400" />
            <h3 className="text-sm sm:text-base font-black text-white">سجل العمليات</h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-slate-400 font-sans tabular-nums">
              {activityLogs.length}
            </span>
          </div>

          <div className="flex items-center p-0.5 bg-slate-900 rounded-xl border border-slate-800 text-xs font-bold overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: 'الكل' },
              { id: 'renew', label: 'تجديد' },
              { id: 'create', label: 'إضافة' },
              { id: 'update', label: 'تعديل' },
              { id: 'delete', label: 'حذف' }
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setLogFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer shrink-0 ${
                  logFilter === f.id ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 font-bold">
            سيظهر هنا سجل التعديلات والتجديدات فور إجرائها
          </div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-0.5">
            {filteredLogs.map((log) => {
              const badge = ACTION_BADGE_MAP[log.action] || { label: log.action || 'عملية', cls: 'bg-slate-800 text-slate-300 border-slate-700' };
              const formattedTime = log.timestamp
                ? new Date(log.timestamp).toLocaleString('sv-SE').slice(0, 16)
                : '';

              return (
                <div
                  key={log.id}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-900/75 border border-slate-800/80 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`px-2 py-0.5 rounded-md font-bold border shrink-0 ${badge.cls}`}>
                      {badge.label}
                    </span>
                    <span className="text-slate-200 font-semibold truncate">{log.summary}</span>
                  </div>

                  <span className="text-[11px] text-slate-500 font-sans tabular-nums whitespace-nowrap shrink-0" dir="ltr">
                    {formattedTime}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
