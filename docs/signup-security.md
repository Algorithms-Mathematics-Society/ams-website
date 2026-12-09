# Competition updates: design and security review

Originally reviewed on 1 November 2026; lifecycle implementation reviewed on 9 December 2026. Production intake is working. The new email lifecycle is prepared locally and has not been deployed.

## Visitor journey

Keep a labelled updates action on competition closing sections and in the footer.
A bell would imply a notification inbox that the site does not have. Home keeps
competition exploration as its primary action. Ascent keeps entry status primary;
Derive's completed edition gives future-edition updates the primary closing action.
Contextual links select the relevant competition, and the visitor can change it.

The form asks for name, email, topic, and explicit unchecked consent. It states
that updates do not reserve a competition place. Verification runs on submission,
not on page load. Checking, saving, retry, and success states are distinct. A
30-second browser deadline prevents a stuck submission; errors preserve input
and provide an actual email contact link. Intended benefits are clearer choices
and fewer surprises, not proven psychological conversion gains.

## Request path and live safeguards

1. Static website, then lazy Firebase App Check/reCAPTCHA Enterprise on submission.
2. Strict origin, method, content-type, body bounds, and input checks.
3. Mandatory App Check verification for the configured website app, using consumed
   limited-use tokens. Missing, invalid, replayed, or other-app tokens fail closed.
4. Atomic Firestore quotas: 5/IP/minute, 20/IP/hour, 1,000 admissions/UTC day.
5. Direct lookup by SHA-256 of trimmed lower-case email. Create the request and
   an immutable email outbox job transactionally. Repeat requests may queue a
   confirmation or management email after a one-hour cooldown, without overwriting
   identity, consent, preferences, or suppression.
6. Generic acknowledgement after commit. No email address membership disclosure
   through different duplicate status responses, including at the daily cap.

The quota secret remains in Secret Manager. IP quota keys use HMAC and rotate by
window; raw IP addresses are not stored in Firestore. Unused field indexes are
disabled. Temporary quota documents have TTL; window changes do not depend on
immediate deletion. Firestore public reads and writes are denied.

App Check is configured with a domain-restricted reCAPTCHA Enterprise key for
amshq.in and www.amshq.in. Tokens are verified against the exact registered app ID.
The function service account has App Check Token Verifier permission. The only
verification bypass is the Firebase emulator process, never a request flag or
browser-supplied setting. No debug token is shipped in the website.

## Lookup costs

No subscriber collection scan or query is used. Document IDs address records
directly. These are bounded application operations per transaction attempt,
independent of subscriber count, not a guarantee of constant wall-clock latency.

| Outcome | Reads | Committed writes |
| --- | ---: | ---: |
| New subscriber plus outbox job | 4 | 5 |
| Eligible pending/subscribed email refresh | 4 | 5 |
| Duplicate during cooldown or suppressed subscriber | 4 | 3 |
| Minute quota rejection | 1 | 0 |
| Hour quota rejection | 2 | 0 |
| Daily quota rejection | 3 | 0 |

Transactions allow at most three attempts, so at most 12 application document
reads across attempts. Network time, service behavior, contention, and App Check
verification latency still vary. The daily counter intentionally favors bounded
intake over throughput; it is a contention point suitable for this small list.

## Boundaries and operations

- App Check raises the cost of automation; it is not proof of a human or email
  ownership. A determined distributed actor can still consume verification and
  invocation resources. Neither maxInstances nor daily admissions is a billing cap.
- `req.ip` is a supplementary signal because Functions Framework proxy trust can
  affect it. Do not treat it as authenticated identity or claim spoof-proof quotas.
  The daily admission cap does not rely on IP identity.
- The 4 KB handler check runs after framework parsing; it is not an edge request
  size limit. Platform invocation and rejected-request costs remain possible.
- Quota limits can affect shared campus networks and legitimate launch bursts.
  Keep email fallback; monitor acceptance/rejection counts without logging PII.
  Raise limits based on observed demand, not automatically under attack.
- reCAPTCHA scripts load only on interaction. Browser privacy tools or low scores
  can reject legitimate visitors; provide the visible contact alternative.
- New requests remain `emailVerified: false` until explicit confirmation. Only
  subscribed, verified and non-suppressed records may receive campaigns. The
  lifecycle sends transactional ownership/management messages only; bulk campaign
  sending is not implemented by this change. Set an operational retention policy.
- Direct hash IDs do not encrypt email addresses. Restrict administrator access;
  keep exports private. A full account compromise is outside these request guards.
- Database remains US multi-region nam5; function is Mumbai asia-south1. This
  adds network latency. Review residency before storing more data if required.

## Ownership links and delivery

Capabilities are HMAC-signed, purpose-bound, expiring tokens with a per-record
nonce. Confirmation expires after 48 hours, management after 30 days. Inspection
reads only; confirmation requires a valid confirmation-purpose token and consumes
its nonce. Preference changes require verified subscription and a management
capability. Pending management capabilities can remove a request, never activate
it. Suppression removes name, email, preferences and capability nonces while
retaining the hashed suppression record. Public signup cannot undo it.

The private `/updates/manage` route accepts the token from a fragment, removes it
from browser history immediately, and retains it only in component memory. It
sets noindex and no-referrer, has no third-party scripts, and is absent from the
sitemap. Reloading requires reopening an email link. If confirmation succeeds but
the response is lost, the original email's separate management link still works;
confirmation replay itself is rejected. The UI explicitly describes this recovery.
The handler accepts only trusted-origin JSON POSTs; opening an email or a scanner
GET cannot change state. Origin checking is not authentication: possession of the
capability is the authorization. Avoid forwarding these links.

