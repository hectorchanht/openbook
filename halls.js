// The hall lessons an episode page links to. OpenMetaphysics owns each title and question, and they are read live
// from its lessons.json; the page holds only the lesson id, a plain link and our own line on why it fits.
// If the file is down or has changed shape, the page keeps those and shows no gap.
(function (root) {
  'use strict';
  var HOME = 'https://openmetaphysics.dawnstudio.app/';
  var SOURCE = { home: HOME, url: HOME + 'lessons.json', format: 'openmetaphysics.lessons/v1' };

  function text(x) { return typeof x === 'string' && x.trim() !== ''; }
  function both(x) { return !!x && text(x.en) && text(x.zh); }

  // The parsed file -> { id: lesson } for the ids asked for. A lesson this page cannot show is left out.
  function read(file, ids) {
    var out = {};
    if (!file || file.format !== SOURCE.format || !Array.isArray(file.lessons)) return out;
    file.lessons.forEach(function (l) {
      if (l && ids.indexOf(l.id) >= 0 && text(l.url) && l.url.indexOf(HOME) === 0 && both(l.title) && both(l.question)) out[l.id] = l;
    });
    return out;
  }

  function load(ids, get) {
    return (get || root.fetch.bind(root))(SOURCE.url, { signal: root.AbortSignal.timeout(8000) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (file) { return read(file, ids); })
      .catch(function () { return {}; });
  }

  function start(doc) {
    var items = Array.prototype.slice.call(doc.querySelectorAll('[data-lesson]'));
    function put(box, tag, words) {
      [['en', 'en'], ['zh', 'zh-Hant']].forEach(function (l) {
        var el = doc.createElement(tag);
        el.lang = l[1]; el.textContent = words[l[0]];
        box.appendChild(el);
      });
    }
    items.forEach(function (li) { li.querySelector('.live').classList.add('wait'); });
    return load(items.map(function (li) { return li.getAttribute('data-lesson'); })).then(function (found) {
      items.forEach(function (li) {
        var box = li.querySelector('.live'), l = found[li.getAttribute('data-lesson')];
        box.classList.remove('wait');
        if (!l) return;
        put(box, 'h3', l.title);
        put(box, 'p', l.question);
        li.querySelector('.go').href = root.OpenBookLang.carry(l.url, doc.documentElement.lang === 'en' ? 'en' : 'zh', root.location.href);
      });
    });
  }

  root.OpenBookHalls = { SOURCE: SOURCE, read: read, load: load, start: start };
})(window);
