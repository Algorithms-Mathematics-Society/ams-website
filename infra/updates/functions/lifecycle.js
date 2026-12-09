import { createHmac, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const CONFIRM_MS = 48 * 3600_000;
export const MANAGE_MS = 30 * 86400_000;
export const MAIL_COOLDOWN_MS = 3600_000;
const ORIGIN = 'https://www.amshq.in';
export const nonce = () => randomBytes(16).toString('hex');
export const tokenHash = token => createHash('sha256').update(token).digest('hex');
export function linkError(code = 'invalid_link') { return Object.assign(new Error(code), { code }); }
function signingKey(key) {
  const value = key();
  if (typeof value !== 'string' || value.length < 32) throw new Error('Link signing unavailable');
  return value;
}
export function createTokens({ key, now = () => Date.now() }) {
  return {
    issue(id, purpose, value, issuedAt = now()) {
      const payload = { v: 1, id, purpose, nonce: value, iat: issuedAt, exp: issuedAt + (purpose === 'confirm' ? CONFIRM_MS : MANAGE_MS) };
      const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
      return `${body}.${createHmac('sha256', signingKey(key)).update(body).digest('base64url')}`;
    },
    verify(token) {
      if (typeof token !== 'string' || token.length > 1500 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token)) throw linkError();
      const [body, signature] = token.split('.');
      const expected = createHmac('sha256', signingKey(key)).update(body).digest();
      const received = Buffer.from(signature, 'base64url');
      if (received.length !== expected.length || !timingSafeEqual(received, expected)) throw linkError();
      let p; try { p = JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { throw linkError(); }
      if (!p || p.v !== 1 || !/^[a-f0-9]{64}$/.test(p.id) || !/^[a-f0-9]{32}$/.test(p.nonce) || !['confirm', 'manage'].includes(p.purpose) || !Number.isSafeInteger(p.iat) || !Number.isSafeInteger(p.exp) || p.iat > now() + 60_000 || p.exp !== p.iat + (p.purpose === 'confirm' ? CONFIRM_MS : MANAGE_MS)) throw linkError();
      if (p.exp <= now()) throw linkError('expired_link');
      return p;
    },
  };
}
export function createConfirmation({ tokens, from = () => 'AMS <team@amsderive.in>' }) {
  return ({ id, subscriber, time }) => {
    const confirmationNonce = subscriber.confirmationNonce || nonce();
    const managementNonce = subscriber.managementNonce || nonce();
    const management = `${ORIGIN}/updates/manage#token=${tokens.issue(id, 'manage', managementNonce, time)}`;
    const pending = subscriber.status === 'requested';
    const confirmation = pending ? `${ORIGIN}/updates/manage#token=${tokens.issue(id, 'confirm', confirmationNonce, time)}` : null;
    const text = pending
      ? `Confirm your AMS competition updates\n\nSomeone requested competition updates for this email address. To confirm that you want them, open this link and choose Confirm subscription:\n${confirmation}\n\nThis confirmation link expires in 48 hours. You are not subscribed until you confirm.\n\nTo manage or remove this request:\n${management}\n\nIf you did not request this, ignore the email or remove the request using the link above.\n\nQuestions: team@amshq.in`
      : `Manage your AMS competition updates\n\nOpen this link to change your competition preferences or unsubscribe:\n${management}\n\nThis link expires in 30 days. If you did not request it, your existing preferences remain unchanged.\n\nQuestions: team@amshq.in`;
    return {
      subscriber: { ...subscriber, ...(pending ? { confirmationNonce } : {}), managementNonce, lastMailAt: time },
      job: {
        subscriberId: id, managementNonce, createdMs: time, status: 'queued', attempts: 0,
        message: { from: from(), to: [subscriber.email], reply_to: 'team@amshq.in', subject: pending ? 'Confirm your AMS competition updates' : 'Manage your AMS competition updates', text },
      },
      jobId: nonce(),
    };
  };
}
export function createManageStore({ db, Timestamp, tokens, now = () => Date.now() }) {
  return async ({ action, token, topic }) => {
    if (!['inspect', 'confirm', 'preferences', 'unsubscribe'].includes(action)) throw linkError('invalid_request');
    if (action === 'preferences' && !['ascent', 'derive', 'both'].includes(topic)) throw linkError('invalid_request');
    const p = tokens.verify(token);
    const ref = db.collection('updateSubscribers').doc(p.id);
    return db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw linkError();
      const data = snap.data();
      if (data.status === 'suppressed') {
        if (['inspect', 'unsubscribe'].includes(action) && data.unsubscribeTokenHash === tokenHash(token)) return { status: 'suppressed', purpose: p.purpose, topics: [] };
        throw linkError();
      }
      if (p.nonce !== (p.purpose === 'confirm' ? data.confirmationNonce : data.managementNonce)) throw linkError();
      if (action === 'inspect') return { status: data.status, purpose: p.purpose, topics: data.topics || [] };
      if (action === 'unsubscribe') {
        tx.set(ref, { status: 'suppressed', emailVerified: false, suppressedAt: Timestamp.fromMillis(now()), unsubscribeTokenHash: tokenHash(token) });
        return { status: 'suppressed' };
      }
      if (action === 'confirm') {
        if (p.purpose !== 'confirm' || data.status !== 'requested' || data.emailVerified) throw linkError();
        const next = { ...data, status: 'subscribed', emailVerified: true, verifiedAt: Timestamp.fromMillis(now()), managementNonce: data.managementNonce || nonce() };
        delete next.confirmationNonce;
        tx.set(ref, next);
        return { status: 'subscribed', topics: data.topics, token: tokens.issue(p.id, 'manage', next.managementNonce) };
      }
      if (p.purpose !== 'manage' || data.status !== 'subscribed' || data.emailVerified !== true) throw linkError();
      const topics = topic === 'both' ? ['ascent', 'derive'] : [topic];
      tx.set(ref, { ...data, topics, preferencesAt: Timestamp.fromMillis(now()) });
      return { status: 'subscribed', topics };
    }, { maxAttempts: 3 });
  };
}
export function createManageHandler({ manage, allowedOrigins }) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store'); res.set('X-Content-Type-Options', 'nosniff');
    if (!allowedOrigins.includes(req.get('origin'))) return res.status(403).json({ error: 'forbidden' });
    if (req.method !== 'POST') { res.set('Allow', 'POST'); return res.status(405).json({ error: 'method' }); }
    if (!req.is('application/json')) return res.status(415).json({ error: 'content_type' });
    if ((req.rawBody?.length || 0) > 4096) return res.status(413).json({ error: 'too_large' });
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) return res.status(400).json({ error: 'invalid_request' });
    try { return res.status(200).json(await manage(req.body)); }
    catch (error) {
      if (['invalid_link', 'expired_link', 'invalid_request'].includes(error?.code)) return res.status(error.code === 'expired_link' ? 410 : 400).json({ error: error.code });
      console.error('Updates management unavailable');
      return res.status(503).json({ error: 'unavailable' });
    }
  };
}
