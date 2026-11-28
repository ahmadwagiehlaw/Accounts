import React, { useState } from 'react';
import { 
  Users, 
  Plus, 
  Search, 
  Briefcase, 
  Building2, 
  Trash2, 
  Edit3, 
  X,
  MessageCircle,
  ChevronLeft,
  Eye
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { CustomerSubscriptionsModal } from './CustomerSubscriptionsModal';
import { LookupSelector } from './LookupSelector';

export const CustomersView = ({ initialSearch = '', onViewCustomer, onViewPlan, onOpenQuickCreate }) => {
  const { 
    customers = [], 
    accounts = [], 
    jobTitles = [], 
    workplaces = [], 
    saveCustomer, 
    deleteCustomer 
  } = useData();
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [localViewingCustomer, setLocalViewingCustomer] = useState(null);

  // Sync initialSearch if passed from global search
  React.useEffect(() => {
    if (initialSearch) setSearchQuery(initialSearch);
  }, [initialSearch]);

  const handleOpenCustomer = (cust) => {
    if (onViewCustomer) {
      onViewCustomer(cust);
    } else {
      setLocalViewingCustomer(cust);
    }
  };

  const filteredCustomers = customers.filter(c => 
    c.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.phone?.includes(searchQuery) ||
    c.job?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.workplace?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editingCustomer.name?.trim()) return;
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

  const handleDelete = async (cust) => {
    if (confirm(`حذف العميل "${cust.name}"؟`)) {
      await deleteCustomer(cust.id);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search Input - Clean iOS Style */}
      <div className="relative">
        <Search className="w-4 h-4 absolute right-3.5 top-3 text-slate-500" />
        <input 
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="بحث بالاسم، الهاتف، أو جهة العمل..."
          className="w-full bg-slate-900/80 border border-slate-800 rounded-2xl pr-10 pl-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all font-sans"
        />
      </div>

      {/* Customers Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredCustomers.length === 0 ? (
          <div className="col-span-full glass-panel p-10 text-center text-slate-500 text-xs font-bold">
            لا توجد جهات اتصال مطابقة
          </div>
        ) : (
          filteredCustomers.map(cust => {
            const custSubs = accounts.filter(a => a.customerId === cust.id);
            const custSeats = custSubs.reduce((sum, a) => sum + (parseInt(a.seatsCount) || 1), 0);
            const totalPaid = custSubs.reduce((sum, a) => sum + parseFloat(a.price || a.revenue || 0), 0);

            return (
              <div 
                key={cust.id} 
                onClick={() => handleOpenCustomer(cust)}
                className="glass-panel p-4 rounded-2xl flex flex-col justify-between hover:border-indigo-500/40 hover:bg-slate-900/40 transition-all space-y-3 cursor-pointer group"
              >
                <div>
                  {/* Top Row: Name & Sub Count */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-black text-white text-sm leading-snug group-hover:text-indigo-300 transition-colors">
                        {cust.name}
                      </h3>
                      {cust.phone && (
                        <div className="flex items-center gap-2 mt-1" onClick={(e) => e.stopPropagation()}>
                          <a
                            href={`tel:${cust.phone}`}
                            dir="ltr"
                            className="text-xs text-slate-400 font-sans hover:text-white transition-colors"
                          >
                            {cust.phone}
                          </a>
                          <a
                            href={`https://wa.me/${cust.phone.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-400 hover:text-emerald-300"
                            title="محادثة واتساب"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      )}
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenCustomer(cust);
                      }}
                      className="text-[10px] px-2.5 py-1 rounded-full font-bold bg-indigo-500/15 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/30 shrink-0 font-sans flex items-center gap-1 cursor-pointer transition-all hover:scale-105 active:scale-95"
                      title={`${custSeats} مقاعد في ${custSubs.length} عقود اشتراك`}
                    >
                      <span>{custSeats !== custSubs.length ? `${custSeats} مقاعد (${custSubs.length})` : `${custSeats} مقعد`}</span>
                      <ChevronLeft className="w-3 h-3 text-indigo-400" />
                    </button>
                  </div>

                  {/* Job & Workplace Chips */}
                  {(cust.job || cust.workplace) && (
                    <div className="flex flex-wrap gap-1.5 mt-2.5">
                      {cust.job && (
                        <span className="text-[10px] px-2 py-0.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-800 flex items-center gap-1">
                          <Briefcase className="w-3 h-3 text-slate-500" />
                          <span>{cust.job}</span>
                        </span>
                      )}
                      {cust.workplace && (
                        <span className="text-[10px] px-2 py-0.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-800 flex items-center gap-1">
                          <Building2 className="w-3 h-3 text-slate-500" />
                          <span>{cust.workplace}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom Row: Total Paid & Actions */}
                <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-sans">
                    <span className="text-[10px] text-slate-400 font-cairo">المدفوع:</span>
                    <span className="text-xs font-black text-emerald-400">{totalPaid.toLocaleString()} ج.م</span>
                  </div>

                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button 
                      onClick={() => setEditingCustomer(cust)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                      title="تعديل العميل"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={() => handleDelete(cust)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="حذف العميل"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Edit / Create Customer Modal */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm select-none">
          <div className="w-full max-w-md glass-panel-heavy rounded-3xl p-6 border border-white/10 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-black text-white">
                {editingCustomer.id ? 'تعديل بيانات العميل' : 'إضافة عميل جديد'}
              </h3>
              <button 
                onClick={() => setEditingCustomer(null)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">اسم العميل *</label>
                <input 
                  type="text"
                  required
                  value={editingCustomer.name || ''}
                  onChange={(e) => setEditingCustomer({ ...editingCustomer, name: e.target.value })}
                  placeholder="الاسم الكامل"
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">رقم الهاتف</label>
                <input 
                  type="tel"
                  dir="ltr"
                  value={editingCustomer.phone || ''}
                  onChange={(e) => setEditingCustomer({ ...editingCustomer, phone: e.target.value })}
                  placeholder="01xxxxxxxxx"
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500 font-sans"
                />
              </div>

              {/* Multi-Select Job Title with Settings Lookups */}
              <LookupSelector
                label="المسمى الوظيفي"
                icon={Briefcase}
                options={jobTitles}
                value={editingCustomer.job || ''}
                onChange={(val) => setEditingCustomer({ ...editingCustomer, job: val })}
                placeholder="اختر مسمى وظيفي أو اكتب..."
              />

              {/* Multi-Select Workplace with Settings Lookups */}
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
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? 'جارِ الحفظ...' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fallback Local Customer Subscriptions Modal (if not handled by parent App) */}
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
