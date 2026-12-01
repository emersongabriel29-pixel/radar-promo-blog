import { initializeApp } from 'firebase/app';
import {
  FacebookAuthProvider,
  GoogleAuthProvider,
  TwitterAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { PriceAlert, SavedCoupon } from '../types/radar';

export type AuthProviderId = 'google' | 'facebook' | 'x' | 'instagram';

export interface AccountUser {
  uid: string;
  displayName: string;
  email: string;
  photoUrl: string;
  provider: AuthProviderId;
  emailVerified: boolean;
  isFirebase: boolean;
}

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

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function mapFirebaseProvider(user: User): AuthProviderId {
  const providerId = user.providerData[0]?.providerId || '';
  if (providerId.includes('facebook')) return 'facebook';
  if (providerId.includes('twitter')) return 'x';
  return 'google';
}

export function mapFirebaseUser(user: User): AccountUser {
  return {
    uid: user.uid,
    displayName: (user.displayName || user.email?.split('@')[0] || 'Usuário Radar').slice(0, 120),
    email: (user.email || '').slice(0, 254),
    photoUrl: (user.photoURL || '').slice(0, 500),
    provider: mapFirebaseProvider(user),
    emailVerified: Boolean(user.emailVerified),
    isFirebase: true,
  };
}

export function subscribeAuthState(callback: (user: AccountUser | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, (firebaseUser) => {
    callback(firebaseUser ? mapFirebaseUser(firebaseUser) : null);
  });
}

export async function signInWithProvider(provider: 'google' | 'facebook' | 'x'): Promise<AccountUser> {
  const authProvider =
    provider === 'google'
      ? new GoogleAuthProvider()
      : provider === 'facebook'
        ? new FacebookAuthProvider()
        : new TwitterAuthProvider();

  if (provider === 'google') {
    (authProvider as GoogleAuthProvider).setCustomParameters({ prompt: 'select_account' });
  }

  const credential = await signInWithPopup(auth, authProvider);
  const mapped = mapFirebaseUser(credential.user);
  if (mapped.emailVerified) {
    await upsertUserProfile(mapped).catch(() => {});
  }
  return mapped;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function upsertUserProfile(user: AccountUser): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: user.displayName.slice(0, 120) || 'Usuário Radar',
        email: user.email.slice(0, 254),
        photoUrl: user.photoUrl.slice(0, 500),
        provider: user.provider,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          displayName: user.displayName.slice(0, 120) || 'Usuário Radar',
          email: user.email.slice(0, 254),
          photoUrl: user.photoUrl.slice(0, 500),
          provider: user.provider,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function timestampToIso(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  return typeof value === 'string' ? value : new Date().toISOString();
}

export function subscribeUserAlerts(
  userId: string,
  onData: (alerts: PriceAlert[]) => void
): Unsubscribe {
  const path = `users/${userId}/alerts`;
  const q = query(
    collection(db, 'users', userId, 'alerts'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: PriceAlert[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const rawPrice = Number(data.maxPrice);
        return {
          id: docSnap.id,
          term: String(data.term || ''),
          maxPrice: Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : null,
          store: String(data.store || ''),
          createdAt: timestampToIso(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createUserAlertDoc(
  userId: string,
  alertId: string,
  term: string,
  maxPrice: number | null,
  store: string
): Promise<void> {
  const path = `users/${userId}/alerts/${alertId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'alerts', alertId), {
      userId,
      term: term.trim().slice(0, 120),
      maxPrice: maxPrice !== null && Number.isFinite(maxPrice) && maxPrice > 0 ? Math.min(maxPrice, 1000000) : 0,
      store: store.trim().slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserAlertDoc(
  userId: string,
  alertId: string,
  term: string,
  maxPrice: number | null,
  store: string
): Promise<void> {
  const path = `users/${userId}/alerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'alerts', alertId), {
      term: term.trim().slice(0, 120),
      maxPrice: maxPrice !== null && Number.isFinite(maxPrice) && maxPrice > 0 ? Math.min(maxPrice, 1000000) : 0,
      store: store.trim().slice(0, 80),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserAlertDoc(userId: string, alertId: string): Promise<void> {
  const path = `users/${userId}/alerts/${alertId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'alerts', alertId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserCoupons(
  userId: string,
  onData: (coupons: SavedCoupon[]) => void
): Unsubscribe {
  const path = `users/${userId}/coupons`;
  const q = query(
    collection(db, 'users', userId, 'coupons'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedCoupon[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          code: String(data.code || ''),
          store: String(data.store || ''),
          description: String(data.description || ''),
          url: String(data.url || ''),
          createdAt: timestampToIso(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createUserCouponDoc(
  userId: string,
  couponId: string,
  coupon: Omit<SavedCoupon, 'id' | 'createdAt'>
): Promise<void> {
  const path = `users/${userId}/coupons/${couponId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'coupons', couponId), {
      userId,
      code: coupon.code.trim().slice(0, 60),
      store: coupon.store.trim().slice(0, 80),
      description: coupon.description.trim().slice(0, 240),
      url: coupon.url.trim().slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteUserCouponDoc(userId: string, couponId: string): Promise<void> {
  const path = `users/${userId}/coupons/${couponId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'coupons', couponId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function slugifySearchTerm(term: string): string {
  return term
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

export interface TrendingSearchItem {
  slug: string;
  term: string;
  count: number;
}

export async function fetchFirestoreTrendingSearches(): Promise<TrendingSearchItem[]> {
  const path = 'searchTrends';
  try {
    const q = query(
      collection(db, 'searchTrends'),
      where('isPublic', '==', true),
      where('count', '>=', 1),
      orderBy('count', 'desc'),
      limit(5)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        slug: docSnap.id,
        term: String(data.term || docSnap.id),
        count: Number(data.count || 0),
      };
    });
  } catch (error) {
    // Non-fatal fallback to server trending API if Firestore rules/index are still warming
    console.warn('Could not fetch Firestore searchTrends:', error);
    return [];
  }
}

export async function recordFirestoreSearchTrend(term: string): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) return;
  const cleaned = term.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (cleaned.length < 2) return;
  const slug = slugifySearchTerm(cleaned);
  if (!slug || !/^[a-zA-Z0-9_-]+$/.test(slug)) return;

  const path = `searchTrends/${slug}`;
  const ref = doc(db, 'searchTrends', slug);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          slug,
          term: cleaned,
          count: 1,
          isPublic: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        const currentCount = Number(snap.data().count || 0);
        tx.update(ref, {
          count: currentCount + 1,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
