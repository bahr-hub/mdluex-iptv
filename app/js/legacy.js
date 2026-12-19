/* Compatibility for older TV engines (LG webOS 3–5 = Chrome 38–68, Samsung Tizen 4 = Chrome 56).
   Each feature is added only when the engine lacks it, so newer TVs are untouched.
   Based on the old-LG fixes by Kerolosashraf7 (github.com/mdluex/mdluex-iptv/issues/1 and /3). */
/* ---- Tizen 2.x (2015-2016 Samsung TVs, an old WebKit) also lacks these ---- */
(function () {
  /* Promise (a compact implementation of the standard behaviour) */
  if (typeof window.Promise === 'undefined') {
    var asap = function (fn) { setTimeout(fn, 0); };
    var P = function (exec) {
      var self = this; self._s = 0; self._v = undefined; self._q = [];
      function settle(st, v) {
        if (self._s) return;
        if (st === 1 && v && (typeof v === 'object' || typeof v === 'function')) {
          var then; try { then = v.then; } catch (e) { return settle(2, e); }
          if (typeof then === 'function') {
            var once = false;
            try { then.call(v, function (x) { if (!once) { once = true; settle(1, x); } }, function (x) { if (!once) { once = true; settle(2, x); } }); }
            catch (e) { if (!once) { once = true; settle(2, e); } }
            return;
          }
        }
        self._s = st; self._v = v; var q = self._q; self._q = null; asap(function () { q.forEach(run); });
      }
      function run(h) {
        var cb = self._s === 1 ? h.ok : h.no;
        if (typeof cb !== 'function') { (self._s === 1 ? h.res : h.rej)(self._v); return; }
        try { h.res(cb(self._v)); } catch (e) { h.rej(e); }
      }
      self._run = run;
      try { exec(function (v) { settle(1, v); }, function (e) { settle(2, e); }); } catch (e) { settle(2, e); }
    };
    P.prototype.then = function (ok, no) {
      var self = this;
      return new P(function (res, rej) {
        var h = { ok: ok, no: no, res: res, rej: rej };
        if (self._q) self._q.push(h); else asap(function () { self._run(h); });
      });
    };
    P.prototype['catch'] = function (no) { return this.then(null, no); };
    P.resolve = function (v) { return v instanceof P ? v : new P(function (r) { r(v); }); };
    P.reject = function (e) { return new P(function (r, j) { j(e); }); };
    P.all = function (list) {
      return new P(function (res, rej) {
        var out = [], left = list.length; if (!left) { res(out); return; }
        list.forEach(function (p, i) { P.resolve(p).then(function (v) { out[i] = v; if (--left === 0) res(out); }, rej); });
      });
    };
    P.race = function (list) { return new P(function (res, rej) { list.forEach(function (p) { P.resolve(p).then(res, rej); }); }); };
    window.Promise = P;
  }
  /* WeakMap (the keys here are DOM elements: a hidden property on the key is enough) */
  if (typeof window.WeakMap === 'undefined') {
    var n = 0;
    window.WeakMap = function () { this._k = '__wm' + (n++); };
    window.WeakMap.prototype.get = function (k) { return k ? k[this._k] : undefined; };
    window.WeakMap.prototype.set = function (k, v) { if (k) k[this._k] = v; return this; };
    window.WeakMap.prototype.has = function (k) { return !!k && this._k in k; };
    window.WeakMap.prototype['delete'] = function (k) { if (k && this._k in k) { delete k[this._k]; return true; } return false; };
  }
  if (!window.requestAnimationFrame) window.requestAnimationFrame = window.webkitRequestAnimationFrame || function (cb) { return setTimeout(function () { cb(Date.now()); }, 16); };
  if (!window.cancelAnimationFrame) window.cancelAnimationFrame = window.webkitCancelAnimationFrame || clearTimeout;
  try { new CustomEvent('x'); } catch (e) {
    window.CustomEvent = function (type, p) { p = p || {}; var ev = document.createEvent('CustomEvent'); ev.initCustomEvent(type, !!p.bubbles, !!p.cancelable, p.detail); return ev; };
  }
  /* classList.toggle(name, force): old engines ignore "force" */
  var t = document.createElement('i');
  if (t.classList && window.DOMTokenList) {
    t.classList.toggle('x', false);
    if (t.classList.contains('x')) {
      var orig = DOMTokenList.prototype.toggle;
      DOMTokenList.prototype.toggle = function (c, force) {
        if (arguments.length > 1) { if (force) this.add(c); else this.remove(c); return !!force; }
        return orig.call(this, c);
      };
    }
  }
})();

