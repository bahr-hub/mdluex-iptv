/* Xtream Codes API client with timeouts, retries and caching, plus an offline demo source. */
function ApiError(message, kind) { this.message = message; this.kind = kind; }
ApiError.prototype = Object.create(Error.prototype);

function normalizeServer(s) {
  s = String(s || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
  s = s.replace(/\/(player_api\.php|get\.php|panel_api\.php).*$/i, '');
  return s.replace(/\/+$/, '');
}

function b64(s) {
  if (!s) return '';
  try { return decodeURIComponent(escape(atob(s))); } catch (e) { return s; }
}

var Api = (function () {
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  /* With no internet at all, wait (up to 20 s) for it to come back instead of failing straight away */
  function waitOnline() {
    if (typeof navigator === 'undefined' || navigator.onLine !== false) return Promise.resolve();
    return new Promise(function (res) {
      var t = setTimeout(done, 20000);
      function done() { clearTimeout(t); window.removeEventListener('online', done); res(); }
      window.addEventListener('online', done);
    });
  }
  /* worth trying again: no answer, too slow, an empty reply or a busy server (5xx) — not a wrong login */
  function transient(e) { return e && (e.kind === 'network' || e.kind === 'timeout' || e.kind === 'empty' || (e.kind === 'http' && e.status >= 500)); }

  /* At most two requests to the provider at a time. Many panels ban an address for a while when it sends a burst
     (a flood guard): the app then "can't connect" at all until the ban ends. */
  var running = 0, waiting = [];
  function slot() {
    if (running < 2) { running++; return Promise.resolve(); }
    return new Promise(function (r) { waiting.push(r); });
  }
  function free() { var n = waiting.shift(); if (n) n(); else running--; }
  function limited(fn) {
    return slot().then(function () {
      return fn().then(function (v) { free(); return v; }, function (e) { free(); throw e; });
    });
  }

  /* JSON, also when the panel puts something before it (a byte-order mark, a PHP warning, spaces) */
  function parseLoose(txt) {
    txt = txt.replace(/^﻿/, '');
    try { return JSON.parse(txt); } catch (e) {}
    var i = txt.search(/[\[{]/), j = Math.max(txt.lastIndexOf('}'), txt.lastIndexOf(']'));
    if (i >= 0 && j > i) { try { return JSON.parse(txt.slice(i, j + 1)); } catch (e) {} }
    if (/<html|<!doctype/i.test(txt)) {
      // a web page instead of data: usually a protection page or a wrong address
      throw new ApiError(/cloudflare|just a moment|attention required|captcha/i.test(txt)
        ? T('The server is behind a protection page that apps cannot pass. Ask your provider for another server address.')
        : T('This address answered with a web page, not IPTV data. Check the server address.'), 'parse');
    }
    throw new ApiError(T('Server sent an unreadable reply'), 'parse');
  }
  function httpError(status) {
    var he;
    if (status === 401 || status === 403) he = new ApiError(T('The server refused the connection (error {0}). Check the username and password, or ask your provider if your address is blocked.', status), 'http');
    else if (status === 404) he = new ApiError(T('Nothing found at this address (error 404). Check the server address and port.'), 'http');
    else if (status >= 500) he = new ApiError(T("The provider's server has a problem (error {0}). This is on the provider's side: try again later or ask your provider.", status), 'http');
    else he = new ApiError(T('Server answered with error {0}', status), 'http');
    he.status = status;
    return he;
  }

  function getJSON(url, timeout) {
    return limited(function () { return getJSONNow(url, timeout); });
  }
  function getJSONNow(url, timeout) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, timeout);
    // a second limit of the app's own, for the whole answer: on TVs that cannot stop a request, and for a reply
    // that starts and then stalls, the wait still ends (and the next request in the queue gets its turn)
    var hard, tooLong = new Promise(function (_, rej) {
      hard = setTimeout(function () { var e = new Error('Aborted'); e.name = 'AbortError'; rej(e); }, timeout + 4000);
    });
    return Promise.race([fetch(url, { signal: ctl ? ctl.signal : undefined, cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw httpError(r.status);
        return r.text();
      }), tooLong])
      .then(function (v) { clearTimeout(hard); return v; }, function (e) { clearTimeout(hard); throw e; })
      .then(function (txt) {
        if (!txt || !txt.trim()) throw new ApiError(T('Server sent an empty reply'), 'empty');
        return parseLoose(txt);
      })
      .catch(function (e) {
        if (e instanceof ApiError) throw e;
        if (e && e.name === 'AbortError') throw new ApiError(T('Server took too long to answer'), 'timeout');
        throw new ApiError(T('Cannot reach the server'), 'network');
      })
      .then(function (v) { clearTimeout(timer); return v; }, function (e) { clearTimeout(timer); throw e; });
  }

  function Xtream(pl) {
    this.pl = pl;
    this.base = normalizeServer(pl.server);
    this.cache = {};
  }
  Xtream.prototype.url = function (params) {
    var q = 'username=' + encodeURIComponent(this.pl.username) + '&password=' + encodeURIComponent(this.pl.password);
    Object.keys(params || {}).forEach(function (k) { if (params[k] != null) q += '&' + k + '=' + encodeURIComponent(params[k]); });
    return this.base + '/player_api.php?' + q;
  };
  /* Kept on the device (Cache) so the next start shows them at once; refreshed in the background once older than: */
  var KEEP = {
    get_live_categories: 3600e3, get_vod_categories: 3600e3, get_series_categories: 3600e3,
    get_live_streams: 3600e3, get_vod_streams: 3600e3, get_series: 3600e3,
    get_vod_info: 3 * 86400e3, get_series_info: 15 * 60e3
  };
  /* a short "fingerprint" of a list or a series: when a quiet refresh brings a different one (a new movie, a new
     episode), the screens are told ("mdx-data-changed") and show it without "Update content" */
  function sig(v) {
    if (Array.isArray(v)) {
      var mx = 0;
      for (var i = 0; i < v.length; i++) { var a = +(v[i] && (v[i].added || v[i].last_modified) || 0); if (a > mx) mx = a; }
      return v.length + ':' + mx;
    }
    if (v && v.episodes && typeof v.episodes === 'object') {
      var n = 0; for (var k in v.episodes) n += (v.episodes[k] || []).length;
      return 'e' + n;
    }
    return null;
  }
  function changed(params, before, after) {
    var a = sig(before), b = sig(after);
    if (a == null || b == null || a === b) return;
    try { window.dispatchEvent(new CustomEvent('mdx-data-changed', { detail: { action: params.action, category_id: params.category_id, series_id: params.series_id } })); } catch (e) {}
  }
  /* whole catalogs (tens of MB): refreshed in the background one at a time, and not in the first half minute */
  var bgQueue = Promise.resolve(), started = Date.now();
  function isBig(params) { return !!params && /^get_(vod_streams|series|live_streams)$/.test(params.action) && params.category_id == null; }
  /* A whole catalog arriving is read in one go (a second or more during which a TV answers no key), so it waits
     until the remote has been still for half a minute. */
  var lastKey = Date.now();
  if (typeof document !== 'undefined') document.addEventListener('keydown', function () { lastKey = Date.now(); }, true);
  function whenIdle() {
    return new Promise(function (res) {
      (function look() { if (Date.now() - lastKey > 30000) res(); else setTimeout(look, 5000); })();
    });
  }
  function inBackground(job, big) {
    var wait = Math.max(4000, big ? 30000 - (Date.now() - started) : 0);
    var run = function () { return new Promise(function (r) { setTimeout(r, wait); }).then(big ? whenIdle : null).then(job).catch(function () {}); };
    if (!big) return run();
    bgQueue = bgQueue.then(run);
    return bgQueue;
  }
  /* saving a whole catalog to the device copies it in memory once more: one at a time, a moment later */
  var saveQueue = Promise.resolve();
  function keepOnDevice(key, v, big) {
    if (!big) { Cache.setData(key, v); return; }
    saveQueue = saveQueue.then(function () { return new Promise(function (r) { setTimeout(r, 1500); }); })
      .then(function () { return Cache.setData(key, v); }).catch(function () {});
  }
  Xtream.prototype.diskKey = function (params) {
    return 'x:' + (this.pl.id || '') + ':' + this.base + ':' + this.pl.username + ':' + JSON.stringify(params || {});
  };
  /* The in-memory copies. Whole catalogs stay as long as the app runs; everything else (movie / series details,
     TV guide entries, single categories: asked for just by moving the focus) is limited to the newest SMALL_MAX,
     so a long evening of browsing doesn't fill the TV's memory. dt: when that copy was fetched from the server. */
  var SMALL_MAX = 60;
  Xtream.prototype.put = function (key, entry, params) {
    this.cache[key] = entry;
    if (isBig(params)) return;
    var order = this._order = this._order || [];
    var i = order.indexOf(key); if (i >= 0) order.splice(i, 1);
    order.push(key);
    while (order.length > SMALL_MAX) delete this.cache[order.shift()];
  };
  Xtream.prototype.call = function (params, opts) {
    opts = opts || {};
    var self = this, key = JSON.stringify(params || {}), ttl = opts.ttl == null ? 30 * 60 * 1000 : opts.ttl;
    var c = this.cache[key];
    // (a fresh copy asked for — opts.net — must really ask the server: the in-memory copy is the old one)
    if (c && !opts.net && Date.now() - c.t < ttl) return Promise.resolve(c.v);
    var keep = !opts.net && params && KEEP[params.action];
    var dk = keep && self.diskKey(params);
    self._refreshing = self._refreshing || {};
    // old: get a fresh copy quietly (shown the next time this list or page opens)
    function refreshLater(old, fetchedAt) {
      if (Date.now() - fetchedAt <= keep || self._refreshing[dk]) return;
      self._refreshing[dk] = true;
      inBackground(function () {
        return self.call(params, Object.assign({}, opts, { net: true, retries: 1 })).then(function (v) { delete self._refreshing[dk]; changed(params, old, v); }, function () { delete self._refreshing[dk]; });
      }, isBig(params));
    }
    // Already in memory, and never older than the copy saved on the device: use it. Reading the saved copy again
    // would build a second whole catalog (tens of MB) next to the first, which is how a TV ran out of memory.
    if (keep && c && c.dt && !(opts.fresh && Date.now() - c.dt > opts.fresh)) {
      c.t = Date.now();
      refreshLater(c.v, c.dt);
      return Promise.resolve(c.v);
    }
    if (keep && typeof Cache !== 'undefined') {
      return Cache.getData(dk).then(function (d) {
        if (!d) return self.call(params, Object.assign({}, opts, { net: true }));
        // wanted fresh (a series page: its newest episodes): ask the server first, the saved copy if it is slow or down
        if (opts.fresh && Date.now() - d.t > opts.fresh) {
          return self.call(params, Object.assign({}, opts, { net: true, retries: 1, timeout: 8000 }))
            .then(function (v) { changed(params, d.v, v); return v; }, function () { self.put(key, { t: Date.now(), v: d.v, dt: d.t }, params); return d.v; });
        }
        self.put(key, { t: Date.now(), v: d.v, dt: d.t }, params);
        refreshLater(d.v, d.t);
        return d.v;
      });
    }
    var retries = opts.retries == null ? 3 : opts.retries, timeout = opts.timeout || 15000;
    // a whole catalog (no category) can be many MB: give it time instead of aborting and starting over
    if (params && /^get_(vod_streams|series|live_streams)$/.test(params.action) && params.category_id == null) { timeout = Math.max(timeout, 90000); retries = Math.min(retries, 1); }
    var attempt = 0;
    function run() {
      return waitOnline().then(function () { return getJSON(self.url(params), timeout); }).catch(function (e) {
        // only passing problems are retried: 1 s, 2 s, 4 s (+ a little randomness so many TVs don't retry together).
        // A server error (5xx) is retried once, after 3 s: hammering a struggling panel gets the address banned.
        var max = e && e.kind === 'http' ? Math.min(retries, 1) : retries;
        if (transient(e) && attempt++ < max) return sleep((e.kind === 'http' ? 3000 : 1000 * Math.pow(2, attempt - 1)) + Math.random() * 400).then(run);
        throw e;
      });
    }
    return run().then(function (v) {
      // a whole catalog that came back the same as the one in memory: keep using the one in memory (the screens
      // already hold it), so there are never two copies of it
      var same = isBig(params) && c && sig(c.v) === sig(v);
      if (same) v = c.v;
      if (ttl > 0) self.put(key, { t: Date.now(), v: v, dt: Date.now() }, params);
      if (params && KEEP[params.action] && typeof Cache !== 'undefined') keepOnDevice(self.diskKey(params), v, isBig(params));
      return v;
    }, function (e) {
      // the connection dropped, but this list was loaded before: keep showing it instead of an error
      if (c && transient(e)) return c.v;
      throw e;
    });
  };

  /* Account check: retries harder because this is what decides if the user gets in. */
  Xtream.prototype.account = function () {
    var self = this;
    function check(d) {
      if (!d || typeof d !== 'object' || !d.user_info) throw new ApiError(T('Server reply had no account information'), 'noinfo');
      // the account only allows HLS: use it for live TV on this server (unless a format was already found to work)
      var f = d.user_info.allowed_output_formats;
      if (Array.isArray(f) && f.length && f.indexOf('ts') < 0 && f.indexOf('m3u8') >= 0 && !self.savedLiveFormat()) self.setLiveFormat('m3u8');
      return d;
    }
    return this.call({}, { ttl: 0, retries: 3, timeout: 20000 }).then(check, function (e) {
      // no answer at all: maybe the server only speaks the other protocol (http <-> https) — try it once and keep it
      if (!(e.kind === 'network' || e.kind === 'timeout') || self._swapped) throw e;
      var other = /^https:/i.test(self.base) ? self.base.replace(/^https:/i, 'http:') : self.base.replace(/^http:/i, 'https:');
      var orig = self.base; self.base = other; self._swapped = true;
      return self.call({}, { ttl: 0, retries: 1, timeout: 15000 }).then(check, function () { self.base = orig; throw e; });
    });
  };
  /* Live TV format that works on this server (TS or HLS), found by the player and kept per server and user.
     Some providers now answer a .ts address with HLS (often with pieces named .js): TS players can't play that. */
  Xtream.prototype.fmtKey = function () { return 'mdx-livefmt:' + normalizeServer(this.pl.server) + ':' + this.pl.username; };
  Xtream.prototype.savedLiveFormat = function () { try { return localStorage.getItem(this.fmtKey()); } catch (e) { return null; } };
  Xtream.prototype.setLiveFormat = function (f) { try { if (f) localStorage.setItem(this.fmtKey(), f); else localStorage.removeItem(this.fmtKey()); } catch (e) {} };
  Xtream.prototype.liveFormat = function () { return this.savedLiveFormat() || Store.settings().liveFormat; };
  function arr(v) { return Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.keys(v).map(function (k) { return v[k]; }) : []); }
  Xtream.prototype.liveCategories = function () { return this.call({ action: 'get_live_categories' }).then(arr); };
  Xtream.prototype.vodCategories = function () { return this.call({ action: 'get_vod_categories' }).then(arr); };
  Xtream.prototype.seriesCategories = function () { return this.call({ action: 'get_series_categories' }).then(arr); };
  Xtream.prototype.liveStreams = function (cat) { return this.call({ action: 'get_live_streams', category_id: cat }).then(arr); };
  Xtream.prototype.vodStreams = function (cat) { return this.call({ action: 'get_vod_streams', category_id: cat }).then(arr); };
  Xtream.prototype.series = function (cat) { return this.call({ action: 'get_series', category_id: cat }).then(arr); };
  Xtream.prototype.vodInfo = function (id) { return this.call({ action: 'get_vod_info', vod_id: id }, { ttl: 30 * 60 * 1000 }); };
  Xtream.prototype.seriesInfo = function (id) { return this.call({ action: 'get_series_info', series_id: id }, { ttl: 5 * 60 * 1000, fresh: 10 * 60 * 1000 }); };
  Xtream.prototype.shortEpg = function (id) {
    // the TV guide of the channel under the focus never stands in the way of a list or a page: when requests are
    // already waiting for their turn, it is skipped (it is asked again the next time the channel is focused)
    var k = JSON.stringify({ action: 'get_short_epg', stream_id: id, limit: 4 });
    if (waiting.length && !this.cache[k]) return Promise.resolve([]);
    return this.call({ action: 'get_short_epg', stream_id: id, limit: 4 }, { ttl: 5 * 60 * 1000, retries: 0, timeout: 8000 })
      .then(function (d) {
        return arr(d && d.epg_listings).map(function (e) {
          return {
            title: b64(e.title), desc: b64(e.description),
            start: Number(e.start_timestamp) * 1000, end: Number(e.stop_timestamp) * 1000
          };
        });
      }).catch(function () { return []; });
  };
  Xtream.prototype.liveUrl = function (s, fmt) {
    return this.base + '/live/' + encodeURIComponent(this.pl.username) + '/' + encodeURIComponent(this.pl.password) + '/' + s.stream_id + '.' + (fmt || 'ts');
  };
  Xtream.prototype.movieUrl = function (id, ext) {
    return this.base + '/movie/' + encodeURIComponent(this.pl.username) + '/' + encodeURIComponent(this.pl.password) + '/' + id + '.' + (ext || 'mp4');
  };
  Xtream.prototype.episodeUrl = function (id, ext) {
    return this.base + '/series/' + encodeURIComponent(this.pl.username) + '/' + encodeURIComponent(this.pl.password) + '/' + id + '.' + (ext || 'mp4');
  };

  /* ------------------------------------------------------------------ */
  /* Demo source: same interface, generated content, no network needed. */
  /* ------------------------------------------------------------------ */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function art(title, w, h, sub) {
    var x = hash(title), h1 = x % 360, h2 = (h1 + 40 + (x >> 8) % 80) % 360;
    var words = title.split(' '), lines = [], line = '';
    words.forEach(function (wd) { if ((line + ' ' + wd).trim().length > (w > h ? 18 : 11)) { lines.push(line.trim()); line = wd; } else line += ' ' + wd; });
    lines.push(line.trim());
    // demo artwork: title painted near the top (the app shows its own name label at the bottom)
    var fs = w > h ? 34 : 30, y0 = (sub ? 80 : 50) + fs * 0.5;
    var txt = lines.map(function (l, i) {
      return '<text x="20" y="' + (y0 + i * (fs + 4)) + '" font-family="Arial" font-weight="900" font-size="' + fs + '" fill="#fff">' +
        l.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</text>';
    }).join('');
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(' + h1 + ',70%,45%)"/>' +
      '<stop offset="1" stop-color="hsl(' + h2 + ',70%,12%)"/></linearGradient></defs>' +
      '<rect width="100%" height="100%" fill="url(#g)"/>' +
      '<circle cx="' + (w * 0.75) + '" cy="' + (h * 0.3) + '" r="' + (Math.min(w, h) * 0.35) + '" fill="rgba(255,255,255,.08)"/>' +
      (sub ? '<text x="20" y="40" font-family="Arial" font-size="20" fill="rgba(255,255,255,.7)">' + sub + '</text>' : '') +
      txt + '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  var A = ['Silent', 'Crimson', 'Last', 'Golden', 'Broken', 'Hidden', 'Midnight', 'Northern', 'Iron', 'Desert', 'Electric', 'Lost', 'Wild', 'Paper', 'Glass'];
  var B = ['Harbor', 'Empire', 'Signal', 'River', 'Kingdom', 'Protocol', 'Garden', 'Horizon', 'Code', 'Storm', 'Frontier', 'Letters', 'Orbit', 'Lanterns', 'Tide'];
  function title(seed) { return 'The ' + A[seed % A.length] + ' ' + B[(seed * 7 + 3) % B.length]; }
  var PLOT = 'When an unexpected discovery turns ordinary lives upside down, a small group must decide how far they will go to protect the people they love - and what they are willing to lose along the way.';

  function Demo() {
    var now = Date.now() / 1000;
    this.liveCats = ['News', 'Sports', 'Movies 24/7', 'Kids', 'Music', 'Documentary', 'Adult XXX'].map(function (n, i) { return { category_id: String(i + 1), category_name: n }; });
    this.vodCats = ['Action', 'Comedy', 'Drama', 'Sci-Fi', 'Family', 'Thriller', 'Arabic Movies'].map(function (n, i) { return { category_id: String(i + 11), category_name: n }; });
    this.seriesCats = ['Drama Series', 'Comedy Series', 'Crime', 'Kids Series'].map(function (n, i) { return { category_id: String(i + 21), category_name: n }; });
    var live = [], num = 1;
    this.liveCats.forEach(function (c, ci) {
      for (var i = 0; i < 14; i++) {
        var name = c.category_name.replace(/ .*/, '') + ' ' + (['One', 'HD', 'Plus', 'Max', 'Prime', 'Live', 'World'][i % 7]) + ' ' + (i + 1);
        live.push({ num: num, stream_id: 1000 + num, name: name, category_id: c.category_id, stream_icon: art(name, 300, 180), epg_channel_id: 'x' });
        num++;
      }
    });
    this.live = live;
    var vod = [];
    this.vodCats.forEach(function (c, ci) {
      for (var i = 0; i < 18; i++) {
        var s = ci * 18 + i, t = title(s) + (i % 3 === 0 ? '' : ' ' + (i % 3 + 1));
        vod.push({ stream_id: 5000 + s, name: t, category_id: c.category_id, stream_icon: art(t, 460, 690),
          rating: (6 + (s % 30) / 10).toFixed(1), added: String(Math.floor(now - s * 86400)), container_extension: 'mp4', year: 2015 + s % 11 });
      }
    });
    this.vod = vod;
    var series = [];
    this.seriesCats.forEach(function (c, ci) {
      for (var i = 0; i < 12; i++) {
        var s = 100 + ci * 12 + i, t = title(s);
        series.push({ series_id: 8000 + s, name: t, category_id: c.category_id, cover: art(t, 460, 690),
          rating: (7 + (s % 25) / 10).toFixed(1), last_modified: String(Math.floor(now - s * 43200)), plot: PLOT, genre: c.category_name.replace(' Series', ''), releaseDate: String(2016 + s % 9) });
      }
    });
    this.seriesList = series;
  }
  // demo "trailers": the Mdluex Industries videos stand in for real trailers
  function demoTrailer(n) {
    var v = (typeof CHANNEL_SNAPSHOT !== 'undefined' && CHANNEL_SNAPSHOT.videos) || [];
    return v.length ? v[(n % (v.length - 1)) + 1].id : '';
  }
  function filt(list, cat) { return Promise.resolve(cat ? list.filter(function (x) { return x.category_id === String(cat); }) : list.slice()); }
  Demo.prototype.isDemo = true;
  Demo.prototype.account = function () {
    var exp = Math.floor(Date.now() / 1000) + 23 * 86400;
    return new Promise(function (res) {
      setTimeout(function () {
        res({ user_info: { username: 'demo', auth: 1, status: 'Active', exp_date: String(exp), is_trial: '0', active_cons: '0', max_connections: '2', created_at: String(exp - 340 * 86400) },
          server_info: { url: 'demo', timezone: 'Africa/Cairo' } });
      }, 400);
    });
  };
  Demo.prototype.liveCategories = function () { return Promise.resolve(this.liveCats); };
  Demo.prototype.vodCategories = function () { return Promise.resolve(this.vodCats); };
  Demo.prototype.seriesCategories = function () { return Promise.resolve(this.seriesCats); };
  Demo.prototype.liveStreams = function (c) { return filt(this.live, c); };
  Demo.prototype.vodStreams = function (c) { return filt(this.vod, c); };
  Demo.prototype.series = function (c) { return filt(this.seriesList, c); };
  Demo.prototype.vodInfo = function (id) {
    var v = this.vod.find(function (x) { return String(x.stream_id) === String(id); });
    return Promise.resolve({ info: { plot: PLOT, genre: 'Drama, Adventure', director: 'A. Director', cast: 'Actor One, Actor Two, Actor Three',
      releasedate: String(v.year), duration_secs: 5400 + (id % 40) * 60, rating: v.rating, backdrop_path: [art(v.name, 1920, 1080)], movie_image: v.stream_icon,
      youtube_trailer: demoTrailer(Number(id)) },
      movie_data: { stream_id: v.stream_id, name: v.name, container_extension: 'mp4' } });
  };
  Demo.prototype.seriesInfo = function (id) {
    var s = this.seriesList.find(function (x) { return String(x.series_id) === String(id); });
    var episodes = {}, seasons = [];
    for (var se = 1; se <= 3; se++) {
      seasons.push({ season_number: se, name: 'Season ' + se });
      episodes[se] = [];
      for (var e = 1; e <= 8; e++) {
        var eid = id * 100 + se * 10 + e;
        episodes[se].push({ id: String(eid), episode_num: e, season: se, title: 'Episode ' + e + ' - ' + title(eid % 97), container_extension: 'mp4',
          info: { duration_secs: 2400 + e * 60, plot: PLOT, movie_image: art(s.name + ' ' + se + 'x' + e, 480, 270, 'S' + se + ' E' + e) } });
      }
    }
    return Promise.resolve({ info: { name: s.name, cover: s.cover, plot: s.plot, genre: s.genre, releaseDate: s.releaseDate, rating: s.rating,
      cast: 'Actor One, Actor Two', backdrop_path: [art(s.name, 1920, 1080)], youtube_trailer: demoTrailer(Number(id)) }, seasons: seasons, episodes: episodes });
  };
  Demo.prototype.shortEpg = function (id) {
    var t = Date.now(), slot = 3600000, start = Math.floor(t / slot) * slot, list = [];
    for (var i = 0; i < 3; i++) list.push({ title: title(id + i), desc: PLOT, start: start + i * slot, end: start + (i + 1) * slot });
    return Promise.resolve(list);
  };
  Demo.prototype.liveUrl = function (s) { return 'demo://live/' + s.stream_id; };
  Demo.prototype.movieUrl = function (id) { return 'demo://movie/' + id; };
  Demo.prototype.episodeUrl = function (id) { return 'demo://episode/' + id; };

  /* ------------------------------------------------------------------ */
  /* 18+ filter: Settings → "Hide 18+ and adult content" takes such categories and titles out of every list.
     Categories by name; titles by being in such a category, by their name, or (when details are known) their age rating. */
  var ADULT_CAT = /(^|[^a-z])(adults?|xxx|porn\w*|sex|erotic\w*)([^a-z]|$)|18\s*\+|\+\s*18|للكبار|للبالغين|إباحي/i;
  var ADULT_ITEM = /(^|[^a-z])(xxx|porn\w*|erotic\w*)([^a-z]|$)|18\s*\+|\+\s*18|[\[(]\s*18\s*[\])]|للكبار|للبالغين|إباحي/i;
  function hideAdult() { return typeof Store !== 'undefined' && !!Store.settings().hideAdult; }
  function adultRating(info) {
    if (!info || typeof info !== 'object') return false;
    var v = [info.age, info.mpaa_rating, info.mpaa, info.certification, info.rated, info.content_rating].filter(Boolean).join(' ');
    return /NC-?17|TV-?MA|(^|[^a-z])x{1,3}([^a-z]|$)|(^|\D)(18|21)\s*\+?(\D|$)/i.test(v);
  }
  function isAdult(item, info, api) {
    if (item) {
      if (ADULT_ITEM.test(item.name || '')) return true;
      var c = item.cat != null ? String(item.cat) : null, ac = api && api.adultCats;
      if (c && ac && Object.keys(ac).some(function (k) { return ac[k] && ac[k][c]; })) return true;
    }
    return adultRating(info);
  }
  function withAdultFilter(a) {
    var kinds = { live: ['liveCategories', 'liveStreams'], vod: ['vodCategories', 'vodStreams'], series: ['seriesCategories', 'series'] };
    a.adultCats = {};
    Object.keys(kinds).forEach(function (k) {
      var cm = kinds[k][0], sm = kinds[k][1], rawC = a[cm], rawS = a[sm];
      if (typeof rawC !== 'function' || typeof rawS !== 'function') return;
      function cats() {
        return rawC.call(a).then(function (list) {
          var ids = {};
          list.forEach(function (c) { if (ADULT_CAT.test(c.category_name || '')) ids[String(c.category_id)] = 1; });
          a.adultCats[k] = ids;
          return list;
        });
      }
      a[cm] = function () {
        return cats().then(function (list) { return hideAdult() ? list.filter(function (c) { return !a.adultCats[k][String(c.category_id)]; }) : list; });
      };
      a[sm] = function (cat) {
        var args = arguments;
        if (!hideAdult()) return rawS.apply(a, args);
        if (cat != null && a.adultCats[k] && a.adultCats[k][String(cat)]) return Promise.resolve([]);
        return Promise.all([a.adultCats[k] ? null : cats().catch(function () {}), rawS.apply(a, args)]).then(function (r) {
          var ids = a.adultCats[k] || {};
          return r[1].filter(function (x) { return !ids[String(x.category_id)] && !ADULT_ITEM.test(x.name || ''); });
        });
      };
    });
    return a;
  }

  function create(pl) {
    var a = pl && pl.demo ? new Demo() : pl && pl.type === 'stalker' && typeof Stalker !== 'undefined' ? new Stalker.Portal(pl) : new Xtream(pl);
    return withAdultFilter(a);
  }

  return { create: create, ApiError: ApiError, normalizeServer: normalizeServer, isAdult: isAdult };
})();
