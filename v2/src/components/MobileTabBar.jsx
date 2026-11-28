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
  Plus,
  X
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { ModalSheet } from './ModalSheet';

export const MobileTabBar = ({ activeTab, setActiveTab, onOpenQuickCreate, onPrefetchTab }) => {
  const { currentUser, logout } = useData();
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  const renderTabBtn = (id, label, Icon) => {
    const isActive = activeTab === id;
    return (
      <button
        key={id}
        type="button"
        onTouchStart={() => onPrefetchTab?.(id)}
        onClick={() => {
          setActiveTab(id);
          setIsMoreOpen(false);
        }}
        className={`flex-1 min-h-[48px] flex flex-col items-center justify-center py-1 transition-colors relative cursor-pointer ${
          isActive ? 'text-indigo-400 font-black' : 'text-slate-400 font-bold'
        }`}
      >
        {isActive && (
          <span className="absolute top-0 w-7 h-0.5 rounded-full bg-indigo-400" />
        )}
        <Icon className={`w-5 h-5 transition-transform ${isActive ? 'scale-105 text-indigo-400' : ''}`} />
        <span className="text-[11px] mt-0.5 leading-tight">{label}</span>
      </button>
    );
  };

  return (
    <>
      {/* Thumb-Zone Mobile Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#080d1a]/95 backdrop-blur-xl border-t border-slate-800/85 px-1.5 select-none"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        aria-label="التنقل الرئيسي"
      >
        <div className="flex items-center justify-between h-15">
          {renderTabBtn('dashboard', 'الرئيسية', LayoutDashboard)}
          {renderTabBtn('services', 'الخطط', Layers)}

          {/* Integrated Center Quick-Add Button (Eliminates Floating FAB Overlap on Mobile) */}
          <div className="px-1 flex items-center justify-center">
            <button
              type="button"
              onClick={() => onOpenQuickCreate?.('subscription')}
              aria-label="إضافة سريعة"
              className="w-12 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/35 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>

          {renderTabBtn('subscriptions', 'العقود', CreditCard)}
          {renderTabBtn('customers', 'العملاء', Users)}

          {/* More Sheet Trigger */}
          <button
            type="button"
            onClick={() => setIsMoreOpen(true)}
            className={`flex-1 min-h-[48px] flex flex-col items-center justify-center py-1 transition-colors cursor-pointer ${
              isMoreOpen || activeTab === 'data-manager' || activeTab === 'settings'
                ? 'text-indigo-400 font-black'
                : 'text-slate-400 font-bold'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] mt-0.5 leading-tight">المزيد</span>
          </button>
        </div>
      </nav>

      {/* Swipeable Bottom Sheet for "More" */}
      <ModalSheet
        isOpen={isMoreOpen}
        onClose={() => setIsMoreOpen(false)}
        maxWidthClass="max-w-md"
        zIndexClass="z-[85]"
      >
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <span className="text-xs font-black text-white">المزيد من الأدوات</span>
            <button
              type="button"
              onClick={() => setIsMoreOpen(false)}
              className="w-9 h-9 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onTouchStart={() => onPrefetchTab?.('data-manager')}
              onClick={() => {
                setActiveTab('data-manager');
                setIsMoreOpen(false);
              }}
              className={`w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'data-manager' ? 'bg-indigo-600 text-white' : 'bg-slate-900/80 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Database className="w-4 h-4 text-indigo-400" />
              <span>الترحيل واستيراد الداتا</span>
            </button>

            <button
              type="button"
              onTouchStart={() => onPrefetchTab?.('settings')}
              onClick={() => {
                setActiveTab('settings');
                setIsMoreOpen(false);
              }}
              className={`w-full min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'settings' ? 'bg-indigo-600 text-white' : 'bg-slate-900/80 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Settings className="w-4 h-4 text-indigo-400" />
              <span>إعدادات النظام والمنصات</span>
            </button>
          </div>

          {currentUser && (
            <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
              <div className="text-right overflow-hidden">
                <span className="block text-[11px] font-bold text-slate-300 truncate" dir="ltr">
                  {currentUser.email}
                </span>
                <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>متصل بالسحابة</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsMoreOpen(false);
                  logout();
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج</span>
              </button>
            </div>
          )}
        </div>
      </ModalSheet>
    </>
  );
};