(function () {
  function def(o, k, v) { if (o && !o[k]) Object.defineProperty(o, k, { value: v, writable: true, configurable: true }); }
  def(Array.prototype, 'find', function (fn, t) { for (var i = 0; i < this.length; i++) if (fn.call(t, this[i], i, this)) return this[i]; });
  def(Array.prototype, 'findIndex', function (fn, t) { for (var i = 0; i < this.length; i++) if (fn.call(t, this[i], i, this)) return i; return -1; });
  def(Array.prototype, 'includes', function (x) { return this.indexOf(x) !== -1; });
  def(Array, 'from', function (a) { return Array.prototype.slice.call(a); });
  def(String.prototype, 'includes', function (s, p) { return this.indexOf(s, p) !== -1; });
  def(String.prototype, 'startsWith', function (s, p) { p = p || 0; return this.substr(p, s.length) === s; });
  def(String.prototype, 'endsWith', function (s) { return this.slice(-s.length) === s; });
  function pad(str, len, fill, start) {
    str = String(str); fill = fill === undefined ? ' ' : String(fill);
    if (str.length >= len || !fill) return str;
    var p = ''; while (p.length < len - str.length) p += fill; p = p.slice(0, len - str.length);
    return start ? p + str : str + p;
  }
  def(String.prototype, 'padStart', function (l, f) { return pad(this, l, f, true); });
  def(String.prototype, 'padEnd', function (l, f) { return pad(this, l, f, false); });
  def(Object, 'assign', function (t) {
    for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; if (s != null) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k]; }
    return t;
  });
  def(Object, 'values', function (o) { return Object.keys(o).map(function (k) { return o[k]; }); });
  if (window.NodeList) def(NodeList.prototype, 'forEach', Array.prototype.forEach);
  if (!('isConnected' in Node.prototype)) Object.defineProperty(Node.prototype, 'isConnected', { configurable: true, get: function () { return document.documentElement.contains(this); } });

  /* Chrome < 50: video.play() returns nothing; the app expects a Promise */
  var MP = window.HTMLMediaElement && HTMLMediaElement.prototype, origPlay = MP && MP.play;
  if (origPlay && !MP.__promisePlay) {
    MP.__promisePlay = true;
    MP.play = function () { var r = origPlay.apply(this, arguments); return (r && typeof r.then === 'function') ? r : Promise.resolve(); };
  }

  var EP = Element.prototype;
  def(EP, 'matches', EP.webkitMatchesSelector || EP.msMatchesSelector);
  def(EP, 'closest', function (sel) { var el = this; while (el && el.nodeType === 1) { if (el.matches(sel)) return el; el = el.parentNode; } return null; });
  def(EP, 'remove', function () { if (this.parentNode) this.parentNode.removeChild(this); });

  /* Chrome < 61 ignores scrollIntoView({block: 'nearest'}) and jumps the item to the top every time.
     Scroll each scrollable parent only as much as needed. Screen pixels and layout pixels differ because
     the stage is scaled, so convert with each container's own scale. */
  var cm = /Chrome\/(\d+)/.exec(navigator.userAgent);
  if (cm && +cm[1] < 61 && !EP.__nearestScroll) {
    var nativeSIV = EP.scrollIntoView;
    EP.__nearestScroll = true;
    EP.scrollIntoView = function (arg) {
      if (!arg || typeof arg !== 'object') return nativeSIV.apply(this, arguments);
      for (var p = this.parentNode; p && p.nodeType === 1 && p !== document.documentElement; p = p.parentNode) {
        var canY = p.scrollHeight > p.clientHeight + 1, canX = p.scrollWidth > p.clientWidth + 1;
        if (!canY && !canX) continue;
        var pr = p.getBoundingClientRect(), r = this.getBoundingClientRect();
        var ky = pr.height ? p.offsetHeight / pr.height : 1, kx = pr.width ? p.offsetWidth / pr.width : 1;
        if (canY) {
          if (r.top < pr.top) p.scrollTop -= (pr.top - r.top) * ky;
          else if (r.bottom > pr.bottom) p.scrollTop += Math.min(r.bottom - pr.bottom, r.top - pr.top) * ky;
        }
        if (canX) {
          r = this.getBoundingClientRect();
          if (r.left < pr.left) p.scrollLeft -= (pr.left - r.left) * kx;
          else if (r.right > pr.right) p.scrollLeft += Math.min(r.right - pr.right, r.left - pr.left) * kx;
        }
      }
    };
  }

  var hadAbort = typeof AbortController !== 'undefined';
  var abortErr = function () { var e = new Error('Aborted'); e.name = 'AbortError'; return e; };
  if (typeof AbortController === 'undefined') {
    var Signal = function () { this.aborted = false; this._l = []; this.onabort = null; };
    Signal.prototype.addEventListener = function (t, fn) { if (t === 'abort') this._l.push(fn); };
    Signal.prototype.removeEventListener = function (t, fn) { var i = this._l.indexOf(fn); if (i >= 0) this._l.splice(i, 1); };
    window.AbortController = function () { this.signal = new Signal(); };
    window.AbortController.prototype.abort = function () {
      var s = this.signal; if (s.aborted) return; s.aborted = true;
      var ev = { type: 'abort', target: s };
      s._l.slice().forEach(function (fn) { fn(ev); }); if (s.onabort) s.onabort(ev);
    };
  }

  /* Chrome < 42: no fetch(); an XMLHttpRequest version that honours AbortController */
  /* Chrome 42-65 (Samsung 2018-2019, LG 2018-2020): fetch() exists but knows nothing of AbortController, so a
     request "stopped" after its time limit kept waiting, for as long as the TV's own network limit (minutes on a
     server that does not answer), and everything queued behind it waited too. The request itself can't be
     stopped there, but its promise now ends when it is aborted, so the app moves on. */
  if (typeof window.fetch !== 'undefined' && !hadAbort) {
    var nativeFetch = window.fetch;
    window.fetch = function (url, opts) {
      var sig = opts && opts.signal;
      if (!sig || !sig.addEventListener) return nativeFetch.call(window, url, opts);
      var o = {};
      for (var k in opts) if (k !== 'signal') o[k] = opts[k];
      return new Promise(function (resolve, reject) {
        if (sig.aborted) { reject(abortErr()); return; }
        var onAbort = function () { reject(abortErr()); };
        sig.addEventListener('abort', onAbort);
        nativeFetch.call(window, url, o).then(function (r) { sig.removeEventListener('abort', onAbort); resolve(r); },
          function (e) { sig.removeEventListener('abort', onAbort); reject(e); });
      });
    };
  }
  if (typeof window.fetch === 'undefined') {
    window.fetch = function (url, opts) {
      opts = opts || {};
      return new Promise(function (resolve, reject) {
        var sig = opts.signal;
        if (sig && sig.aborted) return reject(abortErr());
        var xhr = new XMLHttpRequest();
        xhr.open(opts.method || 'GET', String(url), true);
        if (opts.headers) for (var hd in opts.headers) xhr.setRequestHeader(hd, opts.headers[hd]);
        var onAbort = function () { xhr.abort(); reject(abortErr()); };
        if (sig) sig.addEventListener('abort', onAbort);
        var done = function () { if (sig) sig.removeEventListener('abort', onAbort); };
        xhr.onload = function () {
          done();
          var body = xhr.responseText, st = xhr.status || 200;   /* file:// replies report 0 */
          resolve({
            ok: st >= 200 && st < 300, status: st, statusText: xhr.statusText, url: xhr.responseURL || String(url),
            headers: { get: function (n) { return xhr.getResponseHeader(n); } },
            text: function () { return Promise.resolve(body); },
            json: function () { return Promise.resolve().then(function () { return JSON.parse(body); }); }
          });
        };
        xhr.onerror = function () { done(); reject(new TypeError('Network request failed')); };
        xhr.ontimeout = xhr.onerror;
        xhr.send(opts.body == null ? null : opts.body);
      });
    };
  }
})();

