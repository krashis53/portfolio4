/* Portfolio 3: storefront. Plain JavaScript, no dependencies. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  var header = $('#site-header');
  var input = $('#q');
  var form = $('#search-form');
  var suggest = $('#suggest');
  var clearBtn = $('#search-clear');
  var results = $('#results');
  var resultsText = $('#results-text');
  var resultsEmpty = $('#results-empty');
  var srStatus = $('#sr-status');
  var toastEl = $('#toast');

  var navLockUntil = 0; // don't auto-hide the header right after an in-page jump

  /* ---------- helpers ---------- */
  var toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 3400);
  }

  var sayTimer;
  function say(msg) {
    clearTimeout(sayTimer);
    sayTimer = setTimeout(function () { srStatus.textContent = msg; }, 350);
  }

  function jump(y) { // instant scroll, regardless of the page's smooth-scroll setting
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, y);
    root.style.scrollBehavior = '';
  }

  /* ---------- theme ---------- */
  (function theme() {
    var btn = $('#theme-toggle');
    var meta = $('meta[name="theme-color"]');
    function sync() {
      var dark = root.getAttribute('data-theme') === 'dark';
      if (meta) meta.setAttribute('content', dark ? '#08323c' : '#0b4f5c');
      btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    }
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
      sync();
    });
    sync();
  })();

  /* ---------- sticky header height (used for scroll offsets) ---------- */
  function measureHeader() { root.style.setProperty('--hdr', header.offsetHeight + 'px'); }
  measureHeader();
  window.addEventListener('resize', measureHeader);
  window.addEventListener('load', measureHeader);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureHeader);

  /* ---------- search ---------- */
  // shorter placeholder on narrow screens so it isn't cut off
  var longPlaceholder = input.getAttribute('placeholder');
  function syncPlaceholder() {
    input.setAttribute('placeholder', window.innerWidth < 560 ? 'Search my work…' : longPlaceholder);
  }
  syncPlaceholder();
  window.addEventListener('resize', syncPlaceholder);

  var ITEM_SEL = '.bullets li, .chip';
  var units = $$('[data-unit]').map(function (el) {
    var hay = norm(textOf(el) + ' ' + (el.getAttribute('data-kw') || ''));
    return { el: el, hay: hay, compact: hay.replace(/ /g, ''), type: el.getAttribute('data-type') || '' };
  });
  var sections = $$('[data-section]');
  var hideOnSearch = $$('[data-hide-on-search]');
  var state = { q: '', pill: 'all', savedY: null };

  function textOf(el) {
    var out = [];
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) {
      var p = n.parentNode;
      if (p && p.closest && p.closest('[data-nosearch], script, style')) continue;
      out.push(n.nodeValue);
    }
    return out.join(' ');
  }

  function norm(s) {
    return String(s).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9+#$%~]+/g, ' ').trim();
  }

  // "testing" also matches "tests", "queries" matches "query"-ish forms, etc.
  function variants(t) {
    var v = [t];
    if (t.length > 5 && /ing$/.test(t)) v.push(t.slice(0, -3));
    if (t.length > 4 && /ed$/.test(t)) v.push(t.slice(0, -2));
    if (t.length > 3 && /es$/.test(t)) v.push(t.slice(0, -2));
    if (t.length > 3 && /s$/.test(t)) v.push(t.slice(0, -1));
    return v;
  }

  function esc(c) { return c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function fuzzy(tok) { return tok.split('').map(esc).join("['’]?"); }

  function parse(raw) {
    var n = norm(raw);
    var tokens = n ? n.split(' ') : [];
    var vs = tokens.map(variants);
    var flat = [];
    vs.forEach(function (list) {
      list.forEach(function (x) { if (flat.indexOf(x) === -1) flat.push(x); });
    });
    flat.sort(function (a, b) { return b.length - a.length; });
    return {
      raw: String(raw).trim(),
      variants: vs,
      compact: n.replace(/ /g, ''),
      active: n.length >= 2,
      re: flat.length ? new RegExp(flat.map(fuzzy).join('|'), 'gi') : null
    };
  }

  function hasAll(hay, compact, qy) {
    var all = qy.variants.every(function (vs) {
      return vs.some(function (v) { return hay.indexOf(v) !== -1; });
    });
    return all || compact.indexOf(qy.compact) !== -1;
  }

  function hasAny(hay, compact, qy) {
    var any = qy.variants.some(function (vs) {
      return vs.some(function (v) { return hay.indexOf(v) !== -1; });
    });
    return any || compact.indexOf(qy.compact) !== -1;
  }

  function clearMarks() {
    var marks = $$('mark.hit');
    if (!marks.length) return;
    var parents = [];
    marks.forEach(function (m) {
      var p = m.parentNode;
      p.replaceChild(document.createTextNode(m.textContent), m);
      if (parents.indexOf(p) === -1) parents.push(p);
    });
    parents.forEach(function (p) { p.normalize(); });
  }

  function highlight(el, re) {
    if (!re) return;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var p = n.parentNode;
        if (p && p.closest && p.closest('[data-nosearch], script, style, mark.hit')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    var n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (node) {
      var text = node.nodeValue;
      re.lastIndex = 0;
      if (!re.test(text)) return;
      re.lastIndex = 0;
      var frag = document.createDocumentFragment();
      var last = 0;
      var m;
      while ((m = re.exec(text)) !== null) {
        if (m[0].length === 0) { re.lastIndex++; continue; }
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        var mk = document.createElement('mark');
        mk.className = 'hit';
        mk.textContent = m[0];
        frag.appendChild(mk);
        last = m.index + m[0].length;
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }

  // If every match inside a card sits in a hidden tab panel, switch to the tab that holds the first one.
  function revealTabMatch(el) {
    var panels = $$('[role="tabpanel"]', el);
    if (!panels.length) return;
    var shown = $$('mark.hit', el).some(function (m) { return !m.closest('[role="tabpanel"][hidden]'); });
    if (shown) return;
    for (var i = 0; i < panels.length; i++) {
      if ($('mark.hit', panels[i])) {
        var tab = $('[role="tab"][aria-controls="' + panels[i].id + '"]', el);
        if (tab) tab.click();
        return;
      }
    }
  }

  function decorate(el, qy) {
    $$('details', el).forEach(function (d) { d.open = true; });
    highlight(el, qy.re);
    revealTabMatch(el);
    // inside a matching card, fade the bullets / chips that did not match
    var items = $$(ITEM_SEL, el);
    if (!items.length) return;
    var flags = items.map(function (it) {
      var h = norm(it.textContent);
      return hasAny(h, h.replace(/ /g, ''), qy);
    });
    var some = flags.some(Boolean);
    var every = flags.every(Boolean);
    if (some && !every) {
      items.forEach(function (it, i) { if (!flags[i]) it.classList.add('is-dim'); });
    }
  }

  function isSearching() { return root.classList.contains('searching'); }

  // Returns { active, entered, left } so callers can decide how to scroll.
  function render() {
    var qy = parse(state.q);
    var was = isSearching();
    clearMarks();
    $$('.is-dim').forEach(function (n) { n.classList.remove('is-dim'); });

    if (!qy.active) {
      root.classList.remove('searching');
      units.forEach(function (u) {
        u.el.hidden = !!u.type && state.pill !== 'all' && u.type !== state.pill;
      });
      sections.forEach(function (s) { s.hidden = false; });
      hideOnSearch.forEach(function (e) { e.hidden = false; });
      results.hidden = true;
      resultsEmpty.hidden = true;
      if (was) say('Search cleared');
      return { active: false, entered: false, left: was };
    }

    if (!was) state.savedY = window.scrollY;
    root.classList.add('searching');

    var hits = 0;
    units.forEach(function (u) {
      var ok = hasAll(u.hay, u.compact, qy);
      u.el.hidden = !ok;
      if (ok) { hits++; decorate(u.el, qy); }
    });
    sections.forEach(function (s) { s.hidden = !$('[data-unit]:not([hidden])', s); });
    hideOnSearch.forEach(function (e) { e.hidden = true; });

    results.hidden = false;
    resultsEmpty.hidden = hits !== 0;
    resultsText.textContent = hits
      ? hits + (hits === 1 ? ' result' : ' results') + ' for “' + qy.raw + '”'
      : 'No results for “' + qy.raw + '”';
    say(resultsText.textContent);
    return { active: true, entered: !was, left: false };
  }

  function scrollToResults() {
    var y = results.getBoundingClientRect().top + window.scrollY - header.offsetHeight - 8;
    window.scrollTo({ top: Math.max(0, y), behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function syncClear() { clearBtn.hidden = !input.value; }

  function showSuggest() { if (!input.value.trim()) suggest.hidden = false; }
  function hideSuggest() { suggest.hidden = true; }

  function clearSearch(restoreScroll) {
    input.value = '';
    state.q = '';
    syncClear();
    render();
    if (restoreScroll && state.savedY !== null) jump(state.savedY);
    state.savedY = null;
  }

  function runQuery(q) {
    input.value = q;
    state.q = q;
    syncClear();
    hideSuggest();
    var r = render();
    header.classList.remove('is-hidden');
    if (document.activeElement === input) input.blur();
    if (r.active) scrollToResults();
  }

  input.addEventListener('focus', showSuggest);
  input.addEventListener('input', function () {
    state.q = input.value;
    syncClear();
    if (input.value.trim()) hideSuggest(); else showSuggest();
    var r = render();
    if (r.entered) scrollToResults();
    if (r.left && state.savedY !== null) { jump(state.savedY); state.savedY = null; }
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    hideSuggest();
    input.blur();
    state.q = input.value;
    var r = render();
    if (r.active) scrollToResults();
  });

  form.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!suggest.hidden) { hideSuggest(); input.focus(); return; }
    if (input.value) clearSearch(true);
    else input.blur();
  });

  suggest.addEventListener('mousedown', function (e) { e.preventDefault(); }); // keep focus in the input
  document.addEventListener('mousedown', function (e) { if (!form.contains(e.target)) hideSuggest(); });
  document.addEventListener('focusin', function (e) { if (!form.contains(e.target)) hideSuggest(); });

  clearBtn.addEventListener('click', function () {
    clearSearch(true);
    input.focus();
  });
  $('#results-clear').addEventListener('click', function () { clearSearch(true); });

  // "/" focuses the search box
  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    e.preventDefault();
    header.classList.remove('is-hidden');
    input.focus();
  });

  // any element with data-q (skill chips, trending searches) runs that search
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-q]') : null;
    if (!t) return;
    e.preventDefault();
    runQuery(t.getAttribute('data-q'));
  });

  /* ---------- departments menu (desktop) ---------- */
  (function () {
    var btn = $('#dept-btn'), panel = $('#dept-panel');
    if (!btn || !panel) return;
    function setOpen(open, refocus) {
      panel.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!open && refocus) btn.focus();
    }
    btn.addEventListener('click', function () { setOpen(panel.hidden); });
    panel.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a')) setOpen(false); });
    document.addEventListener('mousedown', function (e) {
      if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) setOpen(false);
    });
    document.addEventListener('focusin', function (e) {
      if (!panel.hidden && !panel.contains(e.target) && !btn.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) setOpen(false, true);
    });
    window.addEventListener('resize', function () { if (window.innerWidth < 900 && !panel.hidden) setOpen(false); });
  })();

  /* ---------- experience filter pills ---------- */
  var pills = $$('.pill[data-filter]');
  function setPill(name) {
    state.pill = name;
    pills.forEach(function (p) {
      p.setAttribute('aria-pressed', p.getAttribute('data-filter') === name ? 'true' : 'false');
    });
    render();
  }
  pills.forEach(function (p) {
    p.addEventListener('click', function () { setPill(p.getAttribute('data-filter')); });
  });

  /* ---------- in-page links: clear filters, open <details>, flash the target ---------- */
  function flash(el) {
    el.classList.remove('flash');
    void el.offsetWidth; // restart the animation
    el.classList.add('flash');
    setTimeout(function () { el.classList.remove('flash'); }, 1700);
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var id = a.getAttribute('href').slice(1);
    var target = id ? document.getElementById(id) : null;
    if (!target) return;
    navLockUntil = Date.now() + 1100;
    if (isSearching()) clearSearch(false);
    if (target.hidden || target.closest('[hidden]')) setPill('all');
    var d = target.closest('details');
    if (d) d.open = true;
    header.classList.remove('is-hidden');
    if (target.matches('.order, .product, .dept, .award, .tracker')) flash(target);
  });

  /* ---------- tabs (About: Profile / Stack / Impact / Awards) ---------- */
  $$('[role="tablist"]').forEach(function (list) {
    var tabs = $$('[role="tab"]', list);
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab); });
      tab.addEventListener('keydown', function (e) {
        var idx = i;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') idx = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') idx = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') idx = 0;
        else if (e.key === 'End') idx = tabs.length - 1;
        else return;
        e.preventDefault();
        select(tabs[idx], true);
      });
    });
  });

  /* ---------- copy email + add to cart ---------- */
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }

  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var text = btn.getAttribute('data-copy');
      function done(ok) { toast(ok ? 'Email address copied' : 'Could not copy. Select the address and copy it manually.'); }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
      } else {
        done(fallbackCopy(text));
      }
    });
  });

  var addBtn = $('#add-to-cart');
  if (addBtn) {
    var addLabel = $('.btn__t', addBtn);
    var addTimer;
    addBtn.addEventListener('click', function () { // the link itself still opens the email draft
      toast('Added to cart. Opening your email app (no mail app? copy my address from the Contact section).');
      addBtn.classList.add('is-added');
      if (addLabel) addLabel.textContent = 'Added ✓';
      clearTimeout(addTimer);
      addTimer = setTimeout(function () {
        addBtn.classList.remove('is-added');
        if (addLabel) addLabel.textContent = 'Add to cart';
      }, 2600);
    });
  }

  /* ---------- scroll: header auto-hide on phones + section spy ---------- */
  var spyItems = $$('.catnav a[href^="#"]').map(function (a) {
    return { a: a, el: document.getElementById(a.getAttribute('href').slice(1)) };
  }).filter(function (s) { return s.el; });
  var activeSpy = null;

  function visible(el) { return !el.hidden && el.offsetParent !== null; }

  function centerChip(a) {
    var row = a.closest('ul');
    if (!row || row.scrollWidth <= row.clientWidth) return;
    var left = a.offsetLeft - (row.clientWidth - a.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function setActive(item) {
    if (item === activeSpy) return;
    activeSpy = item;
    spyItems.forEach(function (s) {
      var on = s === item;
      s.a.classList.toggle('is-active', on);
      if (on) s.a.setAttribute('aria-current', 'true'); else s.a.removeAttribute('aria-current');
    });
    if (item) centerChip(item.a);
  }

  function spy() {
    if (isSearching()) { setActive(null); return; }
    var line = header.offsetHeight + 60;
    var current = spyItems[0];
    var i;
    for (i = 0; i < spyItems.length; i++) {
      if (visible(spyItems[i].el) && spyItems[i].el.getBoundingClientRect().top <= line) current = spyItems[i];
    }
    var atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atBottom) {
      for (i = spyItems.length - 1; i >= 0; i--) {
        if (visible(spyItems[i].el)) { current = spyItems[i]; break; }
      }
    }
    setActive(current);
  }

  var lastY = window.scrollY;
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var y = window.scrollY;
      var dy = y - lastY;
      if (Math.abs(dy) > 6) {
        if (dy > 0 && y > 260 && !isSearching() && Date.now() > navLockUntil && !header.contains(document.activeElement)) {
          header.classList.add('is-hidden');
        } else if (dy < 0) {
          header.classList.remove('is-hidden');
        }
        lastY = y;
      }
      if (y < 160) header.classList.remove('is-hidden');
      spy();
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  spy();

  /* ---------- reveal on scroll ---------- */
  (function reveal() {
    var els = $$('.reveal');
    if (!('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('visible');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    els.forEach(function (el) { io.observe(el); });
  })();

  /* ---------- misc ---------- */
  var track = $('#hero-track'); // the phone carousel is a scroll region: make it keyboard-reachable only when it scrolls
  function syncTrack() {
    if (!track) return;
    if (track.scrollWidth > track.clientWidth + 2) track.setAttribute('tabindex', '0');
    else track.removeAttribute('tabindex');
  }
  syncTrack();
  window.addEventListener('resize', syncTrack);

  var year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  // deep link: index.html?q=kafka
  try {
    var qp = new URLSearchParams(window.location.search).get('q');
    if (qp) runQuery(qp);
  } catch (e) {}
})();
