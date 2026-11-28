import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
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
import { ViewSkeleton } from './components/ViewSkeletons';
import { AlertCircle, Plus, Search, Settings, Check } from 'lucide-react';

const loadDashboardView = () => import('./components/DashboardView');
const loadServicesView = () => import('./components/ServicesView');
const loadSubscriptionsView = () => import('./components/SubscriptionsView');
const loadCustomersView = () => import('./components/CustomersView');
const loadDataManagerView = () => import('./components/DataManagerView');
const loadSettingsView = () => import('./components/SettingsView');

const TAB_LOADERS = {
  dashboard: loadDashboardView,
  services: loadServicesView,
  subscriptions: loadSubscriptionsView,
  customers: loadCustomersView,
  'data-manager': loadDataManagerView,
  settings: loadSettingsView
};

const DashboardView = lazy(() => loadDashboardView().then(m => ({ default: m.DashboardView })));
const ServicesView = lazy(() => loadServicesView().then(m => ({ default: m.ServicesView })));
const SubscriptionsView = lazy(() => loadSubscriptionsView().then(m => ({ default: m.SubscriptionsView })));
const CustomersView = lazy(() => loadCustomersView().then(m => ({ default: m.CustomersView })));
const DataManagerView = lazy(() => loadDataManagerView().then(m => ({ default: m.DataManagerView })));
const SettingsView = lazy(() => loadSettingsView().then(m => ({ default: m.SettingsView })));

