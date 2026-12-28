import api from './api';

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || 'BOWLIF_6LGBios9srCQLXNsnqdJIuExFQSkauOJEtjFovIdTqRTB6WkOGhgndxY2z5NqPNO2smtvr1_i0xMXtXE';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

export function isPushSupported() {
  return typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window;
}

export function getPermissionState() {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

async function getRegistration() {
  if (!isPushSupported()) throw new Error('Push not supported');
  // Bound the wait so the UI never hangs forever if SW is stuck.
  const ready = navigator.serviceWorker.ready;
  const reg = await Promise.race([
    ready,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Service worker not ready')), 10000)),
  ]);
  return reg;
}

async function getServerPublicKey() {
  if (VAPID_PUBLIC_KEY) return VAPID_PUBLIC_KEY;
  const { data } = await api.get('/notifications/vapid-public-key');
  return data?.publicKey;
}

export async function getExistingSubscription() {
  const reg = await getRegistration();
  return reg.pushManager.getSubscription();
}

export async function subscribeToPush() {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, permission };

  const reg = await getRegistration();
  const key = await getServerPublicKey();
  if (!key) throw new Error('Missing VAPID public key');

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key)
    });
  }

  try {
    await api.post('/notifications/subscribe', {
      subscription: sub.toJSON(),
      platform: 'web'
    });
  } catch (err) {
    // Permission + browser subscription succeeded; server sync can retry later.
    console.warn('[push] server sync failed', err?.message || err);
    return { ok: true, permission, subscription: sub, serverSynced: false };
  }

  return { ok: true, permission, subscription: sub, serverSynced: true };
}

export async function unsubscribeFromPush() {
  const sub = await getExistingSubscription();
  if (sub) {
    try {
      await api.post('/notifications/unsubscribe', { endpoint: sub.endpoint });
    } catch { /* ignore server failure */ }
    await sub.unsubscribe();
  }
  return { ok: true };
}

export async function syncPushSubscription() {
  if (!isPushSupported()) return { ok: false, reason: 'unsupported' };
  if (Notification.permission !== 'granted') return { ok: false, reason: 'permission' };
  const reg = await getRegistration();
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return { ok: false, reason: 'no-subscription' };
  await api.post('/notifications/subscribe', { subscription: sub.toJSON(), platform: 'web' });
  return { ok: true };
}

export async function fetchNotificationPrefs() {
  const { data } = await api.get('/notifications/prefs');
  return data;
}

export async function updateNotificationPrefs(patch) {
  const { data } = await api.patch('/notifications/prefs', patch);
  return data;
}

export async function setConversationMuted(conversationId, muted) {
  const { data } = await api.post(`/notifications/mute/${conversationId}`, { muted });
  return data;
}
