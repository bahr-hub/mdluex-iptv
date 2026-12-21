/* The app's keys for the services it uses (TMDB, Quran.com's new API), handed out by the app's own key page.
   Nothing secret is written in this file or anywhere in the app: the page gives
     - the TMDB read key, and
     - for Quran.com (Quran Foundation) a short-lived access token. The secret that makes those tokens never leaves
       the key service (a scheduled job makes a fresh token every 20 minutes and publishes only the token).
   The page is read once at start and again when the token is about to run out; what it gave is kept on the device,
   so a slow or missing page changes nothing: every feature then works as it does without keys (the Quran through
   Quran.com's public API; TMDB details with the key the page gave last, none on a first run without the page). */
var Keys = (function () {
  var URL = 'https://mdluex.github.io/iptv-keys/keys.json';
  var LS = 'mdx-keys-v2', mem = null, job = null, lastTry = 0;

  /* The page is published scrambled (opening the link shows nothing readable); this is the other half. */
  var PHRASE = 'mdx-iptv/keys/v2:7f3c9a1e5b2d4860';
  function unscramble(v) {
    if (!v || v.v !== 2 || !v.d || !v.s) return v;   // (an older, plain file)
    try {
      var raw = atob(v.d), key = PHRASE + v.s, S = [], i, j = 0, t, out = '';
      for (i = 0; i < 256; i++) S[i] = i;
      for (i = 0; i < 256; i++) { j = (j + S[i] + key.charCodeAt(i % key.length)) & 255; t = S[i]; S[i] = S[j]; S[j] = t; }
      i = j = 0;
      for (var n = 0; n < 768 + raw.length; n++) {
        i = (i + 1) & 255; j = (j + S[i]) & 255; t = S[i]; S[i] = S[j]; S[j] = t;
        if (n >= 768) out += String.fromCharCode(raw.charCodeAt(n - 768) ^ S[(S[i] + S[j]) & 255]);
      }
      return JSON.parse(out);
    } catch (e) { return null; }
  }
  function saved() {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { mem = null; }
    return mem;
  }
  function load() {
    if (job) return job;
    if (Date.now() - lastTry < 60000) return Promise.resolve(saved());   // asked a moment ago: not again yet
    lastTry = Date.now();
    job = new Promise(function (res) {
      var x = new XMLHttpRequest(), done = false;
      function end(v) {
        if (done) return; done = true; clearTimeout(t); job = null;
        if (v && typeof v === 'object') { mem = v; try { localStorage.setItem(LS, JSON.stringify(v)); } catch (e) {} }
        res(saved());
      }
      var t = setTimeout(function () { try { x.abort(); } catch (e) {} end(null); }, 8000);
      x.onload = function () { var v = null; try { if (x.status === 200) v = unscramble(JSON.parse(x.responseText)); } catch (e) {} end(v); };
      x.onerror = function () { end(null); };
      try { x.open('GET', URL + '?t=' + Math.floor(Date.now() / 60000), true); x.send(); } catch (e) { end(null); }
    });
    return job;
  }
  function qfOf(v) {
    var q = v && v.qf;
    return q && q.token && q.clientId && q.exp * 1000 > Date.now() + 60000 ? q : null;   // still good for a minute or more
  }
  /* a usable Quran Foundation token ({ token, clientId, api }), or null when there is none */
  function qf() {
    var q = qfOf(saved());
    if (q) return Promise.resolve(q);
    return load().then(function (v) { return qfOf(v); }, function () { return null; });
  }
  /* a plain key by name ('tmdb'), from what the page gave last; null when it never gave one */
  function get(name) { var v = saved(); return (v && typeof v[name] === 'string' && v[name]) || null; }

  load();   // at start: TMDB details wait for it the first time the app runs

  return { qf: qf, get: get, refresh: load };
})();
