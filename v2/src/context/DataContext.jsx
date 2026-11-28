import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { initialPlatforms } from '../services/defaults';
import {
  db,
  auth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from '../services/firebase';
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
  updateDoc,
  writeBatch
} from 'firebase/firestore';
import { getPlanCost, getAccountRevenue, getAccountStatus } from '../services/financials';
import { DEFAULT_WHATSAPP_TEMPLATES } from '../utils/uiFormatters';

const DEFAULT_JOBS = ['مستشار', 'محامي', 'باحث أكاديمي', 'مهندس برمجيات', 'طبيب', 'مدير أعمال', 'محاسب قانوني'];
const DEFAULT_WORKS = ['هيئة قضايا الدولة', 'مجلس الدولة', 'النيابة العامة', 'جامعة القاهرة', 'وزارة العدل', 'مكتب استشارات'];
const BATCH_LIMIT = 450;
const MAX_LOCAL_LOGS = 120;

const DataContext = createContext(null);

const commitInBatches = async (firestoreDb, ops = []) => {
  if (!firestoreDb || ops.length === 0) return 0;
  let committed = 0;
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const chunk = ops.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(firestoreDb);
    chunk.forEach((op) => {
      if (op.type === 'set') {
        batch.set(op.ref, op.data, op.options || { merge: true });
      } else if (op.type === 'update') {
        batch.update(op.ref, op.data);
      } else if (op.type === 'delete') {
        batch.delete(op.ref);
      }
    });
    await batch.commit();
    committed += chunk.length;
  }
  return committed;
};

