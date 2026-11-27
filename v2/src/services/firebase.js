import { initializeApp, getApps } from 'firebase/app';
import { 
  initializeFirestore, 
  getFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager 
} from 'firebase/firestore';
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';

// Your existing Firebase project config (accountsmanager-8c4d2)
export const defaultFirebaseConfig = {
  apiKey: "AIzaSyDUxpSSxohK84XZMLszL86JYCrDeHv8qq0",
  authDomain: "accountsmanager-8c4d2.firebaseapp.com",
  projectId: "accountsmanager-8c4d2",
  storageBucket: "accountsmanager-8c4d2.firebasestorage.app",
  messagingSenderId: "345753021696",
  appId: "1:345753021696:web:a39cf255c09fce89ddd7e5"
};

const STORAGE_KEY = 'submaster_firebase_config';

export const getSavedFirebaseConfig = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : defaultFirebaseConfig;
  } catch  {
    return defaultFirebaseConfig;
  }
};

export const saveFirebaseConfig = (config) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  window.location.reload();
};

export const clearFirebaseConfig = () => {
  localStorage.removeItem(STORAGE_KEY);
  window.location.reload();
};

let app = null;
let db = null;
let auth = null;

const activeConfig = getSavedFirebaseConfig();

if (activeConfig && activeConfig.apiKey) {
  try {
    app = getApps().length === 0 ? initializeApp(activeConfig) : getApps()[0];
    // Offline persistent cache: instant cold-start from IndexedDB, then syncs in background
    try {
      db = initializeFirestore(app, {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
      });
    } catch {
      db = getFirestore(app);
    }
    auth = getAuth(app);
  } catch (err) {
    console.error("Firebase init error:", err);
  }
}

export { 
  app, 
  db, 
  auth, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
};
