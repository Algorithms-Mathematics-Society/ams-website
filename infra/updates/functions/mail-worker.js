import { randomBytes } from 'node:crypto';
const MAX_AGE = 23 * 3600_000;
const LEASE_MS = 90_000;
const MAX_ATTEMPTS = 30;
const TERMINAL = ['sent', 'cancelled', 'failed'];
function minimal(job, status, now, extra = {}) {
  // Recipient, message and capability links are removed after terminal handling.
  return { status, createdMs: job.createdMs, completedMs: now, attempts: job.attempts || 0, ...(job.expiresAt ? { expiresAt: job.expiresAt } : {}), ...extra };
}
export function createResendSender({ apiKey, fetchImpl = fetch }) {
  return async (message, jobId) => {
    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${apiKey()}`, 'Content-Type': 'application/json', 'Idempotency-Key': `ams-updates/${jobId}` },
      body: JSON.stringify(message), signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      // No provider response bodies: they can contain recipient addresses.
      throw Object.assign(new Error('Mail provider rejected request'), { permanent: response.status >= 400 && response.status < 500 && ![408, 409, 429].includes(response.status) });
    }
    const data = await response.json();
    if (typeof data.id !== 'string' || !data.id) throw new Error('Mail provider response unavailable');
    return data.id;
  };
}
export function createMailWorker({ db, send, now = () => Date.now() }) {
  return async jobId => {
    const ref = db.collection('updateMailJobs').doc(jobId);
    const lease = randomBytes(16).toString('hex');
    const claimed = await db.runTransaction(async tx => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists) return null;
      const job = snapshot.data();
      if (TERMINAL.includes(job.status)) return null;
      if (now() - job.createdMs >= MAX_AGE || job.attempts >= MAX_ATTEMPTS) { tx.set(ref, minimal(job, 'failed', now())); return null; }
      const owner = await tx.get(db.collection('updateSubscribers').doc(job.subscriberId));
      if (!owner.exists || owner.data().status === 'suppressed' || owner.data().managementNonce !== job.managementNonce) {
        tx.set(ref, minimal(job, 'cancelled', now())); return null;
      }
      if (job.leaseUntil > now()) throw new Error('Mail job already leased');
      const value = { ...job, status: 'sending', lease, leaseUntil: now() + LEASE_MS, attempts: job.attempts + 1 };
      tx.set(ref, value);
      return value;
    }, { maxAttempts: 3 });
    if (!claimed) return;
    let messageId, failure;
    try { messageId = await send(claimed.message, jobId); } catch (error) { failure = error; }
    await db.runTransaction(async tx => {
      const current = await tx.get(ref);
      if (!current.exists || current.data().lease !== lease) return;
      const job = current.data();
      if (!failure) tx.set(ref, minimal(job, 'sent', now(), { messageId }));
      else if (failure.permanent || now() - job.createdMs >= MAX_AGE || job.attempts >= MAX_ATTEMPTS) tx.set(ref, minimal(job, 'failed', now()));
      else {
        const next = { ...job, status: 'queued' }; delete next.lease; delete next.leaseUntil;
        tx.set(ref, next);
      }
    }, { maxAttempts: 3 });
    if (failure && !failure.permanent) throw new Error('Updates mail delivery will retry');
  };
}
