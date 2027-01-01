// The links from /the-secret to OpenMetaphysics: the reader of lessons.json, and what the page does with it.
// HALLS_LIVE=1 also reads the real file (daily, .github/workflows/halls-contract.yml).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const page = read('the-secret.html');
const window = { fetch, AbortSignal, location: { href: 'https://openbook.dawnstudio.app/the-secret' }, OpenBookLang: { carry: (u, l) => `${u}?${l}` } };
vm.runInNewContext(read('halls.js'), { window });
const halls = window.OpenBookHalls;
const { SOURCE } = halls;
const items = [...page.matchAll(/<li data-lesson="([^"]+)">([\s\S]*?)<\/li>/g)].map(([, id, body]) => ({ id, body, href: /class="go" href="([^"]+)"/.exec(body)[1], card: /href="#([^"]+)"/.exec(body)[1] }));
const ids = items.map((i) => i.id);

// Made up on purpose: no title or question of OpenMetaphysics is copied into this repo.
const both = (s) => ({ en: s, zh: `${s} 中` });
const lesson = (id) => ({ id, url: `${SOURCE.home}hall#${id}`, title: both(`T ${id}`), question: both(`Q ${id}`) });
const file = (...l) => ({ format: SOURCE.format, lessons: l.map(lesson) });
const res = (body, status = 200) => async () => new Response(body, { status });

test('reader: takes the lessons asked for, and ignores the rest and fields it does not know', () => {
  const f = file('a', 'b', 'c'); f.extra = 1; f.lessons[0].extra = 1;
  assert.deepEqual(Object.keys(halls.read(f, ['c', 'a', 'gone'])).sort(), ['a', 'c']);
});

test('reader: a lesson it cannot show is left out, the others stay; another format gives nothing', () => {
  const breaks = [(l) => { l.url = 'https://example.com/'; }, (l) => { delete l.url; }, (l) => { delete l.title.zh; }, (l) => { l.question.en = ' '; }, (l) => { delete l.question; }];
  for (const change of breaks) {
    const f = file('a', 'b'); change(f.lessons[0]);
    assert.deepEqual(Object.keys(halls.read(f, ['a', 'b'])), ['b'], String(change));
  }
  for (const f of [null, [], 'x', { format: SOURCE.format }, { ...file('a'), format: 'openmetaphysics.lessons/v2' }, { format: SOURCE.format, lessons: [null] }]) assert.deepEqual(Object.keys(halls.read(f, ['a'])), []);
});

test('loading: down, refused and not JSON all end in no lessons, never in an error', async () => {
  assert.deepEqual(Object.keys(await halls.load(['a'], res(JSON.stringify(file('a'))))), ['a']);
  for (const get of [res('', 503), res('<html>'), async () => { throw new TypeError('offline'); }]) assert.deepEqual(Object.keys(await halls.load(['a'], get)), []);
});

test('page: a found lesson is shown in both languages, one not found keeps its plain link, and no skeleton stays', async () => {
  const el = (tag) => ({ tag, kids: [], appendChild(k) { this.kids.push(k); }, classList: { on: new Set(), add(c) { this.on.add(c); }, remove(c) { this.on.delete(c); } } });
  const li = (id) => { const live = el('div'), go = { href: 'plain' }; return { live, go, getAttribute: () => id, querySelector: (q) => (q === '.live' ? live : go) }; };
  const a = li('a'), gone = li('gone');
  const doc = { documentElement: { lang: 'zh-Hant' }, querySelectorAll: () => [a, gone], createElement: el };
  window.fetch = res(JSON.stringify(file('a')));
  const done = halls.start(doc);
  assert.ok(a.live.classList.on.has('wait'));
  await done;
  window.fetch = fetch;
  assert.deepEqual(a.live.kids.map((k) => [k.tag, k.lang, k.textContent]), [['h3', 'en', 'T a'], ['h3', 'zh-Hant', 'T a 中'], ['p', 'en', 'Q a'], ['p', 'zh-Hant', 'Q a 中']]);
  assert.equal(a.go.href, `${SOURCE.home}hall#a?zh`);
  assert.equal(gone.go.href, 'plain');
  assert.deepEqual(gone.live.kids, []);
  assert.equal(a.live.classList.on.size + gone.live.classList.on.size, 0);
});

test('page: three lessons, each tied to a claim on the page, with a plain link that works without the file', () => {
  assert.equal(items.length, 3);
  for (const i of items) {
    assert.ok(page.includes(`<article class="claim" id="${i.card}">`), i.card);
    assert.ok(i.href.startsWith(SOURCE.home), i.href);
    assert.match(i.body, /<div class="live"><\/div>/);
  }
  assert.match(page, /<script src="\/halls\.js"><\/script>/);
  assert.match(page, /OpenBookHalls\.start\(document\)/);
  assert.ok(JSON.parse(read('_routes.json')).exclude.includes('/halls.js'));
});

test('live: OpenMetaphysics serves the three lessons, at the page’s links, to this origin', { skip: !process.env.HALLS_LIVE }, async () => {
  const found = await halls.load(ids);
  for (const i of items) {
    assert.ok(found[i.id], `${i.id} is missing or unreadable`);
    assert.equal(found[i.id].url, i.href);
    for (const words of [found[i.id].title, found[i.id].question]) for (const w of [words.en, words.zh]) assert.ok(!page.includes(w), `copied into the page: ${w}`);
  }
  const cors = (await fetch(SOURCE.url, { headers: { origin: 'https://openbook.dawnstudio.app' } })).headers.get('access-control-allow-origin');
  assert.ok(['*', 'https://openbook.dawnstudio.app'].includes(cors), `a browser would refuse it: ${cors}`);
});
