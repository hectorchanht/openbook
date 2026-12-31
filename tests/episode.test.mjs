// The episode page and the two scripts behind it: language carrier, steps -> boss -> ladder, and the
// promises the page makes (two voices kept apart, every claim sourced, same words in EN and 繁中).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const page = read('the-secret.html');
const home = read('index.html');
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const plain = (x) => JSON.parse(JSON.stringify(x)); // values made inside the vm have another realm's prototypes

// ---------------------------------------------------------------- lang.js

function loadLang({ url = 'https://openbook.dawnstudio.app/the-secret', store = {}, blocked = false, hrefs = [] } = {}) {
  const node = (attrs) => ({ attrs, on: {}, getAttribute: (k) => attrs[k] ?? null, setAttribute: (k, v) => { attrs[k] = v; }, addEventListener(t, f) { this.on[t] = f; } });
  const buttons = ['en', 'zh'].map((l) => node({ 'data-lang': l }));
  const links = hrefs.map((href) => node({ href }));
  const document = { documentElement: { lang: '' }, querySelectorAll: (q) => (q === 'a[href]' ? links : buttons) };
  const window = {
    document, location: { href: url, search: new URL(url).search },
    history: { replaceState: (_, __, u) => { window.location.href = u; } },
    localStorage: { getItem: (k) => { if (blocked) throw new Error('blocked'); return store[k] ?? null; }, setItem: (k, v) => { if (blocked) throw new Error('blocked'); store[k] = v; } },
  };
  vm.runInNewContext(read('lang.js'), { window, URL, URLSearchParams });
  return { api: window.OpenBookLang, document, store, window, links, press: (l) => buttons.find((b) => b.attrs['data-lang'] === l).on.click() };
}

test('language: ?lang= wins, then the stored choice, then EN; unknown values are ignored and not stored', () => {
  const lang = (o) => { const p = loadLang(o); return [p.document.documentElement.lang, p.store['dawn-lang']]; };
  const at = 'https://openbook.dawnstudio.app/';
  assert.deepEqual(lang({ url: `${at}?lang=zh`, store: { 'dawn-lang': 'en' } }), ['zh-Hant', 'zh']);
  assert.deepEqual(lang({ url: at, store: { 'dawn-lang': 'zh' } }), ['zh-Hant', 'zh']);
  assert.deepEqual(lang({ url: `${at}?lang=toString` }), ['en', undefined]);
  assert.deepEqual(lang({ url: at, blocked: true }), ['en', undefined]);
});

test('language: a toggle is stored, shown in the address and carried on Dawn links only', () => {
  const p = loadLang({ url: 'https://openbook.dawnstudio.app/the-secret?x=1#play', hrefs: ['/', 'https://dawnstudio.app/apps', '#attract', 'https://doi.org/10.1/x', 'https://evildawnstudio.app/'] });
  let applied;
  p.api.start((l) => { applied = l; });
  p.press('zh');
  assert.equal(applied, 'zh');
  assert.equal(p.store['dawn-lang'], 'zh');
  assert.equal(p.window.location.href, 'https://openbook.dawnstudio.app/the-secret?x=1&lang=zh#play');
  assert.deepEqual(p.links.map((l) => l.attrs.href), ['https://openbook.dawnstudio.app/?lang=zh', 'https://dawnstudio.app/apps?lang=zh', '#attract', 'https://doi.org/10.1/x', 'https://evildawnstudio.app/']);
});

// ---------------------------------------------------------------- episode.js

const win = {};
vm.runInNewContext(read('episode.js'), { window: win });
const ep = win.OpenBookEpisode;
const DAY = 86400000;

test('the ladder falls due on days 1, 3, 7 and 21, and a kept rung stays kept', () => {
  const t0 = Date.UTC(2027, 0, 1, 9);
  const states = (now, kept = []) => plain(ep.ladder(t0, kept, now)).map((r) => r.state);
  assert.deepEqual(plain(ep.DAYS), [1, 3, 7, 21]);
  assert.deepEqual(states(t0 + DAY - 1), ['waiting', 'waiting', 'waiting', 'waiting']);
  assert.deepEqual(states(t0 + DAY), ['due', 'waiting', 'waiting', 'waiting']);
  assert.deepEqual(states(t0 + 7 * DAY, [1]), ['kept', 'due', 'due', 'waiting']);
});

test('stored answers that cannot be read start clean', () => {
  const clean = { right: [], promise: '', finishedAt: 0, kept: [] };
  for (const raw of [null, 'x', '7', 'null', '{"right":5,"kept":[2],"finishedAt":"now","promise":{}}', '{"finishedAt":1e99}']) assert.deepEqual(plain(ep.parse(raw)), clean, String(raw));
  const good = { right: ['voice'], promise: 'walk at 7', finishedAt: 5, kept: [1, 21] };
  assert.deepEqual(plain(ep.parse(JSON.stringify(good))), good);
});