export const DataProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  const [rawPlatforms, setRawPlatforms] = useState([]);
  const [rawPlans, setRawPlans] = useState([]);
  const [rawCustomers, setRawCustomers] = useState([]);
  const [rawAccounts, setRawAccounts] = useState([]);
  const [activityLogs, setActivityLogs] = useState(() => {
    try {
      const saved = localStorage.getItem('submaster_activity_logs');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isLoading, setIsLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const toastTimerRef = useRef(null);

  const rawPlatformsRef = useRef(rawPlatforms);
  const rawPlansRef = useRef(rawPlans);
  const rawAccountsRef = useRef(rawAccounts);
  const rawCustomersRef = useRef(rawCustomers);
  const currentUserRef = useRef(currentUser);

  rawPlatformsRef.current = rawPlatforms;
  rawPlansRef.current = rawPlans;
  rawAccountsRef.current = rawAccounts;
  rawCustomersRef.current = rawCustomers;
  currentUserRef.current = currentUser;

  const [jobTitles, setJobTitles] = useState(() => {
    try {
      const saved = localStorage.getItem('submaster_job_titles');
      return saved ? JSON.parse(saved) : DEFAULT_JOBS;
    } catch {
      return DEFAULT_JOBS;
    }
  });

  const [workplaces, setWorkplaces] = useState(() => {
    try {
      const saved = localStorage.getItem('submaster_workplaces');
      return saved ? JSON.parse(saved) : DEFAULT_WORKS;
    } catch {
      return DEFAULT_WORKS;
    }
  });

  const [whatsappTemplates, setWhatsappTemplates] = useState(() => {
    try {
      const saved = localStorage.getItem('submaster_wa_templates');
      return saved ? { ...DEFAULT_WHATSAPP_TEMPLATES, ...JSON.parse(saved) } : DEFAULT_WHATSAPP_TEMPLATES;
    } catch {
      return DEFAULT_WHATSAPP_TEMPLATES;
    }
  });

  const showToast = useCallback((msg) => {
    if (!msg) return;
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(''), 2200);
  }, []);

  // Non-blocking additive activity logger (Firestore + localStorage fallback)
  const logActivity = useCallback((type, summary, details = '') => {
    const entry = {
      id: 'log_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      type,
      summary,
      details,
      createdAt: new Date().toISOString()
    };

    setActivityLogs((prev) => {
      const next = [entry, ...prev].slice(0, MAX_LOCAL_LOGS);
      try {
        localStorage.setItem('submaster_activity_logs', JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });

    if (db && currentUserRef.current) {
      setDoc(doc(db, 'activityLogs', entry.id), entry).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      setIsLoading(false);
      return;
    }

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthLoading(false);
      if (!user) {
        setIsLoading(false);
      }
    });

    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!db || !currentUser) {
      try {
        const localPlatforms = localStorage.getItem('submaster_platforms');
        const localPlans = localStorage.getItem('submaster_service_plans');
        const localAccounts = localStorage.getItem('submaster_accounts');
        const localCustomers = localStorage.getItem('submaster_customers');

        if (localPlatforms) setRawPlatforms(JSON.parse(localPlatforms));
        if (localPlans) setRawPlans(JSON.parse(localPlans));
        if (localAccounts) setRawAccounts(JSON.parse(localAccounts));
        if (localCustomers) setRawCustomers(JSON.parse(localCustomers));
      } catch (err) {
        console.warn('Could not read cached localStorage data:', err);
      }
      return;
    }

    setIsLoading(true);
    setFirestoreError(null);
    const unsubs = [];

    try {
      unsubs.push(
        onSnapshot(collection(db, 'platforms'), (snap) => {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setRawPlatforms(list.length > 0 ? list : initialPlatforms);
        }, (err) => {
          console.error('Platforms sync error:', err);
          setFirestoreError(err.message);
        })
      );

      unsubs.push(
        onSnapshot(collection(db, 'servicePlans'), (snap) => {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setRawPlans(list);
        }, (err) => {
          console.error('Plans sync error:', err);
          setFirestoreError(err.message);
        })
      );

      unsubs.push(
        onSnapshot(collection(db, 'customers'), (snap) => {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setRawCustomers(list);
        }, (err) => {
          console.error('Customers sync error:', err);
          setFirestoreError(err.message);
        })
      );

      unsubs.push(
        onSnapshot(collection(db, 'accounts'), (snap) => {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setRawAccounts(list);
          setIsLoading(false);
        }, (err) => {
          console.error('Accounts sync error:', err);
          setFirestoreError(err.message);
          setIsLoading(false);
        })
      );

      unsubs.push(
        onSnapshot(doc(db, 'settings', 'lookups'), (docSnap) => {
          if (docSnap.exists()) {
            const d = docSnap.data();
            if (Array.isArray(d.jobs) && d.jobs.length > 0) {
              setJobTitles(d.jobs);
              localStorage.setItem('submaster_job_titles', JSON.stringify(d.jobs));
            }
            if (Array.isArray(d.workplaces) && d.workplaces.length > 0) {
              setWorkplaces(d.workplaces);
              localStorage.setItem('submaster_workplaces', JSON.stringify(d.workplaces));
            }
            if (d.whatsappTemplates && typeof d.whatsappTemplates === 'object') {
              const merged = { ...DEFAULT_WHATSAPP_TEMPLATES, ...d.whatsappTemplates };
              setWhatsappTemplates(merged);
              localStorage.setItem('submaster_wa_templates', JSON.stringify(merged));
            }
          }
        }, () => {})
      );

      unsubs.push(
        onSnapshot(collection(db, 'activityLogs'), (snap) => {
          if (!snap.empty) {
            const list = snap.docs
              .map(d => ({ id: d.id, ...d.data() }))
              .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
              .slice(0, MAX_LOCAL_LOGS);
            setActivityLogs(list);
            localStorage.setItem('submaster_activity_logs', JSON.stringify(list));
          }
        }, () => {})
      );
    } catch (err) {
      console.error('Firestore subscription error:', err);
      setFirestoreError(err.message);
      setIsLoading(false);
    }

    return () => unsubs.forEach(u => u && u());
  }, [currentUser]);

  const login = useCallback(async (email, password) => {
    if (!auth) throw new Error('Firebase Auth غير مهيأ');
    setAuthError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      return cred.user;
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    if (!auth) return;
    await signOut(auth);
    setRawPlans([]);
    setRawAccounts([]);
    setRawCustomers([]);
  }, []);

  const savePlan = useCallback(async (plan) => {
    if (!db) return;
    const isEdit = Boolean(plan.id && rawPlansRef.current.some(p => p.id === plan.id));
    const id = plan.id || 'plan_' + Date.now();
    await setDoc(doc(db, 'servicePlans', id), { ...plan, id }, { merge: true });
    logActivity(
      isEdit ? 'plan_update' : 'plan_create',
      isEdit ? `تعديل أكونت: ${plan.name}` : `إضافة أكونت: ${plan.name}`,
      plan.email || ''
    );
  }, [logActivity]);

  const archivePlan = useCallback(async (id, shouldArchive = true) => {
    if (!db) return;
    const found = rawPlansRef.current.find(p => p.id === id);
    await updateDoc(doc(db, 'servicePlans', id), {
      status: shouldArchive ? 'archived' : 'active',
      isArchived: shouldArchive,
      archivedAt: shouldArchive ? new Date().toISOString() : null
    });
    logActivity('plan_archive', `${shouldArchive ? 'أرشفة' : 'استعادة'} أكونت: ${found?.name || id}`);
  }, [logActivity]);

  const deletePlan = useCallback(async (id) => {
    if (!db) return;
    const found = rawPlansRef.current.find(p => p.id === id);
    await deleteDoc(doc(db, 'servicePlans', id));
    logActivity('plan_delete', `حذف أكونت: ${found?.name || id}`);
  }, [logActivity]);

  const saveAccount = useCallback(async (acc, activityNote = '') => {
    if (!db) return;
    const existing = acc.id ? rawAccountsRef.current.find(a => a.id === acc.id) : null;
    const id = acc.id || 'acc_' + Date.now();
    await setDoc(doc(db, 'accounts', id), { ...acc, id }, { merge: true });

    const cust = rawCustomersRef.current.find(c => c.id === acc.customerId);
    const plan = rawPlansRef.current.find(p => p.id === acc.servicePlanId);
    const cName = cust?.name || acc.customerName || 'مشترك';
    const pName = plan?.name || '';

    if (existing && existing.servicePlanId !== acc.servicePlanId) {
      logActivity('seat_transfer', `نقل مشترك: ${cName}`, `إلى ${pName}`);
    } else if (existing) {
      logActivity('acc_update', activityNote || `تعديل عقد: ${cName}`, `${pName} • ${acc.price ?? acc.revenue ?? 0} ج.م`);
    } else {
      logActivity('acc_create', `عقد جديد: ${cName}`, `${pName} • ${acc.price ?? acc.revenue ?? 0} ج.م`);
    }
  }, [logActivity]);

  // Additive renewal helper: preserves old contract period in renewalsHistory + supports paidAt / paidAmount
  const renewAccountWithHistory = useCallback(async (
    existingAcc,
    { newStartDate, newDurationDays, newAmount, isPaid = true, newSeatsCount, paidAt, paidAmount }
  ) => {
    if (!db || !existingAcc?.id) return;
    const prevHistory = Array.isArray(existingAcc.renewalsHistory) ? existingAcc.renewalsHistory : [];
    const archivedPeriod = {
      renewalId: 'ren_' + Date.now(),
      renewedAt: new Date().toISOString(),
      periodStartDate: existingAcc.startDate || new Date().toISOString().split('T')[0],
      durationDays: parseInt(existingAcc.durationDays || 30),
      amountPaid: parseFloat(existingAcc.revenue ?? existingAcc.price ?? 0),
      seatsCount: parseInt(existingAcc.seatsCount || 1),
      isPaid: existingAcc.isPaid !== false
    };

    const cleanAmount = parseFloat(newAmount ?? existingAcc.price ?? 0);
    const resolvedPaidAmount = paidAmount !== undefined && paidAmount !== ''
      ? parseFloat(paidAmount)
      : (isPaid ? cleanAmount : 0);

    const updated = {
      ...existingAcc,
      startDate: newStartDate,
      durationDays: parseInt(newDurationDays || existingAcc.durationDays || 30),
      price: cleanAmount,
      revenue: cleanAmount,
      seatsCount: parseInt(newSeatsCount ?? existingAcc.seatsCount ?? 1),
      isPaid,
      paidAmount: resolvedPaidAmount,
      paidAt: paidAt || (isPaid ? new Date().toISOString().split('T')[0] : null),
      renewalsHistory: [...prevHistory, archivedPeriod],
      updatedAt: new Date().toISOString()
    };

    await setDoc(doc(db, 'accounts', existingAcc.id), updated, { merge: true });

    const cust = rawCustomersRef.current.find(c => c.id === existingAcc.customerId);
    const plan = rawPlansRef.current.find(p => p.id === existingAcc.servicePlanId);
    logActivity(
      'acc_renew',
      `تجديد اشتراك: ${cust?.name || existingAcc.customerName || 'مشترك'}`,
      `${plan?.name || ''} • ${cleanAmount.toLocaleString()} ج.م`
    );
  }, [logActivity]);

  const deleteAccount = useCallback(async (id) => {
    if (!db) return;
    const existing = rawAccountsRef.current.find(a => a.id === id);
    const cust = rawCustomersRef.current.find(c => c.id === existing?.customerId);
    await deleteDoc(doc(db, 'accounts', id));
    logActivity('acc_delete', `حذف عقد: ${cust?.name || existing?.customerName || id}`);
  }, [logActivity]);

  const saveCustomer = useCallback(async (cust) => {
    if (!db) return;
    const isEdit = Boolean(cust.id && rawCustomersRef.current.some(c => c.id === cust.id));
    const id = cust.id || 'cust_' + Date.now();
    await setDoc(doc(db, 'customers', id), { ...cust, id }, { merge: true });
    logActivity(isEdit ? 'cust_update' : 'cust_create', `${isEdit ? 'تعديل' : 'إضافة'} عميل: ${cust.name}`);
  }, [logActivity]);

  const deleteCustomer = useCallback(async (id) => {
    if (!db) return;
    const found = rawCustomersRef.current.find(c => c.id === id);
    await deleteDoc(doc(db, 'customers', id));
    logActivity('cust_delete', `حذف عميل: ${found?.name || id}`);
  }, [logActivity]);

  const savePlatform = useCallback(async (plat) => {
    if (!db) return;
    const id = plat.id || 'plat_' + Date.now();
    await setDoc(doc(db, 'platforms', id), { ...plat, id }, { merge: true });
  }, []);

  const deletePlatform = useCallback(async (id) => {
    if (!db) return;
    await deleteDoc(doc(db, 'platforms', id));
  }, []);

  const togglePlatformVisibility = useCallback(async (id, isHidden) => {
    if (!db || !id) return;
    await updateDoc(doc(db, 'platforms', id), { isHidden: !!isHidden });
  }, []);

  const cleanupDuplicatePlatforms = useCallback(async () => {
    const platformsList = rawPlatformsRef.current;
    const plansList = rawPlansRef.current;
    if (!db || platformsList.length === 0) return 0;

    const groups = {};
    platformsList.forEach(p => {
      const key = (p.name || '').trim().toLowerCase();
      if (!groups[key]) groups[key] = [];
      groups[key].push(p);
    });

    const ops = [];
    let deletedCount = 0;

    for (const group of Object.values(groups)) {
      if (group.length > 1) {
        let primary = group.find(p => plansList.some(plan => plan.platformId === p.id));
        if (!primary) primary = group[0];

        const duplicates = group.filter(p => p.id !== primary.id);
        for (const dup of duplicates) {
          const affectedPlans = plansList.filter(plan => plan.platformId === dup.id);
          affectedPlans.forEach(plan => {
            ops.push({ type: 'update', ref: doc(db, 'servicePlans', plan.id), data: { platformId: primary.id } });
          });
          ops.push({ type: 'delete', ref: doc(db, 'platforms', dup.id) });
          deletedCount++;
        }
      }
    }

    if (ops.length > 0) {
      await commitInBatches(db, ops);
    }
    return deletedCount;
  }, []);

  const mergeLegacyPlans = useCallback(async (targetPlanId, sourcePlanIds) => {
    const accountsList = rawAccountsRef.current;
    if (!db || !targetPlanId || !sourcePlanIds || sourcePlanIds.length === 0) return 0;

    const ops = [];
    let movedCount = 0;

    for (const srcId of sourcePlanIds) {
      const affectedAccounts = accountsList.filter(a => a.servicePlanId === srcId);
      affectedAccounts.forEach(acc => {
        ops.push({ type: 'update', ref: doc(db, 'accounts', acc.id), data: { servicePlanId: targetPlanId } });
        movedCount++;
      });
      ops.push({ type: 'delete', ref: doc(db, 'servicePlans', srcId) });
    }

    if (ops.length > 0) {
      await commitInBatches(db, ops);
    }
    return movedCount;
  }, []);

  const importFullBackup = useCallback(async (data) => {
    if (!db || !data) return false;
    const ops = [];

    if (Array.isArray(data.platforms)) {
      data.platforms.forEach((p, idx) => {
        const id = p.id || `plat_${Date.now()}_${idx}`;
        ops.push({ type: 'set', ref: doc(db, 'platforms', id), data: { ...p, id }, options: { merge: true } });
      });
    }
    if (Array.isArray(data.servicePlans)) {
      data.servicePlans.forEach((sp, idx) => {
        const id = sp.id || `plan_${Date.now()}_${idx}`;
        ops.push({ type: 'set', ref: doc(db, 'servicePlans', id), data: { ...sp, id }, options: { merge: true } });
      });
    }
    if (Array.isArray(data.customers)) {
      data.customers.forEach((c, idx) => {
        const id = c.id || `cust_${Date.now()}_${idx}`;
        ops.push({ type: 'set', ref: doc(db, 'customers', id), data: { ...c, id }, options: { merge: true } });
      });
    }
    if (Array.isArray(data.accounts)) {
      data.accounts.forEach((a, idx) => {
        const id = a.id || `acc_${Date.now()}_${idx}`;
        ops.push({ type: 'set', ref: doc(db, 'accounts', id), data: { ...a, id }, options: { merge: true } });
      });
    }

    const count = await commitInBatches(db, ops);
    logActivity('backup_import', `استيراد نسخة احتياطية (${count} سجل)`);
    return count;
  }, [logActivity]);

  const saveJobTitles = useCallback(async (newJobs) => {
    setJobTitles(newJobs);
    localStorage.setItem('submaster_job_titles', JSON.stringify(newJobs));
    if (db && currentUserRef.current) {
      setDoc(doc(db, 'settings', 'lookups'), { jobs: newJobs }, { merge: true }).catch(() => {});
    }
  }, []);

  const saveWorkplaces = useCallback(async (newWorks) => {
    setWorkplaces(newWorks);
    localStorage.setItem('submaster_workplaces', JSON.stringify(newWorks));
    if (db && currentUserRef.current) {
      setDoc(doc(db, 'settings', 'lookups'), { workplaces: newWorks }, { merge: true }).catch(() => {});
    }
  }, []);

  const saveWhatsappTemplates = useCallback(async (newTemplates) => {
    const merged = { ...DEFAULT_WHATSAPP_TEMPLATES, ...newTemplates };
    setWhatsappTemplates(merged);
    localStorage.setItem('submaster_wa_templates', JSON.stringify(merged));
    if (db && currentUserRef.current) {
      setDoc(doc(db, 'settings', 'lookups'), { whatsappTemplates: merged }, { merge: true }).catch(() => {});
    }
  }, []);

  const statusById = useMemo(() => {
    const map = new Map();
    rawAccounts.forEach(a => { if (a?.id) map.set(a.id, getAccountStatus(a)); });
    return map;
  }, [rawAccounts]);

  const cachedGetAccountStatus = useCallback(
    (acc) => (acc && statusById.get(acc.id)) || getAccountStatus(acc),
    [statusById]
  );

  const value = useMemo(() => ({
    currentUser,
    authLoading,
    authError,
    login,
    logout,
    isLoading,
    firestoreError,
    toastMessage,
    showToast,
    activityLogs,
    logActivity,
    platforms: Array.isArray(rawPlatforms) ? rawPlatforms : [],
    plans: Array.isArray(rawPlans) ? rawPlans : [],
    customers: Array.isArray(rawCustomers) ? rawCustomers : [],
    accounts: Array.isArray(rawAccounts) ? rawAccounts : [],
    jobTitles: Array.isArray(jobTitles) ? jobTitles : DEFAULT_JOBS,
    workplaces: Array.isArray(workplaces) ? workplaces : DEFAULT_WORKS,
    whatsappTemplates,
    saveJobTitles,
    saveWorkplaces,
    saveWhatsappTemplates,
    getAccountStatus: cachedGetAccountStatus,
    getPlanCost,
    getAccountRevenue,
    savePlan,
    archivePlan,
    deletePlan,
    saveAccount,
    renewAccountWithHistory,
    deleteAccount,
    saveCustomer,
    deleteCustomer,
    savePlatform,
    deletePlatform,
    togglePlatformVisibility,
    cleanupDuplicatePlatforms,
    mergeLegacyPlans,
    importFullBackup
  }), [
    currentUser, authLoading, authError, login, logout, isLoading, firestoreError,
    toastMessage, showToast, activityLogs, logActivity,
    rawPlatforms, rawPlans, rawCustomers, rawAccounts, jobTitles, workplaces, whatsappTemplates,
    saveJobTitles, saveWorkplaces, saveWhatsappTemplates, cachedGetAccountStatus,
    savePlan, archivePlan, deletePlan, saveAccount, renewAccountWithHistory, deleteAccount,
    saveCustomer, deleteCustomer, savePlatform, deletePlatform, togglePlatformVisibility,
    cleanupDuplicatePlatforms, mergeLegacyPlans, importFullBackup
  ]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export const useData = () => {
  const ctx = useContext(DataContext);
  if (!ctx) {
    return {
      currentUser: null,
      authLoading: false,
      isLoading: false,
      platforms: [],
      plans: [],
      customers: [],
      accounts: [],
      jobTitles: [],
      workplaces: [],
      whatsappTemplates: DEFAULT_WHATSAPP_TEMPLATES,
      activityLogs: [],
      showToast: () => {}
    };
  }
  return ctx;
};
