import React from 'react';
import subMasterLogo from '../assets/logo.png';
import { 
  LayoutDashboard, 
  Users, 
  Layers, 
  CreditCard, 
  Database, 
  Settings, 
  Sparkles,
  LogOut,
  UserCheck
} from 'lucide-react';
import { useData } from '../context/DataContext';

export const Sidebar = ({ activeTab, setActiveTab }) => {
  const { plans = [], accounts = [], customers = [], currentUser, logout } = useData();

  const safePlans = Array.isArray(plans) ? plans : [];
  const safeAccounts = Array.isArray(accounts) ? accounts : [];
  const safeCustomers = Array.isArray(customers) ? customers : [];

  const navItems = [
    { id: 'dashboard', label: 'المركز المالي والداشبورد', icon: LayoutDashboard },
    { id: 'services', label: 'خطط الاشتراكات', icon: Layers, badge: safePlans.length },
    { id: 'subscriptions', label: 'عقود المشتركين', icon: CreditCard, badge: safeAccounts.length },
    { id: 'customers', label: 'دليل العملاء', icon: Users, badge: safeCustomers.length },
    { id: 'data-manager', label: 'الترحيل واستيراد الداتا', icon: Database },
    { id: 'settings', label: 'إعدادات النظام', icon: Settings },
  ];

  return (
    <aside className="hidden md:flex w-64 glass-panel border-l border-slate-800 flex-col h-screen select-none z-30 shrink-0">
      {/* Brand Logo */}
      <div className="p-6 flex items-center justify-between border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <img 
            src={subMasterLogo} 
            alt="SubMaster" 
            className="w-11 h-11 rounded-2xl shadow-lg shadow-indigo-500/20 object-cover" 
          />
          <div>
            <h1 className="font-black text-lg tracking-wide text-white">SubMaster</h1>
            <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest">v2 Ultra</p>
          </div>
        </div>
      </div>

      {/* Nav List */}
      <nav className="flex-1 p-3.5 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-600/35 translate-x-0.5'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge > 0 && (
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold font-sans ${
                  isActive ? 'bg-indigo-900/80 text-white' : 'bg-slate-800 text-slate-300'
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
        <div className="p-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between gap-2 p-2 rounded-2xl bg-slate-900/60 border border-slate-800">
            <div className="flex items-center gap-2 overflow-hidden">
              <div className="w-7 h-7 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <UserCheck className="w-3.5 h-3.5" />
              </div>
              <div className="truncate text-right">
                <span className="block text-[10px] font-bold text-slate-300 truncate" dir="ltr">
                  {currentUser.email}
                </span>
                <span className="block text-[9px] text-emerald-400 font-bold">متصل بالسحابة 🟢</span>
              </div>
            </div>

            <button
              onClick={logout}
              title="تسجيل الخروج"
              className="p-1.5 rounded-xl text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
