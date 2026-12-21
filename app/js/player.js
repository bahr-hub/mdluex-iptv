/* Video engine: Samsung AVPlay on the TV, HTML5 video in a browser, and a simulated player for demo mode. */
var Player = (function () {
  var cb = {};
  function emit(name, v) { if (cb[name]) cb[name](v); }
  function hasAV() { return typeof webapis !== 'undefined' && webapis.avplay; }
  /* 4K TV? Then AVPlay must be told, or 4K movies are refused or played at a lower resolution. Asked once. */
  var uhd = null;
  function uhdPanel() {
    if (uhd === null) { uhd = false; try { uhd = !!(webapis.productinfo && webapis.productinfo.isUdPanelSupported()); } catch (e) {} }
    return uhd;
  }

  /* ---------- Track names for MKV movies ----------
     The TV's player reports no language or name for the tracks of most MKV files (Android reads them itself).
     So read the file's track list from its first bytes once, before playback starts, and name the tracks from it. */
  var mkvInfo = {};
  /* the same movie on the same server, without the login in the address */
  function mkvKey(url) { var m = /^[a-z]+:\/\/([^\/?#]+)[^?#]*\/([^\/?#]+)$/i.exec(String(url).split('?')[0]); return m ? m[1] + '/' + m[2] : String(url).slice(-60); }   // url -> { audio: [{lang, name}], text: [...], textOnly: [...] } (or {} when unknown)
  function readMkvTracks(url, done) {
    var x = new XMLHttpRequest(), fin = false, LIMIT = 393216;
    function end() {
      if (fin) return; fin = true; clearTimeout(to);
      var t = ''; try { t = x.responseText || ''; } catch (e) {}
      try { x.abort(); } catch (e) {}
      var r = {}; try { r = parseMkv(t) || {}; } catch (e) {}
      done(r);
    }
    var to = setTimeout(end, 2500);
    try {
      x.open('GET', url, true);
      x.overrideMimeType('text/plain; charset=x-user-defined');   // raw bytes, readable while still arriving
      try { x.setRequestHeader('Range', 'bytes=0-' + (LIMIT - 1)); } catch (e) {}
      x.onprogress = function () { var n = 0; try { n = x.responseText.length; } catch (e) {} if (n >= LIMIT) end(); };
      x.onreadystatechange = function () { if (x.readyState === 4) end(); };
      x.onerror = end;
      x.send();
    } catch (e) { end(); }
  }
  function parseMkv(s) {
    var len = s.length;
    function byte(i) { return s.charCodeAt(i) & 255; }
    function vint(i, keepMarker) {   // EBML variable-size integer: {v, n}
      var b = byte(i), n = 1, mask = 128;
      while (n <= 8 && !(b & mask)) { n++; mask >>= 1; }
      if (n > 8) return null;
      var v = keepMarker ? b : b & (mask - 1), allOnes = (b & (mask - 1)) === mask - 1;
      for (var k = 1; k < n; k++) { var c = byte(i + k); v = v * 256 + c; if (c !== 255) allOnes = false; }
      return { v: v, n: n, unknown: !keepMarker && allOnes };
    }
    function str(a, b) { b = Math.min(b, len, a + 512); var o = ''; for (var i = a; i < b; i++) o += String.fromCharCode(byte(i)); try { return decodeURIComponent(escape(o)).replace(/\0+$/, ''); } catch (e) { return o.replace(/\0+$/, ''); } }
    function uint(a, b) { b = Math.min(b, len, a + 8); var v = 0; for (var i = a; i < b; i++) v = v * 256 + byte(i); return v; }
    // walk the top level: EBML header, then the Segment's children until Tracks
    var i = 0, segEnd = len, tracksAt = -1, tracksEnd = -1;
    while (i < len - 8) {
      var id = vint(i, true); if (!id) return null;
      var sz = vint(i + id.n, false); if (!sz) return null;
      var body = i + id.n + sz.n;
      if (id.v === 0x18538067) { i = body; segEnd = sz.unknown ? len : Math.min(len, body + sz.v); continue; }   // Segment: go inside
      if (id.v === 0x1654AE6B) { tracksAt = body; tracksEnd = Math.min(len, body + sz.v); break; }               // Tracks
      if (id.v === 0x1F43B675 || sz.unknown) return null;                                                        // Cluster: no Tracks before it
      i = body + sz.v; if (i > segEnd) return null;
    }
    if (tracksAt < 0) return null;
    var out = { audio: [], text: [], textOnly: [] };
    i = tracksAt;
    while (i < tracksEnd) {
      var eid = vint(i, true), esz = vint(i + eid.n, false); if (!eid || !esz) break;
      var eb = i + eid.n + esz.n, ee = eb + esz.v;
      if (eid.v === 0xAE) {   // TrackEntry
        var t = { type: 0, lang: 'eng', ietf: '', name: '', codec: '' }, j = eb;
        while (j < ee) {
          var cid = vint(j, true), csz = vint(j + cid.n, false); if (!cid || !csz) break;
          var cb = j + cid.n + csz.n, ce = cb + csz.v;
          if (cid.v === 0x83) t.type = uint(cb, ce);
          else if (cid.v === 0x22B59C) t.lang = str(cb, ce);
          else if (cid.v === 0x22B59D) t.ietf = str(cb, ce);
          else if (cid.v === 0x536E) t.name = str(cb, ce);
          else if (cid.v === 0x86) t.codec = str(cb, ce);
          j = ce;
        }
        var item = { lang: (t.ietf || t.lang || '').split('-')[0], name: t.name };
        if (t.type === 2) out.audio.push(item);
        if (t.type === 17) { out.text.push(item); if (/^S_TEXT|^S_ASS|^S_SSA/.test(t.codec)) out.textOnly.push(item); }
      }
      i = ee;
    }
    return out;
  }
  /* track names on the TV: language when the TV reports one, otherwise the sound format (e.g. Dolby Digital Plus 5.1) */
  var LANGS = { ar: 'Arabic', ara: 'Arabic', en: 'English', eng: 'English', fr: 'French', fre: 'French', fra: 'French', de: 'German', ger: 'German',
    deu: 'German', es: 'Spanish', spa: 'Spanish', it: 'Italian', ita: 'Italian', tr: 'Turkish', tur: 'Turkish', hi: 'Hindi', hin: 'Hindi',
    ru: 'Russian', rus: 'Russian', pt: 'Portuguese', por: 'Portuguese', ja: 'Japanese', jpn: 'Japanese', ko: 'Korean', kor: 'Korean' };
  var LANGS_AR = { Arabic: 'العربية', English: 'الإنجليزية', French: 'الفرنسية', German: 'الألمانية', Spanish: 'الإسبانية', Italian: 'الإيطالية',
    Turkish: 'التركية', Hindi: 'الهندية', Russian: 'الروسية', Portuguese: 'البرتغالية', Japanese: 'اليابانية', Korean: 'الكورية' };
  function langName(code) {
    code = String(code || '').toLowerCase().split(/[-_]/)[0];
    if (!code || code === 'und') return '';
    var en = LANGS[code]; if (!en) return code.toUpperCase();
    return typeof I18N !== 'undefined' && I18N.lang === 'ar' && LANGS_AR[en] ? LANGS_AR[en] : en;
  }
  function audioFormat(fourCC, ch) {
    var f = String(fourCC || '').toLowerCase(), name =
      /e-?ac-?3|eac3/.test(f) ? 'Dolby Digital Plus' : /ac-?3/.test(f) ? 'Dolby Digital' : /dts/.test(f) ? 'DTS' :
      /truehd|mlp/.test(f) ? 'Dolby TrueHD' : /aac|mp4a/.test(f) ? 'AAC' : /opus/.test(f) ? 'Opus' : /vorbis/.test(f) ? 'Vorbis' :
      /flac/.test(f) ? 'FLAC' : /mpeg/.test(f) ? 'MP3' : /pcm|lpcm/.test(f) ? 'PCM' : '';
    var layout = ch === 1 ? 'Mono' : ch === 2 ? 'Stereo' : ch === 6 ? '5.1' : ch === 8 ? '7.1' : ch ? ch + 'ch' : '';
    return [name, layout].filter(Boolean).join(' ');
  }

  function trackLabel(item) {
    var code = String(item.lang || '').toLowerCase(), lang = langName(code);
    var name = (item.name || '').trim();
    if (name && lang && name.toLowerCase().indexOf(lang.toLowerCase()) < 0 && name.toLowerCase() !== code) return lang + ' – ' + name;
    return name || lang;
  }

  /* ---------- Samsung AVPlay ---------- */
  function avLetGo() {
    if (AV.prep) AV.prep.dead = true;
    AV.prep = null; clearTimeout(AV.prepT);
    if (AV.closing) return;
    AV.closing = true;
    clearTimeout(AV.closeT);
    AV.closeT = setTimeout(avClosed, 10000);   // a server that never answers: close anyway
  }
  function avClosed() {
    if (!AV.closing) return;
    clearTimeout(AV.closeT);
    AV.closing = false;
    try { webapis.avplay.stop(); } catch (e) {} try { webapis.avplay.close(); } catch (e) {}
    var q = AV.queued; AV.queued = null;
    if (q) q();
  }
  var AV = {
    // one connection only: no extra request to the movie before or during playback (some providers then stall the
    // TV's player — it says "playing" but the picture and sound stop)
    /* MKV movies: the TV's player gives no track names, so they are read from the start of the file once, before
       playback, and kept on the device (the next time it plays at once). */
    open: function (url, startMs, opts, plain) {
      var self = this, my = ++AV.tok;
      if (plain || mkvInfo[url] || !/\.mkv(\?|$)/i.test(url) || (opts && opts.live)) { self.openNow(url, startMs, opts, plain); return; }
      var key = 'mkv:' + mkvKey(url);
      emit('buffering', true);
      var go = function () { if (my === AV.tok) self.openNow(url, startMs, opts, plain); };
      (typeof Cache !== 'undefined' ? Cache.getData(key) : Promise.resolve(null)).then(function (d) {
        if (d && d.v) { mkvInfo[url] = d.v; go(); return; }
        readMkvTracks(url, function (r) {
          mkvInfo[url] = r;
          if (r && ((r.audio && r.audio.length) || (r.text && r.text.length)) && typeof Cache !== 'undefined') Cache.setData(key, r);
          go();
        });
      }, function () { go(); });
    },
    tok: 0,
    openNow: function (url, startMs, opts, plain) {
      AV.url = url; AV.opts = opts;
      AV.seeking = false; AV.seekNext = null; clearTimeout(AV.seekT);
      var av = webapis.avplay, self = this;
      opts = opts || {};
      /* Closing the TV's player while it is still opening a stream blocks the whole app until the server answers
         (Back pressed before a movie or channel appeared froze everything). So a stream that is still opening is
         only marked as no longer wanted: it is closed when the TV reports it opened or failed (or after 10 s at
         the latest), and what was asked for meanwhile starts then. */
      if (AV.prep) avLetGo();
      if (AV.closing) { AV.queued = function () { self.openNow(url, startMs, opts, plain); }; emit('buffering', true); return; }
      // 4K mode: movies and episodes, and live channels named 4K/UHD (some ordinary live streams refuse it)
      var want4k = !plain && uhdPanel() && (!opts.live || /\b(4k|uhd|2160p?)\b/i.test(opts.title || ''));
      try { av.stop(); } catch (e) {} try { av.close(); } catch (e) {}
      var hole = document.getElementById('av-player'), layer = document.getElementById('player-layer');
      // back to full screen from the Live TV preview (which shows this player in the card's place)
      if (layer.classList.contains('pv-window')) { layer.classList.remove('pv-window'); layer.classList.remove('pv-on'); layer.style.cssText = ''; }
      hole.style.display = 'block';
      try {
        av.open(url);
        av.setDisplayRect(0, 0, 1920, 1080);
        av.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX');
        if (want4k) { try { av.setStreamingProperty('SET_MODE_4K', 'TRUE'); } catch (e) {} }
        // adaptive (HLS) streams: start at the best quality instead of the lowest; it still steps down on a slow line
        if (/\.m3u8(\?|$)/i.test(url)) { try { av.setStreamingProperty('ADAPTIVE_INFO', 'STARTBITRATE=HIGHEST'); } catch (e) {} }
        av.setListener({
          onbufferingstart: function () { emit('buffering', true); },
          onbufferingprogress: function () {},
          onbufferingcomplete: function () { emit('buffering', false); },
          oncurrentplaytime: function (t) { emit('time', t); },
          onstreamcompleted: function () { emit('end'); },
          onerror: function (e) { emit('error', T('Playback error: {0}', e)); },
          onevent: function () {},
          onsubtitlechange: function (dur, text) { emit('subtitle', text); },
          ondrmevent: function () {}
        });
        // no buffer sizes of our own: with small ones (4 s / 6 s) the TV restarts as soon as a little has arrived, and on
        // a server that sends barely faster than the video plays that meant a pause every few seconds (measured: 45
        // pauses in 90 s); the TV's own default gave 2
        emit('buffering', true);
        var prep = AV.prep = {};
        // a server that takes the connection and then sends nothing: the TV's player waits for ever and reports
        // nothing. After 25 s it counts as a failure (the caller then tries again, or the other format).
        clearTimeout(AV.prepT);
        AV.prepT = setTimeout(function () {
          if (AV.prep !== prep) return;
          avLetGo();
          emit('buffering', false); emit('error', T('The stream did not start'));
        }, 25000);
        av.prepareAsync(function () {
          if (AV.prep === prep) { AV.prep = null; clearTimeout(AV.prepT); }
          if (prep.dead) { avClosed(); return; }
          emit('buffering', false);
          var go = function () {
            try { av.play(); } catch (e) { emit('error', T('Could not start: {0}', e.message)); }
            emit('ready');
            var myTok = AV.tok, from = startMs || 0;
            clearTimeout(AV.stallT);
            AV.stallT = setTimeout(function () {
              if (myTok !== AV.tok) return;
              var st = '', t = 0; try { st = av.getState(); t = av.getCurrentTime(); } catch (e) {}
              if (st !== 'PAUSED' && t <= from + 500) emit('error', T('The stream did not start'));
            }, 15000);
          };
          if (startMs > 0) { try { av.seekTo(startMs, go, go); } catch (e) { go(); } } else go();
        }, function (e) {
          if (AV.prep === prep) { AV.prep = null; clearTimeout(AV.prepT); }
          if (prep.dead) { avClosed(); return; }
          // refused in 4K mode: open it once more the ordinary way before showing an error
          if (want4k) { self.openNow(url, startMs, opts, true); return; }
          emit('buffering', false); emit('error', T('Could not open the stream ({0})', e));
        });
      } catch (e) { emit('error', T('Could not open the stream ({0})', e.message)); }
    },
    paused: function () { try { return webapis.avplay.getState() === 'PAUSED'; } catch (e) { return false; } },
    play: function () { try { webapis.avplay.play(); } catch (e) {} },
    pause: function () { try { webapis.avplay.pause(); } catch (e) {} },
    /* A seek on the TV's player can freeze the picture for good (mostly a step back: the server has to send an
       earlier part again, and with some files the player never restarts). So: one seek at a time (a second one
       asked meanwhile is done after it, never dropped), the loading ring while it works, and a watch on the result:
       when the seek fails, never answers, or the time does not move afterwards, the video is opened again at that
       moment, which always lands exactly. */
    seek: function (ms) {
      ms = Math.max(0, Math.floor(ms));
      if (AV.seeking) { AV.seekNext = ms; return; }
      var av = webapis.avplay, my = AV.tok, done = false, wasPaused = false;
      try { wasPaused = av.getState() === 'PAUSED'; } catch (e) {}
      AV.seeking = true; AV.seekNext = null;
      clearTimeout(AV.seekT); clearTimeout(AV.stallT);
      emit('buffering', true);
      function reopen() {
        if (my !== AV.tok) return;
        AV.seeking = false;
        var to = AV.seekNext != null ? AV.seekNext : ms; AV.seekNext = null;
        AV.openNow(AV.url, to, AV.opts || {}, false);
      }
      function finish(ok) {
        if (done || my !== AV.tok) return;
        done = true; clearTimeout(AV.seekT);
        if (!ok) { reopen(); return; }
        AV.seeking = false;
        if (AV.seekNext != null) { var n = AV.seekNext; AV.seekNext = null; AV.seek(n); return; }
        emit('buffering', false);
        if (wasPaused) return;
        // it says it is playing: the time must move within a few seconds
        var t0 = -1; try { t0 = av.getCurrentTime(); } catch (e) {}
        AV.seekT = setTimeout(function () {
          if (my !== AV.tok || AV.seeking) return;
          var st = '', t1 = -1; try { st = av.getState(); t1 = av.getCurrentTime(); } catch (e) {}
          if (st === 'PLAYING' && t1 === t0) reopen();
        }, 9000);
      }
      try { av.seekTo(ms, function () { finish(true); }, function () { finish(false); }); }
      catch (e) { finish(false); return; }
      AV.seekT = setTimeout(function () { finish(false); }, 12000);   // no answer at all
    },
    time: function () { try { return webapis.avplay.getCurrentTime(); } catch (e) { return 0; } },
    duration: function () { try { return webapis.avplay.getDuration(); } catch (e) { return 0; } },
    stop: function () {
      AV.tok++;
      AV.seeking = false; AV.seekNext = null; clearTimeout(AV.seekT); clearTimeout(AV.stallT);
      AV.queued = null;
      document.getElementById('av-player').style.display = 'none';
      if (AV.prep) { avLetGo(); return; }   // still opening: closed when the TV answers (see openNow)
      if (AV.closing) return;
      try { webapis.avplay.stop(); } catch (e) {} try { webapis.avplay.close(); } catch (e) {}
    },
    tracks: function () {
      var out = { audio: [], text: [] }, na = 0, nt = 0;
      try {
        webapis.avplay.getTotalTrackInfo().forEach(function (t) {
          var info = {}; try { info = JSON.parse(t.extra_info); } catch (e) {}
          var lang = langName(info.language || info.track_lang || '');
          if (t.type === 'AUDIO') {
            na++;
            var fmt = audioFormat(info.fourCC, +info.channels || 0);
            out.audio.push({ index: t.index, label: lang ? lang + (fmt ? ' · ' + fmt : '') : T('Audio {0}', na) + (fmt ? ' · ' + fmt : '') });
          }
          if (t.type === 'TEXT') { nt++; out.text.push({ index: t.index, label: lang || T('Subtitle {0}', nt) }); }
        });
        // the TV gave no language: the names read from the MKV file (same order as in the file)
        var mk = mkvInfo[AV.url] || {};
        if (mk.audio && mk.audio.length === out.audio.length) out.audio.forEach(function (a, i) {
          var l = trackLabel(mk.audio[i]); if (l && /^(Audio|\u0627\u0644\u0635\u0648\u062a) \d+/.test(a.label)) a.label = l + a.label.replace(/^[^·]*/, ' ').replace(/^ $/, '');
        });
        var mt = mk.text && mk.text.length === out.text.length ? mk.text : mk.textOnly && mk.textOnly.length === out.text.length ? mk.textOnly : null;
        if (mt) out.text.forEach(function (t, i) { var l = trackLabel(mt[i]); if (l && /\d+$/.test(t.label)) t.label = l; });
        var cur = webapis.avplay.getCurrentStreamInfo();
        cur.forEach(function (t) { if (t.type === 'AUDIO') out.audioCurrent = t.index; if (t.type === 'TEXT') out.textCurrent = t.index; });
      } catch (e) {}
      return out;
    },
    selectTrack: function (type, index) {
      try {
        if (type === 'TEXT' && index < 0) { webapis.avplay.setSilentSubtitle(true); emit('subtitle', ''); return; }
        if (type === 'TEXT') webapis.avplay.setSilentSubtitle(false);
        webapis.avplay.setSelectTrack(type, index);
      } catch (e) { emit('toast', 'Could not switch track'); }
    },
    resync: function () {
      try {
        var av = webapis.avplay, st = av.getState();
        if (st !== 'PLAYING' && st !== 'PAUSED') return;
        var live = false; try { live = av.getStreamingProperty('IS_LIVE') === '1'; } catch (e) {}
        // reopen at the same moment: a seek while playing can land far away in MKV files without an index; a seek
        // done while opening is exact (and live simply starts again in step)
        var at = live || !av.getDuration() ? 0 : av.getCurrentTime();
        AV.openNow(AV.url, at, AV.opts || {}, false);
      } catch (e) {}
    },
    setAspect: function (mode) {
      var m = { fit: 'PLAYER_DISPLAY_MODE_LETTER_BOX', fill: 'PLAYER_DISPLAY_MODE_FULL_SCREEN', auto: 'PLAYER_DISPLAY_MODE_AUTO_ASPECT_RATIO' }[mode];
      try { webapis.avplay.setDisplayMethod(m); } catch (e) {}
    }
  };

  /* ---------- HTML5 video (browser preview with real MP4 links) ---------- */
  var video = null;
  var H5 = {
    open: function (url, startMs) {
      video = document.getElementById('html5-player');
      video.style.display = 'block';
      video.onwaiting = function () { emit('buffering', true); };
      video.onplaying = function () { emit('buffering', false); };
      video.ontimeupdate = function () { emit('time', video.currentTime * 1000); };
      video.onended = function () { emit('end'); };
      video.onerror = function () { emit('error', 'This browser cannot play this stream (TS/HLS streams play on the TV).'); };
      video.onloadedmetadata = function () {
        if (startMs > 0 && Math.abs(video.currentTime * 1000 - startMs) > 2000) video.currentTime = startMs / 1000;
        emit('ready');
        setTimeout(function () { try { lgWatch(); } catch (e) {} }, 1500);   // LG: ask the TV which subtitles the file holds
      };
      emit('buffering', true);
      video.preload = 'auto';
      // ask for the resume point in the first request instead of loading the start and jumping (MP4/MKV movies)
      video.src = startMs > 0 && !/\.m3u8(\?|$)/i.test(url) ? url + '#t=' + (startMs / 1000).toFixed(1) : url;
      video.play().catch(function () {});
    },
    paused: function () { return video && video.paused; },
    play: function () { if (video) video.play().catch(function () {}); },
    pause: function () { if (video) video.pause(); },
    seek: function (ms) { if (video) video.currentTime = Math.max(0, ms / 1000); },
    time: function () { return video ? video.currentTime * 1000 : 0; },
    duration: function () { return video && isFinite(video.duration) ? video.duration * 1000 : 0; },
    stop: function () { if (video) { video.pause(); video.removeAttribute('src'); video.load(); video.style.display = 'none'; } },
    tracks: function () { return { audio: [], text: [] }; },
    selectTrack: function () {},
    setAspect: function (mode) { if (video) video.className = mode === 'fill' ? 'fill' : (mode === 'auto' ? 'cover' : ''); },
    resync: function () { if (video && isFinite(video.duration)) video.currentTime = Math.max(0, video.currentTime - 0.2); }
  };

  /* Some providers' main server only redirects /movie/ and /series/ to the real video server, and often hangs for
     ~20 s; every seek asks it again. So resolve the final address once (with quick retries) and play that; if it
     expires later, resolve again and resume at the same spot (at most once a minute).
     From Kerolosashraf7 (github.com/mdluex/mdluex-iptv/issues/1), tested on an LG TV. */
  (function () {
    var realOpen = H5.open, realStop = H5.stop, tok = 0;
    function resolveFinal(url, done) {
      var attempts = 0;
      (function tryOnce() {
        var x = new XMLHttpRequest(), finished = false;
        function finish(f) { if (finished) return; finished = true; clearTimeout(to); try { x.abort(); } catch (e) {} done(f); }
        function again() { if (finished) return; finished = true; clearTimeout(to); try { x.abort(); } catch (e) {} if (++attempts < 4) tryOnce(); else done(null); }
        var to = setTimeout(again, 4000);
        x.onreadystatechange = function () {
          if (x.readyState >= 2) { var f = x.responseURL; finish(f && f !== url && x.status >= 200 && x.status < 400 ? f : null); }
        };
        x.onerror = again;
        try { x.open('GET', url, true); x.send(); } catch (e) { again(); }
      })();
    }
    H5.open = function (url, startMs, opts) {
      var my = ++tok;
      if (!/\/(movie|series)\//.test(url)) return realOpen(url, startMs, opts);
      emit('buffering', true);
      var lastRetry = 0;
      function start(src, at) {
        realOpen(src, at, opts);
        var v = document.getElementById('html5-player'), origErr = v.onerror;
        v.onerror = function () {
          if (my !== tok) return;
          if (Date.now() - lastRetry > 60000) {   // address expired or dropped: get a fresh one and continue
            lastRetry = Date.now();
            var t = (v.currentTime || 0) * 1000 || at;
            emit('buffering', true);
            resolveFinal(url, function (f2) { if (my === tok) start(f2 || url, t); });
            return;
          }
          if (origErr) origErr.apply(this, arguments);
        };
      }
      resolveFinal(url, function (fin) { if (my === tok) start(fin || url, startMs); });
    };
    H5.stop = function () { tok++; return realStop.apply(this, arguments); };
  })();

  /* ---------- YouTube in HD without its player (Samsung): the video's separate picture and sound streams ----------
     YouTube gives each quality as one file of picture only, and the sound as another; each starts with a short index
     of its pieces (a "sidx" box). The pieces are downloaded a little ahead of the playing moment and handed to the
     browser's own streaming engine (Media Source Extensions), which plays them in step, at the video's own speed.
     opts.dash = { video: fmt, audio: fmt, duration: ms }, fmt = { url, mime, indexStart, indexEnd } (Channel.stream). */
  var D = null, AHEAD = 30, PIECE = 1500000;
  function dashOk(vm, am) {
    try { return typeof MediaSource !== 'undefined' && MediaSource.isTypeSupported(vm) && MediaSource.isTypeSupported(am); } catch (e) { return false; }
  }
  /* the index: where each piece is in the file and which seconds it holds */
  function parseSidx(buf, at, after) {
    try {
      var dv = new DataView(buf), p = at;
      if (dv.getUint32(p + 4) !== 0x73696478) return null;   // "sidx"
      var ver = dv.getUint8(p + 8); p += 16;
      var ts = dv.getUint32(p), ept, off; p += 4;
      if (ver === 0) { ept = dv.getUint32(p); off = dv.getUint32(p + 4); p += 8; }
      else { ept = dv.getUint32(p) * 4294967296 + dv.getUint32(p + 4); off = dv.getUint32(p + 8) * 4294967296 + dv.getUint32(p + 12); p += 16; }
      p += 2; var n = dv.getUint16(p); p += 2;
      var segs = [], pos = after + off, t = ept;
      for (var i = 0; i < n; i++) {
        var sz = dv.getUint32(p) & 0x7fffffff, du = dv.getUint32(p + 4); p += 12;
        segs.push({ from: pos, to: pos + sz - 1, t0: t / ts, t1: (t + du) / ts });
        pos += sz; t += du;
      }
      return segs.length ? segs : null;
    } catch (e) { return null; }
  }
  function dashGet(my, url, from, to, cb, tries) {
    var x = new XMLHttpRequest(), done = false;
    function end(buf) {
      if (done) return; done = true;
      var i = my.xhrs.indexOf(x); if (i >= 0) my.xhrs.splice(i, 1);
      if (D !== my) return;
      if (!buf && (tries || 0) < 2) { setTimeout(function () { if (D === my) dashGet(my, url, from, to, cb, (tries || 0) + 1); }, 1200); return; }
      cb(buf);
    }
    x.open('GET', url + '&range=' + from + '-' + to, true);   // (asked piece by piece, as YouTube's own apps do)
    x.responseType = 'arraybuffer'; x.timeout = 20000;
    x.onload = function () { if (x.status !== 200 && x.status !== 206) my.lastStatus = x.status; end((x.status === 200 || x.status === 206) && x.response && x.response.byteLength ? x.response : null); };
    x.onerror = x.ontimeout = function () { end(null); };
    x._drop = function () { done = true; try { x.abort(); } catch (e) {} };
    my.xhrs.push(x);
    x.send();
  }
  function dashFail(my, why) {
    if (D !== my || my.failed) return;
    my.failed = true;
    try { (window.__mdxDash = window.__mdxDash || []).push(why + ' @' + Math.round((video && video.currentTime) || 0) + 's'); if (window.__mdxDash.length > 20) window.__mdxDash.shift(); } catch (e) {}   // (for looking into a failure on the TV)
    emit('buffering', false); emit('error', T('Could not open the stream ({0})', why));
  }
  function segAt(tr, t) {
    for (var i = 0; i < tr.segs.length; i++) if (t < tr.segs[i].t1) return i;
    return tr.segs.length;
  }
  function bufEnd(sb, t) {
    if (!sb) return t;
    try { var b = sb.buffered; for (var i = 0; i < b.length; i++) if (t >= b.start(i) - 0.3 && t <= b.end(i)) return b.end(i); } catch (e) {}
    return t;
  }
  function dashAppend(my, tr, buf) {
    try { tr.sb.appendBuffer(buf); }
    catch (e) {
      if (e && e.name === 'QuotaExceededError') {   // the engine is full: let go of what was already watched, then again
        var t = video.currentTime || my.start;
        try { tr.sb.remove(0, Math.max(0.1, t - 5)); } catch (e2) {}
        tr.again = buf; return;
      }
      dashFail(my, (e && e.name) || 'append');
    }
  }
  function dashPump(my) {
    if (D !== my || my.failed || !my.opened) return;
    var t = my.jumped ? video.currentTime : my.start, left = 0;
    my.tracks.forEach(function (tr) {
      if (!tr.segs) { left++; return; }
      if (tr.busy || tr.sb.updating) { left++; return; }
      if (tr.again) { var b = tr.again; tr.again = null; tr.busy = true; left++; dashAppend(my, tr, b); return; }
      if (!tr.headDone) { tr.headDone = true; tr.busy = true; left++; dashAppend(my, tr, tr.head); return; }
      if (tr.next >= tr.segs.length) return;
      left++;
      if (bufEnd(tr.sb, t) - t > AHEAD) {
        // enough ahead: meanwhile let go of what lies well behind (a long video would fill the TV's memory)
        try { if (tr.sb.buffered.length && tr.sb.buffered.start(0) < t - 40) { tr.busy = true; tr.sb.remove(0, t - 20); } } catch (e) { tr.busy = false; }
        return;
      }
      var i = tr.next, from = tr.segs[i].from, to = tr.segs[i].to, gen = my.gen; i++;
      // (a few pieces per request, but never more than about 10 seconds of the video: YouTube refuses a request that
      //  reaches far ahead, which for the sound was a minute and a half in one go)
      var t0 = tr.segs[tr.next].t0;
      while (i < tr.segs.length && tr.segs[i].to - from < PIECE && tr.segs[i].t1 - t0 <= 10.5) { to = tr.segs[i].to; i++; }
      tr.busy = true; tr.fetching = true;
      dashGet(my, tr.f.url, from, to, function (buf) {
        tr.fetching = false;
        if (gen !== my.gen) { tr.busy = false; dashPump(my); return; }   // the viewer jumped elsewhere meanwhile
        if (!buf) { dashFail(my, 'network ' + (my.lastStatus || '')); return; }
        tr.next = i;
        dashAppend(my, tr, buf);
      });
    });
    // the first pieces are in: go to the resume point
    if (!my.jumped && my.tracks.length === 2 && my.tracks[0].headDone && my.tracks[1].headDone && !my.tracks[0].busy && !my.tracks[1].busy) {
      my.jumped = true;
      if (my.start > 0.5) { try { video.currentTime = my.start; } catch (e) {} }
    }
    if (!left && !my.eos && my.tracks.length === 2 && my.ms.readyState === 'open') { try { my.ms.endOfStream(); my.eos = true; } catch (e) {} }
  }
  var DASH = {
    open: function (url, startMs, opts) {
      var d = opts.dash, my = D = { tracks: [], xhrs: [], gen: 0, start: (startMs || 0) / 1000, dur: (d.duration || 0) / 1000 };
      video = document.getElementById('html5-player');
      video.className = ''; video.style.display = 'block';
      video.onwaiting = function () { if (D === my) emit('buffering', true); };
      video.onplaying = function () { if (D !== my) return; my.started = true; emit('buffering', false); };
      video.oncanplay = function () { if (D === my && !my.ready) { my.ready = true; emit('ready'); } };
      video.ontimeupdate = function () { if (D === my && my.jumped) emit('time', video.currentTime * 1000); };
      video.onended = function () { if (D === my) emit('end'); };
      video.onerror = function () { dashFail(my, 'decode'); };
      video.onloadedmetadata = null;
      emit('buffering', true);
      var ms;
      try { ms = my.ms = new MediaSource(); my.obj = URL.createObjectURL(ms); } catch (e) { dashFail(my, 'engine'); return; }
      ms.addEventListener('sourceopen', function () {
        if (D !== my || my.opened) return;
        my.opened = true;
        try {
          if (my.dur) ms.duration = my.dur;
          [d.video, d.audio].forEach(function (f) {
            var tr = { f: f, sb: ms.addSourceBuffer(f.mime), segs: null, next: 0, busy: false };
            tr.sb.addEventListener('updateend', function () { tr.busy = false; dashPump(my); });
            tr.sb.addEventListener('error', function () { dashFail(my, 'data'); });
            my.tracks.push(tr);
            // the file's start: its description and the index of its pieces
            dashGet(my, f.url, 0, f.indexEnd, function (buf) {
              var segs = buf && parseSidx(buf, f.indexStart, f.indexEnd + 1);
              if (!segs) { dashFail(my, buf ? 'index' : 'network ' + (my.lastStatus || '')); return; }
              tr.head = buf; tr.segs = segs; tr.next = segAt(tr, my.start);
              dashPump(my);
            });
          });
        } catch (e) { dashFail(my, (e && e.name) || 'source'); }
      });
      video.src = my.obj;
      /* It is playing and has the next seconds, yet the time stands still (seen once, right after the app started):
         a small nudge forward restarts the picture; if that does not help either, the caller falls back. */
      var stuckAt = -1, stuckN = 0;
      my.timer = setInterval(function () {
        dashPump(my);
        if (D !== my || !my.started || video.paused || video.ended || video.seeking) { stuckN = 0; return; }
        var t = video.currentTime;
        if (t !== stuckAt || bufEnd(my.tracks[0] ? my.tracks[0].sb : null, t) - t < 2) { stuckAt = t; stuckN = 0; return; }
        stuckN++;
        if (stuckN === 8) { try { video.currentTime = t + 0.2; } catch (e) {} }
        else if (stuckN >= 20) dashFail(my, 'stuck');
      }, 1000);
      // it must be playing within 25 seconds, or the caller falls back to YouTube's own player
      my.watch = setTimeout(function () { if (!my.started) dashFail(my, 'timeout'); }, 25000);
      var p = video.play(); if (p && p.catch) p.catch(function () {});
    },
    paused: function () { return !!video && video.paused; },
    play: function () { if (video) { var p = video.play(); if (p && p.catch) p.catch(function () {}); } },
    pause: function () { if (video) video.pause(); },
    seek: function (ms) {
      var my = D; if (!my || !video) return;
      var t = Math.max(0, Math.min(ms / 1000, my.dur ? my.dur - 1 : ms / 1000));
      my.gen++; my.eos = false;
      my.xhrs.slice().forEach(function (x) { x._drop(); }); my.xhrs = [];
      my.tracks.forEach(function (tr) {
        if (tr.fetching) { tr.fetching = false; tr.busy = false; }
        tr.again = null;
        if (tr.segs) tr.next = segAt(tr, bufEnd(tr.sb, t));   // what is already there is not fetched again
      });
      if (!my.jumped) my.start = t; else { emit('buffering', true); try { video.currentTime = t; } catch (e) {} }
      dashPump(my);
    },
    time: function () { return video && D && D.jumped ? video.currentTime * 1000 : (D ? D.start * 1000 : 0); },
    duration: function () { return D && D.dur ? D.dur * 1000 : (video && isFinite(video.duration) ? video.duration * 1000 : 0); },
    stop: function () {
      var my = D; D = null;
      if (my) {
        clearInterval(my.timer); clearTimeout(my.watch);
        my.xhrs.forEach(function (x) { x._drop(); });
      }
      if (video) {
        video.onwaiting = video.onplaying = video.oncanplay = video.ontimeupdate = video.onended = video.onerror = null;
        try { video.pause(); } catch (e) {}
        video.removeAttribute('src'); try { video.load(); } catch (e) {}
        video.style.display = 'none';
      }
      if (my && my.obj) { try { URL.revokeObjectURL(my.obj); } catch (e) {} }
    },
    tracks: function () { return { audio: [], text: [] }; },
    selectTrack: function () {},
    setAspect: function (mode) { if (video) video.className = mode === 'fill' ? 'fill' : (mode === 'auto' ? 'cover' : ''); },
    resync: function () {}
  };

  /* ---------- Simulated (demo) ---------- */
  var sim = { t: 0, dur: 0, paused: false, timer: null, live: false };
  var SIM = {
    open: function (url, startMs, opts) {
      var el = document.getElementById('sim-player');
      el.style.display = 'flex';
      el.querySelector('.sim-title').textContent = opts.title || '';
      sim.live = !!opts.live; sim.t = startMs || 0; sim.dur = sim.live ? 0 : (opts.durationHint || 5400000); sim.paused = false;
      emit('buffering', true);
      clearInterval(sim.timer);
      setTimeout(function () {
        emit('buffering', false); emit('ready');
        sim.timer = setInterval(function () {
          if (sim.paused) return;
          sim.t += 500;
          emit('time', sim.t);
          if (sim.dur && sim.t >= sim.dur) { clearInterval(sim.timer); emit('end'); }
        }, 500);
      }, 600);
    },
    paused: function () { return sim.paused; },
    play: function () { sim.paused = false; },
    pause: function () { sim.paused = true; },
    seek: function (ms) { sim.t = Math.max(0, Math.min(ms, sim.dur || ms)); emit('time', sim.t); },
    time: function () { return sim.t; },
    duration: function () { return sim.dur; },
    stop: function () { clearInterval(sim.timer); document.getElementById('sim-player').style.display = 'none'; },
    tracks: function () {
      return { audio: [{ index: 1, label: 'ENGLISH (2ch)' }, { index: 2, label: 'ARABIC (6ch)' }], text: [{ index: 3, label: 'ARABIC' }, { index: 4, label: 'ENGLISH' }], audioCurrent: 1 };
    },
    selectTrack: function () {},
    setAspect: function () {},
    resync: function () {}
  };

  /* ---------- Android TV: native ExoPlayer behind the (transparent) app page ---------- */
  function hasNative() { return typeof MdxNative !== 'undefined'; }
  window.__mdxNative = function (ev, v) {
    if (ev === 'time') emit('time', Number(v));
    else if (ev === 'buffering') emit('buffering', v === true || v === 'true');
    else emit(ev, v);
  };
  var NATIVE = {
    open: function (url, startMs, opts) {
      document.documentElement.classList.add('native-video');
      emit('buffering', true);
      // a Stalker portal's streams often answer only a MAG box (its user agent and MAC cookie); other streams get none
      try { if (MdxNative.setPlayHeaders) MdxNative.setPlayHeaders(JSON.stringify((opts && opts.headers) || {})); } catch (e) {}
      MdxNative.play(url, Math.floor(startMs || 0), !!(opts && opts.live));
    },
    paused: function () { try { return MdxNative.isPaused(); } catch (e) { return false; } },
    play: function () { MdxNative.resume(); },
    pause: function () { MdxNative.pause(); },
    seek: function (ms) { MdxNative.seek(Math.max(0, Math.floor(ms))); },
    time: function () { try { return MdxNative.getTime(); } catch (e) { return 0; } },
    duration: function () { try { return MdxNative.getDuration(); } catch (e) { return 0; } },
    stop: function () { try { MdxNative.stop(); } catch (e) {} document.documentElement.classList.remove('native-video'); },
    tracks: function () { try { return JSON.parse(MdxNative.tracks()); } catch (e) { return { audio: [], text: [] }; } },
    selectTrack: function (type, index) { try { MdxNative.selectTrack(type, index); if (type === 'TEXT' && index < 0) emit('subtitle', ''); } catch (e) {} },
    setAspect: function (mode) { try { MdxNative.setAspect(mode); } catch (e) {} },
    resync: function () { try { MdxNative.resync(); } catch (e) {} }
  };

  /* ---------- Windows PC: streams through the app's helper (FFmpeg → MP4 in the <video>) ----------
     The helper (platforms/windows) plays a stream from a position with one audio track and, if chosen, writes the
     subtitles as text; a seek, another audio track or subtitles start it again from the current moment. */
  function hasPC() { return typeof MdxPC !== 'undefined'; }
  var pc = { sid: 0, ss: 0, url: null, opts: {}, info: null, audio: 0, sub: -1, cues: [], next: 0, poll: null, ready: false, shown: '', dog: 0, direct: false, bad: 0 };
  function pcBase() { return 'http://127.0.0.1:' + MdxPC.port; }
  function pcGet(path, done) {
    var x = new XMLHttpRequest();
    x.open('GET', pcBase() + path, true);
    x.onload = function () { var r = null; try { r = JSON.parse(x.responseText); } catch (e) {} done(r); };
    x.onerror = function () { done(null); };
    x.send();
  }
  var hevcOk = null;
  function canHevc() {
    if (hevcOk === null) {
      var v = document.createElement('video');
      hevcOk = !!(v.canPlayType && (v.canPlayType('video/mp4; codecs="hvc1.1.6.L120.90"') || v.canPlayType('video/mp4; codecs="hev1.1.6.L120.90"')));
    }
    return hevcOk;
  }
  function pcTrackName(t) {
    var lang = langName(t.lang || ''), title = (t.title || '').trim();
    var name = lang && title && title.toLowerCase().indexOf(lang.toLowerCase()) < 0 ? lang + ' – ' + title : (title || lang);
    return name;
  }
  function pcStart(atMs) {
    var my = ++pc.sid;
    pc.ss = Math.max(0, (atMs || 0) / 1000); pc.ready = false; pc.cues = []; pc.next = 0; pc.shown = '';
    clearInterval(pc.poll); clearTimeout(pc.dog); pc.direct = false;
    video = document.getElementById('html5-player');
    video.style.display = 'block';
    video.onloadedmetadata = null;
    video.onwaiting = function () { if (my === pc.sid) emit('buffering', true); };
    video.onplaying = function () {
      if (my !== pc.sid) return;
      emit('buffering', false);
      if (!pc.ready) { pc.ready = true; pc.bad = 0; clearTimeout(pc.dog); emit('ready'); }
    };
    video.ontimeupdate = function () {
      if (my !== pc.sid) return;
      var t = pc.ss + video.currentTime;
      emit('time', t * 1000);
      if (pc.sub >= 0) {
        var c = null;
        for (var i = 0; i < pc.cues.length; i++) if (t >= pc.ss + pc.cues[i].s && t < pc.ss + pc.cues[i].e) { c = pc.cues[i]; break; }
        var txt = c ? c.t : '';
        if (txt !== pc.shown) { pc.shown = txt; emit('subtitle', txt); }
      }
    };
    video.onended = function () {
      if (my !== pc.sid) return;
      var d = pc.info && pc.info.duration;
      if (!pc.opts.live && d && pc.ss + video.currentTime >= d - 30) emit('end');
      else emit('error', T('The stream stopped. Reconnecting…'));
    };
    video.onerror = function () {
      if (my !== pc.sid) return;
      // a live channel FFmpeg could not open: play it the way the Live TV preview does (the window's own HLS
      // player), which some servers accept when FFmpeg is turned away
      if (!pc.ready && !pc.webTried && pcWebFallback(my)) return;
      emit('error', (pc.info && pc.info.error) || T('Could not open the stream ({0})', 'FFmpeg'));
    };
    /* On some PCs FFmpeg never gets through (a firewall or antivirus holds it, while the window's own connection
       is free): the picture then loaded for ever although the small Live TV preview played. So it is watched: if
       FFmpeg has not even read the stream after a while, or has given up, the window plays the address itself, the
       way the preview does. While FFmpeg is reading the stream (only slow to start), it is left to work. A PC where
       this happened twice in a row is given much less time the next time. */
    var waits = 0;
    (function watch(ms) {
      pc.dog = setTimeout(function () {
        if (my !== pc.sid || pc.ready || pc.webTried) return;
        var i = pc.info; waits++;
        if (i && i.probed && !i.exited && waits < 8) { watch(5000); return; }
        if (pcWebFallback(my)) return;
        if ((i && i.exited) || waits >= 9) emit('error', (i && i.error) || T('Could not open the stream. If it happens with every video, allow FFmpeg (ffmpeg.exe, beside the app) in the firewall or antivirus of this PC.'));
        else watch(5000);
      }, ms);
    })(pc.bad >= 2 ? 4000 : pc.opts.live ? 10000 : 15000);
    emit('buffering', true);
    video.src = pcBase() + '/play?id=' + my + '&u=' + encodeURIComponent(pc.url) + '&ss=' + pc.ss.toFixed(2) + '&a=' + pc.audio +
      '&s=' + pc.sub + (pc.opts.live ? '&live=1' : '') + (canHevc() ? '&hevc=1' : '');
    var pr = video.play(); if (pr && pr.catch) pr.catch(function () {});
    // what the stream holds (length, tracks), and the subtitle lines as they are written
    var ticks = 0;
    pc.poll = setInterval(function () {
      if (my !== pc.sid) { return; }
      ticks++;
      if (!pc.info || !pc.info.probed || ticks % 10 === 0) pcGet('/info?id=' + my, function (r) { if (r && !r.missing && my === pc.sid) pc.info = r; });
      if (pc.sub >= 0) pcGet('/cues?id=' + my + '&from=' + pc.next, function (r) {
        if (!r || my !== pc.sid) return;
        pc.cues = pc.cues.concat(r.cues || []); pc.next = r.next || pc.next;
      });
    }, 700);
  }
  // the HLS address of a live channel: itself, or an Xtream /live/…/<id>.ts address asked for as .m3u8
  function pcHlsOf(url) {
    if (isHls(url)) return url;
    return /\/live\/[^\/?#]+\/[^\/?#]+\/\d+\.ts(\?|$)/.test(url) ? url.replace(/\.ts(\?|$)/, '.m3u8$1') : null;
  }
  function pcWebFallback(my) {
    // a live channel as HLS (what the preview plays); a movie or an episode by its own address
    // (a movie only in a format the window plays: MP4, M4V, MOV, WebM. An MKV or AVI needs FFmpeg.)
    var direct = pc.opts.live ? pcHlsOf(pc.url) : (/\.(mp4|m4v|mov|webm)(\?|#|$)/i.test(pc.url) ? pc.url : null), v = document.getElementById('html5-player');
    if (!direct) return false;
    var at = pc.opts.live ? 0 : Math.round(pc.ss * 1000);
    pc.webTried = true; pc.direct = true; pc.bad++;
    clearTimeout(pc.dog);
    pcGet('/stop', function () {});
    clearInterval(pc.poll);
    pc.ss = 0;
    H5.open(direct, at, pc.opts);
    v.onerror = function () {
      if (my !== pc.sid) return;
      emit('error', T('Could not open the stream. If it happens with every video, allow FFmpeg (ffmpeg.exe, beside the app) in the firewall or antivirus of this PC.'));
    };
    return true;
  }
  var PC = {
    open: function (url, startMs, opts) {
      pc.url = url; pc.opts = opts || {}; pc.info = null; pc.audio = 0; pc.sub = -1; pc.webTried = false;
      pcStart(startMs || 0);
    },
    paused: function () { return video && video.paused; },
    play: function () { if (video) { var p = video.play(); if (p && p.catch) p.catch(function () {}); } },
    pause: function () { if (video) video.pause(); },
    seek: function (ms) {
      if (pc.opts.live) return;
      if (pc.direct) { if (video) video.currentTime = Math.max(0, ms / 1000); return; }   // played by the window itself
      pcStart(Math.max(0, Math.min(ms, (PC.duration() || Infinity) - 3000)));
    },
    time: function () { return video ? (pc.ss + (video.currentTime || 0)) * 1000 : 0; },
    duration: function () {
      if (pc.direct) return video && isFinite(video.duration) ? video.duration * 1000 : 0;
      return pc.info && pc.info.duration ? pc.info.duration * 1000 : 0;
    },
    stop: function () {
      pc.sid++; clearInterval(pc.poll); clearTimeout(pc.dog);
      if (video) { video.pause(); video.removeAttribute('src'); video.load(); video.style.display = 'none'; }
      pcGet('/stop', function () {});
    },
    tracks: function () {
      var out = { audio: [], text: [] }, i = pc.info;
      if (!i) return out;
      (i.audio || []).forEach(function (t) {
        var fmt = audioFormat(t.codec, t.layout === 'mono' ? 1 : t.layout === 'stereo' ? 2 : t.layout === '5.1' ? 6 : t.layout === '7.1' ? 8 : 0);
        var name = pcTrackName(t) || T('Audio {0}', t.index + 1);
        out.audio.push({ index: t.index, label: name + (fmt ? ' · ' + fmt : '') });
      });
      (i.subs || []).forEach(function (t) { if (t.text) out.text.push({ index: t.index, label: pcTrackName(t) || T('Subtitle {0}', t.index + 1) }); });
      out.audioCurrent = pc.audio;
      if (pc.sub >= 0) out.textCurrent = pc.sub;
      return out;
    },
    selectTrack: function (type, index) {
      if (type === 'AUDIO') { if (index === pc.audio) return; pc.audio = index; pcStart(PC.time()); return; }
      if (type === 'TEXT') {
        if (index < 0) { pc.sub = -1; pc.shown = ''; emit('subtitle', ''); return; }   // off: just stop showing them
        if (index === pc.sub) return;
        pc.sub = index; pcStart(PC.time());
      }
    },
    setAspect: function (mode) { if (video) video.className = mode === 'fill' ? 'fill' : (mode === 'auto' ? 'cover' : ''); },
    resync: function () { pcStart(PC.time()); }
  };

  /* LG webOS / browsers: audio + subtitle tracks of the HTML5 player when the stream offers them */
  /* LG: the subtitles inside a movie file (MKV, MP4). The TV's browser engine does not list them (video.textTracks
     stays empty), but the TV's own media service knows them: it is asked which there are, and told which to show;
     the TV then draws them itself. NOT yet confirmed on a real LG TV (github issue #6): when the service does not
     answer, nothing changes. */
  var lg = { id: null, tracks: [], cur: -1 };
  function lgWatch() {
    if (!video || typeof Platform === 'undefined' || !Platform.luna) return;
    var id = video.mediaId;
    if (!id || lg.id === id) return;
    lg = { id: id, tracks: [], cur: -1 };
    Platform.luna('luna://com.webos.media/subscribe', { mediaId: id, subscribe: true }, function (r) {
      if (lg.id !== id || !r) return;
      var si = r.sourceInfo; if (!si) return;
      var p = (si.programInfo && si.programInfo[0]) || si, info = p.subtitleTrackInfo || [], n = +p.numSubtitleTracks || info.length || 0, list = [];
      for (var k = 0; k < n; k++) list.push({ index: k, lang: (info[k] && (info[k].language || info[k].lang)) || '' });
      lg.tracks = list;
    });
  }
  function lgText(index) {
    var id = lg.id; if (!id) return;
    if (index < 0) { Platform.luna('luna://com.webos.media/setSubtitleEnable', { mediaId: id, enable: false }); lg.cur = -1; return; }
    Platform.luna('luna://com.webos.media/selectTrack', { mediaId: id, type: 'text', index: index });
    Platform.luna('luna://com.webos.media/setSubtitleEnable', { mediaId: id, enable: true });
    lg.cur = index;
  }
  H5.tracks = function () {
    var out = { audio: [], text: [] };
    if (!video) return out;
    try { lgWatch(); } catch (e) {}
    var at = video.audioTracks, tt = video.textTracks, i;
    if (at) for (i = 0; i < at.length; i++) {
      out.audio.push({ index: i, label: (at[i].language || at[i].label || T('Track {0}', i + 1)).toUpperCase() });
      if (at[i].enabled) out.audioCurrent = i;
    }
    if (tt) for (i = 0; i < tt.length; i++) {
      out.text.push({ index: i, label: (tt[i].language || tt[i].label || T('Subtitle {0}', i + 1)).toUpperCase() });
      if (tt[i].mode === 'showing') out.textCurrent = i;
    }
    if (!out.text.length && lg.id && lg.id === video.mediaId && lg.tracks.length) {
      lg.tracks.forEach(function (t, n) { out.text.push({ index: t.index, label: langName(t.lang) || T('Subtitle {0}', n + 1) }); });
      if (lg.cur >= 0) out.textCurrent = lg.cur;
      out.lg = true;
    }
    return out;
  };
  H5.selectTrack = function (type, index) {
    if (!video) return;
    var i;
    if (type === 'AUDIO' && video.audioTracks) for (i = 0; i < video.audioTracks.length; i++) video.audioTracks[i].enabled = i === index;
    if (type === 'TEXT' && !(video.textTracks && video.textTracks.length) && lg.id && lg.tracks.length) { try { lgText(index); } catch (e) {} return; }
    if (type === 'TEXT' && video.textTracks) for (i = 0; i < video.textTracks.length; i++) video.textTracks[i].mode = i === index ? 'showing' : 'disabled';
  };

  /* ---------- Quality: streams that come in several resolutions (HLS) ----------
     The app reads the stream's list of resolutions and plays exactly the one the viewer picked; a lower one uses
     less internet. "Auto" (0) lets the player choose. Android uses ExoPlayer's own limit instead. */
  var Q = { tok: 0, list: [], sep: false, url: null, opts: {} };
  function isHls(url) { return /\.m3u8(\?|$)/i.test(url); }
  function absUrl(u, base) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return u;
    var m = /^([a-z]+:\/\/[^\/?#]+)([^?#]*)/i.exec(base);
    if (!m) return u;
    if (u.charAt(0) === '/') return m[1] + u;
    return m[1] + m[2].replace(/[^\/]*$/, '') + u;
  }
  function loadVariants(url, done) {
    var x = new XMLHttpRequest(), fin = false;
    function end(r) { if (fin) return; fin = true; clearTimeout(to); done(r); }
    var to = setTimeout(function () { try { x.abort(); } catch (e) {} end({ list: [], sep: false }); }, 5000);
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      var text = x.status >= 200 && x.status < 400 ? x.responseText || '' : '', base = x.responseURL || url;
      var lines = text.split(/\r?\n/), byH = {}, sep = /#EXT-X-MEDIA:[^\n]*TYPE=AUDIO[^\n]*URI=/.test(text);
      for (var i = 0; i < lines.length; i++) {
        var l = lines[i];
        if (l.indexOf('#EXT-X-STREAM-INF') !== 0) continue;
        var res = /RESOLUTION=(\d+)x(\d+)/.exec(l), bw = /[^-]BANDWIDTH=(\d+)/.exec(l), uri = '';
        for (var j = i + 1; j < lines.length; j++) { var n = lines[j].trim(); if (n && n.charAt(0) !== '#') { uri = n; break; } }
        if (!res || !uri) continue;
        var hgt = +res[2], b = bw ? +bw[1] : 0;
        if (!byH[hgt] || b > byH[hgt].bw) byH[hgt] = { h: hgt, bw: b, uri: absUrl(uri, base) };
      }
      var list = Object.keys(byH).map(function (k) { return byH[k]; }).sort(function (a, b) { return b.h - a.h; });
      end({ list: list.length > 1 ? list : [], sep: sep });
    };
    x.onerror = function () { end({ list: [], sep: false }); };
    try { x.open('GET', url, true); x.send(); } catch (e) { end({ list: [], sep: false }); }
  }
  function capNow() { try { return +(Store.settings().maxHeight || 0); } catch (e) { return 0; } }
  // the best resolution not above the cap (or the smallest when all are above it)
  function chooseVariant(cap) {
    if (!cap || !Q.list.length || Q.sep) return null;
    var fit = Q.list.filter(function (v) { return v.h <= cap; });
    return fit.length ? fit[0] : Q.list[Q.list.length - 1];
  }
  function openWithQuality(url, opts, startMs) {
    var my = ++Q.tok, im = impl;
    Q.url = url; Q.opts = opts; Q.list = []; Q.sep = false; Q.playing = 0; Q.loaded = false;
    if (im === NATIVE) { try { MdxNative.setMaxHeight(capNow()); } catch (e) {} im.open(url, startMs, opts); return; }
    if (im === SIM || im === DASH || !isHls(url)) { im.open(url, startMs, opts); return; }
    var cap = capNow();
    if (!cap) { im.open(url, startMs, opts); return; }   // Auto: just play (the list is read only if the viewer asks)
    emit('buffering', true);
    loadVariants(url, function (r) {
      if (my !== Q.tok || impl !== im) return;
      Q.list = r.list; Q.sep = r.sep; Q.loaded = true;
      var v = chooseVariant(cap);
      Q.playing = v ? v.h : 0;
      im.open(v ? v.uri : url, startMs, opts);
    });
  }

  var impl = null, resolveTok = 0;
  return {
    on: function (handlers) { cb = handlers || {}; },
    open: function (url, opts) {
      opts = opts || {};
      var api = typeof App !== 'undefined' && App.api, self = this, my = ++resolveTok;
      if (api && api.needsResolve && api.needsResolve(url)) {
        if (impl) { impl.stop(); impl = null; }
        emit('buffering', true);
        api.resolve(url).then(function (real) {
          if (my !== resolveTok) return;
          self.open(real, api.playHeaders ? Object.assign({}, opts, { headers: api.playHeaders() }) : opts);
        },
          function (e) { if (my === resolveTok) { emit('buffering', false); emit('error', (e && e.message) || T('Could not open the stream ({0})', '')); } });
        return;
      }
      if (impl) impl.stop();
      impl = /^demo:/.test(url) ? SIM : opts.dash ? DASH : hasAV() ? AV : hasNative() ? NATIVE : hasPC() ? PC : H5;
      openWithQuality(url, opts, opts.startMs || 0);
    },
    /* can this stream offer a choice of resolution? (HLS, or Android's own player) */
    canChooseQuality: function () { return impl === NATIVE || (!!impl && impl !== SIM && !!Q.url && isHls(Q.url)); },
    /* read the stream's resolutions once, when the viewer opens Quality (never in the background) */
    loadQualities: function (done) {
      var self = this;
      if (impl === NATIVE || Q.list.length || Q.loaded) { done(self.qualities()); return; }
      var my = Q.tok;
      loadVariants(Q.url, function (r) { if (my !== Q.tok) return; Q.list = r.list; Q.sep = r.sep; Q.loaded = true; done(self.qualities()); });
    },
    /* resolutions this stream offers: { list: [{h, bw}], current: height playing or 0 for Auto } */
    qualities: function () {
      if (impl === NATIVE) { try { return { list: JSON.parse(MdxNative.qualities()), current: capNow() }; } catch (e) { return { list: [], current: 0 }; } }
      return { list: Q.sep ? [] : Q.list.map(function (v) { return { h: v.h, bw: v.bw }; }), current: Q.playing || 0 };
    },
    /* switch now (the choice itself is saved by the caller); continues from the same moment */
    setQuality: function (cap) {
      if (!impl) return;
      if (impl === NATIVE) { try { MdxNative.setMaxHeight(cap); } catch (e) {} return; }
      if (!Q.list.length || Q.sep) return;
      var v = chooseVariant(cap), at = Q.opts.live ? 0 : impl.time();
      Q.playing = v ? v.h : 0; Q.tok++;
      impl.stop();
      impl.open(v ? v.uri : Q.url, at, Q.opts);
    },
    paused: function () { return impl ? impl.paused() : true; },
    toggle: function () { if (!impl) return; if (impl.paused()) impl.play(); else impl.pause(); },
    play: function () { if (impl) impl.play(); },
    pause: function () { if (impl) impl.pause(); },
    seek: function (ms) { if (impl) impl.seek(ms); },
    time: function () { return impl ? impl.time() : 0; },
    duration: function () { return impl ? impl.duration() : 0; },
    stop: function () { Q.tok++; resolveTok++; if (impl) impl.stop(); impl = null; },
    tracks: function () { return impl ? impl.tracks() : { audio: [], text: [] }; },
    selectTrack: function (t, i) { if (impl) impl.selectTrack(t, i); },
    setAspect: function (m) { if (impl) impl.setAspect(m); },
    resync: function () { if (impl && impl.resync) impl.resync(); },
    isTV: hasAV,
    /* can the browser's own streaming engine play these two kinds (YouTube's separate picture and sound)? */
    /* the TV's player is still letting go of a stream: nothing else may open or close it meanwhile */
    avBusy: function () { return !!(AV.closing || AV.prep); },
    /* the TV's player is still letting go of a stream: nothing else may open or close it meanwhile */
    avBusy: function () { return !!(AV.closing || AV.prep); },
    canDash: dashOk,
    sidx: parseSidx   // (the banner preview reads the same index)
  };
})();
