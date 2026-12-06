// Run after deployment, with only URLs that were added, updated, or deleted.
// IndexNow receipt is not proof of crawling, indexing, ranking, or AI citation.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const origin = 'https://www.amshq.in';
const key = readFileSync(new URL('../public/indexnow-key.txt', import.meta.url), 'utf8').trim();
assert(/^[a-f0-9]{32}$/.test(key), 'Invalid IndexNow key');
const paths = process.argv.slice(2);
assert(paths.length > 0 && paths.length <= 10000, 'Pass changed URL paths, e.g. /team/tilak-jain');
const urls = [...new Set(paths.map(path => {
  assert(path.startsWith('/') && !path.startsWith('//'), 'Use site-relative paths');
  const url = new URL(path, origin);
  assert(url.origin === origin && !url.hash && !url.search, 'Use canonical URLs without query or fragment');
  return url.href;
}))];
const keyLocation = `${origin}/indexnow-key.txt`;
const verification = await fetch(keyLocation, { signal: AbortSignal.timeout(20000), redirect: 'error' });
assert(verification.ok && (await verification.text()).trim() === key, 'Deploy the matching key file before submitting');
const response = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(origin).host, key, keyLocation, urlList: urls }),
  signal: AbortSignal.timeout(30000),
  redirect: 'error',
});
const body = await response.text();
assert([200, 202].includes(response.status), `IndexNow HTTP ${response.status}: ${body.slice(0,500)}`);
console.log(JSON.stringify({ submittedAt: new Date().toISOString(), status: response.status,
  result: response.status === 202 ? 'Received; key validation pending' : 'URL notification received',
  urls, note: 'Receipt does not confirm indexing or rankings.' }, null, 2));
