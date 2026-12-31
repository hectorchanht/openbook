// Default-deny publishing (functions/_middleware.js): repo-only files must never be served.
// Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// Wrangler bundles bare JSON imports; Node needs an import attribute. Only those two lines are changed.
let count = 0;
const src = read('functions/_middleware.js').replace(/^import (\w+) from '\.\.\/([\w.-]+\.json)';$/gm, (_, name, file) => {
  count += 1;
  return `const ${name} = ${read(file)};`;
});
assert.equal(count, 2, 'expected exactly two JSON imports in the middleware');
const { isPublic, onRequest } = await import(`data:text/javascript,${encodeURIComponent(src)}`);
const routes = JSON.parse(read('_routes.json'));

const ORIGIN = 'https://openbook.dawnstudio.app';
async function run(path, method = 'GET') {
  const calls = { next: 0, assets: [] };
  const res = await onRequest({
    request: new Request(ORIGIN + path, { method }),
    env: { ASSETS: { fetch: async (u) => { calls.assets.push(String(u)); return new Response('NOT FOUND PAGE'); } } },
    next: async () => { calls.next += 1; return new Response('served'); },
  });
  return { res, calls };
}

test('every allowlisted path is public and is passed through', async () => {
  for (const p of routes.exclude) {
    assert.equal(isPublic(p), true, p);
    const { res, calls } = await run(p);
    assert.equal(calls.next, 1, p);
    assert.equal(await res.text(), 'served', p);
  }
});

test('spellings that Pages redirects to a public page are public', () => {
  for (const p of ['/index', '/index.html', '/404.html', '/404/']) assert.equal(isPublic(p), true, p);
});

test('repo-only and unknown paths answer 404 and never reach the file', async () => {
  const paths = ['/README.md', '/README.en.md', '/_routes.json', '/dawn-publish.json', '/scripts/dawn-chrome.mjs',
    '/functions/_middleware.js', '/.smoke/check-site.py', '/.github/workflows/smoke.yml', '/tests/middleware.test.mjs',
    '/nope', '/scripts/', '/scripts/index.html', '/README%2Emd', '/x/../README.md', '/README.md?a=/og.png'];
  for (const p of paths) {
    const { res, calls } = await run(p);
    assert.equal(res.status, 404, p);
    assert.equal(calls.next, 0, p);
    assert.deepEqual(calls.assets, [`${ORIGIN}/404`], p);
    assert.equal(await res.text(), 'NOT FOUND PAGE', p);
  }
});

test('allowlist entries match exactly, not as prefixes', () => {
  for (const p of ['/og.png.bak', '/og', '/dawn-chrome', '/404x', '/robots.txt.old']) assert.equal(isPublic(p), false, p);
});

test('the 404 response is uncached HTML with its security headers', async () => {
  const { res } = await run('/README.md');
  assert.match(res.headers.get('content-type'), /^text\/html/);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
});

test('HEAD on a denied path is a 404 with no body', async () => {
  const { res } = await run('/README.md', 'HEAD');
  assert.equal(res.status, 404);
  assert.equal(res.body, null);
});

test('every allowlisted path has a file behind it', () => {
  for (const p of routes.exclude) {
    const file = p === '/' ? 'index.html' : /\.\w+$/.test(p) ? p.slice(1) : `${p.slice(1)}.html`;
    assert.ok(fs.existsSync(new URL(`../${file}`, import.meta.url)), `${p} -> ${file}`);
  }
});
