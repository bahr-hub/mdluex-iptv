/* App shell: keys, router, sidebar, modals, toasts, account status, helpers. */
var K = {
  LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13, BACK: 10009, ESC: 27, BKSP: 8,
  PLAYPAUSE: 10252, PLAY: 415, PAUSE: 19, STOP: 413, FF: 417, RW: 412, CHUP: 427, CHDN: 428,
  RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406, INFO: 457, DONE: 65376, CANCEL: 65385, PGUP: 33, PGDN: 34
};

/* ---------- small DOM helpers ---------- */
function h(tag, attrs, kids) {
  var el = document.createElement(tag);
  attrs = attrs || {};
  Object.keys(attrs).forEach(function (k) {
    var v = attrs[k];
    if (v == null || v === false) return;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'data') Object.keys(v).forEach(function (d) { el.dataset[d] = v[d]; });
    else el.setAttribute(k, v);
  });
  (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  return el;
}
/* the loading animation: a spinning ring in the brand red, with an optional line of text */
function loader(text) {
  return h('div', { class: 'loader' }, [h('div', { class: 'ring' }), text ? h('div', { class: 'lbl', text: T(text) }) : null]);
}
function fmtTime(ms) {
  ms = Math.max(0, Math.floor((ms || 0) / 1000));
  var hh = Math.floor(ms / 3600), mm = Math.floor(ms % 3600 / 60), ss = ms % 60;
  return (hh ? hh + ':' + String(mm).padStart(2, '0') : mm) + ':' + String(ss).padStart(2, '0');
}
function fmtClock(d) {
  d = d || new Date();
  if (Store.settings().clock24) return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  var hr = d.getHours() % 12 || 12;
  return hr + ':' + String(d.getMinutes()).padStart(2, '0') + ' ' + T(d.getHours() < 12 ? 'AM' : 'PM');
}
function fmtDate(ms) { var d = new Date(ms); return d.getDate() + ' ' + I18N.month(d.getMonth()) + ' ' + d.getFullYear(); }
function fmtAgo(ms) {
  var s = Math.floor((Date.now() - ms) / 1000);
  if (s < 90) return T('just now');
  if (s < 3600) return T('{0} min ago', Math.floor(s / 60));
  if (s < 86400) return T('{0} h ago', Math.floor(s / 3600));
  return T('{0} days ago', Math.floor(s / 86400));
}
var ICON = {
  bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/></svg>',
  live: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6.5" width="19" height="14" rx="2.5"/><path d="m8 2.5 4 4 4-4"/></svg>',
  movie: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M8 4l2 5M13 4l2 5M18 4l2 5"/></svg>',
  series: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="3" width="14" height="13" rx="2.5"/><path d="M3.5 7.5V18a2.5 2.5 0 0 0 2.5 2.5h11"/><path d="m12.5 7 3.5 2.5-3.5 2.5z"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5s-7.6-4.6-9.3-9.5C1.6 7.8 3.6 4.5 7.1 4.5c2 0 3.5 1.1 4.9 3 1.4-1.9 2.9-3 4.9-3 3.5 0 5.5 3.3 4.4 6.5-1.7 4.9-9.3 9.5-9.3 9.5z"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16z"/></svg>',
  restart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z"/></svg>',
  subs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="9" width="18" height="12" rx="2.5"/><path d="M5.5 5.5h13M8 2h8"/><path d="m10.5 12.5 4 2.5-4 2.5z"/></svg>',
  yt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/></svg>',
  quran: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C10.2 5.1 7.7 4.5 3 4.5v14c4.7 0 7.2.6 9 2 1.8-1.4 4.3-2 9-2v-14c-4.7 0-7.2.6-9 2z"/><path d="M12 6.5v14"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>'
};