function MainApp() {
  const { currentUser, authLoading, firestoreError, toastMessage, plans = [], accounts = [], customers = [] } = useData();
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

  const openQuickCreate = useCallback((tab = 'subscription', customer = null, plan = null) => {
    setQuickCreateState({
      isOpen: true,
      tab,
      customer,
      plan
    });
  }, []);

  const handlePrefetchTab = useCallback((tabId) => {
    TAB_LOADERS[tabId]?.();
  }, []);

  // Idle background prefetch after initial render settles
  useEffect(() => {
    const prefetchAll = () => {
      loadServicesView();
      loadSubscriptionsView();
      loadCustomersView();
      loadDataManagerView();
      loadSettingsView();
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetchAll, { timeout: 1400 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(prefetchAll, 700);
    return () => clearTimeout(timer);
  }, []);

  // Global Ctrl+K / Cmd+K listener (active even before GlobalSearchModal opens)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Handle native PWA shortcuts (?action=new-sub, ?tab=customers)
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
  }, [openQuickCreate]);

  if (authLoading) {
    return (
      <div className="min-h-dvh w-full bg-[#06090f] p-4 sm:p-8">
        <ViewSkeleton view="dashboard" />
      </div>
    );
  }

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

  const totalSeats = accounts.reduce((s, a) => s + (parseInt(a.seatsCount) || 1), 0);

  return (
    <div className="flex h-dvh w-full max-w-full overflow-hidden bg-[#06090f]">
      {/* Desktop Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onPrefetchTab={handlePrefetchTab}
      />

      {/* Main Content Area (min-w-0 & overflow-x-hidden prevent any horizontal page scrollbar) */}
      <main className="flex-1 min-w-0 flex flex-col h-dvh overflow-y-auto overflow-x-hidden overscroll-contain">
        {/* Top Sticky Header (z-30, notch safe) */}
        <header className="pt-safe-notch bg-[#080d1a]/95 backdrop-blur-md border-b border-slate-800/80 px-3.5 sm:px-6 md:px-8 flex items-center justify-between sticky top-0 z-30 shrink-0 gap-2">
          <div className="text-sm md:text-base font-black text-white flex items-center gap-2.5 truncate">
            <img src={subMasterLogo} alt="SubMaster" className="w-7 h-7 rounded-xl md:hidden shrink-0 object-cover" />
            <span className="hidden md:inline-block w-2.5 h-2.5 rounded-full bg-indigo-400 shrink-0" />
            <span className="truncate">
              {activeTab === 'dashboard' && 'الداشبورد'}
              {activeTab === 'services' && 'خطط الاشتراكات'}
              {activeTab === 'subscriptions' && 'عقود المشتركين'}
              {activeTab === 'customers' && 'دليل العملاء'}
              {activeTab === 'data-manager' && 'البيانات والتقارير'}
              {activeTab === 'settings' && 'الإعدادات'}
            </span>

            {activeTab === 'services' && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800/90 text-indigo-300 font-sans font-bold tabular-nums border border-slate-700/80">
                {plans.filter(p => !p.isArchived && p.status !== 'archived').length}
              </span>
            )}
            {activeTab === 'subscriptions' && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800/90 text-indigo-300 font-sans font-bold tabular-nums border border-slate-700/80">
                {totalSeats}
              </span>
            )}
            {activeTab === 'customers' && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800/90 text-indigo-300 font-sans font-bold tabular-nums border border-slate-700/80">
                {customers.length}
              </span>
            )}
          </div>

          {/* Universal Search Trigger */}
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="flex-1 max-w-sm mx-1 sm:mx-2 min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 text-slate-300 hover:text-white text-xs sm:text-sm font-bold transition-colors flex items-center justify-between cursor-pointer group"
          >
            <div className="flex items-center gap-2 truncate">
              <Search className="w-4 h-4 text-indigo-400 shrink-0" />
              <span className="truncate">بحث شامل...</span>
            </div>
            <kbd className="hidden sm:inline-block text-[10px] bg-slate-950 px-2 py-0.5 rounded border border-slate-800 font-sans text-slate-400">
              Ctrl+K
            </kbd>
          </button>

          {/* Header Settings & Cloud Sync Indicator */}
          <div className="flex items-center gap-2 shrink-0">
            {firestoreError && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/20 font-bold flex items-center gap-1">
                <AlertCircle className="w-3 h-3 text-rose-400" />
                <span className="hidden sm:inline">مزامنة</span>
              </span>
            )}

            <button
              type="button"
              onMouseEnter={() => handlePrefetchTab('settings')}
              onClick={() => setActiveTab('settings')}
              className={`min-w-[40px] min-h-[40px] p-2 rounded-xl flex items-center justify-center transition-colors cursor-pointer relative ${
                activeTab === 'settings'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/80 border border-slate-800'
              }`}
              title="إعدادات النظام والمنصات (متصل بالسحابة)"
              aria-label="الإعدادات"
            >
              <Settings className="w-4 h-4" />
              {!firestoreError && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 absolute top-1.5 right-1.5 ring-2 ring-[#080d1a]" />
              )}
            </button>
          </div>
        </header>

        {/* Views Area: pb-24 on scroll container + trailing spacer prevents FAB / TabBar overlap */}
        <div className="flex-1 p-3.5 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24 md:pb-28">
          <Suspense fallback={<ViewSkeleton view={activeTab === 'dashboard' ? 'dashboard' : 'cards'} />}>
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

          {/* Non-collapsible scroll clearance so Desktop FAB & Mobile TabBar never overlap bottom-left actions */}
          <div className="h-16 md:h-20 shrink-0 pointer-events-none" aria-hidden="true" />
        </div>
      </main>

      {/* Desktop-Only Floating Action Button (Mobile uses integrated '+' in MobileTabBar) */}
      <button
        type="button"
        onClick={() => openQuickCreate('subscription')}
        aria-label="إضافة سريعة"
        className="hidden md:flex fixed bottom-6 left-6 z-40 w-13 h-13 rounded-2xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600 text-white shadow-xl shadow-indigo-600/35 items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer group"
        title="إضافة سريعة: اشتراك جديد • عميل جديد • خطة جديدة"
      >
        <Plus className="w-6 h-6 group-hover:rotate-90 transition-transform duration-200" />
      </button>

      {/* Unified Modals & Mobile Bottom Sheets */}
      <QuickCreateModal
        isOpen={quickCreateState.isOpen}
        onClose={() => setQuickCreateState(prev => ({ ...prev, isOpen: false }))}
        initialTab={quickCreateState.tab}
        preselectedCustomer={quickCreateState.customer}
        preselectedPlan={quickCreateState.plan}
      />

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={handleNavigateFromSearch}
        onViewCustomer={setViewingCustomer}
        onViewPlan={setViewingPlan}
      />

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

      <PlanMembersModal
        isOpen={!!viewingPlan}
        plan={viewingPlan}
        onClose={() => setViewingPlan(null)}
        onViewCustomer={(cust) => {
          setViewingPlan(null);
          setViewingCustomer(cust);
        }}
      />

      {/* Global Lightweight Feedback Toast */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[150] px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs sm:text-sm font-bold shadow-2xl flex items-center gap-2 pointer-events-none animate-in">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Thumb-Zone Mobile Bottom Tab Bar */}
      <MobileTabBar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenQuickCreate={openQuickCreate}
        onPrefetchTab={handlePrefetchTab}
      />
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
