/* Lasting cache on the device (IndexedDB): the provider's lists and movie / series details, and the posters.
   Things already seen show at once on the next start instead of being downloaded again; old data is refreshed
   quietly in the background. If the device has no IndexedDB, everything simply loads from the internet as before. */
var Cache = (function () {
  var DB = 'mdlx-cache', dbJob = null;
  var IMG_MAX = 1500;         // pictures kept (oldest seen are removed first); card pictures are small (about 30 KB)
  var IMG_MAX_BYTES = 1500000; // a single picture larger than this is not kept (big backdrops stay in the browser cache)

  function db() {
    if (dbJob) return dbJob;
    dbJob = new Promise(function (res, rej) {
      if (typeof indexedDB === 'undefined') { rej(new Error('no IndexedDB')); return; }
      var rq;
      try { rq = indexedDB.open(DB, 1); } catch (e) { rej(e); return; }
      rq.onupgradeneeded = function () {
        var d = rq.result;
        if (!d.objectStoreNames.contains('data')) d.createObjectStore('data');
        if (!d.objectStoreNames.contains('img')) d.createObjectStore('img');
      };
      rq.onsuccess = function () { res(rq.result); };
      rq.onerror = function () { rej(rq.error); };
      rq.onblocked = function () { rej(new Error('blocked')); };
    });
    dbJob.catch(function () {});
    return dbJob;
  }
  function tx(store, mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(store, mode), out;
        try { out = fn(t.objectStore(store)); } catch (e) { rej(e); return; }
        t.oncomplete = function () { res(out && 'result' in out ? out.result : undefined); };
        t.onerror = t.onabort = function () { rej(t.error); };
      });
    });
  }

  /* ---------- data: { t: saved at, v: value } ---------- */
  function getData(key) { return tx('data', 'readonly', function (s) { return s.get(key); }).then(function (r) { return r || null; }, function () { return null; }); }
  function setData(key, v) { return tx('data', 'readwrite', function (s) { s.put({ t: Date.now(), v: v }, key); }).catch(function () {}); }
  function clearData(prefix) {
    return tx('data', 'readwrite', function (s) {
      var rq = s.openCursor();
      rq.onsuccess = function () { var c = rq.result; if (!c) return; if (!prefix || String(c.key).indexOf(prefix) === 0) c['delete'](); c['continue'](); };
    }).catch(function () {});
  }

  /* ---------- posters ---------- */
  var live = {}, queue = [], running = 0, broken = {}, saved = 0;
  function pump() {
    while (running < 6 && queue.length) {
      var job = queue.shift();
      running++;
      job().then(done, done);
    }
    function done() { running--; pump(); }
  }
  /* a picture's server that never answers must not hold one of the six download places for minutes */
  function timed(p) {
    var t, late = new Promise(function (_, rej) { t = setTimeout(function () { rej(new Error('timeout')); }, 15000); });
    return Promise.race([p, late]).then(function (v) { clearTimeout(t); return v; }, function (e) { clearTimeout(t); throw e; });
  }
  function fromNet(url) {
    return timed(fetch(url, { cache: 'force-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.blob();
    })).then(function (b) {
      if (/^(text|application\/json)/.test(b.type || '')) throw new Error('not an image');
      if (b.size && b.size <= IMG_MAX_BYTES) {
        tx('img', 'readwrite', function (s) { s.put({ t: Date.now(), b: b }, url); }).then(trimSoon, function () {});
      }
      return b;
    });
  }
  var trimT = null;
  function trimSoon() {
    if (++saved % 50) return;
    clearTimeout(trimT);
    trimT = setTimeout(function () {
      var all = [];
      tx('img', 'readonly', function (s) {
        var rq = s.openCursor();
        rq.onsuccess = function () { var c = rq.result; if (!c) return; all.push([c.key, c.value.t]); c['continue'](); };
      }).then(function () {
        if (all.length <= IMG_MAX) return;
        all.sort(function (a, b) { return a[1] - b[1]; });
        var drop = all.slice(0, all.length - IMG_MAX);
        return tx('img', 'readwrite', function (s) { drop.forEach(function (x) { s['delete'](x[0]); }); });
      }).catch(function () {});
    }, 4000);
  }
  /* A picture made smaller, for cards: providers send posters at 600x900 or more for a 230x345 card, and every
     poster drawn costs width x height x 4 bytes of the TV's memory (2.2 MB at 600x900). Scrolling a long list
     with full-size posters runs the TV out of memory and the system closes the app. So a card's picture is
     shrunk once to about its shown size and that small copy is kept (key "w<width>:<address>"). */
  /* WebP where the engine can write it (Chrome-based TVs, Android, Windows): about a third smaller than JPEG at the
     same look, and it keeps transparency (channel logos) */
  var webp = null;
  function canWebp() {
    if (webp === null) { try { webp = document.createElement('canvas').toDataURL('image/webp').indexOf('data:image/webp') === 0; } catch (e) { webp = false; } }
    return webp;
  }
  function shrink(b, w) {
    return new Promise(function (res) {
      var keepAlpha = /png|gif|webp/.test(b.type || '');
      function draw(src, sw, sh, done) {
        if (!sw || sw <= w * 1.15) { done(); res(b); return; }   // already small enough
        var c = document.createElement('canvas');
        c.width = w; c.height = Math.max(1, Math.round(sh * w / sw));
        var g = c.getContext('2d');
        g.imageSmoothingEnabled = true;
        if ('imageSmoothingQuality' in g) g.imageSmoothingQuality = 'high';   // a sharp small poster, not a jagged one
        g.drawImage(src, 0, 0, c.width, c.height);
        done();
        var type = canWebp() ? 'image/webp' : keepAlpha ? 'image/png' : 'image/jpeg', q = canWebp() ? 0.82 : 0.86;
        if (c.toBlob) c.toBlob(function (out) { res(out && out.size < b.size ? out : b); }, type, q);
        else {   // older engines: through a data address
          try {
            var d = c.toDataURL(type, q), bin = atob(d.split(',')[1]), arr = new Uint8Array(bin.length);
            for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
            var out = new Blob([arr], { type: type });
            res(out.size < b.size ? out : b);
          } catch (e) { res(b); }
        }
      }
      try {
        if (typeof createImageBitmap === 'function') {
          // decoded away from the page's own thread: no frozen frames while a page of posters arrives
          createImageBitmap(b).then(function (bmp) {
            try { draw(bmp, bmp.width, bmp.height, function () { if (bmp.close) bmp.close(); }); } catch (e) { res(b); }
          }, function () { res(b); });
          return;
        }
        var u = URL.createObjectURL(b), im = new Image();
        im.onload = function () { try { draw(im, im.naturalWidth, im.naturalHeight, function () { URL.revokeObjectURL(u); }); } catch (e) { URL.revokeObjectURL(u); res(b); } };
        im.onerror = function () { URL.revokeObjectURL(u); res(b); };
        im.src = u;
      } catch (e) { res(b); }
    });
  }
  /* image(url, show, opts): show(src) gets a picture address to use — the saved copy when there is one, otherwise it
     is downloaded once and saved. If the picture's server does not let the app keep it, show(url) loads it normally.
     opts.w: a card's picture, shrunk to this width (see shrink). Returns cancel(): when the card has left the screen
     before its picture came, that picture is not fetched at all (fast scrolling doesn't pile up downloads). */
  /* Posters shown in this session stay ready in memory (address -> local picture), so going back to a page draws
     them at once instead of looking them up again. Up to MEM_MAX; the oldest are let go after that. */
  /* big pictures (banner backdrops, opts.big) have their own, short list: each holds a few hundred KB */
  var MEM_MAX = 1500, BIG_MAX = 12, mem = {}, memOrder = [], bigOrder = [], pending = {};
  function remember(key, o, big) {
    var order = big ? bigOrder : memOrder;
    mem[key] = o; order.push(key);
    if (order.length > (big ? BIG_MAX : MEM_MAX)) { var old = order.shift(); if (mem[old] && mem[old] !== o) { try { URL.revokeObjectURL(mem[old]); } catch (e) {} } delete mem[old]; }
  }
  function noop() {}
  function image(url, show, opts) {
    var w = opts && opts.w, key = w ? 'w' + w + ':' + url : url;
    if (!url || /^(data|blob):/.test(url) || broken[url]) { show(url); return noop; }
    if (mem[key]) { show(mem[key]); return noop; }                // seen in this session: right away
    if (pending[key]) { pending[key].push(show); return cancelFn(key, show); }   // already on its way: share it
    pending[key] = [show];
    // newest first: the page on screen now goes before pages already left
    queue.unshift(function () {
      if (!pending[key] || !pending[key].length) { delete pending[key]; return Promise.resolve(); }   // nobody waits any more
      // (the device's store failing to answer is the same as the picture not being there: it is still downloaded
      //  and shrunk; it used to fall back to the full-size original, 7 times the memory per poster)
      return tx('img', 'readonly', function (s) { return s.get(key); }).then(null, function () { return null; }).then(function (r) {
        if (r && r.b) {
          // remember it was used, so busy pictures are kept (at most once a day)
          if (Date.now() - r.t > 86400000) tx('img', 'readwrite', function (s) { s.put({ t: Date.now(), b: r.b }, key); }).catch(function () {});
          return r.b;
        }
        if (!w) return fromNet(url);
        // a card's picture: the full one (saved, or downloaded without keeping it), shrunk, and the small one kept
        return tx('img', 'readonly', function (s) { return s.get(url); }).then(null, function () { return null; }).then(function (r2) {
          return r2 && r2.b ? r2.b : fetchBlob(url);
        }).then(function (big) {
          return shrink(big, w).then(function (small) {
            if (small.size && small.size <= IMG_MAX_BYTES) tx('img', 'readwrite', function (s) { s.put({ t: Date.now(), b: small }, key); }).then(trimSoon, function () {});
            return small;
          });
        });
      }).then(function (b) {
        var o = URL.createObjectURL(b);
        remember(key, o, opts && opts.big);
        return o;
      }, function () { broken[url] = 1; return url; }).then(function (src) {
        var list = pending[key] || []; delete pending[key];
        list.forEach(function (fn) { try { fn(src); } catch (e) {} });
      });
    });
    pump();
    return cancelFn(key, show);
  }
  function cancelFn(key, show) {
    return function () { var l = pending[key]; if (l) { var i = l.indexOf(show); if (i >= 0) l.splice(i, 1); } };
  }
  function fetchBlob(url) {
    return timed(fetch(url, { cache: 'force-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.blob();
    })).then(function (b) {
      if (/^(text|application\/json)/.test(b.type || '')) throw new Error('not an image');
      return b;
    });
  }
  function clearImages() { return tx('img', 'readwrite', function (s) { s.clear(); }).catch(function () {}); }

  /* lazy(img, url, w): a card's picture loads as the card comes within about two screens of view, and then STAYS
     drawn, as in other IPTV apps: scrolling back, or leaving a screen and coming back, shows it at once. Only when
     more pictures are drawn than the budget allows (TVs: about 130 MB of pictures; see BUDGET) are the ones seen
     longest ago let go, never one on or near the screen. Engines without IntersectionObserver (Samsung Tizen 3 and
     older) load each picture straight away. */
  var io = null, ioTried = false, drawn = [], tick = 0;
  var TV = typeof Platform !== 'undefined' && (Platform.name === 'tizen' || Platform.name === 'webos' || (Platform.name === 'android' && Platform.device !== 'mobile'));
  var BUDGET = TV ? 420 : 1200;   // pictures kept drawn (a TV poster at 230x345 holds 0.3 MB once drawn)
  function observer() {
    if (ioTried) return io;
    ioTried = true;
    if (typeof IntersectionObserver === 'undefined') return null;
    try {
      io = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          var e = entries[i], im = e.target;
          // a card taken off the page (another category opened): stop watching it, so it can be freed
          if (!document.documentElement.contains(im)) { io.unobserve(im); forget(im); continue; }
          // Samsung 2018 (Tizen 4, Chrome 56) has the observer but not isIntersecting (Chrome 58): its entries say
          // undefined, and no poster ever loaded there (github issue #8). The ratio tells the same thing.
          var near = typeof e.isIntersecting === 'boolean' ? e.isIntersecting : e.intersectionRatio > 0;
          im._mdxNear = near;
          if (near) { im._mdxSeen = ++tick; lazyLoad(im); }
          else if (im._mdxCancel) { im._mdxCancel(); im._mdxCancel = null; im._mdxOn = false; }   // passed before it came: not fetched
        }
      }, { rootMargin: '2000px 2000px' });
    } catch (e) { io = null; }
    return io;
  }
  function lazyLoad(im) {
    if (im._mdxOn) return;
    im._mdxOn = true;
    im._mdxCancel = image(im._mdxUrl, function (src) {
      im._mdxCancel = null;
      if (!im._mdxOn || !src) return;
      im.src = src;
      if (!im._mdxDrawn) { im._mdxDrawn = true; drawn.push(im); if (drawn.length > BUDGET) overBudget(); }
    }, { w: im._mdxW });
  }
  function forget(im) {
    if (im._mdxCancel) { im._mdxCancel(); im._mdxCancel = null; }
    im._mdxOn = false;
    if (im._mdxDrawn) { im._mdxDrawn = false; var i = drawn.indexOf(im); if (i >= 0) drawn.splice(i, 1); }
  }
  /* over the budget: let go of the pictures seen longest ago (down to 85 % of it), keeping all near the screen */
  function overBudget() {
    drawn = drawn.filter(function (im) { if (document.documentElement.contains(im)) return true; im._mdxDrawn = false; im._mdxOn = false; return false; });
    if (drawn.length <= BUDGET) return;
    if (!io) return;   // no way to know what is near the screen, and nothing would load a dropped picture again
    var far = drawn.filter(function (im) { return !im._mdxNear; }).sort(function (a, b) { return (a._mdxSeen || 0) - (b._mdxSeen || 0); });
    var drop = far.slice(0, Math.max(0, drawn.length - Math.floor(BUDGET * 0.85)));
    drop.forEach(function (im) {
      im._mdxDrawn = false; im._mdxOn = false;
      if (im.getAttribute('src')) im.removeAttribute('src');   // it loads again if the card comes back near the screen
    });
    drawn = drawn.filter(function (im) { return im._mdxDrawn; });
  }
  function lazy(im, url, w) {
    im._mdxUrl = url; im._mdxW = w;
    var o = observer();
    if (o) o.observe(im); else lazyLoad(im);
  }
  /* a new screen: the old screen's cards are gone, their pictures leave the budget (they stay in the in-memory
     store, so coming back to that screen draws them at once) */
  function lazyReset() {
    if (io) io.disconnect();
    drawn = [];   // (called just before the old screen is taken off the page)
  }

  return { getData: getData, setData: setData, clearData: clearData, image: image, clearImages: clearImages, live: live,
    lazy: lazy, lazyReset: lazyReset };
})();
