import React, { useState, useEffect, lazy, Suspense } from 'react';
import subMasterLogo from './assets/logo.png';
import { DataProvider, useData } from './context/DataContext';
import { Sidebar } from './components/Sidebar';
import { LoginScreen } from './components/LoginScreen';
import { MobileTabBar } from './components/MobileTabBar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { CustomerSubscriptionsModal } from './components/CustomerSubscriptionsModal';
import { PlanMembersModal } from './components/PlanMembersModal';
import { QuickCreateModal } from './components/QuickCreateModal';
import { Loader2, AlertCircle, Plus, Search, Settings } from 'lucide-react';

const loadDashboardView = () => import('./components/DashboardView');
const loadServicesView = () => import('./components/ServicesView');
const loadSubscriptionsView = () => import('./components/SubscriptionsView');
const loadCustomersView = () => import('./components/CustomersView');
const loadDataManagerView = () => import('./components/DataManagerView');
const loadSettingsView = () => import('./components/SettingsView');

const DashboardView = lazy(() => loadDashboardView().then(m => ({ default: m.DashboardView })));
const ServicesView = lazy(() => loadServicesView().then(m => ({ default: m.ServicesView })));
const SubscriptionsView = lazy(() => loadSubscriptionsView().then(m => ({ default: m.SubscriptionsView })));
const CustomersView = lazy(() => loadCustomersView().then(m => ({ default: m.CustomersView })));
const DataManagerView = lazy(() => loadDataManagerView().then(m => ({ default: m.DataManagerView })));
const SettingsView = lazy(() => loadSettingsView().then(m => ({ default: m.SettingsView })));

