/* A copy of the playlists and settings outside the app's own data (Samsung TVs).
   The app keeps everything in its own storage, which the TV empties when the app is removed and installed again (a
   different installer, a reset, "clear data"): the playlists were then gone for good. So a copy is kept as one small
   file in the TV's Documents folder, which survives all of that (tested on a 2021 Samsung: the app removed and
   installed again, the file was still there).
     - written a moment after a playlist, a setting, a favourite or a watch position changes;
     - read back only when the app starts with nothing at all saved (a fresh install), never over existing data.
   The file is scrambled: it holds the playlists' addresses and passwords, and the folder is shared with other apps.
   This keeps them from being read at a glance; it is not strong protection. */
var Backup = (function () {
  var FILE = 'mdluex-iptv-backup.dat', PHRASE = 'mdx-iptv/backup/v1:4c1e9d7a2b6f3085';
  // what is worth carrying over (the caches are not: they are made again)
  var KEEP = /^mdx_(playlists|active|settings|favs_|progress_|recent_|tracks_|cwhide_)/;
  var EXTRA = /^mdx-(catorder|livefmt):/;   // the category order and the live format chosen for a playlist
  var timer = 0, busy = false, again = false;

  function fs() { try { return typeof tizen !== 'undefined' && tizen.filesystem ? tizen.filesystem : null; } catch (e) { return null; } }
  function mix(text, salt) {
    var key = PHRASE + salt, S = [], i, j = 0, t, out = '';
    for (i = 0; i < 256; i++) S[i] = i;
    for (i = 0; i < 256; i++) { j = (j + S[i] + key.charCodeAt(i % key.length)) & 255; t = S[i]; S[i] = S[j]; S[j] = t; }
    i = j = 0;
    for (var n = 0; n < 768 + text.length; n++) {
      i = (i + 1) & 255; j = (j + S[i]) & 255; t = S[i]; S[i] = S[j]; S[j] = t;
      if (n >= 768) out += String.fromCharCode(text.charCodeAt(n - 768) ^ S[(S[i] + S[j]) & 255]);
    }
    return out;
  }
  function pack(obj) {
    var salt = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    return JSON.stringify({ v: 1, s: salt, d: btoa(mix(unescape(encodeURIComponent(JSON.stringify(obj))), salt)) });
  }
  function unpack(text) {
    try {
      var o = JSON.parse(text);
      if (!o || o.v !== 1 || !o.d) return null;
      return JSON.parse(decodeURIComponent(escape(mix(atob(o.d), o.s))));
    } catch (e) { return null; }
  }
  function collect() {
    var data = {}, n = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (KEEP.test(k) || EXTRA.test(k)) { data[k] = localStorage.getItem(k); n++; }
      }
    } catch (e) {}
    return { t: Date.now(), n: n, data: data };
  }
  function write() {
    var F = fs();
    if (!F) return;
    if (busy) { again = true; return; }
    busy = true;
    function done() { busy = false; if (again) { again = false; touch(); } }
    try {
      F.resolve('documents', function (dir) {
        try {
          var text = pack(collect()), f;
          try { f = dir.resolve(FILE); } catch (e) { f = dir.createFile(FILE); }
          f.openStream('w', function (st) { try { st.write(text); st.close(); } catch (e) {} done(); }, done, 'UTF-8');
        } catch (e) { done(); }
      }, done, 'rw');
    } catch (e) { done(); }
  }
  /* something worth keeping changed: the copy is written a little later (one write for a burst of changes; watch
     positions change every few seconds while a film plays, so those wait longer) */
  function touch(key) {
    if (!fs()) return;
    if (key && !KEEP.test('mdx_' + key)) return;
    var slow = key && /^(progress_|recent_|tracks_)/.test(key);
    if (timer && !slow) { clearTimeout(timer); timer = 0; }
    if (!timer) timer = setTimeout(function () { timer = 0; write(); }, slow ? 30000 : 2500);
  }
  function empty() {
    try { return localStorage.getItem('mdx_playlists') == null && localStorage.getItem('mdx_settings') == null; } catch (e) { return false; }
  }
  /* at start: with nothing saved at all, the copy is put back and the app starts again with it; otherwise go() */
  function boot(go) {
    var F = fs(), started = false;
    function start() { if (!started) { started = true; go(); } }
    if (!F || !empty()) { start(); return; }
    var guard = setTimeout(start, 3000);   // a slow or missing folder never keeps the app from starting
    try {
      F.resolve('documents/' + FILE, function (f) {
        f.readAsText(function (text) {
          var o = unpack(text), any = false;
          if (started) return;
          var has = 0;
          try { has = JSON.parse((o && o.data && o.data.mdx_playlists) || '[]').length; } catch (e) {}
          if (has) {   // a copy with no playlist in it is not worth a restart
            try { for (var k in o.data) if (typeof o.data[k] === 'string') { localStorage.setItem(k, o.data[k]); any = true; } } catch (e) {}
          }
          clearTimeout(guard);
          if (any) { started = true; try { sessionStorage.setItem('mdx-restored', '1'); } catch (e) {} location.reload(); }
          else start();
        }, function () { clearTimeout(guard); start(); }, 'UTF-8');
      }, function () { clearTimeout(guard); start(); }, 'r');
    } catch (e) { clearTimeout(guard); start(); }
  }
  function restoredNow() {
    try { if (sessionStorage.getItem('mdx-restored')) { sessionStorage.removeItem('mdx-restored'); return true; } } catch (e) {}
    return false;
  }
  return { boot: boot, touch: touch, save: write, available: function () { return !!fs(); }, restoredNow: restoredNow, _pack: pack, _unpack: unpack };
})();