var App = (function () {
  var api = null;
  var views = {};
  var stack = [];          // [{name, params}]
  var currentView = null;
  var keyHandlers = [];    // modal/player handlers, topmost last
  var unlocked = {};       // category ids unlocked with PIN this session
  var account = { loading: false, info: null, error: null, checkedAt: 0, fromCache: false };

  /* ---------- scaling for browser preview ---------- */
  var phoneFit = null;
  function fit() {
    var st = document.getElementById('stage');
    /* Phone: a smaller canvas (720 high, as wide as the screen's shape) so everything is drawn ~1.5x bigger and
       fills the wide screen. The on-screen keyboard only shrinks the height: keep the size then. */
    if (Platform.phone) {
      var pw = window.innerWidth, ph = window.innerHeight;
      if (phoneFit && phoneFit.w === pw && ph < phoneFit.h) ph = phoneFit.h;
      phoneFit = { w: pw, h: ph };
      // a notch or camera hole: lay the app out in the part of the screen beside it (0 on phones without one)
      var cut = Platform.cutout(), ox = pw * cut.l, oy = ph * cut.t, uw = pw * (1 - cut.l - cut.r), uh = ph * (1 - cut.t - cut.b);
      var H = 720, W = Math.max(1100, Math.round(H * uw / uh)), ps = uh / H;
      st.style.width = W + 'px'; st.style.height = H + 'px';
      st.style.transform = 'scale(' + ps + ')'; st.style.left = (ox + (uw - W * ps) / 2) + 'px'; st.style.top = oy + 'px';
      return;
    }
    // On the TV the screen is always 1920x1080; the on-screen keyboard shrinks the window height,
    // so never rescale there (otherwise the whole app shrinks while typing).
    if (Platform.name === 'tizen') { st.style.transform = 'none'; st.style.left = '0px'; st.style.top = '0px'; return; }
    // Windows app: the layout takes the window's own shape (no bars at the sides or top): full-HD height, as wide as
    // the window allows (at least 1600 wide; a narrower window is fitted by width and gets more height instead)
    if (Platform.name === 'pc') {
      var iw = window.innerWidth, ih = window.innerHeight, ps2 = ih / 1080, PW = iw / ps2;
      if (PW < 1600) { PW = 1600; ps2 = iw / 1600; }
      st.style.width = Math.round(PW) + 'px'; st.style.height = Math.round(ih / ps2) + 'px';
      // real zoom, not a scale effect: a scaled layer can show a thin seam line across the video
      st.style.transform = 'none'; st.style.zoom = ps2; st.style.left = '0px'; st.style.top = '0px';
      return;
    }
    // LG / Android: scale the full-HD layout to the window width only (an on-screen keyboard must not shrink it)
    // the window's width, not screen.width: LG TVs whose graphics run at 1280x720 still give the app (resolution
    // 1920x1080 in appinfo.json) a 1920-wide window and fit it to the screen themselves; sizing to screen.width there
    // drew the app at two-thirds size in the top-left corner
    var w = window.innerWidth;
    var s = Platform.keepFullHD ? w / 1920 : Math.min(w / 1920, window.innerHeight / 1080);
    if (Platform.keepFullHD) {
      st.style.transform = 'scale(' + s + ')'; st.style.left = '0px'; st.style.top = '0px';
      return;
    }
    st.style.transform = 'scale(' + s + ')';
    st.style.left = ((window.innerWidth - 1920 * s) / 2) + 'px';
    st.style.top = ((window.innerHeight - 1080 * s) / 2) + 'px';
  }

  /* ---------- text size (Settings > General) ----------
     The whole interface and its pop-up menus are drawn larger or smaller: the layer gets the matching share of the
     screen and is scaled back to fill it, so rows and grids simply hold fewer or more items. The player is left as is. */
  var TEXT_SIZES = { s: 0.9, m: 1, l: 1.15, xl: 1.3 };
  function applyTextSize() {
    var z = TEXT_SIZES[Store.settings().textSize] || 1;
    ['app-root', 'modal-layer'].forEach(function (id) {
      var el = document.getElementById(id), st = el && el.style;
      if (!st) return;
      st.right = z === 1 ? '' : 'auto'; st.bottom = z === 1 ? '' : 'auto';
      st.width = z === 1 ? '' : (100 / z) + '%'; st.height = z === 1 ? '' : (100 / z) + '%';
      st.transformOrigin = z === 1 ? '' : '0 0'; st.transform = z === 1 ? '' : 'scale(' + z + ')';
    });
  }

  /* ---------- toast ---------- */
  var toastTimer;
  function toast(msg, ms) {
    var t = document.getElementById('toast');
    t.textContent = T(msg); t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 2800);
  }

  /* ---------- modal ---------- */
  function modal(build, opts) {
    opts = opts || {};
    var wrap = h('div', { class: 'modal-wrap' });
    var box = h('div', { class: 'modal' + (opts.cls ? ' ' + opts.cls : '') });
    wrap.appendChild(box);
    document.getElementById('modal-layer').appendChild(wrap);
    var m = {
      el: box,
      close: function (result) {
        if (m.closed) return; m.closed = true;
        removeKeyHandler(m.onKey);
        wrap.remove();
        Focus.popLayer(wrap);
        if (opts.onClose) opts.onClose(result);
      }
    };
    m.onKey = function (e) {
      if (opts.onKey && opts.onKey(e, m)) return true;
      if (isBack(e)) { m.close(null); return true; }
      // a pop-up owns the remote: arrows/OK never reach the screen (or video player) behind it
      switch (e.keyCode) {
        case K.LEFT: Focus.move('left'); return true;
        case K.RIGHT: Focus.move('right'); return true;
        case K.UP: Focus.move('up'); return true;
        case K.DOWN: Focus.move('down'); return true;
        case K.ENTER: Focus.select(); return true;
      }
      return true;
    };
    build(box, m);
    Focus.pushLayer(wrap);
    addKeyHandler(m.onKey);
    Focus.first(wrap);
    return m;
  }
  function confirm(title, text, okLabel, cancelLabel) {
    return new Promise(function (res) {
      modal(function (box, m) {
        box.appendChild(h('h2', { text: T(title), dir: 'auto' }));
        if (text) box.appendChild(h('p', { text: T(text), dir: 'auto' }));
        var row = h('div', { class: 'btn-row' });
        row.appendChild(Focus.make(h('div', { class: 'btn primary', text: T(okLabel || 'OK'), 'data-autofocus': '1' }), function () { m.close(true); }));
        row.appendChild(Focus.make(h('div', { class: 'btn', text: T(cancelLabel || 'Cancel') }), function () { m.close(false); }));
        box.appendChild(row);
      }, { onClose: function (r) { res(!!r); } });
    });
  }
  function menu(title, items, opts) {
    // items: [{label, value, checked, head, onSelect}]
    return new Promise(function (res) {
      modal(function (box, m) {
        box.appendChild(h('h2', { text: T(title), dir: 'auto' }));
        var list = h('div', { class: 'menu', 'data-zone': 'menu' });
        var searchableItems = [];
        var emptyMessage = null;
        if (opts && opts.search) {
          var search = h('input', {
            class: 'menu-search focusable',
            type: 'search',
            placeholder: T(opts.searchPlaceholder || 'Search'),
            'aria-label': T(opts.searchPlaceholder || 'Search'),
          });
          if (Platform.touch || Platform.name === 'pc') search.setAttribute('data-autofocus', '1');
          Focus.make(search);
          search.addEventListener('input', function () {
            var query = search.value.trim().toLocaleLowerCase();
            var shown = 0;
            searchableItems.forEach(function (row) {
              var matches = !query || row.label.toLocaleLowerCase().indexOf(query) !== -1;
              row.el.style.display = matches ? '' : 'none';
              if (matches) shown++;
            });
            if (emptyMessage) emptyMessage.style.display = shown ? 'none' : '';
          });
          box.appendChild(search);
        }
        var firstChecked = null;
        items.forEach(function (it) {
          if (it.head) { list.appendChild(h('div', { class: 'menu-head', text: T(it.head) })); return; }
          var el = h('div', { class: 'menu-item' + (it.checked ? ' checked' : '') }, [h('span', { text: T(it.label), dir: 'auto' }), it.value ? h('span', { class: 'v', text: T(it.value), dir: 'auto' }) : null]);
          Focus.make(el, function () { m.close(it); if (it.onSelect) it.onSelect(it); });
          if (opts && opts.search) searchableItems.push({ el: el, label: String(it.label || '').toLocaleLowerCase() });
          if (it.checked && !firstChecked) { firstChecked = el; el.setAttribute('data-autofocus', '1'); }
          list.appendChild(el);
        });
        if (opts && opts.search) {
          emptyMessage = h('div', { class: 'menu-empty', text: T((opts && opts.emptyText) || 'Nothing found') });
          emptyMessage.style.display = 'none';
          list.appendChild(emptyMessage);
        }
        box.appendChild(list);
      }, { onClose: res, cls: opts && opts.cls });
    });
  }
  function pinPrompt(title) {
    return new Promise(function (res) {
      var entered = '';
      modal(function (box, m) {
        box.appendChild(h('h2', { text: T(title || 'Enter PIN') }));
        box.appendChild(h('p', { text: T('Use the number buttons on your remote or the pad below.') }));
        var dots = h('div', { class: 'pin-dots' }, [h('i'), h('i'), h('i'), h('i')]);
        box.appendChild(dots);
        var pad = h('div', { class: 'pin-pad', 'data-zone': 'pad' });
        function upd() { Array.prototype.forEach.call(dots.children, function (d, i) { d.classList.toggle('on', i < entered.length); }); }
        function add(d) {
          entered += d; upd();
          if (entered.length === 4) setTimeout(function () { m.close(entered); }, 150);
        }
        m.add = add;
        m.del = function () { entered = entered.slice(0, -1); upd(); };
        ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].forEach(function (d, i) {
          var b = h('div', { class: 'btn', text: d });
          if (i === 0) b.setAttribute('data-autofocus', '1');
          Focus.make(b, function () { if (d === '⌫') m.del(); else if (d === '✓') m.close(entered); else add(d); });
          pad.appendChild(b);
        });
        box.appendChild(pad);
      }, {
        onKey: function (e, m) {
          if (e.keyCode >= 48 && e.keyCode <= 57) { m.add(String(e.keyCode - 48)); return true; }
          return false;
        },
        onClose: function (r) { res(r); }
      });
    });
  }
  function checkPin(title) {
    return pinPrompt(title).then(function (p) {
      if (p == null) return false;
      if (p === Store.settings().pin) return true;
      toast(T('Wrong PIN')); return false;
    });
  }

  /* ---------- parental lock ---------- */
  var ADULT = /(adult|xxx|18\+|\+18|porn|sex|for adults|للكبار)/i;
  function isLocked(cat) {
    if (!cat) return false;
    var locked = Store.settings().lockAdult && ADULT.test(cat.category_name || '');
    return locked && !unlocked[cat.category_id];
  }
  function unlockCategory(cat) {
    return checkPin(T('Locked category')).then(function (ok) { if (ok) unlocked[cat.category_id] = true; return ok; });
  }

  /* ---------- key handling ---------- */
  function addKeyHandler(fn) { keyHandlers.push(fn); }
  function removeKeyHandler(fn) { var i = keyHandlers.indexOf(fn); if (i >= 0) keyHandlers.splice(i, 1); }
  function isBack(e) { return Platform.isBackKey(e.keyCode) || (e.keyCode === K.BKSP && document.activeElement.tagName !== 'INPUT'); }
  /* Remote keys sent by the Android app (Back, media and colour keys arrive this way). */
  function injectKey(code) {
    // (straight to the app: a key sent by the app itself has no release to wait for, see holdOk)
    var ae = document.activeElement;
    if (ae && ae.tagName === 'INPUT') { onKeyDown({ keyCode: code, key: '', repeat: false, preventDefault: function () {} }); return; }
    dispatchKey({ keyCode: normalize({ keyCode: code, key: '' }), repeat: false, raw: null });
  }

  function normalize(e) {
    // browser-preview shortcuts for TV-only keys
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return e.keyCode;
    var k = e.key;
    if (k === ' ') return K.PLAYPAUSE;
    if (k === 'r') return K.RED; if (k === 'g') return K.GREEN; if (k === 'y' || k === 'f') return K.YELLOW; if (k === 'b') return K.BLUE;
    if (k === 'i') return K.INFO;
    if (e.keyCode === K.PGUP) return K.CHUP; if (e.keyCode === K.PGDN) return K.CHDN;
    return e.keyCode;
  }

  function onKeyDown(e) {
    var code = normalize(e);
    var ev = { keyCode: code, repeat: e.repeat, raw: e };
    var ae = document.activeElement;
    if (ae && ae.tagName === 'INPUT') {
      if (code === K.DONE || code === K.CANCEL || code === K.ENTER || code === K.ESC || code === K.UP || code === K.DOWN || code === K.BACK) {
        ae.blur();
        window.scrollTo(0, 0);   // the TV keyboard can scroll the page; put it back
        if (ae._onDone) ae._onDone(ae);
        e.preventDefault();
        if (code === K.UP || code === K.DOWN) Focus.move(code === K.UP ? 'up' : 'down');
      }
      return;
    }
    e.preventDefault();
    if (code === K.ENTER && holdOk.on) {
      /* Holding OK opens the options of what is focused (the same as Info, for remotes without that button, like
         Samsung's and LG's small remotes). So OK waits for its release: a short press acts then, a long one (0.6 s)
         opens the options instead. A remote that never reports the release would lose its OK: the first time a
         new press arrives with the last one still "down", the waiting is given up for good. */
      if (e.repeat) return;
      if (holdOk.down) { holdOk.on = false; clearTimeout(holdOk.t); holdOk.down = false; }
      else {
        holdOk.down = true; holdOk.long = false;
        clearTimeout(holdOk.t);
        holdOk.t = setTimeout(function () { if (holdOk.down) { holdOk.long = true; dispatchKey({ keyCode: K.INFO, repeat: false, raw: null }); } }, 600);
        return;
      }
    }
    dispatchKey(ev);
  }
  var holdOk = { on: false, down: false, long: false, t: 0 };
  function onKeyUp(e) {
    if (!holdOk.on || normalize(e) !== K.ENTER || !holdOk.down) return;
    holdOk.down = false; clearTimeout(holdOk.t);
    if (!holdOk.long) dispatchKey({ keyCode: K.ENTER, repeat: false, raw: e });
  }
  function dispatchKey(ev) {
    var code = ev.keyCode;
    for (var i = keyHandlers.length - 1; i >= 0; i--) { if (keyHandlers[i](ev)) return; }
    if (currentView && currentView.onKey && currentView.onKey(ev)) return;
    switch (code) {
      // the sidebar sits on the left (right in Arabic): moving past the edge of the screen opens it
      case K.LEFT: if (!Focus.move('left') && !I18N.rtl) openSidebar(); return;
      case K.RIGHT: if (!Focus.move('right') && I18N.rtl) openSidebar(); return;
      case K.UP: Focus.move('up'); return;
      case K.DOWN: Focus.move('down'); return;
      case K.ENTER: Focus.select(); return;
    }
    if (isBack(ev)) back();
  }

  function registerTVKeys() {
    try {
      var keys = ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind',
        'ChannelUp', 'ChannelDown', 'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue', 'Info',
        '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
      if (tizen.tvinputdevice.registerKeyBatch) tizen.tvinputdevice.registerKeyBatch(keys);
      else keys.forEach(function (k) { try { tizen.tvinputdevice.registerKey(k); } catch (e) {} });
    } catch (e) { /* not on a TV */ }
  }

  /* ---------- sidebar ---------- */
  var NAV = [
    { id: 'home', label: T('Home'), icon: 'home' },
    { id: 'search', label: T('Search'), icon: 'search' },
    { id: 'live', label: T('Live TV'), icon: 'live' },
    { id: 'movies', label: T('Movies'), icon: 'movie' },
    { id: 'series', label: T('Series'), icon: 'series' },
    { id: 'favorites', label: T('My List'), icon: 'heart' },
    { id: 'channel', label: T('Mdluex Channel'), icon: 'yt' },
    { id: 'ytChannels', nav: 'ytchannels', label: T('YouTube Channels'), icon: 'subs' },
    { id: 'quran', label: T('Quran'), icon: 'quran' },
    { spacer: true },
    { id: 'settings', label: T('Settings'), icon: 'settings' }
  ];
  function buildSidebar() {
    var sb = document.getElementById('sidebar');
    sb.innerHTML = '';
    sb.appendChild(h('div', { class: 'logo' }, [h('div', { class: 'mark' }), h('div', { class: 'word', text: 'Mdluex IPTV' })]));
    NAV.forEach(function (n) {
      if (n.spacer) { sb.appendChild(h('div', { class: 'nav-spacer' })); sb.appendChild(profileItem()); return; }
      var el = h('div', { class: 'nav-item', data: { nav: n.nav || n.id } });
      el.innerHTML = ICON[n.icon];
      el.appendChild(h('span', { text: n.label }));
      Focus.make(el, function () { closeSidebar(); go(n.id, {}, { reset: true }); }, function () { openSidebar(); });
      el[I18N.rtl ? '_left' : '_right'] = function () { closeSidebar(); return focusView(); };
      el._onBlur = function () { setTimeout(function () { var c = Focus.current; if (!c || !c.closest('#sidebar')) closeSidebar(); }, 0); };
      sb.appendChild(el);
    });
    updateProfile();
  }
  /* Profile circle above Settings: initials of the playlist in use; OK = switch playlist quickly. */
  function initials(name) {
    var w = String(name || '?').trim().split(/\s+/);
    return ((w[0] || '?').charAt(0) + (w[1] ? w[1].charAt(0) : (w[0] || '').charAt(1) || '')).toUpperCase();
  }
  function profileItem() {
    var el = h('div', { class: 'nav-item profile', data: { nav: 'profile' } }, [h('div', { class: 'avatar' }), h('span', { class: 'pname' })]);
    Focus.make(el, function () { closeSidebar(); switchPlaylist(); }, function () { openSidebar(); });
    el[I18N.rtl ? '_left' : '_right'] = function () { closeSidebar(); return focusView(); };
    el._onBlur = function () { setTimeout(function () { var c = Focus.current; if (!c || !c.closest('#sidebar')) closeSidebar(); }, 0); };
    return el;
  }
  function updateProfile() {
    var el = document.querySelector('#sidebar .profile');
    if (!el) return;
    var pl = Store.active();
    el.querySelector('.avatar').textContent = pl ? initials(pl.name) : '+';
    el.querySelector('.pname').textContent = pl ? pl.name : T('Add playlist');
  }
  function switchPlaylist() {
    var list = Store.playlists(), cur = Store.active();
    if (!list.length) { if (App.playlistForm) App.playlistForm(); return; }
    var items = list.map(function (p) { return { label: p.name + (p.demo ? T(' (demo)') : ''), value: p.demo ? '' : Api.normalizeServer(p.server).replace(/^https?:\/\//, ''), pl: p, checked: cur && cur.id === p.id }; });
    items.push({ label: T('+ Add playlist'), a: 'add' });
    items.push({ label: T('Manage playlists'), a: 'manage' });
    menu(T('Switch playlist'), items).then(function (it) {
      if (!it) return;
      if (it.a === 'add') { if (App.playlistForm) App.playlistForm(); return; }
      if (it.a === 'manage') { go('settings', {}, { reset: true }); return; }
      if (cur && it.pl.id === cur.id) return;
      usePlaylist(it.pl);
      toast(T('Switched to {0}', it.pl.name));
      go('home', {}, { reset: true });
    });
  }

  function openSidebar() {
    if (quranOnly) return;   // opened from the "Mdluex Quran" icon: no IPTV menu
    var sb = document.getElementById('sidebar');
    sb.classList.add('open');
    if (!Focus.current || !Focus.current.closest('#sidebar')) {
      var act = sb.querySelector('.nav-item.active') || sb.querySelector('.nav-item');
      Focus.set(act);
    }
  }
  function closeSidebar() {
    var sb = document.getElementById('sidebar');
    sb.classList.remove('open');
    Array.prototype.forEach.call(sb.querySelectorAll('.nav-item'), function (n) { n.scrollLeft = 0; });
  }
  function setActiveNav(id) {
    Array.prototype.forEach.call(document.querySelectorAll('.nav-item'), function (n) { n.classList.toggle('active', n.dataset.nav === id); });
  }
  function focusView() {
    var v = document.getElementById('view');
    var mem = currentView && currentView._lastFocus;
    if (mem && mem.isConnected && v.contains(mem)) return mem;
    return v.querySelector('.focusable[data-autofocus]') || v.querySelector('.focusable');
  }

  /* ---------- router ---------- */
  var quranOnly = false;   // opened from the "Mdluex Quran" icon (until the person goes to another section)
  /* Quran-only: the screen is the Quran alone, as an app of its own: no IPTV side menu, no account chip */
  function setQuranOnly(on) {
    quranOnly = !!on;
    var r = document.getElementById('app-root');
    if (r) r.classList.toggle('quran-only', quranOnly);
  }
  function go(name, params, opts) {
    opts = opts || {};
    if (currentView && Focus.current && document.getElementById('view').contains(Focus.current)) currentView._lastFocus = Focus.current;
    if (opts.reset) { stack = []; if (name !== 'quran') setQuranOnly(false); }
    if (!opts.replace || !stack.length) stack.push({ name: name, params: params || {} });
    else stack[stack.length - 1] = { name: name, params: params || {} };
    render(stack[stack.length - 1], opts);
  }
  function render(entry, opts) {
    var v = views[entry.name];
    if (!v) return;
    if (currentView && currentView.leave) currentView.leave();
    if (window.Preview) Preview.destroy();   // stop any banner preview from the previous screen
    currentView = Object.create(v);
    currentView.params = entry.params; currentView.name = entry.name;   // which screen (views redraw it when new data arrives)
    entry.view = currentView;
    var main = document.getElementById('view');
    if (window.Cache && Cache.lazyReset) Cache.lazyReset();   // the old screen's pictures are let go
    main.innerHTML = '';
    document.getElementById('page-title').textContent = T(v.title || '');
    setHints([]);
    var nav = typeof v.nav === 'function' ? v.nav(entry.params) : v.nav;
    if (nav) setActiveNav(nav);
    var p = currentView.render(main, entry.params);
    var focusIt = function () {
      if (opts && opts.restoreKey) {
        var el = main.querySelector('[data-key="' + opts.restoreKey + '"]');
        if (el) { Focus.set(el); return; }
      }
      var f = main.querySelector('.focusable[data-autofocus]') || main.querySelector('.focusable');
      if (f) Focus.set(f); else openSidebar();
    };
    if (p && p.then) {
      // a screen still waiting for its data after a moment shows the loading animation (unless it shows its own)
      var ld = null, lt = setTimeout(function () {
        if (currentView.params === entry.params && !main.querySelector('.loader')) { ld = loader('Loading…'); ld.classList.add('view-loader'); main.appendChild(ld); }
      }, 350);
      var unload = function () { clearTimeout(lt); if (ld && ld.parentNode) ld.parentNode.removeChild(ld); };
      // (a screen already left when its data arrives must not move the focus or put its error on the next screen)
      var mine = currentView;
      p.then(function () { unload(); if (currentView === mine) focusIt(); },
        function (e) { unload(); if (currentView === mine) { showError(main, e); openSidebar(); } });
    } else focusIt();
  }
  function back() {
    if (stack.length > 1) {
      if (currentView && currentView.leave) currentView.leave();
      stack.pop();
      var prev = stack[stack.length - 1];
      render(prev, { restoreKey: prev.params._restoreKey });
      return;
    }
    // opened from the "Mdluex Quran" icon: Back from the Quran closes the app (it doesn't go to the home screen)
    if (quranOnly && stack.length && stack[0].name === 'quran') { if (!Platform.exit()) go('home', {}, { reset: true }); return; }
    if (stack.length && stack[0].name !== 'home' && Store.active()) { go('home', {}, { reset: true }); return; }
    confirm(T('Exit Mdluex IPTV?'), null, T('Exit'), T('Stay')).then(function (ok) {
      if (!ok) return;
      if (!Platform.exit()) toast(T('Exit works on the TV'));
    });
  }
  /* Re-render the current screen (e.g. after playback) keeping focus on the same item. */
  function refresh() {
    if (!stack.length) return;
    var cur = Focus.current, key = cur && cur.dataset && cur.dataset.key;
    render(stack[stack.length - 1], { restoreKey: key });
  }
  /* Remember which item opened the next screen, so Back returns to it. */
  function remember(key) { if (stack.length) stack[stack.length - 1].params._restoreKey = key; }

  function showError(main, e) {
    main.innerHTML = '';
    var box = h('div', { class: 'welcome err-state' }, [
      h('h1', { text: T('Something went wrong'), style: { fontSize: '52px' } }),
      h('p', { text: (e && e.message) || String(e) })
    ]);
    var row = h('div', { class: 'btn-row' });
    row.appendChild(Focus.make(h('div', { class: 'btn primary', text: T('Try again'), 'data-autofocus': '1' }), function () { if (api && api.cache) { api.cache = {}; delete api._grp; delete api._grpReady; } render(stack[stack.length - 1], {}); }));
    row.appendChild(Focus.make(h('div', { class: 'btn', text: T('Settings') }), function () { go('settings', {}, { reset: true }); }));
    box.appendChild(row);
    main.appendChild(box);
    Focus.first(main);
  }
  function setHints(list) {
    var bar = document.getElementById('hintbar');
    bar.innerHTML = '';
    list.forEach(function (hn) {
      bar.appendChild(h('div', { class: 'hint' }, [h('span', { class: 'key ' + (hn.cls || ''), text: hn.key }), h('span', { text: T(hn.label) })]));
    });
  }

  /* ---------- account / expiry ---------- */
  function describeAccount() {
    var a = account, ui = a.info && a.info.user_info;
    if (!ui) {
      if (a.loading) return { level: '', short: T('Checking account…') };
      return { level: 'bad', short: T('Account not checked'), detail: a.error || '' };
    }
    var auth = String(ui.auth) === '1' || ui.auth === true;
    var status = ui.status || (auth ? 'Active' : 'Unknown');
    var expMs = ui.exp_date && ui.exp_date !== 'null' ? Number(ui.exp_date) * 1000 : null;
    var days = expMs ? Math.ceil((expMs - Date.now()) / 86400000) : null;
    var level = 'ok', short;
    if (!auth) { level = 'bad'; short = T('Login rejected'); }
    else if (status !== 'Active') { level = 'bad'; short = T(status); }
    else if (expMs && days <= 0) { level = 'bad'; short = T('Expired {0}', fmtDate(expMs)); }
    else if (expMs) { level = days <= 3 ? 'bad' : (days <= 10 ? 'warn' : 'ok'); short = T('Expires {0} · {1}', fmtDate(expMs), I18N.days(days)); }
    else short = T('No expiry date (unlimited)');
    var conns = ui.max_connections != null ? (Number(ui.active_cons || 0) + '/' + ui.max_connections) : '—';
    var full = ui.max_connections != null && Number(ui.active_cons || 0) >= Number(ui.max_connections);
    return {
      level: level, short: short, auth: auth, status: status, expMs: expMs, days: days, conns: conns, full: full,
      trial: String(ui.is_trial) === '1', created: ui.created_at ? Number(ui.created_at) * 1000 : null,
      stale: a.fromCache, checkedAt: a.checkedAt, error: a.error
    };
  }
  function renderAccountChip() {
    var d = describeAccount(), chip = document.getElementById('account-chip');
    chip.className = 'chip ' + d.level;
    chip.innerHTML = '';
    chip.appendChild(h('span', { class: 'dot' }));
    chip.appendChild(h('span', { text: d.short + (d.stale ? T(' (saved)') : '') }));
    chip.style.display = Store.active() ? '' : 'none';
    document.dispatchEvent(new CustomEvent('account'));
  }
  function refreshAccount() {
    if (!api) return Promise.resolve();
    account.loading = true; renderAccountChip();
    return api.account().then(function (info) {
      account = { loading: false, info: info, error: null, checkedAt: Date.now(), fromCache: false };
      if (!api.isDemo) Store.saveAccountCache(info);
      var d = describeAccount();
      if (!d.auth) toast(T('The server rejected your username or password'), 5000);
      else if (d.level === 'bad' && d.status !== 'Active') toast(T('Account status: {0}', T(d.status)), 5000);
      else if (d.days != null && d.days <= 5 && d.days > 0) toast(T('Your subscription ends in {0}', I18N.days(d.days)), 5000);
    }).catch(function (e) {
      var cached = Store.accountCache();
      account = { loading: false, info: cached ? cached.info : null, error: e.message, checkedAt: cached ? cached.checkedAt : 0, fromCache: !!cached };
      toast(cached ? T('{0} – showing your last saved account info', e.message) : e.message, 5000);
    }).then(renderAccountChip);
  }

  /* ---------- playlists ---------- */
  function usePlaylist(pl) {
    Store.setActive(pl.id);
    api = Api.create(pl);
    account = { loading: false, info: null, error: null, checkedAt: 0, fromCache: false };
    var cached = Store.accountCache();
    if (cached && !pl.demo) account = { loading: false, info: cached.info, error: null, checkedAt: cached.checkedAt, fromCache: true };
    unlocked = {};
    renderAccountChip();
    updateProfile();
    refreshAccount();
  }

  /* ---------- start ---------- */
  /* Older TV engines (Tizen 6 = Chrome 76) don't support flex `gap`: switch on margin fallbacks. */
  function detectFlexGap() {
    var f = document.createElement('div');
    f.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
    f.appendChild(document.createElement('div'));
    f.appendChild(document.createElement('div'));
    document.body.appendChild(f);
    var ok = f.scrollHeight === 1;
    f.parentNode.removeChild(f);
    if (!ok || /[?&]oldtv=1/.test(location.search)) document.documentElement.classList.add('no-flex-gap');
  }

  /* touch: a long press on an item opens its options (like the remote's INFO / Hold OK) */
  var longPressed = false;
  function touchExtras() {
    var timer = null, x0 = 0, y0 = 0;
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    document.addEventListener('touchstart', function (e) {
      clearTimeout(timer); longPressed = false;
      if (e.touches.length !== 1) return;
      var el = e.target.closest && e.target.closest('.focusable');
      if (!el || !Focus.root().contains(el) || el.tagName === 'INPUT') return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
      timer = setTimeout(function () {
        if (!el.isConnected) return;
        longPressed = true;
        if (navigator.vibrate) try { navigator.vibrate(25); } catch (er) {}
        Focus.set(el, { noScroll: true });
        injectKey(K.INFO);
      }, 550);
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      var t = e.touches[0];
      if (t && (Math.abs(t.clientX - x0) > 12 || Math.abs(t.clientY - y0) > 12)) clearTimeout(timer);
    }, { passive: true });
    document.addEventListener('touchend', function () { clearTimeout(timer); setTimeout(function () { longPressed = false; }, 400); }, { passive: true });
    document.addEventListener('touchcancel', function () { clearTimeout(timer); }, { passive: true });
  }

  /* Pointers (LG Magic Remote, air mice, a mouse on Android or a PC): pointing at an item focuses it, the wheel scrolls
     rows and lists (they don't scroll by themselves, the remote moves them). Only real pointer movement counts, so a
     list scrolling under a resting pointer doesn't steal the focus. */
  function pointerExtras() {
    var moved = 0;
    if (Platform.name === "pc") {
      // a right click on an item opens its options (what a remote does with INFO / Hold OK); a click beside a
      // pop-up closes it
      document.addEventListener("contextmenu", function (e) {
        e.preventDefault();
        var el = e.target.closest && e.target.closest(".focusable");
        if (!el || el.tagName === "INPUT" || !Focus.root().contains(el)) return;
        Focus.set(el, { noScroll: true });
        injectKey(K.INFO);
      });
      document.addEventListener("mousedown", function (e) {
        if (
          e.button !== 0 ||
          !e.target.classList ||
          !e.target.classList.contains("modal-wrap")
        )
          return;
        injectKey(K.BACK);
      });
      // the mouse's back button goes back
      document.addEventListener("mouseup", function (e) {
        if (e.button === 3) {
          e.preventDefault();
          injectKey(K.BACK);
        }
      });
    }
    document.addEventListener(
      "mousemove",
      function () {
        moved = Date.now();
      },
      { passive: true }
    );
    document.addEventListener("mouseover", function (e) {
      if (Date.now() - moved > 200) return;
      var el = e.target.closest && e.target.closest(".focusable");
      if (
        !el ||
        el === Focus.current ||
        el.tagName === "INPUT" ||
        !Focus.root().contains(el)
      )
        return;
      Focus.set(el, { noScroll: true });
    });
    document.addEventListener(
      "wheel",
      function (e) {
        var dy = e.deltaY || 0,
          dx = e.deltaX || (e.shiftKey ? dy : 0);
        if (e.deltaMode === 1) {
          dy *= 40;
          dx *= 40;
        } // lines -> pixels
        if (e.shiftKey) dy = 0;
        for (
          var el = e.target;
          el && el !== document.body;
          el = el.parentElement
        ) {
          if (dx && el.scrollWidth > el.clientWidth + 2) {
            el.scrollLeft += dx;
            e.preventDefault();
            return;
          }
          if (
            dy &&
            el.scrollHeight > el.clientHeight + 2 &&
            getComputedStyle(el).overflowY !== "visible"
          ) {
            el.scrollTop += dy;
            e.preventDefault();
            return;
          }
        }
      },
      { passive: false }
    );
  }
  /* errors are kept on the device (the last 5), so a problem on a TV we can't reach can be read later:
     Settings -> About shows them */
  function noteError(msg) {
    try {
      var list = JSON.parse(localStorage.getItem('mdx-errors') || '[]');
      list.unshift(new Date().toISOString().slice(0, 19) + ' ' + String(msg).slice(0, 300));
      localStorage.setItem('mdx-errors', JSON.stringify(list.slice(0, 5)));
    } catch (e) {}
  }
  window.addEventListener('error', function (e) { noteError((e.message || 'error') + ' @ ' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || '')); });
  window.addEventListener('unhandledrejection', function (e) { var r = e.reason; noteError('promise: ' + (r && (r.stack || r.message) || r)); });
  function safe(name, fn) { try { fn(); } catch (e) { noteError(name + ': ' + (e && (e.stack || e.message) || e)); } }
  function start() {
    safe('flex', detectFlexGap);
    safe('fit', fit);
    safe('text-size', applyTextSize);
    window.addEventListener('resize', fit);
    safe('keys', Platform.registerKeys);
    buildSidebar();
    document.addEventListener('keydown', onKeyDown);
    holdOk.on = Platform.name === 'tizen' || Platform.name === 'webos';
    document.addEventListener('keyup', onKeyUp);
    // mouse / pointer support (PC preview, TV pointer remotes)
    document.addEventListener('click', function (e) {
      if (longPressed) { longPressed = false; return; }
      var el = e.target.closest && e.target.closest('.focusable');
      if (!el || !Focus.root().contains(el)) return;
      var wasCurrent = Focus.current === el;
      Focus.set(el, { noScroll: true });
      // touch: on items marked data-tap2 (Live TV channels) the first tap only previews, the second plays
      if (Platform.touch && el.hasAttribute('data-tap2') && !wasCurrent) return;
      Focus.select();
    });
    if (Platform.touch) touchExtras(); else pointerExtras();
    document.addEventListener('visibilitychange', function () { if (document.hidden && App.onHide) App.onHide(); });
    // the internet drops and comes back: say so, and reload a screen that failed meanwhile
    window.addEventListener('offline', function () { toast(T('No internet connection – waiting for it to come back…')); });
    window.addEventListener('online', function () {
      toast(T('Back online'));
      if (document.querySelector('#view .error-box, #view .err-state')) refresh();
      if (api && account && account.error) refreshAccount();
    });
    function tick() { document.getElementById('clock').textContent = fmtClock(); var oc = document.querySelector('.osd-top .clock'); if (oc) oc.textContent = fmtClock(); }
    tick(); setInterval(tick, 10000);
    setInterval(function () { if (api && !document.hidden) refreshAccount(); }, 30 * 60 * 1000);
    var pl = Store.active();
    if (pl) usePlaylist(pl); else renderAccountChip();
    var page = '';
    safe('launch', function () { page = Platform.startPage(); });
    if (page === 'quran') openQuran();
    else go(pl ? 'home' : 'welcome', {}, { reset: true });
    // the "Mdluex Quran" icon pressed while the app is already open
    safe('relaunch', function () { Platform.onRelaunch(function (p) { if (p === 'quran') openQuran(); }); });
    safe('quran-icon', firstQuranIcon);
  }
  /* straight into the Quran, as a Quran app of its own: Back from it closes the app */
  function openQuran() {
    if (window.PlayerUI) PlayerUI.exit();   // a video that was playing stops (nothing happens if none)
    closeSidebar();
    setQuranOnly(true);
    go('quran', {}, { reset: true });
  }
  /* LG: the "Mdluex Quran" icon is added the first time the app runs (Android and Windows add theirs themselves;
     Samsung's comes from the installer). After that only the Settings switch changes it. */
  function firstQuranIcon() {
    if (Platform.name !== 'webos' || localStorage.getItem('mdx-quran-icon-set')) return;
    localStorage.setItem('mdx-quran-icon-set', '1');
    Platform.quranShortcut.set(true);
  }

  return {
    start: start, applyTextSize: applyTextSize, go: go, back: back, views: views, toast: toast, modal: modal, confirm: confirm, menu: menu,
    pinPrompt: pinPrompt, checkPin: checkPin, isLocked: isLocked, unlockCategory: unlockCategory,
    addKeyHandler: addKeyHandler, removeKeyHandler: removeKeyHandler, isBack: isBack, setHints: setHints,
    openSidebar: openSidebar, closeSidebar: closeSidebar, focusView: focusView,
    usePlaylist: usePlaylist, refreshAccount: refreshAccount, describeAccount: describeAccount, renderAccountChip: renderAccountChip,
    showError: showError, refresh: refresh, remember: remember, key: injectKey,
    get api() { return api; },
    get account() { return account; },
    get view() { return currentView; }
  };
})();
