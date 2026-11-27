import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Layers, 
  CreditCard, 
  Users, 
  MoreHorizontal,
  Database,
  Settings,
  LogOut,
  X
} from 'lucide-react';
import { useData } from '../context/DataContext';

export const MobileTabBar = ({ activeTab, setActiveTab }) => {
  const { plans = [], accounts = [], customers = [], currentUser, logout } = useData();
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const safePlans = Array.isArray(plans) ? plans : [];
  const safeAccounts = Array.isArray(accounts) ? accounts : [];
  const safeCustomers = Array.isArray(customers) ? customers : [];

  const mainTabs = [
    { id: 'dashboard', label: 'الرئيسية', icon: LayoutDashboard },
    { id: 'services', label: 'الخطط', icon: Layers, badge: safePlans.length },
    { id: 'subscriptions', label: 'المشتركون', icon: CreditCard, badge: safeAccounts.length },
    { id: 'customers', label: 'العملاء', icon: Users, badge: safeCustomers.length },
  ];

  return (
    <>
      {/* Mobile Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-950/90 backdrop-blur-2xl border-t border-slate-800/80 px-2 pb-safe select-none">
        <div className="flex items-center justify-around h-14">
          {mainTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  setIsMoreOpen(false);
                }}
                className={`flex-1 flex flex-col items-center justify-center py-1 transition-all relative ${
                  isActive ? 'text-indigo-400 font-black' : 'text-slate-400 font-bold'
                }`}
              >
                <div className="relative">
                  <Icon className={`w-5 h-5 transition-transform ${isActive ? 'scale-110 text-indigo-400' : ''}`} />
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-indigo-600 text-white text-[9px] font-sans font-bold flex items-center justify-center">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] mt-0.5">{tab.label}</span>
              </button>
            );
          })}

          {/* More Button */}
          <button
            onClick={() => setIsMoreOpen(true)}
            className={`flex-1 flex flex-col items-center justify-center py-1 transition-all ${
              isMoreOpen || activeTab === 'data-manager' || activeTab === 'settings'
                ? 'text-indigo-400 font-black'
                : 'text-slate-400 font-bold'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">المزيد</span>
          </button>
        </div>
      </nav>

      {/* Slide-Up Bottom Sheet for "More" on Mobile */}
      {isMoreOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col justify-end">
          <div 
            className="absolute inset-0" 
            onClick={() => setIsMoreOpen(false)}
          ></div>
          <div className="glass-panel-heavy rounded-t-3xl p-5 border-t border-white/10 relative z-10 pb-safe space-y-3 animate-slideUp">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="text-xs font-black text-white">خيارات إضافية</span>
              <button 
                onClick={() => setIsMoreOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <button
                onClick={() => {
                  setActiveTab('data-manager');
                  setIsMoreOpen(false);
                }}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl text-xs font-bold transition-all ${
                  activeTab === 'data-manager' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Database className="w-4 h-4 text-indigo-400" />
                <span>الترحيل واستيراد الداتا</span>
              </button>

              <button
                onClick={() => {
                  setActiveTab('settings');
                  setIsMoreOpen(false);
                }}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl text-xs font-bold transition-all ${
                  activeTab === 'settings' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Settings className="w-4 h-4 text-indigo-400" />
                <span>إعدادات النظام</span>
              </button>
            </div>

            {currentUser && (
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                <div className="text-right overflow-hidden">
                  <span className="block text-[11px] font-bold text-slate-300 truncate" dir="ltr">
                    {currentUser.email}
                  </span>
                  <span className="text-[10px] text-emerald-400 font-bold">متصل بالسحابة 🟢</span>
                </div>
                <button
                  onClick={() => {
                    setIsMoreOpen(false);
                    logout();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>خروج</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

