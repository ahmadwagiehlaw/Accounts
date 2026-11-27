import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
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
  updateDoc 
} from 'firebase/firestore';
import { getPlanCost, getAccountRevenue, getAccountStatus } from '../services/financials';

const DEFAULT_JOBS = ['مستشار', 'محامي', 'باحث أكاديمي', 'مهندس برمجيات', 'طبيب', 'مدير أعمال', 'محاسب قانوني'];
const DEFAULT_WORKS = ['هيئة قضايا الدولة', 'مجلس الدولة', 'النيابة العامة', 'جامعة القاهرة', 'وزارة العدل', 'مكتب استشارات'];

const DataContext = createContext(null);

export const DataProvider = ({ children }) => {
  // Auth state
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  // Raw Collections
  const [rawPlatforms, setRawPlatforms] = useState([]);
  const [rawPlans, setRawPlans] = useState([]);
  const [rawCustomers, setRawCustomers] = useState([]);
  const [rawAccounts, setRawAccounts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState(null);

  // Lookups: Job Titles & Workplaces (Synced with Firestore & localStorage)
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

  // Monitor Firebase Auth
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
        // Not logged in -> don't attempt Firestore calls that trigger permission-denied
        setIsLoading(false);
      }
    });

    return () => unsubAuth();
  }, []);

  // Listen to Firestore once authenticated
  useEffect(() => {
    if (!db || !currentUser) {
      // Check if we can load from localStorage (migration or cached data)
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
          console.error("Platforms sync error:", err);
          setFirestoreError(err.message);
        })
      );

      unsubs.push(
        onSnapshot(collection(db, 'servicePlans'), (snap) => {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setRawPlans(list);
        }, (err) => {
          console.error("Plans sync error:", err);
          setFirestoreError(err.message);
        })
      );

      unsubs.push(
        onSnapshot(collection(db, 'customers'), (snap) => {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setRawCustomers(list);
        }, (err) => {
          console.error("Customers sync error:", err);
          setFirestoreError(err.message);
        })
      );

      unsubs.push(
        onSnapshot(collection(db, 'accounts'), (snap) => {
          const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          setRawAccounts(list);
          setIsLoading(false);
        }, (err) => {
          console.error("Accounts sync error:", err);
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
          }
        }, (err) => {
          console.warn("Lookups sync note:", err?.message);
        })
      );
    } catch (err) {
      console.error("Firestore subscription error:", err);
      setFirestoreError(err.message);
      setIsLoading(false);
    }

    return () => unsubs.forEach(u => u && u());
  }, [currentUser]);

  // Auth actions
  const login = async (email, password) => {
    if (!auth) throw new Error("Firebase Auth غير مهيأ");
    setAuthError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      return cred.user;
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  };

  const logout = async () => {
    if (!auth) return;
    await signOut(auth);
    setRawPlans([]);
    setRawAccounts([]);
    setRawCustomers([]);
  };

  // Actions
  const savePlan = async (plan) => {
    if (!db) return;
    const id = plan.id || 'plan_' + Date.now();
    await setDoc(doc(db, 'servicePlans', id), { ...plan, id }, { merge: true });
  };

  const archivePlan = async (id, shouldArchive = true) => {
    if (!db) return;
    await updateDoc(doc(db, 'servicePlans', id), { 
      status: shouldArchive ? 'archived' : 'active',
      isArchived: shouldArchive 
    });
  };

  const deletePlan = async (id) => {
    if (!db) return;
    await deleteDoc(doc(db, 'servicePlans', id));
  };

  const saveAccount = async (acc) => {
    if (!db) return;
    const id = acc.id || 'acc_' + Date.now();
    await setDoc(doc(db, 'accounts', id), { ...acc, id }, { merge: true });
  };

  const deleteAccount = async (id) => {
    if (!db) return;
    await deleteDoc(doc(db, 'accounts', id));
  };

  const saveCustomer = async (cust) => {
    if (!db) return;
    const id = cust.id || 'cust_' + Date.now();
    await setDoc(doc(db, 'customers', id), { ...cust, id }, { merge: true });
  };

  const deleteCustomer = async (id) => {
    if (!db) return;
    await deleteDoc(doc(db, 'customers', id));
  };

  const savePlatform = async (plat) => {
    if (!db) return;
    const id = plat.id || 'plat_' + Date.now();
    await setDoc(doc(db, 'platforms', id), { ...plat, id }, { merge: true });
  };

  const deletePlatform = async (id) => {
    if (!db) return;
    await deleteDoc(doc(db, 'platforms', id));
  };

  const togglePlatformVisibility = async (id, isHidden) => {
    if (!db || !id) return;
    await updateDoc(doc(db, 'platforms', id), { isHidden: !!isHidden });
  };

  const cleanupDuplicatePlatforms = async () => {
    if (!db || rawPlatforms.length === 0) return 0;
    
    const groups = {};
    rawPlatforms.forEach(p => {
      const key = (p.name || '').trim().toLowerCase();
      if (!groups[key]) groups[key] = [];
      groups[key].push(p);
    });

    let deletedCount = 0;

    for (const [key, group] of Object.entries(groups)) {
      if (group.length > 1) {
        // Find if any platform is already linked to active plans
        let primary = group.find(p => rawPlans.some(plan => plan.platformId === p.id));
        if (!primary) primary = group[0];

        const duplicates = group.filter(p => p.id !== primary.id);

        for (const dup of duplicates) {
          // Re-link any plans pointing to duplicate
          const affectedPlans = rawPlans.filter(plan => plan.platformId === dup.id);
          for (const plan of affectedPlans) {
            await updateDoc(doc(db, 'servicePlans', plan.id), { platformId: primary.id });
          }

          // Delete duplicate platform document
          await deleteDoc(doc(db, 'platforms', dup.id));
          deletedCount++;
        }
      }
    }

    return deletedCount;
  };

  const mergeLegacyPlans = async (targetPlanId, sourcePlanIds) => {
    if (!db || !targetPlanId || !sourcePlanIds || sourcePlanIds.length === 0) return 0;
    let movedCount = 0;
    for (const srcId of sourcePlanIds) {
      const affectedAccounts = rawAccounts.filter(a => a.servicePlanId === srcId);
      for (const acc of affectedAccounts) {
        await updateDoc(doc(db, 'accounts', acc.id), { servicePlanId: targetPlanId });
        movedCount++;
      }
      await deleteDoc(doc(db, 'servicePlans', srcId));
    }
    return movedCount;
  };

  // Import JSON bundle
  const importFullBackup = async (data) => {
    if (!data) return false;
    let imported = 0;
    if (data.platforms && Array.isArray(data.platforms)) {
      for (const p of data.platforms) {
        await setDoc(doc(db, 'platforms', p.id || 'plat_' + Math.random()), p, { merge: true });
        imported++;
      }
    }
    if (data.servicePlans && Array.isArray(data.servicePlans)) {
      for (const sp of data.servicePlans) {
        await setDoc(doc(db, 'servicePlans', sp.id || 'plan_' + Math.random()), sp, { merge: true });
        imported++;
      }
    }
    if (data.customers && Array.isArray(data.customers)) {
      for (const c of data.customers) {
        await setDoc(doc(db, 'customers', c.id || 'cust_' + Math.random()), c, { merge: true });
        imported++;
      }
    }
    if (data.accounts && Array.isArray(data.accounts)) {
      for (const a of data.accounts) {
        await setDoc(doc(db, 'accounts', a.id || 'acc_' + Math.random()), a, { merge: true });
        imported++;
      }
    }
    return imported;
  };

  const saveJobTitles = async (newJobs) => {
    setJobTitles(newJobs);
    localStorage.setItem('submaster_job_titles', JSON.stringify(newJobs));
    if (db && currentUser) {
      try {
        await setDoc(doc(db, 'settings', 'lookups'), { jobs: newJobs }, { merge: true });
      } catch (err) {
        console.warn('Failed to sync job titles to cloud:', err);
      }
    }
  };

  const saveWorkplaces = async (newWorks) => {
    setWorkplaces(newWorks);
    localStorage.setItem('submaster_workplaces', JSON.stringify(newWorks));
    if (db && currentUser) {
      try {
        await setDoc(doc(db, 'settings', 'lookups'), { workplaces: newWorks }, { merge: true });
      } catch (err) {
        console.warn('Failed to sync workplaces to cloud:', err);
      }
    }
  };

  // Single source of truth for contract status: computed once per accounts snapshot,
  // so every screen shows identical numbers and avoids recomputing dates per render.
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
      platforms: Array.isArray(rawPlatforms) ? rawPlatforms : [],
      plans: Array.isArray(rawPlans) ? rawPlans : [],
      customers: Array.isArray(rawCustomers) ? rawCustomers : [],
      accounts: Array.isArray(rawAccounts) ? rawAccounts : [],
      jobTitles: Array.isArray(jobTitles) ? jobTitles : DEFAULT_JOBS,
      workplaces: Array.isArray(workplaces) ? workplaces : DEFAULT_WORKS,
      saveJobTitles,
      saveWorkplaces,
      getAccountStatus: cachedGetAccountStatus,
      getPlanCost,
      getAccountRevenue,
      savePlan,
      archivePlan,
      deletePlan,
      saveAccount,
      deleteAccount,
      saveCustomer,
      deleteCustomer,
      savePlatform,
      deletePlatform,
      togglePlatformVisibility,
      cleanupDuplicatePlatforms,
      mergeLegacyPlans,
      importFullBackup
  // eslint-disable-next-line react-hooks/exhaustive-deps -- actions only close over raw state listed here
  }), [currentUser, authLoading, authError, isLoading, firestoreError, rawPlatforms, rawPlans, rawCustomers, rawAccounts, jobTitles, workplaces, cachedGetAccountStatus]);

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
    };
  }
  return ctx;
};
