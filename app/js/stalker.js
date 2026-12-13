/* Stalker (MAG) portals: the same interface as an Xtream provider (see api.js), so every screen works unchanged.
   A portal knows the device by its MAC address, sent in a cookie. Browsers (and so Samsung / LG apps) are not allowed
   to send that cookie, so this works on Android, where the app's own network code does the requests. Samsung and LG
   use a portal through Mdluex IPTV Server, which logs in for them and serves it as an ordinary Xtream account.
   Play addresses are made at play time (create_link): items carry the portal's command in their id, and the player
   asks resolve('stalker:…') for the real address just before playing. */
var Stalker = (function () {
  var UA = 'Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG200 stbapp ver: 2 rev: 250 Safari/533.3';

  function supported() { return (typeof MdxNative !== 'undefined' && !!MdxNative.http) || typeof MdxPC !== 'undefined'; }

  /* ---- the app's own requests on Android (MdxNative.http → window.__mdxHttp) ---- */
  var waiting = {}, seq = 0;
  window.__mdxHttp = function (id, status, body) {
    var w = waiting[id]; if (!w) return;
    delete waiting[id]; clearTimeout(w.t);
    w.done(Number(status), body == null ? '' : String(body));
  };
  function http(url, headers, timeout) {
    return new Promise(function (res, rej) {
      var id = 'h' + (++seq);
      waiting[id] = {
        t: setTimeout(function () { delete waiting[id]; rej(new Api.ApiError(T('Server took too long to answer'), 'timeout')); }, (timeout || 20000) + 2000),
        done: function (st, body) {
          if (st <= 0) rej(new Api.ApiError(T('Cannot reach the server'), 'network'));
          else res({ status: st, body: body });
        }
      };
      if (typeof MdxPC !== 'undefined') {   // Windows: the helper makes it (/fetch)
        var x = new XMLHttpRequest();
        x.open('POST', 'http://127.0.0.1:' + MdxPC.port + '/fetch', true);
        x.onload = function () { var r = {}; try { r = JSON.parse(x.responseText); } catch (e) {} window.__mdxHttp(id, r.status || 0, r.body || ''); };
        x.onerror = function () { window.__mdxHttp(id, 0, ''); };
        x.send(JSON.stringify({ url: url, headers: headers || {}, timeout: timeout || 20000 }));
        return;
      }
      try { MdxNative.http(id, url, JSON.stringify(headers || {}), timeout || 20000); }
      catch (e) { delete waiting[id]; rej(new Api.ApiError(T('Cannot reach the server'), 'network')); }
    });
  }

  /* ids carry what is needed to play: kind, portal id and the portal's command (base64url, safe in keys) */
  function enc(s) { try { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } catch (e) { return ''; } }
  function dec(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; try { return decodeURIComponent(escape(atob(s))); } catch (e) { return ''; } }
  function makeId(kind, pid, payload) { return kind + String(pid).replace(/[^A-Za-z0-9]/g, '') + '.' + enc(payload); }
  function readId(id) {
    var m = /^([LMSE])([A-Za-z0-9]*)\.(.*)$/.exec(String(id || ''));
    return m ? { kind: m[1], pid: m[2], payload: dec(m[3]) } : null;
  }

  function normalizeMac(m) {
    var hex = String(m || '').toUpperCase().replace(/[^0-9A-F]/g, '');
    return hex.length === 12 ? hex.match(/../g).join(':') : String(m || '').trim().toUpperCase();
  }
  function portalBase(url) {
    var u = Api.normalizeServer(url);
    var m = /^(https?:\/\/[^\/]+)(\/.*)?$/i.exec(u) || [u, u, ''];
    return { origin: m[1], sp: /stalker_portal/i.test(m[2] || '') };
  }

  function Portal(pl) {
    this.pl = pl;
    this.mac = normalizeMac(pl.mac || pl.username);
    var b = portalBase(pl.server);
    this.origin = b.origin;
    this.endpoints = b.sp ? [b.origin + '/stalker_portal/server/load.php', b.origin + '/portal.php'] : [b.origin + '/portal.php', b.origin + '/stalker_portal/server/load.php'];
    this.endpoint = null; this.token = null; this.cache = {}; this.items = {};
    this.isStalker = true;
  }
  Portal.prototype.headers = function () {
    var h = {
      'User-Agent': UA, 'X-User-Agent': 'Model: MAG250; Link: WiFi',
      'Cookie': 'mac=' + encodeURIComponent(this.mac) + '; stb_lang=en; timezone=UTC',
      'Referer': this.origin + (/stalker_portal/.test(this.endpoint || '') ? '/stalker_portal/c/' : '/c/'),
      'Accept': '*/*'
    };
    if (this.token) h.Authorization = 'Bearer ' + this.token;
    return h;
  };
  Portal.prototype.raw = function (endpoint, params, timeout) {
    var q = Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&') + '&JsHttpRequest=1-xml';
    return http(endpoint + '?' + q, this.headers(), timeout).then(function (r) {
      if (r.status === 401 || r.status === 403) { var e = new Api.ApiError(T('The portal did not accept this MAC address.'), 'auth'); e.status = r.status; throw e; }
      if (r.status >= 400) { var he = new Api.ApiError(T('Server answered with error {0}', r.status), 'http'); he.status = r.status; throw he; }
      var d;
      try { d = JSON.parse(r.body); } catch (e) { throw new Api.ApiError(T('Server sent an unreadable reply'), 'parse'); }
      return d && d.js !== undefined ? d.js : d;
    });
  };
  /* log in: find the portal's address, get a token, then introduce the "set-top box" */
  Portal.prototype.login = function () {
    var self = this;
    if (self._login) return self._login;
    var list = self.endpoint ? [self.endpoint] : self.endpoints, i = 0;
    function next(lastErr) {
      if (i >= list.length) return Promise.reject(lastErr || new Api.ApiError(T('Cannot reach the server'), 'network'));
      var ep = list[i++];
      self.token = null; self.endpoint = ep;
      return self.raw(ep, { type: 'stb', action: 'handshake', token: '' }).then(function (js) {
        if (!js || !js.token) throw new Api.ApiError(T('The portal did not accept this MAC address.'), 'auth');
        self.token = js.token;
        return self.raw(ep, { type: 'stb', action: 'get_profile', hd: 1, ver: 'ImageDescription: 0.2.18-r23-250; PORTAL version: 5.6.1', num_banks: 2, stb_type: 'MAG250', image_version: 218, auth_second_step: 1, hw_version: '1.7-BD-00', not_valid_token: 0 })
          .then(function (p) { self.profile = p || {}; }, function () { self.profile = {}; });
      }).then(null, next);
    }
    self._login = next().then(function () { return self; }, function (e) { self._login = null; throw e; });
    return self._login;
  };
  /* one portal request (logs in first, logs in again once if the token went stale) */
  Portal.prototype.req = function (params, timeout) {
    var self = this;
    return self.login().then(function () { return self.raw(self.endpoint, params, timeout); }).then(null, function (e) {
      if (e.kind !== 'auth' && e.kind !== 'parse') throw e;
      self._login = null;
      return self.login().then(function () { return self.raw(self.endpoint, params, timeout); });
    });
  };
  /* cached on the device like Xtream lists (Cache), refreshed after `keep` ms */
  Portal.prototype.kept = function (key, keep, load) {
    var self = this, mem = self.cache[key];
    if (mem) return Promise.resolve(mem);
    var dk = 's:' + (self.pl.id || '') + ':' + self.origin + ':' + self.mac + ':' + key;
    function fresh() { return load().then(function (v) { self.cache[key] = v; if (typeof Cache !== 'undefined') Cache.setData(dk, v); return v; }); }
    if (typeof Cache === 'undefined') return fresh();
    return Cache.getData(dk).then(function (d) {
      if (!d) return fresh();
      self.cache[key] = d.v;
      if (Date.now() - d.t > keep) setTimeout(function () { delete self.cache[key]; fresh().then(null, function () { self.cache[key] = d.v; }); }, 4000);
      return d.v;
    });
  };
  /* every page of a paged list (14 items a page is common), four at a time */
  Portal.prototype.pages = function (params, maxPages) {
    var self = this;
    return self.req(Object.assign({}, params, { p: 1 })).then(function (first) {
      first = first || {};
      var out = (first.data || []).slice(), per = Number(first.max_page_items) || (first.data || []).length || 14;
      var total = Math.min(Number(first.total_items) || out.length, per * (maxPages || 200));
      var pagesLeft = [];
      for (var p = 2; (p - 1) * per < total; p++) pagesLeft.push(p);
      return new Promise(function (res) {
        var results = {}, left = pagesLeft.length;
        if (!left) { res(out); return; }
        function go() {
          var p = pagesLeft.shift(); if (p == null) return;
          self.req(Object.assign({}, params, { p: p })).then(function (js) { results[p] = (js && js.data) || []; }, function () { results[p] = []; })
            .then(function () { if (--left === 0) { Object.keys(results).sort(function (a, b) { return a - b; }).forEach(function (k) { out = out.concat(results[k]); }); res(out); } else go(); });
        }
        for (var i = 0; i < 4; i++) go();
      });
    });
  };

  /* ---------- account ---------- */
  var MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  /* a date as portals write it: 2026-12-31 23:59:59, 31.12.2026, 31/12/2026, December 31, 2026, 12:00 am, or Unix
     seconds. Milliseconds, or NaN when it is not a date (0000-00-00 means unlimited). */
  function readDate(v) {
    var s = String(v == null ? '' : v).trim(), m;
    if (!s || /^0000/.test(s)) return NaN;
    if (/^\d{9,10}$/.test(s)) return +s * 1000;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s))) return new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 23), +(m[5] || 59), +(m[6] || 0)).getTime();
    if ((m = /^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})/.exec(s))) return new Date(+m[3], m[2] - 1, +m[1], 23, 59).getTime();
    if ((m = /([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2})\s*([ap]m)?)?/i.exec(s)) && MONTHS[m[1].toLowerCase()] != null) {
      var hr = m[4] != null ? +m[4] % 12 + (/pm/i.test(m[6] || '') ? 12 : 0) : 23;
      if (m[4] != null && !m[6]) hr = +m[4];
      return new Date(+m[3], MONTHS[m[1].toLowerCase()], +m[2], hr, m[5] != null ? +m[5] : 59).getTime();
    }
    return NaN;
  }
  Portal.prototype.account = function () {
    var self = this;
    if (!supported()) return Promise.reject(new Api.ApiError(T('On this TV, Stalker portals work through Mdluex IPTV Server.'), 'unsupported'));
    if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(self.mac)) return Promise.reject(new Api.ApiError(T('The MAC address should look like 00:1A:79:12:34:56.'), 'auth'));
    self._login = null;
    return self.login().then(function () {
      return self.req({ type: 'account_info', action: 'get_main_info' }).then(null, function () { return {}; });
    }).then(function (info) {
      info = info || {};
      var p = self.profile || {};
      // portals keep the end date in different places and forms (one even in the "phone" field)
      var t = [info.end_date, info.expire_billing_date, info.tariff_expired_date, p.expire_billing_date, p.tariff_expired_date, info.expire_date].map(readDate)
        .concat([info.phone, p.phone].map(function (v) { return /^\s*[\d+()\s-]*$/.test(String(v || '')) ? NaN : readDate(v); }))
       .filter(function (x) { return x > 0; })[0];
      if (String(p.status) === '1' || p.blocked === '1') throw new Api.ApiError(T('The portal says this device is blocked or not activated.'), 'auth');
      return { user_info: { auth: 1, status: 'Active', exp_date: t ? Math.floor(t / 1000) : null, max_connections: '1', active_cons: '0', username: self.mac },
        server_info: { url: self.origin } };
    });
  };

  /* ---------- live ---------- */
  Portal.prototype.liveCategories = function () {
    return this.kept('genres', 3 * 3600e3, function () { return this.req({ type: 'itv', action: 'get_genres' }); }.bind(this)).then(function (g) {
      return (g || []).filter(function (x) { return x && x.id !== '*'; }).map(function (x) { return { category_id: String(x.id), category_name: x.title || x.name || '' }; });
    });
  };
  Portal.prototype.allChannels = function () {
    var self = this;
    return self.kept('channels', 3 * 3600e3, function () {
      return self.req({ type: 'itv', action: 'get_all_channels' }, 60000).then(function (js) {
        var d = (js && js.data) || js || [];
        if (Array.isArray(d) && d.length) return d;
        return self.pages({ type: 'itv', action: 'get_ordered_list', genre: '*', fav: 0, sortby: 'number' });
      }).then(function (list) {
        return (list || []).map(function (c) {
          return { stream_id: makeId('L', c.id, c.cmd || ''), num: Number(c.number) || 0, name: c.name, stream_icon: c.logo || '', category_id: String(c.tv_genre_id || ''), epg_id: String(c.id) };
        });
      });
    });
  };
  Portal.prototype.liveStreams = function (cat) {
    return this.allChannels().then(function (all) { return cat == null ? all : all.filter(function (c) { return c.category_id === String(cat); }); });
  };
  Portal.prototype.shortEpg = function (id) {
    var r = readId(id); if (!r) return Promise.resolve([]);
    return this.req({ type: 'itv', action: 'get_short_epg', ch_id: r.pid, size: 4 }, 8000).then(function (js) {
      return (js || []).map(function (e) {
        return { title: e.name || '', desc: e.descr || '', start: Number(e.start_timestamp) * 1000, end: Number(e.stop_timestamp) * 1000 };
      });
    }).then(null, function () { return []; });
  };

  /* ---------- movies ---------- */
  function movieOf(x, kind) {
    return { stream_id: makeId('M', x.id, x.cmd || ''), name: x.name || x.o_name || '', stream_icon: x.screenshot_uri || x.cover_big || x.cover || '',
      container_extension: 'mp4', rating: x.rating_imdb || x.rating_kinopoisk || '', added: x.added ? Date.parse(String(x.added).replace(' ', 'T')) / 1000 : 0,
      year: x.year || '', category_id: String(x.category_id || ''), _x: x };
  }
  Portal.prototype.vodCategories = function () {
    return this.kept('vodcats', 3 * 3600e3, function () { return this.req({ type: 'vod', action: 'get_categories' }); }.bind(this)).then(function (g) {
      return (g || []).filter(function (x) { return x && x.id !== '*'; }).map(function (x) { return { category_id: String(x.id), category_name: x.title || x.name || '' }; });
    });
  };
  Portal.prototype.vodList = function (cat) {
    var self = this, c = cat == null ? '*' : String(cat);
    return self.kept('vod:' + c, 3 * 3600e3, function () {
      return self.pages({ type: 'vod', action: 'get_ordered_list', category: c, sortby: 'added', fav: 0 }, c === '*' ? 40 : 200);
    });
  };
  Portal.prototype.vodStreams = function (cat) {
    var self = this;
    return self.vodList(cat).then(function (list) {
      return list.filter(function (x) { return String(x.is_series) !== '1'; }).map(function (x) {
        var m = movieOf(x); self.items[m.stream_id] = x; delete m._x; return m;
      });
    });
  };
  Portal.prototype.vodInfo = function (id) {
    var x = this.items[id] || {}, r = readId(id);
    return Promise.resolve({
      info: { plot: x.description || '', genre: x.genres_str || '', director: x.director || '', cast: x.actors || '', releasedate: x.year || '',
        rating: x.rating_imdb || '', duration_secs: x.time ? Number(x.time) * 60 : 0, movie_image: x.screenshot_uri || '' },
      movie_data: { stream_id: id, name: x.name || '', container_extension: 'mp4', _pid: r && r.pid }
    });
  };

  /* ---------- series: the portal's "series" section when it has one, else the VOD items marked as series ---------- */
  Portal.prototype.seriesType = function () {
    var self = this;
    if (self._stype) return self._stype;
    self._stype = self.req({ type: 'series', action: 'get_categories' }).then(function (g) {
      return Array.isArray(g) && g.length ? { type: 'series', cats: g } : { type: 'vod', cats: null };
    }, function () { return { type: 'vod', cats: null }; });
    return self._stype;
  };
  Portal.prototype.seriesCategories = function () {
    var self = this;
    return self.seriesType().then(function (st) {
      if (!st.cats) return self.vodCategories();
      return st.cats.filter(function (x) { return x && x.id !== '*'; }).map(function (x) { return { category_id: String(x.id), category_name: x.title || x.name || '' }; });
    });
  };
  Portal.prototype.series = function (cat) {
    var self = this;
    return self.seriesType().then(function (st) {
      var c = cat == null ? '*' : String(cat);
      var load = st.type === 'series'
        ? self.kept('series:' + c, 3 * 3600e3, function () { return self.pages({ type: 'series', action: 'get_ordered_list', category: c, sortby: 'added', fav: 0 }, c === '*' ? 40 : 200); })
        : self.vodList(cat).then(function (l) { return l.filter(function (x) { return String(x.is_series) === '1'; }); });
      return load.then(function (list) {
        return list.map(function (x) {
          var sid = makeId('S', x.id, st.type);
          self.items[sid] = x;
          return { series_id: sid, name: x.name || '', cover: x.screenshot_uri || x.cover_big || '', rating: x.rating_imdb || '', plot: x.description || '',
            genre: x.genres_str || '', releaseDate: x.year || '', last_modified: x.added ? Date.parse(String(x.added).replace(' ', 'T')) / 1000 : 0 };
        });
      });
    });
  };
  Portal.prototype.seriesInfo = function (id) {
    var self = this, r = readId(id), x = self.items[id] || {};
    if (!r) return Promise.reject(new Api.ApiError(T('Video not found'), 'http'));
    var type = r.payload || 'vod';
    return self.kept('seasons:' + id, 12 * 3600e3, function () {
      return self.req({ type: type, action: 'get_ordered_list', movie_id: r.pid, season_id: 0, episode_id: 0, p: 1 }).then(function (js) { return (js && js.data) || []; });
    }).then(function (seasons) {
      var episodes = {}, list = [];
      seasons.forEach(function (s, si) {
        var n = Number(String(s.name || '').replace(/\D+/g, '')) || si + 1;
        list.push({ season_number: n, name: s.name || T('Season {0}', n) });
        episodes[n] = (s.series || []).map(function (num) {
          return { id: makeId('E', s.id, type + '|' + (s.cmd || '') + '|' + num), episode_num: Number(num), season: n, title: T('Episode {0}', num),
            container_extension: 'mp4', info: { movie_image: s.screenshot_uri || x.screenshot_uri || '' } };
        });
      });
      return { info: { name: x.name || '', cover: x.screenshot_uri || '', plot: x.description || '', genre: x.genres_str || '', releaseDate: x.year || '' },
        seasons: list, episodes: episodes };
    });
  };

  /* ---------- play addresses: made at play time ---------- */
  Portal.prototype.liveUrl = function (s) { return 'stalker:' + s.stream_id; };
  Portal.prototype.movieUrl = function (id) { return 'stalker:' + id; };
  Portal.prototype.episodeUrl = function (id) { return 'stalker:' + id; };
  Portal.prototype.needsResolve = function (url) { return /^stalker:/.test(url || ''); };
  /* what a MAG box sends with its video requests (some portals refuse a stream without it) */
  Portal.prototype.playHeaders = function () {
    return { 'User-Agent': UA, 'X-User-Agent': 'Model: MAG250; Link: WiFi', 'Cookie': 'mac=' + encodeURIComponent(this.mac) + '; stb_lang=en; timezone=UTC' };
  };
  function linkOf(cmd) { return String(cmd || '').replace(/^\s*(ffmpeg|ffrt\d*|auto)\s+/i, '').trim(); }
  Portal.prototype.resolve = function (url) {
    var r = readId(String(url).replace(/^stalker:/, ''));
    if (!r) return Promise.reject(new Api.ApiError(T('Video not found'), 'http'));
    var p;
    if (r.kind === 'L') p = { type: 'itv', action: 'create_link', cmd: r.payload, series: '', forced_storage: 'undefined', disable_ad: 0, download: 0 };
    else if (r.kind === 'M') p = { type: 'vod', action: 'create_link', cmd: r.payload, series: '', forced_storage: 'undefined', disable_ad: 0, download: 0 };
    else {
      var parts = r.payload.split('|');   // type | cmd | episode number
      p = { type: parts[0] || 'vod', action: 'create_link', cmd: parts[1] || '', series: parts[2] || '', forced_storage: 'undefined', disable_ad: 0, download: 0 };
    }
    // the channel's own address, when it is a real one (not the portal's http://localhost/ch/… placeholder)
    var own = r.kind === 'L' ? linkOf(r.payload) : '';
    if (!/^https?:\/\//i.test(own) || /^https?:\/\/(localhost|127\.0\.0\.1)[:\/]/i.test(own)) own = '';
    return this.req(p).then(function (js) {
      var link = linkOf(js && js.cmd);
      // some portals answer with an empty stream= in the address: it is the channel's own number
      if (r.kind === 'L' && r.pid) link = link.replace(/([?&]stream=)(&|$)/, '$1' + r.pid + '$2');
      if (!/^https?:\/\//i.test(link) || /^https?:\/\/(localhost|127\.0\.0\.1)[:\/]/i.test(link)) {
        if (own) return own;
        throw new Api.ApiError(T('The portal did not give a play address.'), 'http');
      }
      return link;
    }, function (e) { if (own) return own; throw e; });
  };

  return { Portal: Portal, supported: supported, normalizeMac: normalizeMac };
})();