A Firestore outbox is created atomically with the eligible signup. Provider calls
occur only after commit, outside transaction retries. The delivery worker claims
a 90-second lease, checks current suppression and nonce, and uses a stable Resend
idempotency key. It stops after 23 hours or 30 attempts, within the provider's
24-hour idempotency window. Transient failures retry; permanent rejection stops.
Terminal jobs remove recipient, body and links, and job TTL is seven days. No
provider body, email address or token is logged. Provider acceptance does not
prove inbox delivery; an already in-flight email cannot be recalled on unsubscribe.
Monitoring terminal failure counts and inbox deliverability remains operational work.

Signing and email-provider credentials are separate Secret Manager secrets:
`UPDATES_LINK_KEY` and `UPDATES_RESEND_API_KEY`. Never put them in NEXT_PUBLIC
configuration. Sender identity must be approved and verified with the provider.
The existing quota secret and App Check requirements remain in force for signup.
The management endpoint uses signed capabilities instead of App Check, avoiding
third-party verification on ownership links. Bounded instances and capability
checks do not eliminate public invocation costs or constitute a billing cap.

## Deployment

Production signup intake is configured and working. The email lifecycle is
implemented locally but is not active. No new functions have been deployed;
production still collects requests without sending confirmation emails.

The user approved secret provisioning. The independent signing secret was created
and the existing provider key was copied into `UPDATES_RESEND_API_KEY`. A send
attempt from `amshq.in` then returned HTTP 403: "This API key is not authorized to
send emails from amshq.in". No email was sent. The newly copied provider secret
version 1 was disabled and temporary credential files were removed. Management-only
deployment also stopped at CLI preflight: Firebase validates all declared secrets,
including the disabled latest provider version, even for that targeted deploy.

The remaining requirement is a new Resend key with **Sending access scoped to
amshq.in**, added as a new enabled `UPDATES_RESEND_API_KEY` secret version. The
Titan MX/SPF records and Resend DKIM/paired CNAME records are already present;
no DNS changes are needed for this blocker. Set
`UPDATES_FROM_EMAIL="AMS <team@amshq.in>"` in the ignored
`functions/.env.PROJECT` deployment file even though the code supplies the same
default, so noninteractive Firebase deployment can resolve the parameter.

After the correctly scoped provider key is provisioned, deploy Firestore rules/indexes and the mail
worker plus management function first, then deploy the signup function. This
installs the outbox consumer before any new mail jobs are created. Publish the
matching static website only after backend activation. Verify delivery and
the complete lifecycle with an operator-controlled address. Do not deploy frontend
confirmation promises ahead of the working sender. Keep `/updates/manage` out of
the sitemap, and use the Firebase-project-derived management endpoint. Preview
domains are not allowed by default; local browser tests must mock the management
endpoint or use an explicitly configured test environment, never weaken production
origin or App Check checks. No runtime request can disable signup verification.

## Historical intake evidence

- 20 backend unit tests passed: validation, attestation order, replay/app-ID
  rejection, immutable suppression, duplicate preservation, quota boundaries,
  bounded operations, retries, and clock rollover.
- Two real Firebase emulator tests passed, including concurrent fresh signup
  creation and quota enforcement.
- Live verification passed: missing/invalid token denial, accepted limited-use
  attestation, rejected replay, committed signup, preserved duplicate preferences,
  and denied public reads. Synthetic signup removed and temporary debug credential
  revoked afterward. This validates the backend gate, not human-score accuracy.

References: [App Check custom backend verification](https://firebase.google.com/docs/app-check/custom-resource-backend),
[limited-use web tokens](https://firebase.google.com/docs/app-check/web/custom-resource),
[Firestore best practices](https://firebase.google.com/docs/firestore/best-practices).

Frontend verification: responsive browser checks passed at 320/375/768/1024/1440px
with controlled reCAPTCHA/App Check responses, including fresh limited-use token
requests, consent validation, 403/429/503 recovery, success, and no-JavaScript
contact fallback. Live provider score acceptance by representative human visitors
remains a post-deployment check. Lint, TypeScript, production build, and SEO checks
passed; the page remains static.

Final local Lighthouse spot-check: performance 96, accessibility 100, CLS 0,
LCP 2.7s. No reCAPTCHA or App Check network requests occurred before interaction.
The repository's 2.0s LCP target remains unmet; this lab check is not a field INP
or complete transfer-budget certification.

## Lifecycle regression coverage

The updates backend runs `npm ci` and `npm test` in a separate Node 22 Site quality
CI job. Tests exercise expiry/tampering, confirm replay and concurrent requests,
read-only inspection, immutable duplicate preferences, suppression, email cooldown,
outbox creation, transient/permanent delivery failures, and provider idempotency.
Website lint/typecheck and responsive mocked-browser checks supplement these
backend tests. Mocked success is not evidence of production sender provisioning
or email delivery; the approved deployment needs an end-to-end delivery check.

Local lifecycle verification on 9 December 2026 passed: 40 backend unit tests,
two real Firestore emulator integration tests, browser confirmation/preferences/
unsubscribe and error recovery, and responsive checks at 320/375/768/1024/1440px.
The browser used mocked HTTP responses; the emulator used a mocked sender.
Website lint, typecheck, build, 85 regression tests and SEO checks also passed.
No live confirmation email was sent by this verification.
