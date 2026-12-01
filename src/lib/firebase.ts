import type { AccountUser, TrendingSearchItem } from './firebase-client';
import type { PriceAlert, SavedCoupon } from '../types/radar';
export type { AccountUser, AuthProviderId, TrendingSearchItem } from './firebase-client';

// Keep Firebase out of the critical UI bundle. Auth and user data still load on entry.
const load = () => import('./firebase-client');
function subscribe(start: (api: typeof import('./firebase-client')) => () => void) {
  let cancelled = false;
  let unsubscribe: (() => void) | undefined;
  void load().then(api => { if (!cancelled) unsubscribe = start(api); }).catch(() => console.warn('Serviços de conta indisponíveis. A vitrine continua disponível.'));
  return () => { cancelled = true; unsubscribe?.(); };
}
export function subscribeAuthState(callback: (user: AccountUser | null) => void) { return subscribe(api => api.subscribeAuthState(callback)); }
export function subscribeUserAlerts(userId: string, callback: (alerts: PriceAlert[]) => void) { return subscribe(api => api.subscribeUserAlerts(userId, callback)); }
export function subscribeUserCoupons(userId: string, callback: (coupons: SavedCoupon[]) => void) { return subscribe(api => api.subscribeUserCoupons(userId, callback)); }
export async function signInWithProvider(provider: 'google' | 'facebook' | 'x') { return (await load()).signInWithProvider(provider); }
export async function signOutFirebase() { return (await load()).signOutFirebase(); }
export async function fetchFirestoreTrendingSearches(): Promise<TrendingSearchItem[]> { return (await load()).fetchFirestoreTrendingSearches(); }
export async function recordFirestoreSearchTrend(term: string) { return (await load()).recordFirestoreSearchTrend(term); }
export async function createUserAlertDoc(userId: string, id: string, term: string, price: number | null, store: string) { return (await load()).createUserAlertDoc(userId,id,term,price,store); }
export async function updateUserAlertDoc(userId: string, id: string, term: string, price: number | null, store: string) { return (await load()).updateUserAlertDoc(userId,id,term,price,store); }
export async function deleteUserAlertDoc(userId: string,id: string) { return (await load()).deleteUserAlertDoc(userId,id); }
export async function createUserCouponDoc(userId: string,id: string,coupon: Omit<SavedCoupon,'id'|'createdAt'>) { return (await load()).createUserCouponDoc(userId,id,coupon); }
export async function deleteUserCouponDoc(userId: string,id: string) { return (await load()).deleteUserCouponDoc(userId,id); }
