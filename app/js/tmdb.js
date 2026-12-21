/* TMDB (themoviedb.org): details the provider leaves out, and what is popular on the streaming services.
   - fill(): a movie or series without a story, picture, trailer, rating, cast… gets them from TMDB
   - trending(): the titles popular on Netflix, Apple TV+, Prime Video… that are in the viewer's own playlist
   Answers are kept on the device (Cache) for 12 hours. Without a key (TMDB_KEY) all of it stays off. */
var Tmdb = (function () {
  var TMDB_KEY = 'eyJhbGciOiJIUzI1NiJ9.eyJhdWQiOiIyYzViMmYwZmE2N2ViNjJjNjU3NDUyY2U5ZTkyMDEwZiIsIm5iZiI6MTc5NjQxMjc1My4yOTcsInN1YiI6IjZiMTMxNTUxYWVjOWZkMDgzMThjMThhZSIsInNjb3BlcyI6WyJhcGlfcmVhZCJdLCJ2ZXJzaW9uIjoxfQ.pHLVgFG1C7SB0etzbY8Z2cC-YgbChbexOtUmr1JEWG0';   // read-only   // the app's TMDB key: a v3 "API key", or a v4 "API read access token" (starts with eyJ)
  var API = 'https://api.themoviedb.org/3', IMG = 'https://image.tmdb.org/t/p/';
  var KEEP = 12 * 3600e3;

  // (the key from the app's key page when it gave one, so it can be changed without a new version; else the built-in one)
  function tkey() { return (typeof Keys !== 'undefined' && Keys.get('tmdb')) || TMDB_KEY; }
  function enabled() { return !!tkey(); }
  function lang() { return typeof I18N !== 'undefined' && I18N.lang === 'ar' ? 'ar' : 'en-US'; }

  var mem = {}, memOrder = [], MEM_MAX = 80;   // the newest answers only (each can hold a whole cast list)
  function get(path, params) {
    if (!enabled()) return Promise.reject(new Error('TMDB is off'));
    var q = [];
    for (var k in params || {}) if (params[k] != null && params[k] !== '') q.push(k + '=' + encodeURIComponent(params[k]));
    var KEY = tkey(), bearer = /^eyJ/.test(KEY);
    if (!bearer) q.push('api_key=' + KEY);
    var url = API + path + (q.length ? '?' + q.join('&') : '');
    var ck = 'tmdb:' + path + '?' + q.filter(function (x) { return x.indexOf('api_key=') !== 0; }).join('&');
    if (mem[ck]) return mem[ck];
    function net() {
      return fetch(url, bearer ? { headers: { Authorization: 'Bearer ' + KEY } } : undefined)
        .then(function (r) { if (!r.ok) throw new Error('TMDB ' + r.status); return r.json(); })
        .then(function (d) { if (typeof Cache !== 'undefined') Cache.setData(ck, d); return d; });
    }
    mem[ck] = (typeof Cache === 'undefined' ? net() : Cache.getData(ck).then(function (s) {
      return s && s.v && Date.now() - s.t < KEEP ? s.v : net();
    }, net)).catch(function (e) { delete mem[ck]; throw e; });
    memOrder.push(ck);
    while (memOrder.length > MEM_MAX) delete mem[memOrder.shift()];
    return mem[ck];
  }

  /* ---------- names: provider titles carry language tags, years, quality words ---------- */
  var JUNK = /\b(4k|uhd|fhd|hd|sd|hevc|h26[45]|x26[45]|multi|vip|dub(bed)?|sub(bed|s)?|vostfr|cam|ts|web[- ]?dl|bluray|1080p|720p|2160p|imax)\b/gi;
  function clean(name) {
    return String(name || '')
      .replace(/^\s*[\[(|][^\])|]{1,12}[\])|]\s*/, '')              // [AR] (EN) |FR|
      .replace(/^\s*[A-Za-z]{2,4}\s*[|:\-–]\s+/, '')                // AR - , EN: , NF |
      .replace(/[\[(][^\])]*[\])]/g, ' ')                            // anything else in brackets
      .replace(/\b(19|20)\d\d\b/g, ' ')                               // the year
      .replace(JUNK, ' ')
      .replace(/\bs\d{1,2}(e\d{1,3})?\b/gi, ' ')                     // S01, S01E02
      .replace(/[._]/g, ' ').replace(/\s+/g, ' ').trim()
      .replace(/\s+(US|UK)$/, '');                                   // The Office US -> The Office
  }
  function key(name) {
    return clean(name).toLowerCase().replace(/&/g, 'and').replace(/['’`]/g, '')
      // Arabic written different ways: أ إ آ ا, ة ه, ى ي, Arabic digits, diacritics and tatweel
      .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x660); })
      .replace(/[ً-ْـ]/g, '')
      .replace(/[^0-9a-z؀-ۿ]+/g, ' ').replace(/^(the|a|an) /, '').trim();
  }
  function yearOf(x) { var m = /\b(19|20)\d\d\b/.exec(String(x || '')); return m ? +m[0] : 0; }

  /* ---------- details ---------- */
  function idFor(type, item) {
    var direct = +(item.tmdb || item.tmdb_id || 0);
    if (direct) return Promise.resolve(direct);
    var title = clean(item.name);
    if (!title) return Promise.resolve(0);
    var y = yearOf(item.year) || yearOf(item.name);
    var path = type === 'movie' ? '/search/movie' : '/search/tv';
    var params = { query: title, language: lang(), include_adult: 'false' };
    if (y) params[type === 'movie' ? 'year' : 'first_air_date_year'] = y;
    return get(path, params).then(function (d) {
      var r = (d.results || []);
      if (!r.length && y) return get(path, { query: title, language: lang(), include_adult: 'false' }).then(function (d2) { return d2.results || []; });
      return r;
    }).then(function (r) {
      var k = key(item.name);
      // the same name; else TMDB's best guess only when its year agrees (never another film's story and poster)
      var best = r.filter(function (x) { return key(x.title || x.name) === k || key(x.original_title || x.original_name) === k; })[0];
      if (!best && y && r[0] && Math.abs(yearOf(r[0].release_date || r[0].first_air_date) - y) <= 1) best = r[0];
      return best ? best.id : 0;
    });
  }
  /* ---------- the trailer: the real one, never a review of it ----------
     TMDB lists a title's YouTube videos, typed by its users (Trailer, Teaser, Clip, Featurette...), and some are
     typed wrong: reviews, reactions and "explained" videos came up as the trailer. So the choice goes step by step:
       1. an official trailer whose name is not a review's;
       2. another "Trailer", 3. a teaser: each only when YouTube's own title for it is not a review's either;
       4. a video from a channel known for trailers (the studios, streaming services and trailer channels) whose
          YouTube title says trailer or teaser and names this film (those channels post clips and scenes too);
       5. last: a video whose YouTube title says trailer or teaser AND names this film. Otherwise no trailer at all,
          which is better than a wrong one.
     YouTube's title and channel come from its public oEmbed answer (kept a week); it also tells when a video was
     removed. When it can't be asked (offline), TMDB's own name for the video is used for steps 2 and 3. */
  var NOT_TRAILER = /\b(reviews?|reactions?|reacts?|reacting|explained|explain(s|ing)?|breakdown|recap|analysis|easter eggs?|theor(y|ies)|interviews?|behind[- ]the[- ]scenes|featurettes?|bloopers?|honest trailers?|pitch meeting|everything wrong|parody|spoof|fan[- ]?made|concept trailer|ai[- ]generated|predictions?|ranked|ranking|podcast|vlog|commentary|unboxing)\b|مراجع|ردة فعل|رد فعل|ردود فعل|تحليل|شرح|ملخص|نقد|تقييم|تسريب|توقعات/i;
  var TRAILERISH = /\b(trailers?|teasers?)\b|إعلان|اعلان|تريلر|تريلير|برومو|برومو/i;
  var KNOWN = ['movieclips', 'movieclips trailers', 'fandango movieclips', 'rotten tomatoes trailers', 'ign', 'filmselect trailer', 'kinocheck.com',
    'kinocheck international', 'joblo movie trailers', 'trailers spotted', 'netflix', 'netflix mena', 'netflix india', 'prime video', 'amazon prime video',
    'amazon mgm studios', 'mgm', 'disney', 'disney+', 'disney plus', 'walt disney studios', 'marvel entertainment', 'pixar', 'lucasfilm', 'star wars',
    'warner bros.', 'warner bros. pictures', 'warner bros. entertainment', 'warner bros. uk & ireland', 'dc', 'sony pictures entertainment',
    'sony pictures', 'sony pictures animation', 'universal pictures', 'universal pictures uk', 'paramount pictures', 'paramount+', '20th century studios',
    'searchlight pictures', 'lionsgate movies', 'lionsgate', 'a24', 'neon', 'focus features', 'hbo', 'hbo max', 'max', 'apple tv', 'apple tv+',
    'peacock', 'hulu', 'blumhouse', 'legendary', 'dreamworks', 'illumination', 'crunchyroll', 'shahid', 'mbc', 'mbc group', 'rotana', 'osn+',
    'watch it', 'front row filmed entertainment', 'italia film'];
  function knownChannel(author) {
    var a = String(author || '').toLowerCase().trim();
    if (!a || NOT_TRAILER.test(a)) return false;
    return KNOWN.indexOf(a) >= 0 || /\b(trailers?|pictures|studios|films)$/.test(a);
  }
  var oe = {}, oeOrder = [];
  function ytAbout(id) {   // -> { title, author } | { gone: true } | null (could not ask)
    if (oe[id]) return oe[id];
    var ck = 'yto:' + id;
    function net() {
      return fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id))
        .then(function (r) {
          if (r.status === 401 || r.status === 403 || r.status === 404) return { gone: true };
          if (!r.ok) return null;
          return r.json().then(function (j) { return { title: j.title || '', author: j.author_name || '' }; });
        })
        .then(function (v) { if (v && typeof Cache !== 'undefined') Cache.setData(ck, v); return v; }, function () { return null; });
    }
    oe[id] = typeof Cache === 'undefined' ? net() : Cache.getData(ck).then(function (s) { return s && s.v && Date.now() - s.t < 7 * 864e5 ? s.v : net(); }, net);
    oeOrder.push(id);
    while (oeOrder.length > 200) delete oe[oeOrder.shift()];
    return oe[id];
  }
  function ytKey(s) {
    s = String(s || '').trim();
    var m = /(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/.exec(s);
    return m ? m[1] : (/^[\w-]{11}$/.test(s) ? s : null);
  }
  function usable(videos) {
    return ((videos && videos.results) || []).some(function (x) { return x.site === 'YouTube' && (x.type === 'Trailer' || x.type === 'Teaser') && !NOT_TRAILER.test(x.name || ''); });
  }
  /* titles: the film's names (the provider's, TMDB's, the original one), to tell its trailer from another film's */
  function pickTrailer(videos, titles) {
    var all = ((videos && videos.results) || []).filter(function (x) { return x.site === 'YouTube' && x.key; });
    var bad = function (x) { return NOT_TRAILER.test(x.name || ''); };
    // (an official one named as a trailer first: TMDB also types promo spots as official trailers)
    var off = all.filter(function (x) { return x.type === 'Trailer' && x.official && !bad(x); });
    var a = off.filter(function (x) { return TRAILERISH.test(x.name || ''); })[0] || off[0];
    if (a) return Promise.resolve(a.key);
    // names compared loosely: no spaces, no leading Al / El, no doubled letters ("Al Mamar" is "El-Mamarr")
    function loose(t) { return key(t).replace(/(^| )(al|el) /g, ' ').replace(/\s+/g, '').replace(/(.)\1+/g, '$1'); }
    var names = (titles || []).map(loose).filter(function (k) { return k && k.length > 2; });
    // a sequel's number written out, as trailers often do: "2" = "part 2" / "part II" / "II" / "الجزء الثاني"
    var ROMAN = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix'];
    var ORD_AR = ['', 'الاول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع'];
    names.slice().forEach(function (n) {
      var m = /^(.{3,}?)([1-9])$/.exec(n); if (!m) return;
      var b = m[1], d = +m[2];
      names.push(b + 'part' + d, b + 'part' + ROMAN[d], b + ROMAN[d], b + 'الجزء' + ORD_AR[d].replace(/(.)\1+/g, '$1'), b + 'جزء' + d);
    });
    function aboutIt(t) { var k = loose(t); return names.some(function (n) { return k.indexOf(n) >= 0; }); }
    var cands = [];
    all.forEach(function (x) { if (x.type === 'Trailer' && !bad(x)) cands.push({ v: x, step: 'trailer' }); });
    all.filter(function (x) { return x.type === 'Teaser' && !bad(x); })
      .sort(function (p, q) { return (q.official ? 1 : 0) - (p.official ? 1 : 0); })
      .forEach(function (x) { cands.push({ v: x, step: 'teaser' }); });
    // the other videos: those whose name says trailer or teaser first (a trailer typed wrongly), then official ones
    all.filter(function (x) { return x.type !== 'Trailer' && x.type !== 'Teaser' && !bad(x) && !/^(Bloopers|Behind the Scenes)$/.test(x.type); })
      .map(function (x, i) { return { x: x, s: (TRAILERISH.test(x.name || '') ? 2 : 0) + (x.official ? 1 : 0), i: i }; })
      .sort(function (p, q) { return q.s - p.s || p.i - q.i; })
      .forEach(function (o) { cands.push({ v: o.x, step: 'other' }); });
    cands = cands.slice(0, 12);
    if (!cands.length) return Promise.resolve(null);
    return Promise.all(cands.map(function (c) { return ytAbout(c.v.key); })).then(function (yt) {
      function ok(i, mode) {
        var y = yt[i], c = cands[i];
        if (y && y.gone) return false;                           // removed or private on YouTube
        if (y && NOT_TRAILER.test(y.title)) return false;        // YouTube's own title says review, reaction...
        var t = y ? y.title : c.v.name, trailerOfIt = TRAILERISH.test(t) && (aboutIt(t) || aboutIt(c.v.name));
        // a channel known for trailers also posts clips and scenes (of other films too): only its trailer of this film
        if (mode === 'known') return !!(y && knownChannel(y.author)) && trailerOfIt;
        if (mode === 'strict') return trailerOfIt;
        return true;
      }
      function first(step, mode) {
        for (var i = 0; i < cands.length; i++) if ((!step || cands[i].step === step) && ok(i, mode)) return cands[i].v.key;
        return null;
      }
      return first('trailer') || first('teaser') || first(null, 'known') || first('other', 'strict') || null;
    });
  }
  /* a trailer the provider gave that YouTube calls a review (or that was removed) is dropped, so TMDB's is used */
  function checkProvided(info) {
    var k = ytKey(info.youtube_trailer);
    if (!k) return Promise.resolve();
    return ytAbout(k).then(function (y) { if (y && (y.gone || NOT_TRAILER.test(y.title))) info.youtube_trailer = ''; });
  }
  function details(type, id) {
    var path = (type === 'movie' ? '/movie/' : '/tv/') + id;
    var full = get(path, { language: lang(), append_to_response: 'videos,credits', include_video_language: lang().slice(0, 2) + ',en,null' });
    // Arabic: the story and trailer may only exist in English
    return full.then(function (d) {
      if (lang() === 'en-US' || (d.overview && usable(d.videos))) return d;
      return get(path, { language: 'en-US', append_to_response: 'videos' }).then(function (en) {
        if (!d.overview) d.overview = en.overview;
        // no real trailer among the Arabic videos: the English ones join the list (after the Arabic ones)
        if (!usable(d.videos)) d.videos = { results: ((d.videos && d.videos.results) || []).concat((en.videos && en.videos.results) || []) };
        return d;
      }, function () { return d; });
    });
  }
  /* TMDB's answer in the provider's own words (the fields the details pages read) */
  function asInfo(type, d) {
    var names = function (l, n) { return (l || []).slice(0, n).map(function (x) { return x.name; }).join(', '); };
    var crew = (d.credits && d.credits.crew) || [];
    var info = {
      tmdb_id: d.id,
      plot: d.overview || '',
      genre: names(d.genres, 3),
      rating: d.vote_average ? (Math.round(d.vote_average * 10) / 10) : '',
      cast: names(d.credits && d.credits.cast, 6),
      director: type === 'movie' ? names(crew.filter(function (c) { return c.job === 'Director'; }), 2) : names(d.created_by, 2),
      youtube_trailer: '',   // chosen apart (pickTrailer), it may need to ask YouTube
      backdrop_path: d.backdrop_path ? [IMG + 'w1280' + d.backdrop_path] : [],
      cover: d.poster_path ? IMG + 'w500' + d.poster_path : ''
    };
    if (type === 'movie') {
      info.releasedate = d.release_date || '';
      if (d.runtime) info.duration_secs = d.runtime * 60;
      info.movie_image = info.cover;
    } else {
      info.releaseDate = d.first_air_date || '';
      info.name = d.name;
    }
    return info;
  }
  function empty(v) { return v == null || v === '' || v === '0' || v === 0 || (Array.isArray(v) && !v.length); }
  var NEEDED = ['plot', 'genre', 'rating', 'cast', 'director', 'youtube_trailer', 'backdrop_path', 'releasedate', 'releaseDate', 'duration_secs', 'cover', 'movie_image'];
  function arabic(s) { return /[\u0600-\u06FF]/.test(String(s || '')); }
  function needs(info) {
    info = info || {};
    // the app in Arabic and the provider's story in another language: TMDB's Arabic one is wanted
    if (lang() === 'ar' && !arabic(info.plot)) return true;
    return empty(info.plot) || empty(info.youtube_trailer) || empty(info.backdrop_path) || empty(info.rating) || empty(info.cast);
  }
  /* the provider's info with every empty field filled from TMDB (never replacing what the provider gave) */
  function fill(type, item, info) {
    info = info || {};
    return checkProvided(info).then(function () {
      if (!enabled() || !needs(info)) return info;
      return idFor(type, { name: item.name, year: item.year || info.releasedate || info.releaseDate, tmdb: info.tmdb_id || info.tmdb || item.tmdb })
        .then(function (id) { return id ? details(type, id) : null; })
        .then(function (d) {
          if (!d) return info;
          var t = asInfo(type, d);
          return (empty(info.youtube_trailer) ? pickTrailer(d.videos, [item.name, d.title || d.name, d.original_title || d.original_name]) : Promise.resolve(null))
            .then(function (k) { if (k) t.youtube_trailer = k; return t; }, function () { return t; });
        })
        .then(function (t) {
          if (!t || t === info) return info;
          NEEDED.forEach(function (k) { if (k in t && empty(info[k]) && !empty(t[k])) info[k] = t[k]; });
        // Arabic app: the story and the kinds in Arabic when TMDB has them (the provider's own Arabic text is kept)
        if (lang() === 'ar') {
          if (arabic(t.plot) && !arabic(info.plot)) info.plot = t.plot;
          if (arabic(t.genre) && !arabic(info.genre)) info.genre = t.genre;
        }
        if (!info.tmdb_id) info.tmdb_id = t.tmdb_id;
        return info;
      }, function () { return info; });
    });
  }

  /* ---------- popular on the streaming services ---------- */
  var SERVICES = [
    { id: 'netflix', name: 'Netflix', match: /^netflix$/i, region: 'US' },
    { id: 'apple', name: 'Apple TV+', match: /^apple tv(\+| plus)?$/i, region: 'US' },
    { id: 'prime', name: 'Prime Video', match: /^amazon prime video$/i, region: 'US' },
    { id: 'disney', name: 'Disney+', match: /^disney(\+| plus)$/i, region: 'US' },
    { id: 'max', name: 'HBO Max', match: /^(hbo )?max$/i, region: 'US' },
    { id: 'shahid', name: 'Shahid', match: /^shahid( vip)?$/i, region: 'SA' }
  ];
  function providerId(type, svc) {
    return get('/watch/providers/' + (type === 'movie' ? 'movie' : 'tv'), { watch_region: svc.region }).then(function (d) {
      var p = (d.results || []).filter(function (x) { return svc.match.test(x.provider_name); })
        .sort(function (a, b) { return (a.display_priority || 99) - (b.display_priority || 99); })[0];
      if (!p) throw new Error('no provider');
      return p.provider_id;
    });
  }
  /* the service's most popular titles (3 pages, ~60), newest popularity first */
  function popular(type, svcId) {
    var svc = SERVICES.filter(function (s) { return s.id === svcId; })[0];
    if (!svc) return Promise.resolve([]);
    return providerId(type, svc).then(function (pid) {
      var path = '/discover/' + (type === 'movie' ? 'movie' : 'tv');
      return Promise.all([1, 2, 3].map(function (page) {
        return get(path, { with_watch_providers: pid, watch_region: svc.region, sort_by: 'popularity.desc', page: page, language: 'en-US' })
          .then(function (d) { return d.results || []; }, function () { return []; });
      }));
    }).then(function (pages) { return [].concat.apply([], pages); });
  }
  function trendingWeek(type) {
    return Promise.all([1, 2, 3].map(function (page) {
      return get('/trending/' + (type === 'movie' ? 'movie' : 'tv') + '/week', { page: page, language: 'en-US' })
        .then(function (d) { return d.results || []; }, function () { return []; });
    })).then(function (pages) { return [].concat.apply([], pages); });
  }
  /* index of the playlist's titles: by TMDB id when the provider gives it, and by cleaned-up name */
  /* (built a few thousand titles at a time, with a breath between: in one go a big playlist froze the TV for seconds
      the first time "Trending" or a person's page opened) */
  var indexes = {};
  function indexOf(type, all) {
    var ix = indexes[type];
    if (ix && ix.all === all && ix.n === all.length) return ix.ready;   // the same list (a new playlist is a new list)
    ix = indexes[type] = { all: all, n: all.length, byId: {}, byName: {} };
    ix.ready = new Promise(function (res) {
      var i = 0, n = all.length;
      (function part() {
        for (var end = Math.min(n, i + 3000); i < end; i++) {
          var x = all[i], id = +(x.tmdb || x.tmdb_id || 0);
          if (id && !ix.byId[id]) ix.byId[id] = x;
          var k = key(x.name);
          if (k) (ix.byName[k] = ix.byName[k] || []).push(x);
        }
        if (i < n) setTimeout(part, 0); else res(ix);
      })();
    });
    return ix.ready;
  }
  function matchAll(type, list, all) {
    return indexOf(type, all).then(function (ix) { return matchIn(ix, list); });
  }
  function matchIn(ix, list) {
    var seen = {}, out = [];
    list.forEach(function (t) {
      var hit = ix.byId[t.id];
      if (!hit) {
        var cands = (ix.byName[key(t.title || t.name)] || []).concat(ix.byName[key(t.original_title || t.original_name)] || []);
        var y = yearOf(t.release_date || t.first_air_date);
        hit = cands.filter(function (c) { var cy = yearOf(c.year) || yearOf(c.releaseDate) || yearOf(c.name); return !y || !cy || Math.abs(cy - y) <= 1; })[0];
      }
      var id = hit && (hit.stream_id || hit.series_id);
      if (hit && !seen[id]) { seen[id] = 1; out.push(hit); }
    });
    return out;
  }
  /* svcId 'week' = trending everywhere this week; else a service from SERVICES. all = the playlist's raw list. */
  function trending(type, svcId, all) {
    return (svcId === 'week' ? trendingWeek(type) : popular(type, svcId)).then(function (list) { return matchAll(type, list, all); });
  }
  function services() { return SERVICES.map(function (s) { return { id: s.id, name: s.name }; }); }

  /* ---------- people: the cast and makers of a title, and every title of a person that is in the playlist ---------- */
  function face(p) { return p ? IMG + 'w185' + p : ''; }
  /* the director(s) or creators first, then the cast in billing order: { id, name, role, img } */
  function peopleOf(type, d) {
    var out = [], seen = {};
    function add(x, role) {
      if (!x || !x.name || seen[x.id]) return;
      seen[x.id] = 1;
      out.push({ id: x.id, name: x.name, role: role || '', img: face(x.profile_path) });
    }
    var crew = (d.credits && d.credits.crew) || [];
    if (type === 'movie') crew.filter(function (c) { return c.job === 'Director'; }).slice(0, 2).forEach(function (x) { add(x, 'Director'); });
    else (d.created_by || []).slice(0, 2).forEach(function (x) { add(x, 'Creator'); });
    ((d.credits && d.credits.cast) || []).slice(0, 12).forEach(function (x) { add(x, x.character || ''); });
    return out;
  }
  function people(type, item, info) {
    info = info || {};
    if (!enabled()) return Promise.resolve([]);
    return idFor(type, { name: item.name, year: item.year || info.releasedate || info.releaseDate, tmdb: info.tmdb_id || info.tmdb || item.tmdb })
      .then(function (id) { return id ? details(type, id) : null; })
      .then(function (d) { return d ? peopleOf(type, d) : []; })
      .then(null, function () { return []; });
  }
  function findPeople(name) {
    return get('/search/person', { query: name, include_adult: 'false', language: lang() }).then(function (d) {
      return (d.results || []).map(function (p) { return { id: p.id, name: p.name, img: face(p.profile_path), dept: p.known_for_department || '' }; });
    });
  }
  var MAKER = /^(Director|Creator|Writer|Screenplay|Story)$/;
  /* person: { id } or only { name } (a name from the provider's own cast line). Gives { id, name, img, movies, series }:
     the playlist's own raw items, the person's best-known first. Talk shows and news are left out for actors. */
  function personTitles(person, allMovies, allSeries) {
    var who = person.id ? Promise.resolve(person) : findPeople(person.name).then(function (r) { return r[0] || null; });
    return who.then(function (p) {
      if (!p) return { id: 0, name: person.name, img: '', movies: [], series: [] };
      return get('/person/' + p.id + '/combined_credits', { language: 'en-US' }).then(function (d) {
        var list = (d.cast || []).filter(function (x) { var g = x.genre_ids || []; return g.indexOf(10767) < 0 && g.indexOf(10763) < 0; })
          .concat((d.crew || []).filter(function (x) { return MAKER.test(x.job || ''); }))
          .sort(function (a, b) { return (b.popularity || 0) - (a.popularity || 0); });
        return Promise.all([matchAll('movie', list.filter(function (x) { return x.media_type === 'movie'; }), allMovies || []),
          matchAll('series', list.filter(function (x) { return x.media_type === 'tv'; }), allSeries || [])]).then(function (m) {
          return { id: p.id, name: p.name || person.name, img: p.img || person.img || '', movies: m[0], series: m[1] };
        });
      });
    });
  }
  /* people whose name matches what was typed and who have at least one title in the playlist (the 4 best matches) */
  function searchPeople(q, allMovies, allSeries) {
    if (!enabled()) return Promise.resolve([]);
    return findPeople(q).then(function (r) {
      return Promise.all(r.slice(0, 4).map(function (p) {
        return personTitles(p, allMovies, allSeries).then(null, function () { return null; });
      }));
    }).then(function (l) {
      return l.filter(function (p) { return p && (p.movies.length || p.series.length); });
    }, function () { return []; });
  }

  return { enabled: enabled, fill: fill, trending: trending, services: services, clean: clean,
    people: people, personTitles: personTitles, searchPeople: searchPeople,
    _pick: pickTrailer,
    // (for checking the trailer choice on a device: TMDB id -> the YouTube id chosen and every candidate)
    _trailer: function (type, id) {
      return details(type, id).then(function (d) {
        return pickTrailer(d.videos, [d.title || d.name, d.original_title || d.original_name]).then(function (k) {
          return { chosen: k, title: d.title || d.name, original: d.original_title || d.original_name, videos: ((d.videos && d.videos.results) || []).map(function (x) { return { type: x.type, official: !!x.official, name: x.name, key: x.key, site: x.site }; }) };
        });
      });
    } };
})();
