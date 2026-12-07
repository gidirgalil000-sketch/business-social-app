import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  setPersistence,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);

const REMEMBER_ME_STORAGE_KEY = 'biz_remember_me_v1';
const REMEMBERED_EMAIL_STORAGE_KEY = 'biz_remembered_email_v1';

export function getRememberMePreference(): boolean {
  try {
    const raw = localStorage.getItem(REMEMBER_ME_STORAGE_KEY);
    if (raw === '0') return false;
    return true;
  } catch {
    return true;
  }
}

export function getRememberedEmail(): string {
  try {
    if (!getRememberMePreference()) return '';
    return localStorage.getItem(REMEMBERED_EMAIL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setRememberMePreference(remember: boolean, email?: string): void {
  try {
    localStorage.setItem(REMEMBER_ME_STORAGE_KEY, remember ? '1' : '0');
    if (remember) {
      const cleanEmail = typeof email === 'string' ? email.trim() : '';
      if (cleanEmail) {
        localStorage.setItem(REMEMBERED_EMAIL_STORAGE_KEY, cleanEmail);
      }
    } else {
      localStorage.removeItem(REMEMBERED_EMAIL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearRememberedLoginData(): void {
  try {
    localStorage.removeItem(REMEMBERED_EMAIL_STORAGE_KEY);
    localStorage.removeItem(REMEMBER_ME_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function createPersistentAuth() {
  try {
    return initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const auth = createPersistentAuth();

export async function setFirebaseAuthPersistenceMode(rememberMe: boolean): Promise<void> {
  if (!rememberMe) {
    try {
      await setPersistence(auth, browserSessionPersistence);
    } catch {
      // Ignore if environment restricts session storage
    }
    return;
  }
  try {
    await setPersistence(auth, indexedDBLocalPersistence);
  } catch {
    try {
      await setPersistence(auth, browserLocalPersistence);
    } catch {
      // Ignore if environment restricts client storage persistence
    }
  }
}

export async function ensureAuthPersistence(): Promise<void> {
  await setFirebaseAuthPersistenceMode(getRememberMePreference());
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// CRITICAL: Explicitly connect to the project's Enterprise Named Firestore Database
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const storage = getStorage(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  const serialized = JSON.stringify(errInfo);
  console.error('Firestore Error: ', serialized);
  throw new Error(serialized);
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
