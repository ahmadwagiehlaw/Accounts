import React from 'react';
import subMasterLogo from '../assets/logo.png';
import {
  LayoutDashboard,
  Users,
  Layers,
  CreditCard,
  Database,
  Settings,
  LogOut,
  UserCheck
} from 'lucide-react';
import { useData } from '../context/DataContext';

export const Sidebar = ({ activeTab, setActiveTab, onPrefetchTab }) => {
  const { plans = [], accounts = [], customers = [], currentUser, logout } = useData();

  const safePlans = Array.isArray(plans) ? plans : [];
  const safeAccounts = Array.isArray(accounts) ? accounts : [];
  const safeCustomers = Array.isArray(customers) ? customers : [];
  const totalSeats = safeAccounts.reduce((s, a) => s + (parseInt(a.seatsCount) || 1), 0);

  const navItems = [
    { id: 'dashboard', label: 'المركز المالي والداشبورد', icon: LayoutDashboard },
    { id: 'services', label: 'خطط الاشتراكات', icon: Layers, badge: safePlans.filter(p => !p.isArchived && p.status !== 'archived').length },
    { id: 'subscriptions', label: 'عقود المشتركين', icon: CreditCard, badge: totalSeats },
    { id: 'customers', label: 'دليل العملاء', icon: Users, badge: safeCustomers.length },
    { id: 'data-manager', label: 'الترحيل واستيراد الداتا', icon: Database },
    { id: 'settings', label: 'إعدادات النظام', icon: Settings }
  ];

  return (
    <aside className="hidden md:flex w-64 bg-[#090e1c] border-l border-slate-800/85 flex-col h-dvh select-none z-30 shrink-0">
      {/* Brand Logo */}
      <div className="p-5 flex items-center justify-between border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <img
            src={subMasterLogo}
            alt="SubMaster"
            className="w-10 h-10 rounded-2xl shadow-lg shadow-indigo-500/20 object-cover"
          />
          <div>
            <h1 className="font-black text-base tracking-wide text-white leading-tight">SubMaster</h1>
            <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">v2 Ultra</p>
          </div>
        </div>
      </div>

      {/* Nav List */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onMouseEnter={() => onPrefetchTab?.(item.id)}
              onFocus={() => onPrefetchTab?.(item.id)}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-bold transition-all cursor-pointer ${
                isActive
                  ? 'bg-indigo-600/20 text-white border border-indigo-500/35 font-black shadow-sm'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/45 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4.5 h-4.5 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge > 0 && (
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold font-sans tabular-nums ${
                  isActive ? 'bg-indigo-600 text-white' : 'bg-slate-800/90 text-slate-300'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* User Session & Logout */}
      {currentUser && (
        <div className="p-3.5 border-t border-slate-800/80">
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-900/60 border border-slate-800/90">
            <div className="flex items-center gap-2 overflow-hidden">
              <div className="w-7 h-7 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                <UserCheck className="w-3.5 h-3.5" />
              </div>
              <div className="truncate text-right">
                <span className="block text-[10px] font-bold text-slate-300 truncate" dir="ltr">
                  {currentUser.email}
                </span>
                <span className="text-[9px] text-emerald-400 font-bold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>متصل بالسحابة</span>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              title="تسجيل الخروج"
              className="p-2 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
