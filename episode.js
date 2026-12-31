// What an OpenBook episode page does: steps with one question each, a boss that opens after them, one small
// promise, and the +1/+3/+7/+21 day ladder. Content lives in the page; this file holds no book text.
// Everything the reader does stays in this browser under the page's own key (<body data-episode="...">).
(function (root) {
  'use strict';
  var DAY = 86400000, DAYS = [1, 3, 7, 21];

  function empty() { return { right: [], promise: '', finishedAt: 0, kept: [] }; }

  // Stored text -> state. Anything unreadable starts clean instead of breaking the page.
  function parse(raw) {
    var s = empty(), o;
    try { o = JSON.parse(raw); } catch (e) { return s; }
    if (!o || typeof o !== 'object') return s;
    if (Array.isArray(o.right)) s.right = o.right.filter(function (x) { return typeof x === 'string'; });
    if (typeof o.promise === 'string') s.promise = o.promise.slice(0, 200);
    if (typeof o.finishedAt === 'number' && o.finishedAt > 0 && o.finishedAt < 8e15) s.finishedAt = o.finishedAt;
    if (Array.isArray(o.kept)) s.kept = o.kept.filter(function (d) { return DAYS.indexOf(d) >= 0; });
    return s;
  }

  // The ladder for one reader: each rung is 'kept', 'due' or 'waiting', with its date.
  function ladder(finishedAt, kept, now) {
    return DAYS.map(function (d) {
      var at = finishedAt + d * DAY;
      return { day: d, at: at, state: kept.indexOf(d) >= 0 ? 'kept' : now >= at ? 'due' : 'waiting' };
    });
  }

  function bossOpen(steps, right) { return steps.length > 0 && steps.every(function (id) { return right.indexOf(id) >= 0; }); }

  function start(doc) {
    var key = 'openbook-' + doc.body.getAttribute('data-episode') + '-v1', s = empty();
    try { s = parse(root.localStorage.getItem(key)); } catch (e) { /* blocked storage: the page works, nothing is kept */ }
    function save() { try { root.localStorage.setItem(key, JSON.stringify(s)); } catch (e) { /* same */ } }
    function all(q, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(q)); }
    function track(name, props) { if (root.DA) root.DA.track(name, props); }

    var qs = all('[data-q]'), boss = doc.getElementById('boss'), end = doc.getElementById('keep-body');
    var ids = function (kind) { return qs.filter(function (q) { return q.getAttribute('data-kind') === kind; }).map(function (q) { return q.getAttribute('data-q'); }); };
    var steps = ids('step'), everything = steps.concat(ids('boss'));

    function say(q, which) { all('[data-say]', q).forEach(function (p) { p.hidden = p.getAttribute('data-say') !== which; }); }
    function solved(q) {
      all('input', q).forEach(function (i) { i.disabled = true; if (i.hasAttribute('data-ok')) i.checked = true; });
      say(q, 'good');
    }

    function render() {
      var open = bossOpen(steps, s.right);
      boss.disabled = !open;
      doc.getElementById('boss-locked').hidden = open;
      var won = bossOpen(everything, s.right);
      doc.getElementById('keep-locked').hidden = won;
      end.hidden = !won;
      if (!won) return;
      ladder(s.finishedAt, s.kept, Date.now()).forEach(function (r) {
        var li = doc.querySelector('[data-day="' + r.day + '"]');
        li.setAttribute('data-state', r.state);
        all('time', li).forEach(function (t) {
          t.setAttribute('datetime', new Date(r.at).toISOString());
          t.textContent = new Intl.DateTimeFormat(t.getAttribute('data-locale'), { day: 'numeric', month: 'long' }).format(r.at);
        });
        li.querySelector('button').disabled = r.state !== 'due';
      });
    }

    qs.forEach(function (q) {
      var id = q.getAttribute('data-q');
      if (s.right.indexOf(id) >= 0) solved(q);
      q.addEventListener('change', function (ev) {
        if (!ev.target.hasAttribute('data-ok')) { say(q, 'bad'); return; }
        if (s.right.indexOf(id) < 0) s.right.push(id);
        if (!s.finishedAt && bossOpen(everything, s.right)) { s.finishedAt = Date.now(); track('milestone', { milestone_id: 'episode_finished' }); }
        save(); solved(q); render();
      });
    });

    var promise = doc.getElementById('promise');
    promise.value = s.promise;
    promise.addEventListener('input', function () { s.promise = promise.value.slice(0, 200); save(); });
    all('[data-day] button').forEach(function (b) {
      b.addEventListener('click', function () {
        s.kept.push(Number(b.closest('[data-day]').getAttribute('data-day')));
        save(); render();
      });
    });
    doc.getElementById('again').addEventListener('click', function () {
      try { root.localStorage.removeItem(key); } catch (e) { /* nothing was kept */ }
      root.location.hash = 'play'; root.location.reload();
    });

    // The audio is a plain link; with scripts on it plays here, and nothing loads from YouTube before the click.
    var listen = doc.querySelector('[data-video]');
    listen.addEventListener('click', function (ev) {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      ev.preventDefault();
      var f = doc.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + listen.getAttribute('data-video') + '?autoplay=1';
      f.title = listen.getAttribute('data-title'); f.allow = 'autoplay; encrypted-media; picture-in-picture'; f.allowFullscreen = true;
      listen.replaceWith(f); f.focus();
    });

    render();
  }

  root.OpenBookEpisode = { DAYS: DAYS, parse: parse, ladder: ladder, bossOpen: bossOpen, start: start };
})(window);
