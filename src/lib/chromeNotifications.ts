import type { PriceAlert } from '../types/radar';

export type ChromeNotificationPermission = 'unsupported' | 'default' | 'granted' | 'denied';

const CHROME_NOTIF_ENABLED_KEY = 'radar_promo_chrome_notifications_v1';
const NOTIFIED_OFFER_KEYS_STORAGE = 'radar_promo_notified_offers_v1';
const NOTIFICATION_ICON = '/pwa-192x192.png';

let cachedSwRegistration: ServiceWorkerRegistration | null = null;

export function isChromeNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

export function getChromeNotificationPermission(): ChromeNotificationPermission {
  if (!isChromeNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function readChromeNotifEnabled(): boolean {
  try {
    return localStorage.getItem(CHROME_NOTIF_ENABLED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveChromeNotifEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(CHROME_NOTIF_ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function readNotifiedOfferKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_OFFER_KEYS_STORAGE);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((item): item is string => typeof item === 'string'));
    }
  } catch {
    // Ignore malformed cache
  }
  return new Set();
}

export function saveNotifiedOfferKeys(keys: Set<string>): void {
  try {
    const trimmed = Array.from(keys).slice(-200);
    localStorage.setItem(NOTIFIED_OFFER_KEYS_STORAGE, JSON.stringify(trimmed));
  } catch {
    // Ignore storage errors
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  if (!window.isSecureContext && window.location.hostname !== 'localhost') {
    return null;
  }
  if (cachedSwRegistration) {
    return cachedSwRegistration;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration('/');
    if (existing && (existing.active || existing.installing || existing.waiting)) {
      cachedSwRegistration = existing;
      return existing;
    }
    const registration = await navigator.serviceWorker.register('/sw-notifications.js', {
      scope: '/',
    });
    cachedSwRegistration = registration;
    return registration;
  } catch {
    return null;
  }
}

export async function requestChromeNotificationPermission(): Promise<ChromeNotificationPermission> {
  if (!isChromeNotificationSupported()) return 'unsupported';

  try {
    let result: NotificationPermission;
    if (Notification.permission === 'granted') {
      result = 'granted';
    } else {
      result = await Notification.requestPermission();
    }
    if (result === 'granted') {
      await registerNotificationServiceWorker();
    }
    return result;
  } catch {
    return getChromeNotificationPermission();
  }
}

export async function getActivePushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  try {
    const registration = await registerNotificationServiceWorker();
    if (!registration) return null;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeChromeWebPush(alerts: PriceAlert[]): Promise<boolean> {
  if (!isWebPushSupported() || Notification.permission !== 'granted') {
    return false;
  }

  try {
    const registration = await registerNotificationServiceWorker();
    if (!registration) return false;

    const keyRes = await fetch('/api/push/public-key', {
      headers: { Accept: 'application/json' },
    });
    if (!keyRes.ok) return false;
    const keyData = (await keyRes.json()) as { publicKey?: string };
    if (!keyData.publicKey) return false;

    const applicationServerKey = urlBase64ToUint8Array(keyData.publicKey);
    let subscription = await registration.pushManager.getSubscription();

    if (subscription) {
      const existingKey = subscription.options?.applicationServerKey;
      if (existingKey) {
        const existingBytes = new Uint8Array(existingKey);
        const matches =
          existingBytes.length === applicationServerKey.length &&
          existingBytes.every((b, idx) => b === applicationServerKey[idx]);
        if (!matches) {
          await subscription.unsubscribe().catch(() => {});
          subscription = null;
        }
      }
    }

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }

    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${subscription.toJSON().keys?.auth || ''}` },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        alerts: alerts.map((a) => ({
          id: a.id,
          term: a.term,
          maxPrice: a.maxPrice,
          store: a.store,
        })),
      }),
    });

    return res.ok;
  } catch {
    return false;
  }
}

export async function syncAlertsToPushServer(alerts: PriceAlert[]): Promise<void> {
  if (!isWebPushSupported() || Notification.permission !== 'granted') return;
  try {
    const subscription = await getActivePushSubscription();
    if (!subscription) return;
    await fetch('/api/push/sync-alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${subscription.toJSON().keys?.auth || ''}` },
      body: JSON.stringify({
        endpoint: subscription.endpoint,
        alerts: alerts.map((a) => ({
          id: a.id,
          term: a.term,
          maxPrice: a.maxPrice,
          store: a.store,
        })),
      }),
    });
  } catch {
    // Non-blocking sync
  }
}

export async function unsubscribeChromeWebPush(): Promise<void> {
  if (!isWebPushSupported()) return;
  try {
    const subscription = await getActivePushSubscription();
    if (!subscription) return;
    const endpoint = subscription.endpoint;
    await subscription.unsubscribe().catch(() => {});
    await fetch('/api/push/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${subscription.toJSON().keys?.auth || ''}` },
      body: JSON.stringify({ endpoint }),
    }).catch(() => {});
  } catch {
    // Ignore cleanup errors
  }
}

export async function sendServerTestPush(alertLabel?: string): Promise<boolean> {
  if (!isWebPushSupported() || Notification.permission !== 'granted') return false;
  try {
    const subscription = await getActivePushSubscription();
    if (!subscription) return false;
    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${subscription.toJSON().keys?.auth || ''}` },
      body: JSON.stringify({
        endpoint: subscription.endpoint,
        alertLabel: alertLabel || '',
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface ChromeNotificationPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export async function sendChromeNotification(
  payload: ChromeNotificationPayload
): Promise<boolean> {
  if (!isChromeNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }

  const options: NotificationOptions = {
    body: payload.body,
    icon: NOTIFICATION_ICON,
    badge: NOTIFICATION_ICON,
    tag: payload.tag || `radar-promo-${Date.now()}`,
    data: { url: payload.url || window.location.href },
  };

  try {
    const registration = await registerNotificationServiceWorker();
    if (registration && typeof registration.showNotification === 'function') {
      await registration.showNotification(payload.title, options);
      return true;
    }
  } catch {
    // Fall back to Window Notification constructor below
  }

  try {
    const notification = new Notification(payload.title, options);
    notification.onclick = () => {
      window.focus();
      if (payload.url && (payload.url.startsWith('https://') || payload.url.startsWith('http://'))) {
        window.location.assign(payload.url);
      }
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}
