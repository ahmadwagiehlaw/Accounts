import React, { useState, useMemo, useCallback, memo } from 'react';
import {
  Search,
  Briefcase,
  Building2,
  Trash2,
  Edit3,
  X,
  MessageCircle,
  ChevronLeft,
  UserPlus
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { CustomerSubscriptionsModal } from './CustomerSubscriptionsModal';
import { LookupSelector } from './LookupSelector';
import { ModalSheet } from './ModalSheet';
import { resolvePlatformInfo } from '../services/financials';

const CustomerCard = memo(function CustomerCard({
  cust,
  custSeats,
  activeSeats,
  custSubsCount,
  totalPaid,
  platformNames,
  onOpenCustomer,
  onEdit,
  onDelete
}) {
  const isActive = activeSeats > 0;

  return (
    <div
      onClick={() => onOpenCustomer(cust)}
      className="glass-panel p-5 rounded-2xl flex flex-col justify-between hover:border-indigo-500/45 transition-colors space-y-3.5 cursor-pointer group"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 border border-indigo-500/25 text-indigo-300 font-black text-base flex items-center justify-center">
                {cust.name?.trim().slice(0, 1) || 'ع'}
              </div>
              <span className={`w-2.5 h-2.5 rounded-full absolute -bottom-0.5 -left-0.5 ring-2 ring-[#0b1120] ${
                isActive ? 'bg-emerald-400' : 'bg-slate-600'
              }`} />
            </div>

            <div className="min-w-0">
              <h3 className="font-black text-white text-sm sm:text-base leading-snug truncate group-hover:text-indigo-300 transition-colors">
                {cust.name}
              </h3>
              {cust.phone ? (
                <div className="flex items-center gap-2 mt-0.5" onClick={(e) => e.stopPropagation()}>
                  <a
                    href={`tel:${cust.phone}`}
                    dir="ltr"
                    className="text-xs sm:text-sm text-slate-400 font-sans tabular-nums hover:text-white transition-colors"
                  >
                    {cust.phone}
                  </a>
                  <a
                    href={`https://wa.me/${cust.phone.replace(/[^0-9]/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-400 hover:text-emerald-300 p-0.5"
                    title="محادثة واتساب"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                </div>
              ) : (
                <span className="text-xs text-slate-500">بدون رقم هاتف</span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenCustomer(cust);
            }}
            className="text-xs px-3 py-1 rounded-full font-bold bg-indigo-500/15 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/30 shrink-0 font-sans tabular-nums flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>{custSeats !== custSubsCount ? `${custSeats} مقاعد (${custSubsCount})` : `${custSeats} مقعد`}</span>
            <ChevronLeft className="w-3.5 h-3.5 text-indigo-400" />
          </button>
        </div>

        {/* Subscribed Services & Job/Workplace Chips */}
        {(platformNames.length > 0 || cust.job || cust.workplace) && (
          <div className="flex flex-wrap gap-1.5">
            {platformNames.map((pName) => (
              <span key={pName} className="text-xs px-2.5 py-0.5 rounded-lg bg-indigo-500/12 text-indigo-300 border border-indigo-500/20 font-bold">
                {pName}
              </span>
            ))}
            {cust.job && (
              <span className="text-xs px-2.5 py-0.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-800 flex items-center gap-1">
                <Briefcase className="w-3 h-3 text-slate-500" />
                <span>{cust.job}</span>
              </span>
            )}
            {cust.workplace && (
              <span className="text-xs px-2.5 py-0.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-800 flex items-center gap-1">
                <Building2 className="w-3 h-3 text-slate-500" />
                <span>{cust.workplace}</span>
              </span>
            )}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-sans tabular-nums">
          <span className="text-xs text-slate-400 font-cairo">إجمالي المدفوع:</span>
          <span className="text-sm sm:text-base font-black text-emerald-400">{totalPaid.toLocaleString()} ج.م</span>
        </div>

        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(cust);
            }}
            className="touch-target p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            title="تعديل العميل"
            aria-label="تعديل العميل"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(cust);
            }}
            className="touch-target p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/15 flex items-center justify-center transition-colors cursor-pointer"
            title="حذف العميل"
            aria-label="حذف العميل"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
});

export const CustomersView = ({ initialSearch = '', onViewCustomer, onViewPlan }) => {
  const {
    customers = [],
    accounts = [],
    plans = [],
    platforms = [],
    jobTitles = [],
    workplaces = [],
    getAccountStatus,
    saveCustomer,
    deleteCustomer
  } = useData();
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [customerFilter, setCustomerFilter] = useState('all'); // 'all' | 'active' | 'vip' | 'inactive'
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [localViewingCustomer, setLocalViewingCustomer] = useState(null);

  React.useEffect(() => {
    if (initialSearch) setSearchQuery(initialSearch);
  }, [initialSearch]);

  const handleOpenCustomer = useCallback((cust) => {
    if (onViewCustomer) {
      onViewCustomer(cust);
    } else {
      setLocalViewingCustomer(cust);
    }
  }, [onViewCustomer]);

  const planById = useMemo(() => {
    const m = new Map();
    plans.forEach((p) => { if (p?.id) m.set(p.id, p); });
    return m;
  }, [plans]);

  const statsByCustomerId = useMemo(() => {
    const map = new Map();
    accounts.forEach((a) => {
      const cid = a.customerId;
      if (!cid) return;
      const cur = map.get(cid) || { subsCount: 0, seats: 0, activeSeats: 0, totalPaid: 0, platSet: new Set() };
      const s = parseInt(a.seatsCount) || 1;
      cur.subsCount += 1;
      cur.seats += s;
      if (getAccountStatus(a).status !== 'expired') {
        cur.activeSeats += s;
        const plan = planById.get(a.servicePlanId);
        if (plan) cur.platSet.add(resolvePlatformInfo(plan, platforms).name);
      }
      cur.totalPaid += parseFloat(a.price ?? a.revenue ?? 0);
      map.set(cid, cur);
    });
    return map;
  }, [accounts, planById, platforms, getAccountStatus]);

  const directorySummary = useMemo(() => {
    let activeCusts = 0;
    let vipCusts = 0;
    customers.forEach((c) => {
      const st = statsByCustomerId.get(c.id);
      if (st?.activeSeats > 0) activeCusts++;
      if ((st?.seats || 0) >= 2 || (st?.totalPaid || 0) >= 1500) vipCusts++;
    });
    return {
      total: customers.length,
      active: activeCusts,
      vip: vipCusts,
      inactive: Math.max(0, customers.length - activeCusts)
    };
  }, [customers, statsByCustomerId]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = customers.filter(c => {
      if (q) {
        const match =
          c.name?.toLowerCase().includes(q) ||
          c.phone?.includes(q) ||
          c.job?.toLowerCase().includes(q) ||
          c.workplace?.toLowerCase().includes(q);
        if (!match) return false;
      }

      const st = statsByCustomerId.get(c.id);
      if (customerFilter === 'active') return (st?.activeSeats || 0) > 0;
      if (customerFilter === 'inactive') return (st?.activeSeats || 0) === 0;
      if (customerFilter === 'vip') return (st?.seats || 0) >= 2 || (st?.totalPaid || 0) >= 1500;
      return true;
    });

    if (customerFilter === 'vip') {
      return [...list].sort((a, b) => (statsByCustomerId.get(b.id)?.totalPaid || 0) - (statsByCustomerId.get(a.id)?.totalPaid || 0));
    }
    return list;
  }, [customers, searchQuery, customerFilter, statsByCustomerId]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editingCustomer?.name?.trim()) return;
    setIsSaving(true);
    try {
      await saveCustomer(editingCustomer);
      setEditingCustomer(null);
    } catch (err) {
      alert('خطأ أثناء الحفظ: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = useCallback(async (cust) => {
    if (confirm(`حذف العميل "${cust.name}"؟`)) {
      await deleteCustomer(cust.id);
    }
  }, [deleteCustomer]);

  return (
    <div className="space-y-5">
      {/* 1. Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center p-1 bg-slate-900 rounded-2xl border border-slate-800 text-xs sm:text-sm font-bold overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: `الدليل الكامل (${directorySummary.total})` },
            { id: 'active', label: `نشطون (${directorySummary.active})`, dot: 'bg-emerald-400' },
            { id: 'vip', label: `كبار العملاء (${directorySummary.vip})`, dot: 'bg-amber-400' },
            { id: 'inactive', label: `غير نشط (${directorySummary.inactive})` }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCustomerFilter(tab.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 ${
                customerFilter === tab.id ? 'bg-indigo-600 text-white font-black shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.dot && <span className={`w-2 h-2 rounded-full ${tab.dot}`} />}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-4 h-4 absolute right-3.5 top-3 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم، الهاتف، أو جهة العمل..."
              className="w-full sm:w-64 bg-slate-900 border border-slate-800 rounded-xl pr-10 pl-4 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setEditingCustomer({ name: '', phone: '', job: '', workplace: '' })}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer shrink-0 shadow-sm"
          >
            <UserPlus className="w-4 h-4" />
            <span className="hidden sm:inline">عميل جديد</span>
          </button>
        </div>
      </div>

      {/* 2. Customers Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCustomers.length === 0 ? (
          <div className="col-span-full glass-panel p-12 text-center text-slate-400 text-sm font-bold">
            لا توجد جهات اتصال مطابقة
          </div>
        ) : (
          filteredCustomers.map(cust => {
            const st = statsByCustomerId.get(cust.id) || { subsCount: 0, seats: 0, activeSeats: 0, totalPaid: 0, platSet: new Set() };
            return (
              <CustomerCard
                key={cust.id}
                cust={cust}
                custSeats={st.seats}
                activeSeats={st.activeSeats}
                custSubsCount={st.subsCount}
                totalPaid={st.totalPaid}
                platformNames={Array.from(st.platSet)}
                onOpenCustomer={handleOpenCustomer}
                onEdit={setEditingCustomer}
                onDelete={handleDelete}
              />
            );
          })
        )}
      </div>

      {/* Isolated Edit / Create Customer Modal / Mobile Bottom Sheet */}
      <ModalSheet
        isOpen={!!editingCustomer}
        onClose={() => setEditingCustomer(null)}
        maxWidthClass="max-w-md"
        zIndexClass="z-[85]"
      >
        {editingCustomer && (
          <div className="p-6 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-black text-white">
                {editingCustomer.id ? 'تعديل بيانات العميل' : 'إضافة عميل جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="w-9 h-9 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">اسم العميل *</label>
                <input
                  type="text"
                  required
                  value={editingCustomer.name || ''}
                  onChange={(e) => setEditingCustomer({ ...editingCustomer, name: e.target.value })}
                  placeholder="الاسم الكامل"
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">رقم الهاتف</label>
                <input
                  type="tel"
                  dir="ltr"
                  value={editingCustomer.phone || ''}
                  onChange={(e) => setEditingCustomer({ ...editingCustomer, phone: e.target.value })}
                  placeholder="01xxxxxxxxx"
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500 font-sans"
                />
              </div>

              <LookupSelector
                label="المسمى الوظيفي"
                icon={Briefcase}
                options={jobTitles}
                value={editingCustomer.job || ''}
                onChange={(val) => setEditingCustomer({ ...editingCustomer, job: val })}
                placeholder="اختر مسمى وظيفي أو اكتب..."
              />

              <LookupSelector
                label="جهة العمل / المؤسسة"
                icon={Building2}
                options={workplaces}
                value={editingCustomer.workplace || ''}
                onChange={(val) => setEditingCustomer({ ...editingCustomer, workplace: val })}
                placeholder="اختر جهة العمل أو اكتب..."
              />

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-black shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? 'جارِ الحفظ...' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        )}
      </ModalSheet>

      {localViewingCustomer && (
        <CustomerSubscriptionsModal
          isOpen={!!localViewingCustomer}
          customer={localViewingCustomer}
          onClose={() => setLocalViewingCustomer(null)}
          onViewPlan={onViewPlan}
        />
      )}
    </div>
  );
};
