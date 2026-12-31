// index.html inline scripts: the EN / 繁中 toggle and the analytics client, run in a vm with a
// small fake DOM. Nothing touches the network.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const page = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const langSrc = scripts.find((s) => s.includes('const I18N='));
const daSrc = scripts.find((s) => s.includes('window.DA ='));
assert.ok(langSrc && daSrc, 'both inline scripts are present');

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, '\u00a0').replace(/&amp;/g, '&');

// ---------------------------------------------------------------- language toggle

function el(attrs, textContent = '') {
  const on = {};
  return { attrs, textContent, getAttribute: (k) => attrs[k] ?? null, setAttribute: (k, v) => { attrs[k] = v; }, addEventListener: (t, f) => { on[t] = f; }, click: () => on.click() };
}

function loadLang() {
  const texts = [...page.matchAll(/<(\w+)\b[^>]*\bdata-i18n="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => el({ 'data-i18n': m[2] }, decode(m[3])));
  const buttons = [...page.matchAll(/<button\b[^>]*\bdata-lang="([^"]+)"/g)].map((m) => el({ 'data-lang': m[1] }));
  const original = texts.map((t) => t.textContent);
  const document = { documentElement: { lang: 'en' }, querySelectorAll: (q) => ({ '[data-i18n]': texts, '[data-lang]': buttons })[q] ?? [] };
  const window = { document, URL, URLSearchParams, location: new URL('https://openbook.dawnstudio.app/'), history: { replaceState() {} } };
  const I18N = vm.runInNewContext(`${fs.readFileSync(new URL('../lang.js', import.meta.url), 'utf8')}\n;var OpenBookLang = window.OpenBookLang;${langSrc}\n;I18N`, { window, document, URL, URLSearchParams });
  return { texts, buttons, original, document, I18N, press: (l) => buttons.find((b) => b.attrs['data-lang'] === l).click() };
}

test('every data-i18n key has non-empty EN and 繁中 copy', () => {
  const { texts, I18N } = loadLang();
  assert.ok(texts.length > 10);
  assert.equal(texts.length, page.match(/\sdata-i18n="/g).length, 'the fake DOM holds every marked element');
  const used = new Set(texts.map((t) => t.attrs['data-i18n']));
  for (const k of used) for (const l of ['en', 'zh']) assert.ok(I18N[k]?.[l]?.trim(), `${k}.${l}`);
});

test('the static HTML copy equals the EN table (no-JS readers see the same text)', () => {
  const { texts, original, I18N } = loadLang();
  texts.forEach((t, i) => assert.equal(original[i], I18N[t.attrs['data-i18n']].en, t.attrs['data-i18n']));
});

test('繁中 and EN buttons swap copy, html lang and aria-pressed', () => {
  const d = loadLang();
  const pressed = () => Object.fromEntries(d.buttons.map((b) => [b.attrs['data-lang'], b.attrs['aria-pressed']]));
  assert.deepEqual(pressed(), { en: 'true', zh: 'false' });
  for (const [l, html] of [['zh', 'zh-Hant'], ['en', 'en']]) {
    d.press(l);
    assert.equal(d.document.documentElement.lang, html);
    assert.deepEqual(pressed(), { en: String(l === 'en'), zh: String(l === 'zh') });
    for (const t of d.texts) assert.equal(t.textContent, d.I18N[t.attrs['data-i18n']][l]);
  }
});

// ---------------------------------------------------------------- analytics

function loadDA({ store = {}, dnt, beacon = true, storageThrows = false } = {}) {
  const sent = []; const fetched = []; const winOn = {}; const docOn = {};
  const guard = (f) => (...a) => { if (storageThrows) throw new Error('blocked'); return f(...a); };
  const timers = new Set();
  const document = { documentElement: { lang: 'en' }, visibilityState: 'visible', addEventListener: (t, f) => { (docOn[t] ??= []).push(f); } };
  const window = {
    innerWidth: 320, crypto: globalThis.crypto, addEventListener: (t, f) => { winOn[t] = f; },
    localStorage: { getItem: guard((k) => store[k] ?? null), setItem: guard((k, v) => { store[k] = v; }), removeItem: guard((k) => { delete store[k]; }) },
  };
  const ctx = {
    window, document, crypto: globalThis.crypto, URL, location: new URL('https://openbook.dawnstudio.app/'),
    navigator: { doNotTrack: dnt, sendBeacon: (url, blob) => { if (beacon) sent.push({ url, body: blob.body }); return beacon; } },
    Blob: class { constructor(parts) { this.body = parts.join(''); } },
    fetch: async (url, o) => { fetched.push({ url, body: o.body }); },
    setInterval: (f) => { timers.add(f); return f; }, clearInterval: (f) => timers.delete(f),
  };
  Object.defineProperty(ctx, 'DA', { get: () => window.DA });
  vm.runInNewContext(daSrc, ctx);
  const events = (list = sent) => list.flatMap((s) => JSON.parse(s.body).batch);
  const click = (target) => docOn.click.forEach((f) => f({ target }));
  return { DA: window.DA, sent, fetched, store, timers, events, click, document, hide: () => winOn.pagehide(), emit: (t) => docOn[t].forEach((f) => f()) };
}
const link = (href, cta) => { const a = { href, parentNode: null, getAttribute: (k) => (k === 'data-cta' ? cta ?? null : null) }; a.closest = () => a; return a; };

test('first visit sends session_start and pageview for this product', () => {
  const p = loadDA();
  p.DA.flush();
  const ev = p.events();
  assert.deepEqual(ev.map((e) => e.event), ['session_start', 'pageview']);
  assert.equal(p.sent[0].url, 'https://us.i.posthog.com/batch/');
  for (const e of ev) {
    assert.equal(e.distinct_id, p.store['dawn-anon-id']);
    assert.equal(e.properties.game, 'openbook');
    assert.equal(e.properties.product_type, 'site');
    assert.equal(e.properties.platform, 'mobile');
    assert.equal(e.properties.is_returning, false);
  }
  assert.equal(ev[1].properties.page, '/');
});

// KNOWN BUG, so marked todo (reported, does not fail the run): endSession() sets state.enabled = false
// and then calls flush(), which returns early when disabled. Drop the todo once index.html is fixed.
test('leaving the page sends the queued events and session_end', { todo: 'endSession() disables before it flushes' }, () => {
  const p = loadDA();
  p.click(link('https://dawnstudio.app/'));
  p.hide();
  const ev = p.events();
  assert.deepEqual(ev.map((e) => e.event), ['session_start', 'pageview', 'outbound', 'session_end']);
  assert.equal(ev[3].properties.duration_bucket, '<60');
});

test('a returning visitor keeps the id and reports the days since the last visit', () => {
  const p = loadDA({ store: { 'dawn-anon-id': 'abc', 'dawn-last-visit': String(Date.now() - 3 * 86400000 - 1000) } });
  p.DA.flush();
  const e = p.events().find((x) => x.event === 'return_visit');
  assert.equal(e.properties.days_since_last, 3);
  assert.equal(e.distinct_id, 'abc');
  assert.equal(e.properties.is_returning, true);
});

test('Do Not Track and a stored opt-out send nothing and store no id', () => {
  for (const o of [{ dnt: '1' }, { store: { 'dawn-analytics-off': '1' } }]) {
    const p = loadDA(o);
    p.click(link('https://dawnstudio.app/'));
    p.DA.flush();
    assert.equal(p.sent.length + p.fetched.length, 0);
    assert.equal(p.store['dawn-anon-id'], undefined);
  }
});

test('opting out mid-session deletes the id, stops the timer and sends nothing more', () => {
  const p = loadDA();
  assert.equal(p.timers.size, 1);
  p.DA.setOptOut(true);
  assert.equal(p.events().at(-1).event, 'analytics_optout');
  assert.equal(p.store['dawn-analytics-off'], '1');
  assert.equal(p.store['dawn-anon-id'], undefined);
  assert.equal(p.timers.size, 0);
  const n = p.sent.length;
  p.DA.track('later'); p.DA.flush(); p.hide();
  assert.equal(p.sent.length, n);
  p.DA.setOptOut(false);
  assert.equal(p.store['dawn-analytics-off'], undefined);
});

test('clicks: outbound host and data-cta are tracked, same-site links are not', () => {
  const p = loadDA();
  p.click(link('https://dawnstudio.app/apps'));
  p.click(link('https://openbook.dawnstudio.app/#top', 'hero'));
  p.DA.flush();
  const ev = p.events().slice(2);
  assert.deepEqual(ev.map((e) => [e.event, e.properties.dest ?? e.properties.cta_id]), [['outbound', 'dawnstudio.app'], ['cta_click', 'hero']]);
});

test('the queue is sent at 10 events and when the tab is hidden', () => {
  const p = loadDA(); // two events are queued by the page itself
  for (let i = 0; i < 7; i++) p.DA.track('x');
  assert.equal(p.sent.length, 0);
  p.DA.track('x');
  assert.equal(p.events().length, 10);
  p.DA.track('y');
  p.document.visibilityState = 'hidden';
  p.emit('visibilitychange');
  assert.equal(p.events().length, 11);
});

test('falls back to fetch when sendBeacon refuses', () => {
  const p = loadDA({ beacon: false });
  p.DA.flush();
  assert.deepEqual(p.events(p.fetched).map((e) => e.event), ['session_start', 'pageview']);
});

test('blocked localStorage does not break the page', () => {
  const p = loadDA({ storageThrows: true });
  p.DA.flush();
  assert.equal(p.events()[0].event, 'session_start');
});
