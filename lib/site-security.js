import crypto from 'node:crypto';

export function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  return crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(), crypto.createHash('sha256').update(b).digest());
}

export function pushOwner(subscription, authorization) {
  const token = typeof authorization === 'string' && authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  return sameSecret(subscription?.keys?.auth, token);
}

export function readCookie(header, name) {
  const part = String(header || '').split(';').map(x => x.trim()).find(x => x.startsWith(name + '='));
  return part ? part.slice(name.length + 1) : '';
}

export function allowedRequestOrigin(req, configuredUrl) {
  const origin = req.headers.origin;
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  if (!origin) return true; // server-to-server and navigation: route authorization still applies
  const expected = configuredUrl ? new URL(configuredUrl).origin : `${req.protocol}://${req.get('host')}`;
  return origin === expected;
}