test('the boss opens only when every step is right', () => {
  assert.equal(ep.bossOpen(['a', 'b'], ['a']), false);
  assert.equal(ep.bossOpen(['a', 'b'], ['b', 'a']), true);
  assert.equal(ep.bossOpen([], []), false);
});

// ---------------------------------------------------------------- the page

test('every visible EN line has its 繁中 twin right behind it', () => {
  const body = page.slice(page.indexOf('<main'), page.indexOf('</main>'));
  const en = body.match(/<(p|span)\b[^>]* lang="en">/g).length;
  const pairs = [...body.matchAll(/<(p|span)\b[^>]* lang="en">([\s\S]*?)<\/\1><\1\b[^>]* lang="zh-Hant">([\s\S]*?)<\/\1>/g)];
  assert.ok(en > 60);
  assert.equal(pairs.length, en);
  for (const [, , e, z] of pairs) { assert.ok(text(e) && text(z), e); assert.match(z, /[\u4e00-\u9fff]/); }
});

test('two voices: each claim has the book, the evidence and a verdict; each evidence text has a source or says it is our note', () => {
  const claims = [...page.matchAll(/<article class="claim"[\s\S]*?<\/article>/g)].map((m) => m[0]);
  assert.equal(claims.length, 6);
  for (const c of claims) {
    const [says, shows] = c.split('<div class="shows">');
    assert.match(says, /The book says/);
    assert.match(shows, /data-v="(none|part|ok|split)"/);
    assert.ok(!/class="ref"/.test(says), 'no source inside the book’s voice');
    assert.ok(/class="ref"/.test(shows) || /Our note:/.test(shows), text(shows));
  }
  for (const [, id] of page.matchAll(/href="#([^"]+)"/g)) assert.ok(page.includes(` id="${id}"`), `#${id}`);
  for (const [, id] of page.matchAll(/<li id="(s-[a-z]+)"/g)) assert.ok(page.includes(`href="#${id}"`), `${id} is cited`);
});

test('play: three steps then three boss questions, each with 3 options, one right answer, a hint and both replies', () => {
  const qs = page.split(/(?=<div class="step")/).slice(1);
  assert.deepEqual(qs.map((q) => /data-kind="(\w+)"/.exec(q)[1]), ['step', 'step', 'step', 'boss', 'boss', 'boss']);
  const spots = qs.map((q) => {
    const inputs = q.match(/<input type="radio"[^>]*>/g);
    assert.equal(inputs.length, 3);
    assert.equal(inputs.filter((i) => i.includes('data-ok')).length, 1);
    for (const need of ['<details>', 'data-say="good"', 'data-say="bad"']) assert.ok(q.includes(need), need);
    return inputs.findIndex((i) => i.includes('data-ok'));
  });
  assert.equal(new Set(spots).size, 3, 'the right answer moves around');
  assert.deepEqual([...page.matchAll(/data-day="(\d+)"/g)].map((m) => Number(m[1])), plain(ep.DAYS));
});

test('the page can be found and shared: title, description, canonical, card image, structured data, sitemap, link from home', () => {
  const url = 'https://openbook.dawnstudio.app/the-secret';
  const meta = (k) => new RegExp(`<meta (?:property|name)="${k}" content="([^"]+)"`).exec(page)?.[1];
  assert.ok(page.includes(`<link rel="canonical" href="${url}">`));
  assert.equal(meta('og:url'), url);
  assert.ok(meta('description').length <= 170, `${meta('description').length}`);
  const png = fs.readFileSync(new URL(`../${new URL(meta('og:image')).pathname.slice(1)}`, import.meta.url));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  const graph = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(page)[1])['@graph'];
  assert.equal(graph[0].url, url);
  for (const c of graph[0].citation) assert.ok(page.includes(`<a href="${c}">`), c);
  assert.ok(read('sitemap.xml').includes(`<loc>${url}</loc>`));
  assert.match(home, /<a href="\/the-secret"/);
  for (const p of ['/the-secret', '/episode.js', '/lang.js', '/og-the-secret.png']) assert.ok(JSON.parse(read('_routes.json')).exclude.includes(p), p);
});

test('both pages carry the same theme block, and the home page no longer says nothing is distilled', () => {
  const theme = (h) => /<script data-dawn-theme=[\s\S]*?<\/script>/.exec(h)[0];
  assert.equal(theme(page), theme(home));
  assert.doesNotMatch(home, /No book has been distilled|founding brief in preparation/i);
});
