import assert from 'node:assert/strict';

// Read-only production smoke check. User-agent probes do not simulate verified bot IPs.
const base = 'https://www.amshq.in';
async function get(path, userAgent = 'AMS-SEO-Check/1.0') {
  const response = await fetch(`${base}${path}`, {
    headers: { 'user-agent': userAgent }, signal: AbortSignal.timeout(20000),
  });
  assert.equal(response.status, 200, `${path}: HTTP status`);
  assert(!/noindex/i.test(response.headers.get('x-robots-tag') || ''), `${path}: header indexability`);
  return response.text();
}
const sitemap = await get('/sitemap.xml');
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
assert(urls.length > 0);
assert.equal(new Set(urls).size, urls.length, 'Unique sitemap URLs');
for (const url of urls) {
  assert.equal(new URL(url).origin, base);
  const html = await get(new URL(url).pathname);
  const canonicalTag = [...html.matchAll(/<link\b[^>]*>/g)]
    .map(([tag]) => Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value])))
    .find(tag => tag.rel === 'canonical');
  assert(canonicalTag?.href, `${url}: canonical exists`);
  assert.equal(new URL(canonicalTag.href).href, new URL(url).href, `${url}: self canonical`);
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${url}: H1`);
  assert(!/<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(html), `${url}: meta indexability`);
}
for (const path of ['/seo-check-missing-page', '/blog/seo-check-missing-post']) {
  const response = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 404, `${path}: real 404`);
}
for (const userAgent of ['Googlebot', 'bingbot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot']) {
  const html = await get('/team/tilak-jain', userAgent);
  assert(html.includes('Selected engineering work'), `${userAgent}: readable profile content`);
}
const robots = await get('/robots.txt');
assert(robots.includes(`Sitemap: ${base}/sitemap.xml`));
const summary = await get('/llms.txt');
assert(summary.includes(`${base}/team/tilak-jain`));
assert(!summary.includes('Round 2 is scheduled for 6 December'));
console.log(`Live SEO checks passed: ${urls.length} sitemap pages, canonical URLs, indexability, 404s, crawler user-agent probes, and discovery files.`);