/* ---- Old engines without CSS variables (Tizen 2.x): the app's look uses them for every colour. Read the stylesheet
   once, put the real values in place and add it again, so the app looks exactly the same. Newer TVs skip this. ---- */
(function () {
  var hasVars = window.CSS && CSS.supports && CSS.supports('--a', '0');
  if (hasVars) return;
  try {
    var link = document.querySelector('link[href*="app.css"]');
    if (!link) return;
    var x = new XMLHttpRequest();
    x.open('GET', link.getAttribute('href'), false);   // before the first frame: no flash of an unstyled app
    x.send(null);
    var css = x.responseText || '', vars = {}, m, v;
    var root = /:root\s*\{([^}]*)\}/g, re = /(--[\w-]+)\s*:\s*([^;]+);/g;
    while ((m = root.exec(css))) {
      var body = m[1].replace(/\/\*[\s\S]*?\*\//g, '') + ';';
      re.lastIndex = 0;
      while ((v = re.exec(body))) vars[v[1]] = v[2].trim();
    }
    for (var k = 0; k < 4; k++) css = css.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*))?\)/g, function (all, name, fb) { return vars[name] != null ? vars[name] : (fb || ''); });
    css = css.replace(/url\((['"]?)\.\.\//g, 'url($1');   // the paths were relative to the css/ folder
    var st = document.createElement('style'); st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}
})();

/* ---- No CSS grid (and maybe no @supports either): switch on the flexbox versions of the few grid layouts ---- */
(function () {
  var d = document.createElement('div'); d.style.display = 'grid';
  if (d.style.display !== 'grid') document.documentElement.className += ' no-grid';
})();