function MainApp() {
  const { currentUser, authLoading, firestoreError, plans = [], accounts = [], customers = [] } = useData();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [pendingAdd, setPendingAdd] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [tabSearchFilter, setTabSearchFilter] = useState({ tab: '', query: '' });
  const [viewingCustomer, setViewingCustomer] = useState(null);
  const [viewingPlan, setViewingPlan] = useState(null);
  const [quickCreateState, setQuickCreateState] = useState({
    isOpen: false,
    tab: 'subscription',
    customer: null,
    plan: null
  });

  const openQuickCreate = (tab = 'subscription', customer = null, plan = null) => {
    setQuickCreateState({
      isOpen: true,
      tab,
      customer,
      plan
    });
  };

  // Background prefetch of all lazy views so tab switching is instant (zero spinner flash)
  useEffect(() => {
    const prefetchAll = () => {
      loadServicesView();
      loadSubscriptionsView();
      loadCustomersView();
      loadDataManagerView();
      loadSettingsView();
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetchAll, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(prefetchAll, 800);
    return () => clearTimeout(timer);
  }, []);

  // Handle native PWA shortcuts (?action=new-sub, ?tab=customers, etc.)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('action');
      const tab = params.get('tab');
      if (action === 'new-sub') {
        openQuickCreate('subscription');
        window.history.replaceState({}, '', window.location.pathname);
      } else if (tab) {
        setActiveTab(tab);
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch (e) {
      console.warn('URL shortcut handling note:', e);
    }
  }, []);

  // Loading state
  if (authLoading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#06090f]">
        <div className="text-center space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center mx-auto shadow-xl">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
          <p className="text-sm font-bold text-slate-300">جارِ الاتصال بالسحابة...</p>
        </div>
      </div>
    );
  }

  // Not signed in -> Show Login
  if (!currentUser) {
    return <LoginScreen />;
  }

  const handleNavigateFromSearch = (targetTab, filterQuery) => {
    if (filterQuery === 'openSearch') {
      setIsSearchOpen(true);
      return;
    }
    if (targetTab) {
      setActiveTab(targetTab);
      if (filterQuery) {
        setTabSearchFilter({ tab: targetTab, query: filterQuery });
      }
    }
  };

  return (
    <div className="flex h-dvh overflow-hidden bg-[#06090f]">
      {/* Desktop Sidebar (Hidden on mobile) */}
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-dvh overflow-y-auto overscroll-contain">
        {/* Top Sticky Header */}
        <header className="h-14 md:h-16 pt-safe-notch glass-panel border-b border-slate-800/80 px-3 sm:px-6 md:px-8 flex items-center justify-between sticky top-0 z-20 shrink-0 gap-2">
          {/* Active Tab Title with Live Counter */}
          <div className="text-xs md:text-sm font-black text-white flex items-center gap-2 truncate">
            <img src={subMasterLogo} alt="SubMaster" className="w-5 h-5 rounded-lg md:hidden shrink-0 object-cover" />
            <span className="hidden md:inline-block w-2 h-2 rounded-full bg-indigo-400 animate-pulse shrink-0"></span>
            <span className="truncate">
              {activeTab === 'dashboard' && 'المركز المالي والداشبورد'}
              {activeTab === 'services' && 'خطط الاشتراكات'}
              {activeTab === 'subscriptions' && 'عقود المشتركين'}
              {activeTab === 'customers' && 'دليل العملاء'}
              {activeTab === 'data-manager' && 'الترحيل والاستيراد'}
              {activeTab === 'settings' && 'إعدادات النظام والمنصات'}
            </span>

            {/* Live Count Badges directly in the header */}
            {activeTab === 'services' && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-indigo-300 font-sans font-bold border border-slate-700/80">
                {plans.length}
              </span>
            )}
            {activeTab === 'subscriptions' && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-indigo-300 font-sans font-bold border border-slate-700/80">
                {accounts.length}
              </span>
            )}
            {activeTab === 'customers' && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-indigo-300 font-sans font-bold border border-slate-700/80">
                {customers.length}
              </span>
            )}
          </div>

          {/* Quick Universal Search Trigger Button */}
          <button
            onClick={() => setIsSearchOpen(true)}
            className="flex-1 max-w-xs mx-2 px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800/80 border border-slate-800 text-slate-400 hover:text-slate-200 text-xs font-bold transition-all flex items-center justify-between cursor-pointer group"
          >
            <div className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-indigo-400 group-hover:scale-110 transition-transform" />
              <span className="truncate text-[11px] sm:text-xs">بحث شامل...</span>
            </div>
            <kbd className="hidden sm:inline-block text-[9px] bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800 font-sans text-slate-500">
              Ctrl+K
            </kbd>
          </button>

          {/* Header Action: Quick Settings with Subtle Sync Dot (Replaces redundant "+ جديد" and "متصل" pill) */}
          <div className="flex items-center gap-2 shrink-0">
            {firestoreError && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/20 font-bold flex items-center gap-1">
                <AlertCircle className="w-3 h-3 text-rose-400" />
                <span className="hidden sm:inline">خطأ مزامنة</span>
              </span>
            )}

            <button
              onClick={() => setActiveTab('settings')}
              className={`p-2 rounded-xl transition-all cursor-pointer relative ${
                activeTab === 'settings'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/80 border border-slate-800'
              }`}
              title="إعدادات النظام والمنصات (سحابي متصل)"
              aria-label="الإعدادات"
            >
              <Settings className="w-4 h-4" />
              {!firestoreError && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 absolute top-1.5 right-1.5 ring-2 ring-[#06090f]"></span>
              )}
            </button>
          </div>
        </header>

        {/* Views Area with bottom padding for mobile tab bar */}
        <div className="flex-1 p-3 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24 md:pb-8">
          <Suspense fallback={<div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-indigo-400" /></div>}>
            {activeTab === 'dashboard' && (
              <DashboardView 
                onViewCustomer={setViewingCustomer}
                onViewPlan={setViewingPlan}
              />
            )}
            {activeTab === 'services' && (
              <ServicesView 
                initialSearch={tabSearchFilter.tab === 'services' ? tabSearchFilter.query : ''} 
                onViewCustomer={setViewingCustomer}
                onOpenQuickCreate={openQuickCreate}
              />
            )}
            {activeTab === 'subscriptions' && (
              <SubscriptionsView 
                pendingAdd={pendingAdd} 
                onAddHandled={() => setPendingAdd(false)}
                initialSearch={tabSearchFilter.tab === 'subscriptions' ? tabSearchFilter.query : ''}
                onViewCustomer={setViewingCustomer}
                onViewPlan={setViewingPlan}
                onOpenQuickCreate={openQuickCreate}
              />
            )}
            {activeTab === 'customers' && (
              <CustomersView 
                initialSearch={tabSearchFilter.tab === 'customers' ? tabSearchFilter.query : ''}
                onViewCustomer={setViewingCustomer}
                onViewPlan={setViewingPlan}
                onOpenQuickCreate={openQuickCreate}
              />
            )}
            {activeTab === 'data-manager' && <DataManagerView />}
            {activeTab === 'settings' && <SettingsView />}
          </Suspense>
        </div>
      </main>

      {/* Floating Quick Action Button (FAB) - Ultra-fast multi-tab creator */}
      <button
        onClick={() => openQuickCreate('subscription')}
        aria-label="إضافة سريعة"
        className="fixed left-4 z-40 w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600 text-white shadow-xl shadow-indigo-600/40 flex items-center justify-center hover:scale-105 active:scale-95 transition-all cursor-pointer group"
        style={{ bottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}
        title="إضافة سريعة: اشتراك جديد • عميل جديد • خطة جديدة"
      >
        <Plus className="w-6 h-6 sm:w-7 sm:h-7 group-hover:rotate-90 transition-transform duration-300" />
      </button>

      {/* Unified Fast Multi-Tab Quick Create Modal */}
      <QuickCreateModal
        isOpen={quickCreateState.isOpen}
        onClose={() => setQuickCreateState(prev => ({ ...prev, isOpen: false }))}
        initialTab={quickCreateState.tab}
        preselectedCustomer={quickCreateState.customer}
        preselectedPlan={quickCreateState.plan}
      />

      {/* Global Universal Search Modal */}
      <GlobalSearchModal 
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={handleNavigateFromSearch}
        onViewCustomer={setViewingCustomer}
        onViewPlan={setViewingPlan}
      />

      {/* Global Customer Subscriptions & Contracts Modal */}
      <CustomerSubscriptionsModal
        isOpen={!!viewingCustomer}
        customer={viewingCustomer}
        onClose={() => setViewingCustomer(null)}
        onNavigateToSubscriptions={(custName) => {
          setViewingCustomer(null);
          setActiveTab('subscriptions');
          setTabSearchFilter({ tab: 'subscriptions', query: custName });
        }}
        onViewPlan={(plan) => {
          setViewingCustomer(null);
          setViewingPlan(plan);
        }}
        onOpenQuickCreate={openQuickCreate}
      />

      {/* Global Plan Members & Components Modal */}
      <PlanMembersModal
        isOpen={!!viewingPlan}
        plan={viewingPlan}
        onClose={() => setViewingPlan(null)}
        onViewCustomer={(cust) => {
          setViewingPlan(null);
          setViewingCustomer(cust);
        }}
      />

      {/* iOS Mobile Bottom Tab Bar */}
      <MobileTabBar activeTab={activeTab} setActiveTab={setActiveTab} />
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <DataProvider>
        <MainApp />
      </DataProvider>
    </ErrorBoundary>
  );
}

export default App;
