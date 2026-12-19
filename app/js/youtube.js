/* YouTube channels: Mdluex Industries (always on, with a built-in offline copy) plus channels the viewer adds.
   Each channel: latest uploads, Videos / Shorts / Playlists tabs and its featured video. */
var Channel = (function () {
  var CHANNEL_ID = 'UCPS4VJgphh0fNQAbhU6eY7w';   // Mdluex Industries

  /* Player page hosted on GitHub Pages (github.com/mdluex/mdluex-tv-player): YouTube needs a real web address. */
  var PLAYER_URL = 'https://mdluex.github.io/mdluex-tv-player/';
  function playerUrl(id, o) {
    o = o || {};
    return PLAYER_URL + '?v=' + encodeURIComponent(id) + '&mode=' + (o.mode || 'full') +
      (o.start ? '&start=' + o.start : '') + (o.random ? '&random=1' : '') +
      (o.fit ? '&fit=1' : '') + (o.q ? '&q=' + o.q : '') +
      (typeof I18N !== 'undefined' && I18N.lang ? '&lang=' + I18N.lang : '');   // the page's own texts (the ad screen)
  }

  function thumb(id, big) { return 'https://i.ytimg.com/vi/' + id + '/' + (big ? 'maxresdefault' : 'hqdefault') + '.jpg'; }

  function parseFeed(xmlText) {
    var doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    var entries = doc.getElementsByTagName('entry');
    var name = (doc.getElementsByTagName('title')[0] || {}).textContent || '';
    var videos = Array.prototype.map.call(entries, function (e) {
      function tag(t) { var n = e.getElementsByTagName(t)[0]; return n ? n.textContent : ''; }
      return { id: tag('yt:videoId') || tag('videoId'), title: tag('title'), published: tag('published'), desc: tag('media:description').slice(0, 400), ch: tag('name'),
        chId: tag('yt:channelId') || tag('channelId') };
    });
    return { name: name, videos: videos };
  }

  function fetchText(url, ms) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 10000);
    return fetch(url, { signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (x) { clearTimeout(t); return x; }, function (e) { clearTimeout(t); throw e; });
  }
  /* A channel's or playlist's video list, kept on the device (Cache): the saved list shows at once on the next start,
     and a fresh copy is fetched quietly when it is older than 20 minutes (seen the next time it opens). */
  var feedFresh = {};
  function feedOf(query) {
    var key = 'yt:feed:' + query;
    function net() {
      return fetchText('https://www.youtube.com/feeds/videos.xml?' + query).then(parseFeed).then(function (d) {
        feedFresh[key] = 1;
        if (d && d.videos && d.videos.length && typeof Cache !== 'undefined') Cache.setData(key, d);
        return d;
      });
    }
    if (typeof Cache === 'undefined') return net();
    return Cache.getData(key).then(function (s) {
      if (!s || !s.v || !s.v.videos) return net();
      if (!feedFresh[key] && Date.now() - s.t > 20 * 60e3) { feedFresh[key] = 1; setTimeout(function () { net().catch(function () {}); }, 3000); }
      return s.v;
    }, net);
  }
  function unjson(s) { try { return JSON.parse('"' + s + '"'); } catch (e) { return s; } }
  function fixUrl(u) { return u && u.indexOf('//') === 0 ? 'https:' + u : u; }

  // Shorts are vertical: they must be shown uncropped
  var shortIds = {};
  (function () { var s = typeof CHANNEL_SNAPSHOT !== 'undefined' && CHANNEL_SNAPSHOT.shorts; (s || []).forEach(function (v) { shortIds[v.id] = 1; }); })();
  function isShort(id) { return !!shortIds[id]; }
  // Shorts: the HD frame has the vertical picture in the middle; the card crops to it
  function shortThumb(id) { return 'https://i.ytimg.com/vi/' + id + '/hq720.jpg'; }

  /* One channel. Only Mdluex Industries has a built-in snapshot to fall back on when offline. */
  var channels = {};
  function of(id, knownName) {
    id = id || CHANNEL_ID;
    if (channels[id]) return channels[id];
    var isMdluex = id === CHANNEL_ID;
    var snap = isMdluex && typeof CHANNEL_SNAPSHOT !== 'undefined' ? CHANNEL_SNAPSHOT : {};
    var cache = null, tabsCache = null, featuredCache = null;

    function load() {
      if (cache) return Promise.resolve(cache);
      var fallback = { name: snap.name || knownName || '', videos: snap.videos || [] };
      return feedOf('channel_id=' + id)
        .then(function (d) { if (!d.videos.length && fallback.videos.length) throw new Error('empty'); return d; })
        .catch(function () { return fallback; })
        .then(function (d) {
          if (!d.name) d.name = knownName || 'YouTube';
          d.videos.forEach(function (v) { if (!v.ch) v.ch = d.name; if (!v.chId) v.chId = id; });
          cache = d; return d;
        });
    }

    /* Channel tabs: Videos, Shorts, Playlists (like YouTube) */
    function tabs() {
      if (tabsCache) return tabsCache;
      var up = id.slice(2);
      var videos = feedOf('playlist_id=UULF' + up).then(function (d) { return d.videos; }).catch(function () { return snap.longVideos || null; });
      var shorts = feedOf('playlist_id=UUSH' + up).then(function (d) { return d.videos; }).catch(function () { return snap.shorts || []; });
      var playlists = fetchText('https://www.youtube.com/channel/' + id + '/playlists', 12000)
        .then(function (html) {
          var ids = [], re = /"playlistId":"(PL[\w-]+)"/g, m;
          while ((m = re.exec(html))) if (ids.indexOf(m[1]) < 0) ids.push(m[1]);
          if (!ids.length) throw new Error('no playlists');
          return Promise.all(ids.slice(0, 20).map(function (pid) {
            return feedOf('playlist_id=' + pid).then(function (d) { return { id: pid, title: d.name, videos: d.videos }; }, function () { return null; });
          }));
        })
        .then(function (list) { list = list.filter(function (p) { return p && p.videos.length; }); if (!list.length) throw new Error('empty'); return list; })
        .catch(function () { return snap.playlists || []; });
      tabsCache = Promise.all([videos, shorts, playlists, load()]).then(function (r) {
        r[1].forEach(function (v) { shortIds[v.id] = 1; });
        // channels without the "long videos" list: use the latest uploads that are not Shorts
        var vids = r[0] || r[3].videos.filter(function (v) { return !shortIds[v.id]; });
        [vids, r[1]].forEach(function (l) { l.forEach(function (v) { if (!v.ch) v.ch = r[3].name; if (!v.chId) v.chId = id; }); });
        return { videos: vids, shorts: r[1], playlists: r[2] };
      });
      return tabsCache;
    }

    /* Featured video set on the channel page (changes on YouTube are picked up automatically).
       Order: live channel page -> last value seen on this TV -> built-in snapshot -> latest upload. */
    function featured() {
      if (featuredCache) return Promise.resolve(featuredCache);
      var key = isMdluex ? 'mdx_yt_featured' : 'mdx_yt_featured_' + id;
      var saved = null;
      try { saved = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
      return fetchText('https://www.youtube.com/channel/' + id, 10000)
        .then(function (html) {
          var m = /"channelVideoPlayerRenderer":\{"videoId":"([\w-]{11})","title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/.exec(html);
          if (!m) throw new Error('no featured video');
          var f = { id: m[1], title: unjson(m[2]) };
          var d = /"channelVideoPlayerRenderer":\{[\s\S]{0,4000}?"description":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/.exec(html);
          if (d) f.desc = unjson(d[1]).slice(0, 400);
          try { localStorage.setItem(key, JSON.stringify(f)); } catch (e) {}
          return f;
        })
        .catch(function () { return saved || snap.featured || null; })
        .then(function (f) {
          return load().then(function (ch) {
            if (!f) f = ch.videos[0] || null;
            // use the feed's description if this video is among the latest uploads
            var inFeed = f && ch.videos.find(function (v) { return v.id === f.id; });
            if (inFeed) f = Object.assign({}, inFeed, f, { desc: f.desc || inFeed.desc });
            if (f && !f.ch) f.ch = ch.name;
            featuredCache = f;
            return f;
          });
        });
    }
    channels[id] = { id: id, isMdluex: isMdluex, load: load, tabs: tabs, featured: featured };
    return channels[id];
  }

  /* ---------- channels the viewer added (saved on this TV) ---------- */
  function userChannels() { return (Store.settings().ytChannels || []).filter(function (c) { return c && c.id && c.id !== CHANNEL_ID; }); }
  function addChannel(c) {
    var list = userChannels().filter(function (x) { return x.id !== c.id; });
    list.push({ id: c.id, name: c.name, avatar: c.avatar || null });
    Store.setSetting('ytChannels', list);
  }
  function removeChannel(id) {
    if (id === CHANNEL_ID) return;   // Mdluex Industries is always on
    Store.setSetting('ytChannels', userChannels().filter(function (x) { return x.id !== id; }));
    delete channels[id];
  }
  /* The channel's real profile picture, read from its YouTube page (og:image) and remembered on this TV.
     Mdluex Industries also has a built-in copy for when YouTube can't be reached. */
  var MDLUEX_AVATAR = 'https://yt3.ggpht.com/jhtpG11x04FcwjDOaaZkRtdd1eMqvrNI2UvBPgv9ORHC7lXVHMgJHK-2Z8N3AzpykQprMkh6ww=s240-c-k-c0x00ffffff-no-rj-mo';
  var avatarJobs = {};
  function savedAvatar(id) {
    try { var a = JSON.parse(localStorage.getItem('mdx_yt_avatars') || '{}')[id]; if (a) return a; } catch (e) {}
    return id === CHANNEL_ID ? MDLUEX_AVATAR : null;
  }
  function avatar(id) {
    if (avatarJobs[id]) return avatarJobs[id];
    avatarJobs[id] = fetchText('https://www.youtube.com/channel/' + id, 12000).then(function (html) {
      var m = /<meta property="og:image" content="([^"]+)"/.exec(html) || /"avatar":\{"thumbnails":\[\{"url":"([^"]+)"/.exec(html);
      if (!m) throw new Error('no picture');
      var url = fixUrl(m[1].replace(/&amp;/g, '&')).replace(/=s\d+-/, '=s240-');
      try { var all = JSON.parse(localStorage.getItem('mdx_yt_avatars') || '{}'); all[id] = url; localStorage.setItem('mdx_yt_avatars', JSON.stringify(all)); } catch (e) {}
      return url;
    }).catch(function () { return savedAvatar(id); });
    return avatarJobs[id];
  }
  /* every channel shown in the app: Mdluex Industries first, then the viewer's */
  function allChannels() {
    var snap = typeof CHANNEL_SNAPSHOT !== 'undefined' ? CHANNEL_SNAPSHOT : {};
    return [{ id: CHANNEL_ID, name: snap.name || 'Mdluex Industries', avatar: savedAvatar(CHANNEL_ID), fixed: true }]
      .concat(userChannels().map(function (c) { return Object.assign({}, c, { avatar: savedAvatar(c.id) || c.avatar }); }));
  }

  /* Find channels by name (YouTube's channel search). */
  function search(q) {
    return fetchText('https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&sp=EgIQAg%253D%253D', 12000).then(function (html) {
      var out = [], seen = {}, re = /"channelRenderer":\{"channelId":"(UC[\w-]{22})"/g, m;
      while ((m = re.exec(html)) && out.length < 12) {
        if (seen[m[1]]) continue;
        seen[m[1]] = 1;
        var part = html.slice(m.index, m.index + 5000);
        var title = /"title":\{"simpleText":"((?:[^"\\]|\\.)*)"/.exec(part);
        var img = /"thumbnails":\[\{"url":"((?:[^"\\]|\\.)*)"/.exec(part);
        var info = /"(?:videoCountText|subscriberCountText)":\{(?:"accessibility":\{[^}]*\}\},)?"simpleText":"((?:[^"\\]|\\.)*)"/.exec(part);
        out.push({ id: m[1], name: title ? unjson(title[1]) : m[1], avatar: img ? fixUrl(unjson(img[1])).replace(/=s\d+-/, '=s240-') : null, info: info ? unjson(info[1]) : '' });
      }
      return out;
    });
  }
  /* A channel from what the viewer typed: a channel link, an @handle, a channel ID, or a name to search for. */
  function resolve(text) {
    text = String(text || '').trim();
    var id = /(UC[\w-]{22})/.exec(text);
    var handle = /(?:youtube\.com\/)?(@[\w.\-]+)/.exec(text) || /youtube\.com\/((?:c|user)\/[\w.\-]+)/.exec(text);
    if (!id && !handle) return search(text);
    var url = id ? 'https://www.youtube.com/channel/' + id[1] : 'https://www.youtube.com/' + handle[1];
    return fetchText(url, 12000).then(function (html) {
      var cid = (/"externalId":"(UC[\w-]{22})"/.exec(html) || /<meta itemprop="identifier" content="(UC[\w-]{22})"/.exec(html) ||
        /"channelId":"(UC[\w-]{22})"/.exec(html) || [])[1];
      if (!cid) return [];
      var name = /<meta property="og:title" content="([^"]*)"/.exec(html);
      var img = /<meta property="og:image" content="([^"]*)"/.exec(html);
      var div = document.createElement('div');
      div.innerHTML = name ? name[1] : '';
      return [{ id: cid, name: div.textContent || cid, avatar: img ? img[1] : null, info: handle ? handle[1] : '' }];
    });
  }

  /* ---------- a video's own stream, without YouTube's player (and so without its ads) ----------
     For Samsung and LG, where an app can't get inside YouTube's player. YouTube's player service is asked as its
     Android app asks: it answers with the video's address. Without YouTube's own security token only the 360p
     stream (picture and sound together) can be downloaded in full; HD is refused after the first piece. Live
     videos come as HLS. TV apps may read other sites (no CORS); in a desktop browser this fails, and the app
     falls back to YouTube's player. */
  var YT_APP = { clientName: 'ANDROID', clientVersion: '20.10.38', androidSdkVersion: 30, osName: 'Android', osVersion: '11' };
  // YouTube now and then answers without the 360p stream (seen on a Samsung TV): ask again, up to 3 times in all
  /* FULL: asked with this option, YouTube's answer has the 360p file again and streams that can be read to their end
     (found 2026-12-20: without it only about the first minute of a video could be read). If YouTube ever refuses
     the option, the plain request is the last try. */
  var FULL = '2AMB';
  function stream(id) {
    return streamOnce(id, FULL).catch(function () { return streamOnce(id, FULL); }).catch(function () { return streamOnce(id, null); });
  }
  function streamOnce(id, params) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('POST', 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false', true);
      x.setRequestHeader('Content-Type', 'application/json');
      x.setRequestHeader('X-Youtube-Client-Name', '3');
      x.setRequestHeader('X-Youtube-Client-Version', YT_APP.clientVersion);
      x.timeout = 12000;
      x.onload = function () {
        var d; try { d = JSON.parse(x.responseText); } catch (e) { reject(new Error('bad answer')); return; }
        var ps = d.playabilityStatus || {}, sd = d.streamingData || {};
        if (ps.status !== 'OK') { reject(new Error(ps.reason || ps.status || 'not playable')); return; }
        var live = !!(d.videoDetails && d.videoDetails.isLive);
        if (live && sd.hlsManifestUrl) { resolve({ url: sd.hlsManifestUrl, live: true }); return; }
        var muxed = (sd.formats || []).filter(function (f) { return f.url && /^video\/mp4/.test(f.mimeType || ''); })
          .sort(function (a, b) { return (b.height || 0) - (a.height || 0); });
        /* The separate streams (picture only, and sound only), for HD: H.264 picture and AAC sound in MP4, each with
           the index of its pieces. A TV decodes up to 1920x1080, so an upright video's taller versions are left out.
           q: the quality as YouTube names it (720 for 1280x720, and for an upright 720x1280). */
        var fmt = function (f) {
          return { url: f.url, mime: f.mimeType, indexStart: +f.indexRange.start, indexEnd: +f.indexRange.end, size: +f.contentLength || 0,
            q: parseInt(f.qualityLabel, 10) || Math.min(f.width || 0, f.height || 0), w: f.width || 0, h: f.height || 0, bitrate: f.bitrate || 0 };
        };
        var parts = (sd.adaptiveFormats || []).filter(function (f) { return f.url && f.indexRange && f.initRange && /^(video|audio)\/mp4/.test(f.mimeType || ''); });
        var seenQ = {}, videos = parts.filter(function (f) { return /^video\/mp4/.test(f.mimeType) && /avc1/.test(f.mimeType) && f.width <= 1920 && f.height <= 1080; })
          .map(fmt).sort(function (a, b) { return b.q - a.q || b.bitrate - a.bitrate; })
          .filter(function (f) { if (!f.q || seenQ[f.q]) return false; seenQ[f.q] = 1; return true; });
        // the sound: AAC, the video's own language when it has several, the better quality first
        var audios = parts.filter(function (f) { return /^audio\/mp4/.test(f.mimeType) && /mp4a/.test(f.mimeType); })
          .sort(function (a, b) {
            var da = a.audioTrack && !a.audioTrack.audioIsDefault ? 1 : 0, db = b.audioTrack && !b.audioTrack.audioIsDefault ? 1 : 0;
            return da - db || (b.bitrate || 0) - (a.bitrate || 0);
          });
        var hd = videos.length && audios.length;
        if (!muxed.length && !hd) { reject(new Error('no stream')); return; }
        resolve({ url: muxed.length ? muxed[0].url : null, live: false, height: muxed.length ? (muxed[0].height || 360) : 0,
          videos: hd ? videos : [], audio: hd ? fmt(audios[0]) : null,
          duration: (+(d.videoDetails && d.videoDetails.lengthSeconds) || 0) * 1000 });
      };
      x.onerror = x.ontimeout = function () { reject(new Error('network')); };
      var hl = typeof I18N !== 'undefined' && I18N.lang === 'ar' ? 'ar' : 'en';
      var client = {}; for (var k in YT_APP) client[k] = YT_APP[k];
      client.hl = hl;
      var body = { context: { client: client }, videoId: id, contentCheckOk: true, racyCheckOk: true };
      if (params) body.params = params;
      x.send(JSON.stringify(body));
    });
  }

  /* Can these streams be read to their end? For many videos (long ones most of all) YouTube lets an app without its
     security token read only the first part of a stream and refuses the rest. A few bytes near the end of the
     picture and of the sound tell which kind this video is, before anything is shown. */
  function readable(formats) {
    return Promise.all(formats.map(function (f) {
      return new Promise(function (res) {
        if (!f || !f.size) { res(false); return; }
        var at = Math.max(f.indexEnd + 1, Math.floor(f.size * 0.85)), x = new XMLHttpRequest();
        x.open('GET', f.url + '&range=' + at + '-' + Math.min(f.size - 1, at + 2047), true);
        x.responseType = 'arraybuffer'; x.timeout = 8000;
        x.onload = function () { res(x.status === 200 || x.status === 206); };
        x.onerror = x.ontimeout = function () { res(false); };
        x.send();
      });
    })).then(function (r) { return r.every(Boolean); });
  }

  /* ---------- YouTube IFrame API ---------- */
  var apiPromise = null;
  function loadApi() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (apiPromise) return apiPromise;
    apiPromise = new Promise(function (res, rej) {
      var timer = setTimeout(function () { apiPromise = null; rej(new Error('Could not load the YouTube player')); }, 15000);
      window.onYouTubeIframeAPIReady = function () { clearTimeout(timer); res(); };
      var s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = function () { clearTimeout(timer); apiPromise = null; rej(new Error('Could not load the YouTube player')); };
      document.head.appendChild(s);
    });
    return apiPromise;
  }

  /* Launch the TV's own YouTube app on this video (fallback). */
  function openInYouTubeApp(id) {
    return Platform.openYouTube(id);   // Samsung, LG and Android each launch their own YouTube app
  }

  /* ---------- Banner preview: smooth slideshow of real frames from the video ----------
     YouTube refuses embedded playback inside TV apps (error 153: no web address), and a video
     iframe is too heavy for TV chips anyway. YouTube publishes HD frames from each video
     (maxres1-3), so we crossfade those with a slow zoom: GPU-only, smooth at 60 fps. */
  var pv = { host: null, timer: null, token: 0 };
  function frameSets(id) {
    return [1, 2, 3].map(function (n) {
      return ['maxres' + n, 'sd' + n, 'hq' + n].map(function (f) { return 'https://i.ytimg.com/vi/' + id + '/' + f + '.jpg'; });
    }).concat([[thumb(id, true), thumb(id)]]);
  }
  function firstGood(urls, cb) {
    var i = 0;
    (function next() {
      if (i >= urls.length) return cb(null);
      var im = new Image();
      im.onload = function () {
        if (im.naturalWidth < 200) { i++; next(); return; }   // YouTube's 120x90 "missing" placeholder
        if (im.decode) im.decode().then(function () { cb(urls[i]); }, function () { cb(urls[i]); }); else cb(urls[i]);
      };
      im.onerror = function () { i++; next(); };
      im.src = urls[i];
    })();
  }
  function pvStop() {
    pv.token++;
    if (pv.kill) { var k = pv.kill; pv.kill = null; k(); }
    if (pv.box) { pv.box.parentNode && pv.box.parentNode.removeChild(pv.box); pv.box = pv.frame = null; }
    clearInterval(pv.timer); pv.timer = null;
    if (pv.host) pv.host.classList.remove('on');
  }
  function pvDestroy() { pvStop(); if (pv.host) pv.host.innerHTML = ''; pv.host = null; pv.frame = pv.box = null; }
  // while the full-screen player is open, no preview may start (the TV can only decode one video)
  var suspended = false;
  function pvSuspend(on) { suspended = !!on; if (on) pvDestroy(); }
  function previewPlay(el, id, random) {
    if (suspended) return;
    // very old TV engines (Chrome < 50, e.g. LG webOS 3) can't run YouTube, and the slideshow costs too much there
    var cv = /Chrome\/(\d+)/.exec(navigator.userAgent); if (cv && +cv[1] < 50) return;
    pvDestroy();
    var token = pv.token;
    pv.host = el;
    el.innerHTML = '<div class="pv-frame"></div><div class="pv-frame"></div>';
    var layers = el.children, frames = [], idx = 0, front = 0;
    var sets = frameSets(id);
    if (random) sets.sort(function () { return Math.random() - 0.5; });
    function show() {
      if (pv.token !== token || !frames.length || !el.isConnected) return;
      if (el.classList.contains('video-on')) return;   // real video is showing: don't animate underneath
      var L = layers[front], other = layers[1 - front];
      L.style.backgroundImage = 'url("' + frames[idx % frames.length] + '")';
      L.classList.remove('zoom'); void L.offsetWidth; L.classList.add('zoom');   // restart the slow zoom
      L.classList.add('vis'); other.classList.remove('vis');
      front = 1 - front; idx++;
      el.classList.add('on');
    }
    sets.forEach(function (s) {
      firstGood(s, function (u) {
        if (pv.token !== token || !u || frames.indexOf(u) >= 0) return;
        frames.push(u);
        if (frames.length === 1) { show(); pv.timer = setInterval(show, 4000); }
      });
    });
    // the real (muted) video fades in over the slideshow once it is actually playing
    if (Store.settings().videoPreviews !== false) {
      setTimeout(function () {
        if (pv.token !== token || !el.isConnected) return;
        var inFrame = function () {
          if (pv.token !== token || !el.isConnected || suspended) return;
          var box = document.createElement('div');
          box.className = 'pv-video';
          var f = document.createElement('iframe');
          f.setAttribute('allow', 'autoplay; encrypted-media');
          f.src = playerUrl(id, { mode: 'preview', random: random, q: 'small' });
          box.appendChild(f);
          el.appendChild(box);
          pv.frame = f; pv.box = box;
        };
        // TVs: the video's own stream (no ads, no YouTube page); YouTube's frame when that can't be had
        if ((Platform.name === 'tizen' || Platform.name === 'webos') && Store.settings().ytNoAds !== false && typeof MediaSource !== 'undefined') previewDirect(el, id, random, token, inFrame);
        else inFrame();
      }, 4000);   // only after you stay on one item: browsing stays smooth (slideshow only)
    }
  }
  /* The banner's moving picture from the video's own stream (Samsung and LG), instead of YouTube's player in a frame:
     no ads can appear, nothing of YouTube's page is loaded, and it starts sooner. Picture only (it is silent anyway),
     at 360p, through the browser's streaming engine. Pieces are fetched a little ahead while it plays; a browsing
     banner shows about 40 seconds, a trailer plays on. If YouTube refuses a piece, the preview plays out what it has
     and the still frames return.
     fallback(): YouTube's frame, as before, when this video's stream can't be had. */
  function previewDirect(el, id, random, token, fallback) {
    var alive = function () { return pv.token === token && el.isConnected && !suspended; };
    stream(id).then(function (st) {
      if (!alive()) return;
      var f = !st.live && st.videos && (st.videos.filter(function (x) { return x.q <= 360; })[0] || st.videos[st.videos.length - 1]);
      if (!f || typeof MediaSource === 'undefined' || !MediaSource.isTypeSupported(f.mime) || !Player.sidx) { fallback(); return; }
      var box = document.createElement('div'), v = document.createElement('video');
      box.className = 'pv-video direct';
      v.muted = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      box.appendChild(v); el.appendChild(box);
      pv.box = box; pv.frame = null;
      var ms = new MediaSource(), obj = URL.createObjectURL(ms), xhr = null, over = false, shown = false;
      var segs = null, next = 0, busy = false, refused = false, endAt = Infinity, sb = null, timer = null, startT = 0, fed = 0, kicked = false;
      function finish() {
        if (over) return; over = true;
        clearInterval(timer);
        if (xhr) { try { xhr.abort(); } catch (e) {} }
        try { v.pause(); } catch (e) {}
        v.removeAttribute('src'); try { v.load(); } catch (e) {}
        try { URL.revokeObjectURL(obj); } catch (e) {}
        if (box.parentNode) box.parentNode.removeChild(box);
        if (pv.box === box) { pv.box = null; if (pv.host) pv.host.classList.remove('video-on'); }
      }
      pv.kill = finish;
      function get(from, to, cb) {
        xhr = new XMLHttpRequest();
        xhr.open('GET', f.url + '&range=' + from + '-' + to, true);
        xhr.responseType = 'arraybuffer'; xhr.timeout = 15000;
        xhr.onload = function () { var x = xhr; xhr = null; cb((x.status === 200 || x.status === 206) && x.response && x.response.byteLength ? x.response : null); };
        xhr.onerror = xhr.ontimeout = function () { xhr = null; cb(null); };
        xhr.send();
      }
      function bufferedTo() { try { var b = v.buffered; return b.length ? b.end(b.length - 1) : 0; } catch (e) { return 0; } }
      function pump() {
        if (over || !alive()) { finish(); return; }
        if (!segs || busy || !sb || sb.updating || refused || next >= segs.length) return;
        if (segs[next].t0 >= endAt || bufferedTo() - v.currentTime > 12) return;
        var s = segs[next];
        busy = true;
        get(s.from, s.to, function (buf) {
          if (over) return;
          if (!buf) { busy = false; refused = true; if (!shown) { finish(); fallback(); } return; }
          next++; fed++;
          try { sb.appendBuffer(buf); } catch (e) { finish(); }
        });
      }
      ms.addEventListener('sourceopen', function () {
        if (over || sb) return;
        try { sb = ms.addSourceBuffer(f.mime); } catch (e) { finish(); fallback(); return; }
        sb.addEventListener('updateend', function () {
          busy = false;
          // the first piece of picture is in: go to its start and play (some engines neither jump on their own nor
          // start a video that had nothing to show when play() was first asked)
          if (fed && !kicked) {
            kicked = true;
            try { if (Math.abs(v.currentTime - startT) > 0.3) v.currentTime = startT + 0.05; } catch (e) {}
            var pl = v.play(); if (pl && pl.catch) pl.catch(function () {});
          }
          pump();
        });
        busy = true;
        get(0, f.indexEnd, function (head) {
          var list = head && Player.sidx(head, f.indexStart, f.indexEnd + 1);
          if (over) return;
          if (!list) { finish(); fallback(); return; }
          segs = list;
          // a random moment of the opening part for a browsing banner; a trailer from its start
          var dur = list[list.length - 1].t1, from = random ? Math.min(Math.max(0, dur - 25), 4 + Math.random() * 10) : 0;
          for (next = 0; next < list.length - 1 && list[next].t1 <= from; next++) {}
          startT = list[next].t0;
          if (random) endAt = startT + 40;
          try { sb.appendBuffer(head); } catch (e) { finish(); fallback(); }
        });
      });
      v.addEventListener('playing', function () {
        if (over || !alive()) { finish(); return; }
        shown = true; box.classList.add('on'); if (pv.host) pv.host.classList.add('video-on');
      });
      v.addEventListener('ended', finish);
      v.addEventListener('error', function () { var was = shown; finish(); if (!was && alive()) fallback(); });
      // nothing more to play (refused, or the preview's own length reached): fade out, the still frames take over
      timer = setInterval(function () {
        if (over) return;
        if (!alive()) { finish(); return; }
        pump();
        var noMore = refused || (segs && (next >= segs.length || segs[next].t0 >= endAt));
        if (shown && noMore && bufferedTo() - v.currentTime < 0.6) { box.classList.remove('on'); if (pv.host) pv.host.classList.remove('video-on'); setTimeout(finish, 400); }
      }, 500);
      v.src = obj;
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    }, function () { if (alive()) fallback(); });
  }
  // preview player reports "playing" -> show it
  window.addEventListener('message', function (e) {
    if (!pv.frame || e.source !== pv.frame.contentWindow) return;
    var m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (!m || m.src !== 'mdx-yt') return;
    // only show the video while it is really playing: YouTube's loading/seek icons stay hidden
    if (m.ev === 'state' && pv.box) {
      pv.box.classList.toggle('on', m.state === 1);
      // while the video plays, the slideshow underneath stands still (less work for the TV)
      if (pv.host) pv.host.classList.toggle('video-on', m.state === 1);
    }
    if (m.ev === 'error' && pv.box) { pv.box.remove(); pv.box = pv.frame = null; }
  });

  var mdluex = of(CHANNEL_ID);
  return { load: mdluex.load, featured: mdluex.featured, tabs: mdluex.tabs, of: of, userChannels: userChannels, allChannels: allChannels,
    addChannel: addChannel, removeChannel: removeChannel, avatar: avatar, search: search, resolve: resolve, isShort: isShort, shortThumb: shortThumb, thumb: thumb, playerUrl: playerUrl, stream: stream, readable: readable, preview: { play: previewPlay, stop: pvStop, destroy: pvDestroy, suspend: pvSuspend }, loadApi: loadApi, openInYouTubeApp: openInYouTubeApp, CHANNEL_ID: CHANNEL_ID };
})();
var Preview = Channel.preview;
