/* Quran reader: Quran.com supplies the text, pages, tajweed and tafsir; MP3Quran supplies reciters and audio.
   Tajweed colours, tafsir, the surah banners, reciter search and the MP3Quran v4 reciters are the work of
   Abdelrahman Ahmed Ismail (github.com/bahr-hub/mdluex-iptv), merged here. */
var Quran = (function () {
  /* ---------- where the Quran data comes from ----------
     Quran.com has two doors to the same data (the same paths under both):
       - its new API (Quran Foundation), which asks for a signed token on every call. The app never holds the secret
         that signs it: a short-lived token is handed out by the app's key page (see keys.js) when there is one;
       - its public API, which asks for nothing. Used when there is no token, or when the new API refuses a call.
     So the reader works with or without keys. */
  var API = "https://api.quran.com/api/v4";
  var MP3Q_API = "https://api.mp3quran.net/v4";
  var qfOffUntil = 0;
  function content(path, ms) {
    var K = typeof Keys !== "undefined" ? Keys : null;
    if (!K || Date.now() < qfOffUntil) return getJSON(API + path, ms);
    return K.qf().then(function (q) {
      // a pre-production client reads Quran Foundation's test copy (other tafsir and mushaf numbers, no promise that
      // the text is the released one): the Quran is read from it only with a production client
      if (!q || /prelive/.test(q.api || "")) return getJSON(API + path, ms);
      return getJSON((q.api || "https://apis.quran.foundation/content/api/v4") + path, ms, { "x-auth-token": q.token, "x-client-id": q.clientId })
        .then(null, function (e) {
          // (one thing it does not have is only that request's matter)
          if (!/HTTP 40[04]/.test(String(e && e.message))) qfOffUntil = Date.now() + 10 * 60000;   // refused or unreachable: the public API for the next 10 minutes
          return getJSON(API + path, ms);
        });
    }, function () { return getJSON(API + path, ms); });
  }
  // (module caches stay small: only the newest entries are kept)
  function keep(cache, order, key, value, max) {
    cache[key] = value; order.push(key);
    while (order.length > max) delete cache[order.shift()];
    return value;
  }

  /* ---------- tafsir ---------- */
  var tafsirCatalogCache = null;
  /* The tafsirs come in eight languages. Each language keeps its own chosen edition. */
  var TAFSIR_LANGS = {
    arabic: { name: "العربية", rtl: true, title: "التفسير", verse: "الآية ", none: "لا يتوفر تفسير لهذه الآية." },
    english: { name: "English", title: "Tafsir", verse: "Verse " },
    urdu: { name: "اردو", rtl: true, title: "تفسیر", verse: "آیت " },
    bengali: { name: "বাংলা", title: "তাফসীর", verse: "আয়াত " },
    russian: { name: "Русский", title: "Тафсир", verse: "Аят " },
    spanish: { name: "Español", title: "Tafsir", verse: "Aleya " },
    swahili: { name: "Kiswahili", title: "Tafsiri", verse: "Aya " },
    kurdish: { name: "کوردی", rtl: true, title: "تەفسیر", verse: "ئایەتی " }
  };
  function tafsirChoice(p) {
    p = p || prefs();
    var lang = TAFSIR_LANGS[p.tafsirLanguage] ? p.tafsirLanguage : "arabic", L = TAFSIR_LANGS[lang];
    var ids = p.tafsirIds || {}, names = p.tafsirNames || {};
    return {
      lang: lang, label: L.name, rtl: !!L.rtl, title: L.title, verse: L.verse,
      none: L.none || "No tafsir is available for this verse.",
      id: lang === "arabic" ? p.tafsirAr : lang === "english" ? p.tafsirEn : ids[lang],
      name: lang === "arabic" ? (p.tafsirArName || "التفسير الميسر") : lang === "english" ? (p.tafsirEnName || "Ibn Kathir (Abridged)") : (names[lang] || "")
    };
  }
  function setTafsir(lang, id, name) {
    if (lang === "arabic") { setPref("tafsirAr", id); setPref("tafsirArName", name); }
    else if (lang === "english") { setPref("tafsirEn", id); setPref("tafsirEnName", name); }
    else {
      var p = prefs(), ids = p.tafsirIds || {}, names = p.tafsirNames || {};
      ids[lang] = id; names[lang] = name;
      setPref("tafsirIds", ids); setPref("tafsirNames", names);
    }
  }
  function loadTafsirCatalogs() {
    if (tafsirCatalogCache) return tafsirCatalogCache;
    tafsirCatalogCache = Promise.all([content("/resources/tafsirs?language=ar"), content("/resources/tafsirs?language=en")])
      .then(function (results) {
        var out = {};
        function put(list, only) {
          (list || []).forEach(function (item) {
            var lang = String(item.language_name || "").toLowerCase();
            if (!TAFSIR_LANGS[lang] || (only ? lang !== only : lang === "arabic")) return;
            (out[lang] = out[lang] || []).push(item);
          });
        }
        put(results[0].tafsirs, "arabic");   // Arabic editions with their Arabic names
        put(results[1].tafsirs, null);       // the other languages
        return out;
      })
      .catch(function (error) { tafsirCatalogCache = null; throw error; });
    return tafsirCatalogCache;
  }
  /* about a surah: its themes and background, in Arabic or English */
  var infoCache = {};
  function chapterInfo(id) {
    var lang = typeof I18N !== "undefined" && I18N.rtl ? "ar" : "en", k = id + ":" + lang;
    if (!infoCache[k]) infoCache[k] = content("/chapters/" + encodeURIComponent(id) + "/info?language=" + lang)
      .then(function (d) { return (d && d.chapter_info) || null; })
      .then(null, function (e) { delete infoCache[k]; throw e; });
    return infoCache[k];
  }
  function tafsirLabel(item, displayLanguage) {
    var translated = item.translated_name;
    if (translated && String(translated.language_name || "").toLowerCase() === displayLanguage && translated.name) return translated.name;
    return item.name || item.slug || String(item.id);
  }
  var tafsirTextCache = {}, tafsirTextOrder = [];
  function tafsirText(tafsirId, verseKey) {
    var cacheKey = tafsirId + ":" + verseKey;
    if (tafsirTextCache[cacheKey]) return tafsirTextCache[cacheKey];
    return keep(tafsirTextCache, tafsirTextOrder, cacheKey, content("/tafsirs/" + encodeURIComponent(tafsirId) + "/by_ayah/" + encodeURIComponent(verseKey))
      .then(function (data) { return data && data.tafsir && data.tafsir.text ? { verse_key: verseKey, text: data.tafsir.text } : null; })
      .catch(function (error) { delete tafsirTextCache[cacheKey]; throw error; }), 40);
  }
  var tafsirPageCache = {}, tafsirPageOrder = [];
  function tafsirPage(tafsirId, pageNumber) {
    var cacheKey = tafsirId + ":" + pageNumber;
    if (tafsirPageCache[cacheKey]) return tafsirPageCache[cacheKey];
    return keep(tafsirPageCache, tafsirPageOrder, cacheKey, content("/tafsirs/" + encodeURIComponent(tafsirId) + "/by_page/" + encodeURIComponent(pageNumber) + "?per_page=50")
      .then(function (data) {
        var byVerse = {};
        (data.tafsirs || []).forEach(function (item) { if (item && item.verse_key) byVerse[item.verse_key] = item; });
        return byVerse;
      })
      .catch(function (error) { delete tafsirPageCache[cacheKey]; throw error; }), 12);
  }
  function tafsirToPlainText(html) {
    var source = String(html || "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n\n");
    try {
      if (typeof DOMParser !== "undefined") {
        var doc = new DOMParser().parseFromString(source, "text/html");
        Array.prototype.forEach.call(doc.querySelectorAll("script, style"), function (node) { if (node.parentNode) node.parentNode.removeChild(node); });
        return (doc.body.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
      }
    } catch (e) {}
    return source.replace(/<[^>]*>/g, "").replace(/\n{3,}/g, "\n\n").trim();
  }

  /* ---------- reciters (MP3Quran v4: Hafs, the whole Quran, with verse timings; most have word timings too) ----------
     The great Egyptian reciters come first, in this order, Al-Husary first of all and the default; the others follow
     by name. The list is kept on the device for a week, so the Quran opens at once and works when MP3Quran is slow. */
  var PINNED = [
    ["mahmoud-husary/r1", "محمود خليل الحصري", "Mahmoud Khalil Al-Husary"],
    ["abdulbasit-abdulsamad/r3", "عبد الباسط عبد الصمد (مرتل)", "Abdul Basit Abdul Samad (Murattal)"],
    ["muhammad-minshawi/r1", "محمد صديق المنشاوي", "Muhammad Siddiq Al-Minshawi"],
    ["abdulbasit-abdulsamad/r1", "عبد الباسط عبد الصمد (مجود)", "Abdul Basit Abdul Samad (Mujawwad)"],
    ["muhammad-minshawi/r2", "محمد صديق المنشاوي (مجود)", "Al-Minshawi (Mujawwad)"],
    ["mahmoud-husary/r2", "محمود خليل الحصري (مجود)", "Al-Husary (Mujawwad)"],
    ["mahmoud-husary/r6", "محمود خليل الحصري (المعلم)", "Al-Husary (Teacher)"],
    ["muhammad-minshawi/r3", "محمد صديق المنشاوي (المعلم)", "Al-Minshawi (Teacher)"],
    ["mustafa-ismail/r1", "مصطفى إسماعيل", "Mustafa Ismail"],
    ["mahmoud-banna/r1", "محمود علي البنا", "Mahmoud Ali Al-Banna"],
    ["muhammad-tablawi/r1", "محمد محمود الطبلاوي", "Muhammad Al-Tablawi"],
    ["muhammad-jibreel/r1", "محمد جبريل", "Muhammad Jibreel"]
  ];
  var DEFAULT_RECITER_ID = "mp3q:" + PINNED[0][0];
  /* the reciters of earlier versions (Quran.com's numbers) and their place in the new list */
  var OLD_RECITERS = { 6: "mahmoud-husary/r1", 12: "mahmoud-husary/r6", 9: "muhammad-minshawi/r1", 168: "muhammad-minshawi/r3", 2: "abdulbasit-abdulsamad/r3",
    1: "abdulbasit-abdulsamad/r1", 7: "mishary-alafasy/r1", 173: "mishary-alafasy/r1", 3: "abdulrahman-sudais/r1", 10: "saud-shuraim/r1", "mp3q:111": "muhammad-jibreel/r1" };
  function pinnedOnly() { return PINNED.map(function (p) { return { id: "mp3q:" + p[0], code: p[0], source: "mp3q", ar: p[1], en: p[2], pinned: true }; }); }
  var RECITERS_KEY = "mdx-qreciters-v5", RECITERS_TTL = 7 * 864e5;
  var mp3qReciters = null, mp3qRecitersLoading = null;
  function ordered(list, qf) {
    var by = {}; list.forEach(function (r) { by[r.code] = r; });
    var top = PINNED.map(function (p) { var r = by[p[0]]; return r ? { id: r.id, code: r.code, source: "mp3q", ar: p[1], en: p[2], style: r.style, pinned: true } : null; }).filter(Boolean);
    var seen = {}; top.forEach(function (r) { seen[r.code] = 1; });
    var rest = list.filter(function (r) { return !seen[r.code]; }).sort(function (a, b) { return String(a.ar).localeCompare(String(b.ar), "ar"); });
    // order: the Egyptian reciters, then Quran.com's reciters (every word timed), then everyone else
    return top.concat((qf || []).slice().sort(function (a, b) { return String(a.ar).localeCompare(String(b.ar), "ar"); }), rest);
  }
  function fetchReciters() {
    if (mp3qRecitersLoading) return mp3qRecitersLoading;
    mp3qRecitersLoading = Promise.all([
      getJSON(MP3Q_API + "/reciters?locale=ar&all=true"),
      getJSON(MP3Q_API + "/recitations?locale=ar&riwayah=hafs_an_asim&has=ayah_timings&all=true"),
      content("/resources/chapter_reciters?language=ar").then(null, function () { return null; })
    ]).then(function (results) {
      /* Quran.com's own reciters: their recordings are timed word by word, so each word lights up as it is read */
      var qf = ((results[2] && results[2].reciters) || []).map(function (r) {
        var styleEn = (r.style && r.style.name) || "", styleAr = (r.style && r.style.translated_name && r.style.translated_name.name) || "";
        var plain = /^murattal$/i.test(styleEn) || !styleEn;
        return { id: "qf:" + r.id, qf: r.id, source: "qf", words: true,
          ar: ((r.translated_name && r.translated_name.name) || r.name) + (plain ? "" : " (" + (styleAr || styleEn) + ")"),
          en: String(r.name || "").replace(/\s*-\s*beta/i, "") + (plain ? "" : " (" + styleEn + ")") };
      });
      var people = (results[0] && results[0].data) || [], recitations = (results[1] && results[1].data) || [], peopleByCode = {};
      people.forEach(function (person) { if (person && person.code) peopleByCode[person.code] = person; });
      var STYLE = { mujawwad: ["مجود", "Mujawwad"], muallim: ["المعلم", "Teacher"] };
      var list = recitations.filter(function (r) {
        return r && r.code && r.has_ayah_timings && r.coverage && r.coverage.complete === true &&
          Array.isArray(r.riwayahs) && r.riwayahs.some(function (w) { return w && w.code === "hafs_an_asim"; });
      }).map(function (r) {
        var person = peopleByCode[String(r.code).split("/")[0]];
        if (!person) return null;
        var st = STYLE[String(r.style || "").toLowerCase()];
        return { id: "mp3q:" + r.code, code: r.code, source: "mp3q", style: r.style || "",
          ar: (person.name || person.name_latin) + (st ? " (" + st[0] + ")" : ""), en: (person.name_latin || person.name) + (st ? " (" + st[1] + ")" : "") };
      }).filter(Boolean);
      if (!list.length) throw new Error("MP3Quran returned no Hafs recitations with timings");
      mp3qReciters = ordered(list, qf);
      try { localStorage.setItem(RECITERS_KEY, JSON.stringify({ t: Date.now(), list: mp3qReciters })); } catch (e) {}
      mp3qRecitersLoading = null;
      return mp3qReciters;
    }).catch(function (error) { mp3qRecitersLoading = null; throw error; });
    return mp3qRecitersLoading;
  }
  function allReciters() {
    if (mp3qReciters) return Promise.resolve(mp3qReciters);
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(RECITERS_KEY) || "null"); } catch (e) {}
    if (saved && saved.list && saved.list.length) {
      mp3qReciters = saved.list;
      if (Date.now() - saved.t > RECITERS_TTL) fetchReciters().then(null, function () {});   // refreshed quietly
      return Promise.resolve(mp3qReciters);
    }
    // first time: the known Egyptian reciters are there at once if MP3Quran does not answer in a few seconds
    var late = new Promise(function (res) { setTimeout(function () { res(null); }, 6000); });
    return Promise.race([fetchReciters().then(null, function () { return null; }), late]).then(function (list) { return list || mp3qReciters || pinnedOnly(); });
  }
  /* every reciter in three groups: each word lights up (Quran.com), each verse lights up, no highlighting */

  var BASMALA = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
  var BASMALA_HAFS = "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ"; // the same in the QPC Hafs spelling (for the "Mushaf Hafs" font)
  var AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
  function arNum(n) {
    return String(n).replace(/\d/g, function (d) {
      return AR_DIGITS[+d];
    });
  }

  function getJSON(url, ms, headers) {
    var ctl =
      typeof AbortController !== "undefined" ? new AbortController() : null;
    var t = setTimeout(function () {
      if (ctl) ctl.abort();
    }, ms || 15000);
    var opt = { signal: ctl ? ctl.signal : undefined };
    if (headers) opt.headers = headers;
    return fetch(url, opt)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(
        function (x) {
          clearTimeout(t);
          return x;
        },
        function () {
          clearTimeout(t);
          throw new Error(
            T("Could not load the Quran. Check the internet connection.")
          );
        }
      );
  }

  /* ---------- tajweed data ---------- */
  var tajweedTextCache = {}, tajweedTextOrder = [];
  var tajweedPageCache = {}, tajweedPageOrder = [];
  function rawPage(page) {
    return content("/verses/by_page/" + page + "?mushaf=19&words=true&word_fields=code_v2,text_qpc_hafs&per_page=50");
  }
  /* One printed page: its words, line by line. A verse that runs over two pages is listed whole under the page it
     starts on, so the page before is read too and only the words printed on this page are kept from both. */
  function tajweedPageData(page) {
    page = Number(page);
    if (!(page >= 1 && page <= 604) || Math.floor(page) !== page) return Promise.reject(new Error("Invalid Tajweed Mushaf page: " + page));
    if (tajweedPageCache[page]) return tajweedPageCache[page];
    return keep(tajweedPageCache, tajweedPageOrder, page, Promise.all([rawPage(page), page > 1 ? rawPage(page - 1).then(null, function () { return null; }) : null])
      .then(function (r) {
        var out = [], seen = {};
        [r[1], r[0]].forEach(function (data) {
          ((data && data.verses) || []).forEach(function (v) {
            var words = (v.words || []).filter(function (w) { return Number(w.page_number || page) === page; });
            if (!words.length || seen[v.verse_key]) return;
            seen[v.verse_key] = 1;
            var copy = {}; for (var k in v) copy[k] = v[k];
            copy.words = words;
            out.push(copy);
          });
        });
        return { verses: out };
      })
      .catch(function (error) { delete tajweedPageCache[page]; throw error; }), 8);
  }
  function loadTajweedPage(page) {
    return Promise.all([tajweedPageData(page), tajweedFontFace(page)]).then(function (results) {
      var font = results[1];
      document.fonts.add(font);
      return { page: Number(page), data: results[0], fontFamily: font.family };
    });
  }
  /* the printed page a verse is on: from the surah's own text (each verse says its page) */
  function tajweedPageForVerse(chapter, verseNumber) {
    chapter = Number(chapter); verseNumber = Number(verseNumber);
    return verses(chapter).then(function (list) {
      var v = list.filter(function (x) { return x.n === verseNumber; })[0] || list[0];
      if (!v || !v.page) throw new Error("Could not find a Tajweed page for " + chapter + ":" + verseNumber);
      return tajweedPageData(v.page).then(function (data) { return { page: v.page, verses: data.verses || [] }; });
    });
  }
  /* the verses of a surah with each tajweed rule marked: { "2:255": "…<tajweed class=ghunnah>…" } */
  function tajweedTexts(chapter) {
    if (tajweedTextCache[chapter]) return tajweedTextCache[chapter];
    return keep(tajweedTextCache, tajweedTextOrder, chapter, content("/quran/verses/uthmani_tajweed?chapter_number=" + encodeURIComponent(chapter))
      .then(function (data) {
        var byVerse = {};
        (data.verses || []).forEach(function (verse) { if (verse && verse.verse_key && verse.text_uthmani_tajweed) byVerse[verse.verse_key] = verse.text_uthmani_tajweed; });
        return byVerse;
      })
      .catch(function (error) { delete tajweedTextCache[chapter]; throw error; }), 6);
  }

  /* ---------- saved settings: reciter, last position, repeat ---------- */
  /* syncMs: the highlight waits this long behind the audio clock. A TV plays sound a little after the page says
     it does (the audio path adds delay), so without it the lit word runs ahead of the voice. */
  var DEFAULT_SYNC =
    typeof Platform !== "undefined" &&
    Platform.name !== "browser" &&
    Platform.name !== "pc"
      ? 300
      : 100;
  function prefs() {
    var settings = Object.assign({ reciter: DEFAULT_RECITER_ID, qsize: 64, autoNext: true, repeat: false, tajweed: false, tafsir: false,
      tafsirAr: 16, tafsirEn: 169, tafsirLanguage: "arabic", last: null, syncMs: DEFAULT_SYNC }, Store.settings().quran || {});
    // a reciter chosen in an earlier version (Quran.com's numbers) is carried over to the same reciter in the new list;
    // one that was never chosen (reciterSet) is the default, Al-Husary
    var r = settings.reciter;
    if (String(r || "").indexOf("qf:") === 0) { /* a Quran.com reciter: kept */ }
    else if (String(r || "").indexOf("mp3q:") !== 0 || OLD_RECITERS[r]) {
      settings.reciter = settings.reciterSet && OLD_RECITERS[r] ? "mp3q:" + OLD_RECITERS[r] : DEFAULT_RECITER_ID;
    } else if (!settings.reciterSet && !settings.reciterV4) settings.reciter = DEFAULT_RECITER_ID;
    if (settings.tafsirEnabled != null && Store.settings().quran && Store.settings().quran.tafsir == null) settings.tafsir = !!settings.tafsirEnabled;
    // The reader opens as the plain mushaf (one colour, no frames beside it); tajweed colours and the tafsir are
    // switched on in Options and stay as the reader left them. (Builds before this one switched them on by
    // themselves: that is undone once.)
    if (!settings.plain1) { settings.tajweed = false; settings.tafsir = false; settings.plain1 = true; }
    return settings;
  }
  function setPref(k, v) {
    var p = prefs();
    p[k] = v;
    if (k === "reciter") { p.reciterSet = true; p.reciterV4 = true; }
    Store.setSetting("quran", p);
    return p;
  }
  function reciter(id) {
    id = String(id || prefs().reciter);
    var list = mp3qReciters || pinnedOnly();
    var hit = list.filter(function (r) { return r.id === id; })[0];
    if (hit) return hit;
    if (id.indexOf("mp3q:") === 0 && id.indexOf("/") > 0) return { id: id, code: id.slice(5), source: "mp3q", ar: "", en: "" };
    if (id.indexOf("qf:") === 0) return { id: id, qf: Number(id.slice(3)), source: "qf", ar: "", en: "", words: true };
    return list.filter(function (r) { return r.id === DEFAULT_RECITER_ID; })[0] || pinnedOnly()[0];
  }
  function reciterName(r) {
    return I18N.rtl ? r.ar : r.en;
  }

  /* ---------- data ---------- */
  var chaptersCache = null;
  function chapters() {
    if (chaptersCache) return chaptersCache;
    var saved = null;
    try {
      saved = JSON.parse(localStorage.getItem("mdx_quran_chapters2") || "null");
    } catch (e) {}
    chaptersCache = content("/chapters?language=ar")
      .then(function (d) {
        var list = d.chapters.map(function (c) {
          return {
            id: c.id,
            ar: c.name_arabic,
            en: c.name_simple,
            verses: c.verses_count,
            place: c.revelation_place,
            basmala: c.bismillah_pre,
            pages: c.pages,
          };
        });
        try {
          localStorage.setItem("mdx_quran_chapters2", JSON.stringify(list));
        } catch (e) {}
        return list;
      })
      .catch(function (e) {
        chaptersCache = null;
        if (saved) return saved;
        throw e;
      });
    return chaptersCache;
  }
  /* Every verse of a surah, word by word. Two light requests: the mushaf glyphs (with each verse's page; every
     Madinah mushaf page ends at the end of a verse) and the Uthmani text. The juz comes from the table below. */
  var JUZ_START = [
    [1, 1],
    [2, 142],
    [2, 253],
    [3, 93],
    [4, 24],
    [4, 148],
    [5, 82],
    [6, 111],
    [7, 88],
    [8, 41],
    [9, 93],
    [11, 6],
    [12, 53],
    [15, 1],
    [17, 1],
    [18, 75],
    [21, 1],
    [23, 1],
    [25, 21],
    [27, 56],
    [29, 46],
    [33, 31],
    [36, 28],
    [39, 32],
    [41, 47],
    [46, 1],
    [51, 31],
    [58, 1],
    [67, 1],
    [78, 1],
  ];
  function juzOf(ch, n) {
    var j = 1;
    for (var i = 0; i < JUZ_START.length; i++) {
      var c = JUZ_START[i][0],
        v = JUZ_START[i][1];
      if (ch > c || (ch === c && n >= v)) j = i + 1;
      else break;
    }
    return j;
  }
  var ONLY_MARKS =
    /^[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DD\u06DF-\u06ED\u0640]+$/; // pause marks (not ۞)
  /* One verse from the light data. Quran.com numbers words with a pause mark (ۖ ۗ ۚ …) belonging to the word before
     it; here a mark that is a glyph of its own is joined to that word, so the numbers match the recitation timings.
     Returns null when the text and glyphs can't be lined up (then the verse's exact word list is fetched). */
  function buildVerse(ch, n, page, glyphs, tokens) {
    if (tokens.length !== glyphs.length - 1) return null;
    var words = [],
      pos = 0,
      lead = null;
    tokens.forEach(function (t, i) {
      if (t === "\u06DE") {
        lead = { t: t, g: glyphs[i] };
        return;
      } // ۞ (quarter hizb) belongs to the word after it
      if (ONLY_MARKS.test(t) && words.length) {
        var w = words[words.length - 1];
        w.t += " " + t;
        w.g += glyphs[i];
        return;
      }
      words.push({
        p: ++pos,
        g: lead ? lead.g + " " + glyphs[i] : glyphs[i],
        gp: page,
        t: lead ? lead.t + " " + t : t,
      });
      lead = null;
    });
    words.push({
      p: pos + 1,
      g: glyphs[glyphs.length - 1],
      gp: page,
      end: true,
      t: arNum(n),
    });
    return { n: n, page: page, juz: juzOf(ch, n), words: words };
  }
  /* Without the page fonts (older TVs) the words are written in the "Mushaf Hafs" font, which needs the text in its own
     QPC Hafs spelling: same words, the mushaf's own sukun and tanween shapes, pause marks joined to their word. */
  function hafsText() {
    return oldTvEngine();
  }
  function exactVerse(ch, n) {
    var hafs = hafsText();
    return getJSON(
      API +
        "/verses/by_key/" +
        ch +
        ":" +
        n +
        "?words=true&word_fields=text_uthmani,text_qpc_hafs,code_v2,v2_page"
    ).then(function (d) {
      var v = d.verse;
      return {
        n: n,
        page: v.words[0].v2_page,
        juz: juzOf(ch, n),
        words: v.words.map(function (w) {
          var t = (hafs && w.text_qpc_hafs) || w.text_uthmani;
          return {
            p: w.position,
            t: w.char_type_name === "end" ? arNum(n) : t,
            g: w.code_v2,
            gp: w.v2_page,
            end: w.char_type_name === "end",
          };
        }),
      };
    });
  }
  /* the QPC Hafs words onto the verse built from the Uthmani text; false when they don't line up one to one (3 verses
     where the two spellings join or split a word differently: those use exactVerse) */
  function putHafs(v, tokens) {
    tokens = tokens.filter(function (t) {
      return t !== "۞" && !/^[٠-٩]+$/.test(t);
    }); // ۞ stays as it is; the verse number is the end mark
    var ws = v.words.filter(function (w) {
      return !w.end;
    });
    if (tokens.length !== ws.length) return false;
    ws.forEach(function (w, i) {
      w.t = (w.t.indexOf("۞ ") === 0 ? "۞ " : "") + tokens[i];
    });
    return true;
  }
  var textCache = {};
  function verses(ch) {
    if (textCache[ch]) return textCache[ch];
    var hafs = hafsText();
    textCache[ch] = Promise.all([
      content("/quran/verses/code_v2?chapter_number=" + ch),
      content("/quran/verses/uthmani?chapter_number=" + ch),
      hafs
        ? content("/quran/verses/qpc_hafs?chapter_number=" + ch).then(
            null,
            function () {
              return null;
            }
          )
        : null,
    ])
      .then(function (r) {
        var text = {},
          qpc = {};
        r[1].verses.forEach(function (v) {
          text[v.verse_key] = String(v.text_uthmani || "")
            .trim()
            .split(/\s+/)
            .filter(Boolean);
        });
        if (r[2])
          r[2].verses.forEach(function (v) {
            qpc[v.verse_key] = String(v.text_qpc_hafs || "")
              .trim()
              .split(/\s+/)
              .filter(Boolean);
          });
        return Promise.all(
          r[0].verses.map(function (v) {
            var n = +String(v.verse_key).split(":")[1];
            var built = buildVerse(
              ch,
              n,
              v.v2_page,
              String(v.code_v2 || "")
                .trim()
                .split(/\s+/),
              text[v.verse_key] || []
            );
            if (built && r[2] && !putHafs(built, qpc[v.verse_key] || []))
              built = null;
            return built || exactVerse(ch, n);
          })
        );
      })
      .catch(function (e) {
        delete textCache[ch];
        throw e;
      });
    return textCache[ch];
  }

  /* ---------- the mushaf font from Quran.com: the King Fahd Complex lettering, one font per mushaf page,
     each word one glyph. The plain (black) version; the name of Allah is coloured by the app. ---------- */
  var FONT_BASE = "https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p";
  var fontJobs = {},
    fontAdded = {};
  /* The font file is downloaded first and handed over as bytes: on a TV, a font loaded from its address blocks the
     app for ~2 s while it is decoded, from bytes it takes a few milliseconds. fontFace() only gets it ready;
     pageFont() also adds it to the page. */
  function fontFace(page) {
    if (fontJobs[page]) return fontJobs[page];
    fontJobs[page] =
      typeof FontFace === "undefined"
        ? Promise.reject(new Error("no FontFace"))
        : fetch(FONT_BASE + page + ".woff2")
            .then(function (r) {
              if (!r.ok) throw new Error("HTTP " + r.status);
              return r.arrayBuffer();
            })
            .then(function (buf) {
              return new FontFace("qpcv2p" + page, buf).load();
            })
            .catch(function (e) {
              delete fontJobs[page];
              throw e;
            });
    return fontJobs[page];
  }
  function addFont(page, f) {
    if (!fontAdded[page]) {
      document.fonts.add(f);
      fontAdded[page] = true;
    }
  }
  function pageFont(page) {
    return fontFace(page).then(function (f) {
      addFont(page, f);
      return "qpcv2p" + page;
    });
  }

  var TAJWEED_FONT_BASE =
    "https://verses.quran.foundation/fonts/quran/hafs/v4/colrv1/woff2/p";
  var tajweedFontJobs = {};

  function tajweedFontFace(page) {
    if (tajweedFontJobs[page]) return tajweedFontJobs[page];

    tajweedFontJobs[page] =
      typeof FontFace === "undefined"
        ? Promise.reject(new Error("no FontFace"))
        : fetch(TAJWEED_FONT_BASE + page + ".woff2")
            .then(function (r) {
              if (!r.ok) throw new Error("HTTP " + r.status);
              return r.arrayBuffer();
            })
            .then(function (buf) {
              return new FontFace("qpctajweedv4p" + page, buf).load();
            })
            .catch(function (e) {
              delete tajweedFontJobs[page];
              throw e;
            });

    return tajweedFontJobs[page];
  }
  var surahNameFontJob = null;

  function qfSurahNameFont() {
    if (!surahNameFontJob) {
      surahNameFontJob = new Promise(function (res, rej) {
        if (typeof FontFace === "undefined") return rej(new Error("no FontFace"));
        var x = new XMLHttpRequest();
        x.open("GET", "https://static-cdn.tarteel.ai/qul/fonts/surah-names/v2/surah-name-v2.woff2", true);
        x.responseType = "arraybuffer"; x.timeout = 12000;
        x.onload = function () { x.status === 200 && x.response ? res(x.response) : rej(new Error("font " + x.status)); };
        x.onerror = x.ontimeout = function () { rej(new Error("font")); };
        x.send();
      }).then(function (bytes) { return new FontFace("qfSurahNames", bytes).load(); })
        .then(function (font) { document.fonts.add(font); return font; })
        .then(null, function (error) { surahNameFontJob = null; throw error; });
    }
    return surahNameFontJob;
  }

  function tajweedPageRows(pageData, pageNumber, chapterList) {
    var lines = {};

    (pageData.verses || []).forEach(function (verse) {
      (verse.words || []).forEach(function (word) {
        var line = Number(word.line_number);
        if (!lines[line]) lines[line] = [];
        lines[line].push({ verseKey: verse.verse_key, word: word });
      });
    });

    // QCF Tajweed V4 pages 1 and 2 have 8 text lines; other pages have 15.
    var lineCount = Number(pageNumber) <= 2 ? 8 : 15;
    var rows = [];

    function chapterOf(verseKey) {
      return Number(String(verseKey).split(":")[0]);
    }

    for (var line = 1; line <= lineCount; line++) {
      if (lines[line]) {
        rows.push({ line: line, type: "words", words: lines[line] });
        continue;
      }

      var next = line + 1;
      while (next <= lineCount && !lines[next]) next++;

      if (next > lineCount) {
        // A surah heading can be the final line of a page, before the next surah starts.
        var previousRow = rows
          .filter(function (row) {
            return row.type === "words";
          })
          .pop();
        if (previousRow && previousRow.words.length) {
          rows.push({
            line: line,
            type: "surah-name",
            chapter:
              chapterOf(
                previousRow.words[previousRow.words.length - 1].verseKey
              ) + 1,
          });
        }
        continue;
      }

      var nextChapter = chapterOf(lines[next][0].verseKey);
      var chapterInfo = chapterList[nextChapter - 1];
      var isBismillah = next === line + 1 && chapterInfo && chapterInfo.basmala;

      rows.push({
        line: line,
        type: isBismillah ? "bismillah" : "surah-name",
        chapter: nextChapter,
      });
    }

    return rows;
  }

  /* the page's decorations, decoded once and kept, so the page appears complete instead of piece by piece */
  var ART = ["q-frame", "q-cart", "q-medal", "q-end", "q-rope", "q-bar"];
  var artJob = null;
  function decorations() {
    if (artJob) return artJob;
    artJob = Promise.all(
      ART.map(function (n) {
        return new Promise(function (res) {
          var im = new Image();
          im.onload = function () {
            if (im.decode) im.decode().then(res, res);
            else res();
          };
          im.onerror = res;
          im.src = "images/" + n + ".svg";
          decorations.keep.push(im); // keep them alive: the CSS backgrounds then reuse the decoded images
        });
      })
    );
    return artJob;
  }
  decorations.keep = [];
  /* Fonts for the pages around where reading starts (and page 1, which draws the basmala), added before the text is
     built. The other pages' fonts are downloaded in the background but NOT added yet: adding a font while a long
     surah is on screen re-lays all of it (~2 s on a TV), so the reader adds them all together, once.
     Resolves to { ver: 'v2', loaded: {page: true}, rest: [pages], ready: Promise of the rest }, or { ver: null }. */
  /* Which TVs get the bundled Quran font (the same Uthmani text, drawn as ordinary letters) instead of Quran.com's
     mushaf lettering: every LG webOS TV (it breaks the mushaf glyphs — whole words with very many curves — into
     stray strokes and black blobs), and Samsung TVs older than Tizen 4 (2018). Samsung's browser names its Tizen
     version ("Tizen 6.0") but not "Chrome/" — its engine is written as "76.0.3809.146/6.0 TV Safari". */
  function oldTvEngine() {
    if (typeof Platform === "undefined") return false;
    if (Platform.name === "webos") return true;
    if (Platform.name !== "tizen") return false;
    var ua = navigator.userAgent || "";
    var tz = /Tizen\s+(\d+)(?:\.(\d+))?/i.exec(ua);
    if (tz) return Number(tz[1]) < 4;
    var eng =
      /(?:Chrome\/|\)\s*)(\d+)\.\d+\.\d+(?:\.\d+)?\/\d/.exec(ua) ||
      /Chrome\/(\d+)/.exec(ua);
    return !eng || Number(eng[1]) < 56; // Tizen 4 has engine 56; Tizen 3 and 2.x older (or no version at all)
  }
  function mushafFonts(verses, startN) {
    if (oldTvEngine()) return Promise.resolve({ ver: null });
    var pages = {},
      startPage = null;
    verses.forEach(function (v) {
      v.words.forEach(function (w) {
        if (w.gp) pages[w.gp] = 1;
      });
      if (v.n === (startN || 1) && v.words[0]) startPage = v.words[0].gp;
    });
    var all = Object.keys(pages).map(Number);
    if (!all.length) return Promise.resolve({ ver: null });
    if (startPage == null) startPage = all[0];
    var first = all.filter(function (p) {
      return p >= startPage - 1 && p <= startPage + 2;
    });
    var rest = all
      .filter(function (p) {
        return first.indexOf(p) < 0;
      })
      .sort(function (a, b) {
        return Math.abs(a - startPage) - Math.abs(b - startPage);
      });
    var wait = first.concat([1]);
    return Promise.all(wait.map(pageFont))
      .then(function () {
        var loaded = {};
        wait.forEach(function (p) {
          loaded[p] = true;
        });
        // the rest: four downloads at a time; resolves when every one has finished (or failed)
        var ready = new Promise(function (resolve) {
          var queue = rest.slice(),
            left = queue.length;
          if (!left) {
            resolve();
            return;
          }
          function next() {
            var p = queue.shift();
            if (p == null) return;
            fontFace(p)
              .then(null, function () {})
              .then(function () {
                if (--left === 0) resolve();
                next();
              });
          }
          for (var i = 0; i < 4; i++) next();
        });
        // if they all come within 2.5 s (fast internet, or already saved from an earlier visit), add them now: free
        var waited = new Promise(function (r) {
          setTimeout(function () {
            r(false);
          }, 2500);
        });
        return Promise.race([
          ready.then(function () {
            return true;
          }),
          waited,
        ]).then(function (all) {
          if (!all)
            return { ver: "v2", loaded: loaded, rest: rest, ready: ready };
          return Promise.all(
            rest.map(function (p) {
              return fontFace(p).then(
                function (f) {
                  addFont(p, f);
                  loaded[p] = true;
                },
                function () {}
              );
            })
          ).then(function () {
            return { ver: "v2", loaded: loaded, rest: [], ready: null };
          });
        });
      })
      .catch(function () {
        return { ver: null };
      });
  }

  var audioCache = {};
  function recitation(rid, ch) {
    var k = rid + ":" + ch;
    if (audioCache[k]) return audioCache[k];

    var selectedReciter = reciter(rid);
    if (selectedReciter.source === "mp3q") {
      var mp3qBase =
        MP3Q_API +
        "/recitations/" +
        selectedReciter.code +
        "/surahs/" +
        encodeURIComponent(ch);
      audioCache[k] = Promise.all([
        getJSON(mp3qBase),
        getJSON(mp3qBase + "/ayah-timings"),
        getJSON(mp3qBase + "/word-timings").catch(function () {
          return null;
        }),
      ])
        .then(function (results) {
          var file =
              results[0] &&
              results[0].data &&
              results[0].data.files &&
              results[0].data.files.original,
            ayahs =
              results[1] &&
              results[1].data &&
              results[1].data.ayahs,
            wordRows =
              results[2] &&
              results[2].data &&
              results[2].data.words,
            wordsByAyah = {};

          if (!file || !file.url || !Array.isArray(ayahs))
            throw new Error("Audio or verse timings are unavailable for this recitation");

          (Array.isArray(wordRows) ? wordRows : []).forEach(function (row) {
            if (!Array.isArray(row) || row.length < 4 || Number(row[0]) < 1)
              return;
            var n = Number(row[0]);
            if (!wordsByAyah[n]) wordsByAyah[n] = [];
            wordsByAyah[n].push({
              p: Number(row[1]),
              from: Number(row[2]),
              to: Number(row[3]),
            });
          });

          return {
            url: file && file.url,
            verses: ayahs
              .filter(function (row) {
                return Array.isArray(row) && Number(row[0]) > 0;
              })
              .map(function (row) {
                var n = Number(row[0]);
                return {
                  n: n,
                  from: Number(row[1]),
                  to: Number(row[2]),
                  words: wordsByAyah[n] || [],
                };
              }),
          };
        })
        .catch(function (error) {
          delete audioCache[k];
          throw error;
        });
      return audioCache[k];
    }

    if (selectedReciter.source === "qf") {
      audioCache[k] = content("/chapter_recitations/" + encodeURIComponent(selectedReciter.qf) + "/" + encodeURIComponent(ch) + "?segments=true")
        .then(function (d) {
          var f = d && d.audio_file, ts = f && (f.timestamps || f.verse_timings);
          if (!f || !f.audio_url || !Array.isArray(ts)) throw new Error("Audio or verse timings are unavailable for this recitation");
          return {
            url: f.audio_url,
            verses: ts.map(function (t) {
              return {
                n: Number(String(t.verse_key).split(":")[1]), from: Number(t.timestamp_from), to: Number(t.timestamp_to),
                words: (t.segments || []).filter(function (g) { return Array.isArray(g) && g.length >= 3; })
                  .map(function (g) { return { p: Number(g[0]), from: Number(g[1]), to: Number(g[2]) }; })
              };
            }).filter(function (v) { return v.n > 0; })
          };
        })
        .then(null, function (error) { delete audioCache[k]; throw error; });
      return audioCache[k];
    }
    return Promise.reject(new Error("Choose a reciter"));
  }

  /* ---------- audio: one <audio> element, polled ~12 times a second to follow the recitation ---------- */
  var audio = null,
    tick = null,
    listener = null;
  function el() {
    if (!audio) {
      audio = document.createElement("audio");
      audio.preload = "auto";
      document.body.appendChild(audio);
      audio.addEventListener("ended", function () {
        if (listener && listener.ended) listener.ended();
      });
      audio.addEventListener("playing", function () {
        Platform.keepAwake(true);
        if (listener && listener.state) listener.state("playing");
      });
      audio.addEventListener("pause", function () {
        Platform.keepAwake(false);
        if (listener && listener.state) listener.state("paused");
      });
      audio.addEventListener("waiting", function () {
        if (listener && listener.state) listener.state("loading");
      });
      audio.addEventListener("error", function () {
        if (listener && listener.error) listener.error();
      });
      // a jump is checked once it is done, and made again if the sound did not land there (some TVs keep an
      // earlier jump when a new one comes while it is still running)
      audio.addEventListener("seeked", function () {
        if (seekWant == null) return;
        if (Math.abs(audio.currentTime - seekWant) > 0.8 && seekTries++ < 2) {
          try {
            audio.currentTime = seekWant;
          } catch (e) {}
          return;
        }
        seekWant = null;
      });
      audio.addEventListener("loadedmetadata", function () {
        if (seekWant != null) applySeek();
      });
    }
    return audio;
  }
  function play(url, startMs, l) {
    var a = el();
    listener = l;
    if (a.getAttribute("src") !== url) {
      a.setAttribute("src", url);
      a.load();
    }
    var go = function () {
      try {
        a.currentTime = (startMs || 0) / 1000;
      } catch (e) {}
      var p = a.play();
      // a TV may refuse to start sound before a remote key was pressed: show ▶ so one OK starts it
      if (p && p.catch)
        p.catch(function () {
          if (listener && listener.state) listener.state("paused");
        });
    };
    if (a.readyState >= 1) go();
    else
      a.addEventListener("loadedmetadata", function once() {
        a.removeEventListener("loadedmetadata", once);
        go();
      });
    clearInterval(tick);
    var lag = prefs().syncMs || 0;
    tick = setInterval(function () {
      if (listener && listener.time && !a.paused)
        listener.time(Math.max(0, a.currentTime * 1000 - lag));
    }, 80);
  }
  function stop() {
    clearInterval(tick);
    tick = null;
    listener = null;
    if (audio) {
      try {
        audio.pause();
      } catch (e) {}
      audio.removeAttribute("src");
      try {
        audio.load();
      } catch (e) {}
    }
    Platform.keepAwake(false);
  }
  function toggle() {
    if (!audio) return;
    if (audio.paused) {
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
    } else audio.pause();
  }
  /* Next / previous verse pressed quickly: the highlight moves at once (the reader does that), the sound makes one
     jump to where the presses stopped, never several overlapping ones; if the sound is still loading it jumps
     as soon as it can. */
  var seekWant = null,
    seekTries = 0,
    seekT = null;
  function applySeek() {
    if (!audio || seekWant == null || audio.readyState < 1) return; // not ready: 'loadedmetadata' does it
    if (audio.seeking) {
      clearTimeout(seekT);
      seekT = setTimeout(applySeek, 120);
      return;
    } // let the running jump finish
    try {
      audio.currentTime = seekWant;
    } catch (e) {}
  }
  function seek(ms) {
    if (!audio) return;
    seekWant = ms / 1000;
    seekTries = 0;
    clearTimeout(seekT);
    seekT = setTimeout(applySeek, 220);
  }
  function paused() {
    return !audio || audio.paused;
  }
  function duration() {
    return audio && isFinite(audio.duration) ? audio.duration * 1000 : 0;
  }

  /* Tajweed can be drawn two ways. The printed page with its colours inside the letters needs a colour font that
     only newer engines draw (Chrome 98 and later: phones, Windows, TVs from about 2024). Every older TV colours
     the letters of the flowing text instead, from Quran.com's marked-up verses, and keeps its word highlighting. */
  /* The printed tajweed page is drawn with Quran.com's colour fonts (layered glyphs, COLR version 0), which TV
     engines draw from about 2019 on. Whether this engine really draws them in colour is tried once, on a hidden
     canvas with the first page's font, and remembered: where it does not, the letters of the mushaf text font are
     coloured instead. */
  var colourKnown = null, colourJob = null;
  try { var cs0 = localStorage.getItem("mdx-colourfont"); if (cs0 === "1" || cs0 === "0") colourKnown = cs0 === "1"; } catch (e) {}
  function colourPages() {
    if (colourKnown !== null) return colourKnown;
    var m = /Chrome\/(\d+)/.exec(navigator.userAgent);
    return !!m && +m[1] >= 71 && typeof FontFace !== "undefined";
  }
  function colourTest() {
    if (colourKnown !== null) return Promise.resolve(colourKnown);
    if (colourJob) return colourJob;
    colourJob = Promise.all([tajweedFontFace(1), tajweedPageData(1)]).then(function (r) {
      document.fonts.add(r[0]);
      var txt = "";
      ((r[1].verses || [])[1] || (r[1].verses || [])[0] || { words: [] }).words.forEach(function (w) { txt += w.code_v2 || ""; });
      var c = document.createElement("canvas"); c.width = 600; c.height = 120;
      var g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, 600, 120); g.fillStyle = "#000";
      g.font = "64px " + r[0].family; g.textBaseline = "middle"; g.fillText(txt.slice(0, 8), 8, 60);
      var px = g.getImageData(0, 0, 600, 120).data, ink = 0, col = 0;
      for (var i = 0; i < px.length; i += 4) {
        var R = px[i], G = px[i + 1], B = px[i + 2];
        if (R < 200 || G < 200 || B < 200) { ink++; if (Math.abs(R - G) > 40 || Math.abs(G - B) > 40 || Math.abs(R - B) > 40) col++; }
      }
      colourKnown = ink > 200 && col > 40;
      try { localStorage.setItem("mdx-colourfont", colourKnown ? "1" : "0"); } catch (e) {}
      return colourKnown;
    }).then(null, function () { colourJob = null; return false; });   // no font or no network: not decided, the text font this time
    return colourJob;
  }
  /* "…<tajweed class=ghunnah>نّ</tajweed>…" -> one entry per word, each a list of { t: text, c: rule or "" }.
     Pause marks join the word before them and ۞ the word after it, exactly as the plain text is split (buildVerse),
     so word N here is word N of the recitation's timings. */
  /* Older engines (the TVs) shape the text of each element on its own: a word cut into coloured pieces falls apart
     into separate letters. There every piece gets a zero-width joiner where it meets its neighbour, so each letter
     still takes its joined shape; vowel marks go with their letter and lam-alef stays in one piece. */
  var shapesAcross = null;
  function needsJoiners() {
    if (shapesAcross === null) {
      try {
        var box = document.createElement("div");
        box.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;font:40px serif";
        box.innerHTML = "<span>\u0628\u0628\u0628</span><br><span>\u0628<i style='font-style:normal'>\u0628</i>\u0628</span>";
        document.body.appendChild(box);
        var sp = box.getElementsByTagName("span");
        shapesAcross = Math.abs(sp[0].offsetWidth - sp[1].offsetWidth) < 2;
        document.body.removeChild(box);
      } catch (e) { shapesAcross = true; }
    }
    return !shapesAcross;
  }
  var MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED\u08D3-\u08FF]/;
  var RIGHT_ONLY = /[\u0622-\u0625\u0627\u0629\u062F-\u0632\u0648\u0671-\u0673\u0675-\u0677\u0688-\u0699\u06C0\u06C3-\u06CB\u06CD\u06CF\u06D2\u06D3\u06D5]/;
  var LETTER = /[\u0620\u0622-\u064A\u066E-\u06D3\u06D5\u06FA-\u06FF]/;   // (the lone hamza \u0621 joins nothing)
  var ALEF = /[\u0622\u0623\u0625\u0627\u0671]/;
  function lastBase(t) { for (var i = t.length - 1; i >= 0; i--) if (!MARK.test(t.charAt(i))) return t.charAt(i); return ""; }
  function firstBase(t) { for (var i = 0; i < t.length; i++) if (!MARK.test(t.charAt(i))) return t.charAt(i); return ""; }
  function joinParts(parts) {
    var i, out = [];
    parts.forEach(function (p) { out.push({ t: p.t, c: p.c }); });
    for (i = 1; i < out.length; i++) {
      // marks that open a piece belong to the letter before it
      var m = 0; while (m < out[i].t.length && MARK.test(out[i].t.charAt(m))) m++;
      if (m && out[i - 1].t.indexOf(" ") < 0) { out[i - 1].t += out[i].t.slice(0, m); out[i].t = out[i].t.slice(m); }
      // lam + alef is one shape: the lam moves over to the alef's piece
      if (out[i].t && ALEF.test(firstBase(out[i].t)) && lastBase(out[i - 1].t) === "\u0644") {
        var k = out[i - 1].t.lastIndexOf("\u0644");
        out[i].t = out[i - 1].t.slice(k) + out[i].t; out[i - 1].t = out[i - 1].t.slice(0, k);
      }
    }
    out = out.filter(function (p) { return p.t; });
    for (i = 1; i < out.length; i++) {
      var a = lastBase(out[i - 1].t), b = firstBase(out[i].t);
      if (a && b && LETTER.test(a) && LETTER.test(b) && !RIGHT_ONLY.test(a)) { out[i - 1].t += "\u200D"; out[i].t = "\u200D" + out[i].t; }
    }
    return out;
  }
  /* The tajweed colours on the mushaf's own letters. Quran.com marks the rules on its plain Uthmani text; the
     printed-mushaf text font (KFGQPC Hafs) needs its own spelling of the same words. The colours are carried over
     letter by letter: both spellings have the same letters once the vowel marks are set aside (they differ in the
     marks and in three look-alike letters). A word whose letters do not line up stays uncoloured. */
  var hafsCache = {}, hafsOrder = [];
  function hafsTokens(chapter) {
    if (hafsCache[chapter]) return hafsCache[chapter];
    return keep(hafsCache, hafsOrder, chapter, content("/quran/verses/qpc_hafs?chapter_number=" + encodeURIComponent(chapter)).then(function (d) {
      var by = {};
      (d.verses || []).forEach(function (v) {
        if (v && v.verse_key && v.text_qpc_hafs) by[v.verse_key] = v.text_qpc_hafs.split(/\s+/).filter(function (t) { return t && t !== "\u06DE" && !/^[\u0660-\u0669]+$/.test(t); });
      });
      return by;
    }).then(null, function (e) { delete hafsCache[chapter]; throw e; }), 6);
  }
  // a letter that counts when the two spellings are lined up ("" = set aside)
  function alignLetter(c) {
    if (MARK.test(c) || c === "\u0640" || c === "\u200C" || c === "\u200D" || c === "\u0670" || c === "\u0672" || c === "\u06E5" || c === "\u06E6" || c === " ") return "";
    return c === "\u0649" || c === "\u066E" ? "\u064A" : c;
  }
  function hafsColoured(token, parts) {
    var rules = [], after = [], letters = "", i, j;
    (parts || []).forEach(function (p) {
      if (p.t.indexOf("\u06DE") >= 0) return;
      var had = false;
      for (j = 0; j < p.t.length; j++) { var l = alignLetter(p.t.charAt(j)); if (l) { letters += l; rules.push(p.c); had = true; } }
      // a rule on marks alone (the small alef of a lengthening) colours the letter that carries them
      if (!had && p.c && rules.length) after[rules.length - 1] = p.c;
    });
    var out = [], n = -1, mine = "";
    for (i = 0; i < token.length; i++) { var a = alignLetter(token.charAt(i)); if (a) mine += a; }
    if (mine !== letters) return [{ t: token, c: "" }];
    for (i = 0; i < token.length; i++) {
      var ch = token.charAt(i);
      if (alignLetter(ch)) n++;
      var c = n < 0 ? "" : (after[n] || rules[n] || "");
      if (out.length && out[out.length - 1].c === c) out[out.length - 1].t += ch; else out.push({ t: ch, c: c });
    }
    return needsJoiners() ? joinParts(out) : out;
  }
  function tajweedWords(markup, raw) {
    var holder;
    try { holder = new DOMParser().parseFromString("<div>" + String(markup || "") + "</div>", "text/html").body.firstChild; } catch (e) { return null; }
    if (!holder) return null;
    var tokens = [], cur = null;
    function endToken() { if (cur && cur.length) tokens.push(cur); cur = null; }
    function walk(node, cls) {
      Array.prototype.forEach.call(node.childNodes, function (n) {
        if (n.nodeType === 3) {
          n.nodeValue.split(/(\s+)/).forEach(function (piece) {
            if (!piece) return;
            if (/^\s+$/.test(piece)) { endToken(); return; }
            (cur = cur || []).push({ t: piece, c: cls });
          });
        } else if (n.nodeType === 1) {
          var tag = n.tagName.toLowerCase(), c = n.getAttribute("class") || "";
          if (tag === "span" && c === "end") { endToken(); return; }   // the verse number: drawn by the reader itself
          walk(n, tag === "tajweed" && /^[a-z_]+$/.test(c) ? c : cls);
        }
      });
    }
    walk(holder, "");
    endToken();
    var words = [], lead = null;
    tokens.forEach(function (tk) {
      var plain = tk.map(function (p) { return p.t; }).join("");
      if (plain === "\u06DE") { lead = tk; return; }
      if (ONLY_MARKS.test(plain) && words.length) { words[words.length - 1] = words[words.length - 1].concat([{ t: " ", c: "" }], tk); return; }
      words.push(lead ? lead.concat([{ t: " ", c: "" }], tk) : tk);
      lead = null;
    });
    if (!raw && needsJoiners()) words = words.map(joinParts);
    return words;
  }
  function appendTajweedMarkup(target, markup) {
    var parsed = new DOMParser().parseFromString(
      "<div>" + String(markup || "") + "</div>",
      "text/html"
    );

    function copyChildren(source, destination) {
      Array.prototype.forEach.call(source.childNodes, function (node) {
        if (node.nodeType === 3) {
          destination.appendChild(document.createTextNode(node.nodeValue));
          return;
        }

        if (node.nodeType !== 1) return;

        var tag = node.tagName.toLowerCase();
        var className = node.getAttribute("class") || "";

        if (tag === "tajweed" && /^[a-z_]+$/.test(className)) {
          var rule = document.createElement("span");
          rule.className = "tajweed-rule " + className;
          copyChildren(node, rule);
          destination.appendChild(rule);
          return;
        }

        if (tag === "span" && className === "end") {
          var end = document.createElement("span");
          end.className = "end";
          copyChildren(node, end);
          destination.appendChild(end);
          return;
        }

        // Ignore other markup, but preserve its text.
        copyChildren(node, destination);
      });
    }

    copyChildren(parsed.body.firstChild, target);
  }

  return {
    allReciters: allReciters,
    tajweedTexts: tajweedTexts,
    appendTajweedMarkup: appendTajweedMarkup,
    colourPages: colourPages, colourTest: colourTest,
    tajweedWords: tajweedWords, hafsTokens: hafsTokens, hafsColoured: hafsColoured, _joinParts: joinParts,
    tajweedFontFace: tajweedFontFace,
    tajweedPageData: tajweedPageData,
    tafsirPage: tafsirPage,
    tafsirToPlainText: tafsirToPlainText,
    qfSurahNameFont: qfSurahNameFont,
    tajweedPageForVerse: tajweedPageForVerse,
    loadTafsirCatalogs: loadTafsirCatalogs, tafsirChoice: tafsirChoice, setTafsir: setTafsir, TAFSIR_LANGS: TAFSIR_LANGS, chapterInfo: chapterInfo,
    tafsirLabel: tafsirLabel,
    tafsirText: tafsirText,
    tajweedPageRows: tajweedPageRows,
    loadTajweedPage: loadTajweedPage,
    hafsText: hafsText,
    BASMALA_HAFS: BASMALA_HAFS,
    BASMALA: BASMALA,
    arNum: arNum,
    prefs: prefs,
    setPref: setPref,
    reciter: reciter,
    reciterName: reciterName,
    chapters: chapters,
    verses: verses,
    mushafFonts: mushafFonts,
    pageFont: pageFont,
    fontFace: fontFace,
    addFont: addFont,
    decorations: decorations,
    recitation: recitation,
    play: play,
    stop: stop,
    toggle: toggle,
    seek: seek,
    paused: paused,
    duration: duration,
  };
})();

/* ================= Screens ================= */
(function () {
  var V = App.views;
  var BOOK =
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 6.5C10.3 5 7.9 4.5 4 4.5v13c3.9 0 6.3.5 8 2 1.7-1.5 4.1-2 8-2v-13c-3.9 0-6.3.5-8 2zm-1 10.6c-1.5-.8-3.4-1.2-5.5-1.3V6.6c2.3.1 4.1.6 5.5 1.6zm7.5-1.3c-2.1.1-4 .5-5.5 1.3V8.2c1.4-1 3.2-1.5 5.5-1.6z"/></svg>';
  var PLAY =
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
  var PAUSE =
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';

  function placeName(p) {
    return p === "makkah" ? T("Makki") : T("Madani");
  }
  function num(n) {
    return I18N.rtl ? Quran.arNum(n) : String(n);
  }
  /* "7 verses"; Arabic counts take آيات from 3 to 10 and آية otherwise */
  function verseCount(n) {
    return I18N.rtl
      ? Quran.arNum(n) + (n >= 3 && n <= 10 ? " آيات" : " آية")
      : T("{0} verses", n);
  }
  function suraLabel(c) {
    return I18N.rtl ? "سورة " + c.ar : c.en;
  }

  var surahNames = false;   // the surah-name font is loaded
  function suraTile(c) {
    var el = h("div", { class: "sura", data: { key: "sura:" + c.id } }, [
      // the number inside the mushaf's own verse-end ornament: the King Fahd font draws it around Arabic digits
      h("div", { class: "no", text: "\uFD3F" + Quran.arNum(c.id) + "\uFD3E", "aria-label": String(c.id) }),
      h("div", { class: "tx" }, [
        // the name in the mushaf's own surah-name calligraphy (one drawing per surah) once that font is in;
        // in plain letters until then, or if it cannot be loaded
        surahNames
          ? h("div", { class: "ar cal", text: "surah" + ("00" + c.id).slice(-3), "aria-label": c.ar })
          : h("div", { class: "ar", text: c.ar }),
        h("div", {
          class: "en",
          text:
            (I18N.rtl ? "" : c.en + " · ") +
            verseCount(c.verses) +
            " · " +
            placeName(c.place),
        }),
      ]),
    ]);
    return Focus.make(el, function () {
      App.remember("sura:" + c.id);
      App.go("quranRead", { ch: c.id });
    });
  }

  /* ---------- surah list ---------- */
  V.quran = {
    title: "",
    nav: "quran",
    render: function (main) {
      var wrap = h("div", { class: "scroll-y quran-list" });
      main.appendChild(h("div", { class: "quran-bg" }));
      main.appendChild(wrap);
      wrap.appendChild(loader("Loading the Quran…"));
      Quran.decorations(); // decorations load while the list is open
      // (the name font gets a few seconds; the list does not wait longer for it)
      var nameFont = Promise.race([
        Quran.qfSurahNameFont().then(function () { return true; }, function () { return false; }),
        new Promise(function (res) { setTimeout(function () { res(false); }, 4000); })
      ]);
      return Promise.all([Quran.chapters(), Quran.allReciters(), nameFont])
        .then(function (results) {
          var list = results[0];
          surahNames = !!results[2];
          wrap.innerHTML = "";
          var p = Quran.prefs(),
            last = p.last && list[p.last.ch - 1];
          var top = h("div", { class: "btn-row", "data-zone": "qtop" });
          if (last) {
            var cont = Focus.make(
              h("div", { class: "btn primary", "data-autofocus": "1" }),
              function () {
                App.go("quranRead", { ch: last.id, ayah: p.last.ayah });
              }
            );
            cont.innerHTML = PLAY;
            cont.appendChild(
              h("span", {
                text: T(
                  "Continue: {0}, verse {1}",
                  suraLabel(last),
                  num(p.last.ayah)
                ),
              })
            );
            top.appendChild(cont);
          }
          var rb = Focus.make(h("div", { class: "btn" }), function () {
            pickReciter().then(function () {
              App.refresh();
            });
          });
          rb.appendChild(
            h("span", {
              text: T("Reciter: {0}", Quran.reciterName(Quran.reciter())),
            })
          );
          top.appendChild(rb);
          // banner: the title in Quran script over a geometric pattern
          wrap.appendChild(
            h("div", { class: "quran-banner" }, [
              // the title in the King Fahd mushaf's calligraphy (its text font, in its own spelling)
              h("div", { class: "qb-title", text: "ٱلۡقُرۡءَانُ ٱلۡكَرِيمُ", "aria-label": "القرآن الكريم" }),
              h("div", {
                class: "qb-sub",
                text: T(
                  "Listen and read along: the verse and the word being recited light up as you listen."
                ),
              }),
              top,
            ])
          );
          var g = h("div", { class: "grid sura-grid", "data-zone": "grid" });
          list.forEach(function (c) {
            g.appendChild(suraTile(c));
          });
          // back on the first row of surahs: show the page from the very top again (title and buttons)
          var firstTile = g.firstChild;
          Array.prototype.forEach.call(g.children, function (t) {
            var prev = t._onFocus;
            t._onFocus = function (e) {
              if (prev) prev(e);
              if (t.offsetTop === firstTile.offsetTop) wrap.scrollTop = 0;
            };
          });
          wrap.appendChild(g);
          App.setHints([{ key: "OK", label: "Listen & read" }]);
        })
        .catch(function (e) {
          App.showError(main, e);
        });
    },
  };

  function pickReciter() {
    return Quran.allReciters()
      .then(function (list) {
        var currentId = String(Quran.reciter().id);

        var items = list.map(function (r) {
          var hasAr = /[\u0600-\u06FF]/.test(r.ar || "");
          return { label: I18N.rtl ? (hasAr ? r.ar : r.en) : (r.en || r.ar) + (hasAr ? "  ·  " + r.ar : ""), value: r.source === "qf" ? T("Word by word") : "", id: r.id, checked: String(r.id) === currentId };
        });

        return App.menu(T("Choose a reciter"), items, {
          cls: "reciter-menu",
          search: true,
          searchPlaceholder: "Search reciters",
          emptyText: "No reciters found",
        });
      })
      .then(function (item) {
        if (item) Quran.setPref("reciter", item.id);
        return item;
      });
  }

  /* ---------- the reader: the whole surah as large, justified text filling the screen ---------- */
  function medal(label, n) {
    return h("div", { class: "medal" }, [
      h("small", { text: label }),
      h("b", { text: Quran.arNum(n) }),
    ]);
  }
  /* Abdelrahman Ahmed Ismail's surah banner (name drawn by the surah-name font, order and verse count in the two medallions) */
  function arDigits(v) { return String(v).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[+d]; }); }
  function surahBanner(c) {
    return h("div", { class: "q-banner" }, [
      h("div", { class: "qb-fact qb-order" }, [h("small", { text: "ترتيبها" }), h("b", { text: arDigits(c.id) })]),
      h("div", { class: "qb-title" }, [
        h("span", { class: "qb-name", text: "surah" + ("00" + c.id).slice(-3) }),
        h("span", { class: "qb-place", text: String(c.place || "").toLowerCase() === "makkah" ? "مكية" : "مدنية" })
      ]),
      h("div", { class: "qb-fact qb-count" }, [h("small", { text: "آياتها" }), h("b", { text: arDigits(c.verses) })])
    ]);
  }
  function suraFrame(c) {
    return h("div", { class: "m-sura" }, [
      h("i", { class: "arab" }),
      medal("ترتيبها", c.id),
      h("div", { class: "cart" }, [h("span", { text: "سُورَةُ " + c.ar })]),
      medal("آياتها", c.verses),
      h("i", { class: "arab" }),
    ]);
  }
  function buildTajweedPage(pageData, chapterList) {
    return Promise.all([
      Quran.qfSurahNameFont(),
      Quran.tajweedPageData(1),
      Quran.tajweedFontFace(1),
    ]).then(function (assets) {
      var nameFont = assets[0];
      var basmalaData = assets[1];
      var basmalaFont = assets[2];

      document.fonts.add(nameFont);
      document.fonts.add(basmalaFont);

      if (pageData.font) document.fonts.add(pageData.font);

      var rows = Quran.tajweedPageRows(
        { verses: pageData.verses },
        pageData.page,
        chapterList
      );

      var pageEl = h("div", {
        class: "qcf-tajweed-page",
        dir: "rtl",
        "data-page": pageData.page,
      });
      pageEl._verseEls = {};
      pageEl._wordEls = {};
      pageEl._bismillahEls = {};
      rows.forEach(function (row) {
        var line = h("div", {
          class: "qcf-tajweed-line qcf-row-" + row.type,
          "data-line": row.line,
        });
        if (row.type === "surah-name") {
          // Keep the decorative heading in its own row; it must not flex-shrink
          // into neighboring Quran text as the live page scrolls.
          line.classList.add("qcf-surah-heading-line");
          line.style.cssText =
            "width:100%;display:flex;justify-content:center;" +
            "align-items:center;text-align:center;" +
            "flex:0 0 auto;min-height:0;height:auto;" +
            "line-height:normal;overflow:visible;position:relative;";
        } else if (row.type === "bismillah") {
          line.style.cssText =
            "width:100%;display:flex;justify-content:center;" +
            "align-items:center;text-align:center;";
        }

        if (row.type === "words") {
          var currentVerseKey = null;
          var currentVerseEl = null;
          row.words.forEach(function (item, index) {
            var word = item.word;
            var verseKey = item.verseKey;

            if (verseKey !== currentVerseKey) {
              if (index) line.appendChild(document.createTextNode(" "));

              currentVerseKey = verseKey;
              currentVerseEl = h("span", {
                class: "qcf-tajweed-ayah",
                "data-verse-key": verseKey,
              });

              if (!pageEl._verseEls[verseKey]) {
                pageEl._verseEls[verseKey] = [];
                pageEl._wordEls[verseKey] = {};
              }

              pageEl._verseEls[verseKey].push(currentVerseEl);
              line.appendChild(currentVerseEl);
            } else {
              currentVerseEl.appendChild(document.createTextNode(" "));
            }

            var glyphEl = h("span", {
              class: "qcf-tajweed-word",
              text: word.code_v2 || "",
              style: {
                fontFamily: "qpctajweedv4p" + word.page_number,
              },
            });

            glyphEl.setAttribute("data-verse-key", verseKey);
            glyphEl.setAttribute("data-position", word.position);
            glyphEl.setAttribute("data-word-type", word.char_type_name || "");

            pageEl._wordEls[verseKey][word.position] = glyphEl;
            currentVerseEl.appendChild(glyphEl);
          });
        } else if (row.type === "surah-name") {
          // This row is only the banner. Discard any accidental prior children.
          while (line.firstChild) line.removeChild(line.firstChild);
          var surahInfo = chapterList[row.chapter - 1] || {};

          function arabicDigits(value) {
            return String(value).replace(/[0-9]/g, function (digit) {
              return "٠١٢٣٤٥٦٧٨٩"[Number(digit)];
            });
          }
          line.classList.add("qcf-surah-heading-line");

          var banner = h("div", { class: "qcf-surah-banner" });

          // Right side in RTL layout: surah order
          var order = h("div", {
            class: "qcf-surah-fact qcf-surah-order",
          });
          order.appendChild(
            h("span", {
              class: "qcf-surah-fact-label",
              text: "ترتيبها",
            })
          );
          order.appendChild(
            h("span", {
              class: "qcf-surah-fact-number",
              text: arabicDigits(row.chapter),
            })
          );
          var placeLabel =
            String(surahInfo.place || "").toLowerCase() === "makkah"
              ? "مكية"
              : "مدنية";

          // QUL v2 ligatures render سورة plus the surah name as one matching glyph.
          var title = h("div", { class: "qcf-surah-title" });
          title.appendChild(
            h("span", {
              class: "qcf-surah-label",
              text: "surah" + ("00" + row.chapter).slice(-3),
            })
          );

          title.appendChild(
            h("span", {
              class: "qcf-surah-place",
              text: placeLabel,
            })
          );

          // Left side in RTL layout: verse count and Makkan/Madinan label
          var details = h("div", {
            class: "qcf-surah-fact qcf-surah-details",
          });
          details.appendChild(
            h("span", {
              class: "qcf-surah-fact-label",
              text: "آياتها",
            })
          );
          details.appendChild(
            h("span", {
              class: "qcf-surah-fact-number",
              text: arabicDigits(surahInfo.verses || ""),
            })
          );
          banner.appendChild(order);
          banner.appendChild(title);
          banner.appendChild(details);
          line.appendChild(surahBanner({ id: row.chapter, place: surahInfo.place, verses: surahInfo.verses }));
        } else if (row.type === "bismillah") {
          pageEl._bismillahEls[row.chapter] = line;
          var firstVerse = (basmalaData.verses || []).filter(function (verse) {
            return verse.verse_key === "1:1";
          })[0];

          if (firstVerse) {
            firstVerse.words
              .filter(function (word) {
                return word.char_type_name === "word";
              })
              .forEach(function (word, index) {
                if (index) line.appendChild(document.createTextNode(" "));
                line.appendChild(
                  h("span", {
                    class: "qcf-bismillah-word",
                    text: word.code_v2 || "",
                    style: { fontFamily: "qpctajweedv4p1" },
                  })
                );
              });
          }
        }

        pageEl.appendChild(line);
      });

      return pageEl;
    });
  }
  var JUZ = [
    "الأول",
    "الثاني",
    "الثالث",
    "الرابع",
    "الخامس",
    "السادس",
    "السابع",
    "الثامن",
    "التاسع",
    "العاشر",
    "الحادي عشر",
    "الثاني عشر",
    "الثالث عشر",
    "الرابع عشر",
    "الخامس عشر",
    "السادس عشر",
    "السابع عشر",
    "الثامن عشر",
    "التاسع عشر",
    "العشرون",
    "الحادي والعشرون",
    "الثاني والعشرون",
    "الثالث والعشرون",
    "الرابع والعشرون",
    "الخامس والعشرون",
    "السادس والعشرون",
    "السابع والعشرون",
    "الثامن والعشرون",
    "التاسع والعشرون",
    "الثلاثون",
  ];
  /* the name of Allah is printed in red, as in many mushafs */
  var MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  /* the colour guides: the printed page's colours are inside its font; the flowing text's are the app's own (css) */
  var TAJWEED_PAGE_GUIDE = [
    ["#A5A5A5", "حرف لا يُنطق", "Not pronounced"], ["#CE9E00", "مدّ حركتان", "Lengthening, 2 counts"],
    ["#FF7B00", "مدّ جائز 2 أو 4 أو 6 حركات", "Permissible lengthening, 2, 4 or 6"], ["#F40000", "مدّ واجب 4 أو 5 حركات", "Obligatory lengthening, 4 or 5"],
    ["#B50000", "مدّ لازم 6 حركات", "Necessary lengthening, 6"], ["#09B000", "غُنّة وإخفاء", "Ghunnah and ikhfa"],
    ["#2FADFF", "قلقلة", "Qalqalah"], ["#3F48E6", "تفخيم", "Heavy letters (tafkhim)"]
  ];
  var TAJWEED_FLOW_GUIDE = [
    ["#AAAAAA", "حرف لا يُنطق (همزة وصل، لام شمسية)", "Not pronounced"], ["#537FFF", "مدّ طبيعي حركتان", "Normal lengthening, 2 counts"],
    ["#4050FF", "مدّ جائز 2 أو 4 أو 6 حركات", "Permissible lengthening, 2, 4 or 6"], ["#2144C1", "مدّ واجب 4 أو 5 حركات", "Obligatory lengthening, 4 or 5"],
    ["#000EBC", "مدّ لازم 6 حركات", "Necessary lengthening, 6"], ["#DD0008", "قلقلة", "Qalqalah"],
    ["#9400A8", "إخفاء", "Ikhfa"], ["#D500B7", "إخفاء شفوي", "Ikhfa shafawi"], ["#26BFFD", "إقلاب", "Iqlab"],
    ["#169200", "إدغام", "Idgham"], ["#FF7E1E", "غُنّة", "Ghunnah"]
  ];
  function twWord(parts) {
    var el = h("span", { class: "w" });
    (parts || []).forEach(function (p) {
      if (p.c) el.appendChild(h("span", { class: "tajweed-rule " + p.c, text: p.t }));
      else el.appendChild(document.createTextNode(p.t));
    });
    return el;
  }
  function isAllah(word) {
    return /^(و|ف)?(ب|ت|ل)?(ٱ|ا)?لله(م)?$/.test(word.replace(MARKS, ""));
  }

  V.quranRead = {
    title: "",
    nav: "quran",
    leave: function () {
      this._run = (this._run || 0) + 1;   // a surah still loading must not start once the screen is left
      Quran.stop();
      document.getElementById("app-root").classList.remove("immersive");
      if (window.Preview) Preview.suspend(false);
      if (this._cleanup) this._cleanup();
    },
    render: function (main, params) {
      var self = this, run = (self._run = (self._run || 0) + 1);
      if (window.Preview) Preview.suspend(true); // nothing else may play while the Quran is recited
      document.getElementById("app-root").classList.add("immersive");
      var root = h("div", { class: "mushaf" });
      // the page: a floral border band around cream paper, the surah and juz at the top, the page number at the foot
      var paper = h("div", { class: "mpaper" });
      var inner = h("div", { class: "minner" });
      paper.appendChild(inner);
      var topSura = h("span"),
        topJuz = h("span");
      paper.appendChild(
        h("div", { class: "mtopbar" }, [
          h("div", { class: "tcart" }, [topSura]),
          h("div", { class: "tcart" }, [topJuz]),
        ])
      ); // in the top band of the border
      var scroller = h("div", { class: "mscroll" });
      inner.appendChild(scroller);
      var pageNo = h("div", { class: "mnum" }, [h("b")]);
      paper.appendChild(pageNo);
      root.appendChild(paper);
      main.appendChild(root);
      // shown over the (still hidden) page until the text, fonts and decorations are all ready
      root.appendChild(
        h("div", { class: "loader q-loader" }, [
          h("div", { class: "ring" }),
          h("div", { class: "lbl", text: T("Loading the surah…") }),
        ])
      );
      var ch = params.ch,
        prefs = Quran.prefs(),
        rec = null;
      // tajweed: the printed colour page where the engine can draw it, coloured letters in the flowing text elsewhere
      var tajweedPages = false, tajweedFlow = false;   // decided below, once the colour-font trial has answered

      root.classList.add("preparing"); // hidden until text, fonts and decorations are all ready
      return (prefs.tajweed ? Quran.colourTest() : Promise.resolve(false)).then(function (colourOk) {
        tajweedPages = !!prefs.tajweed && colourOk; tajweedFlow = !!prefs.tajweed && !colourOk;
        return Promise.all([
        Quran.chapters(),
        Quran.verses(ch).then(function (vs) {
          return Quran.mushafFonts(vs, params.ayah).then(function (f) {
            return [vs, f];
          });
        }),
        Quran.decorations(),
        Quran.allReciters(),
        tajweedFlow ? Quran.tajweedTexts(ch).then(null, function () { return null; }) : Promise.resolve(null),
        Quran.qfSurahNameFont().then(null, function () { return null; }),
        tajweedFlow ? Quran.hafsTokens(ch).then(null, function () { return null; }) : Promise.resolve(null),
        tajweedPages
          ? Quran.tajweedPageForVerse(ch, params.ayah || 1).then(
              function (pageData) {
                return Quran.tajweedFontFace(pageData.page).then(
                  function (font) {
                    var pageInfo = {
                      page: pageData.page,
                      verses: pageData.verses,
                      font: font,
                    };

                    return Quran.chapters().then(function (chapterList) {
                      return buildTajweedPage(pageInfo, chapterList).then(
                        function (pageEl) {
                          pageInfo.pageEl = pageEl;
                          return pageInfo;
                        }
                      );
                    });
                  }
                );
              }
            ).then(null, function () { return null; })
          : Promise.resolve(null),
      ]); })
        .then(function (r) {
          if (self._run !== run) return;   // left (Back) or redrawn while it was loading
          rec = Quran.reciter();
          var tajweedByVerse = r[4], nameFont = r[5], hafsByVerse = tajweedByVerse ? r[6] : null;
          var tajweedPage = r[7],
            // The initially selected surah can start mid-page; subsequent
            // page changes should begin at the top of their printed page.
            tajweedScrollPage = tajweedPage ? tajweedPage.page : null,
            tajweedInitialView = !!tajweedPage;

          if (tajweedPage) {
            document.fonts.add(tajweedPage.font);
          }
          var tajweedPageJobs = {};

          if (tajweedPage) {
            tajweedPageJobs[tajweedPage.page] = Promise.resolve(tajweedPage);
          }

          function prepareTajweedPage(pageNumber) {
            pageNumber = Number(pageNumber);

            if (pageNumber < 1 || pageNumber > 604) {
              return Promise.reject(
                new Error("Invalid Tajweed page: " + pageNumber)
              );
            }

            if (tajweedPageJobs[pageNumber]) {
              return tajweedPageJobs[pageNumber];
            }
            tajweedPageJobs[pageNumber] = Promise.all([
              Quran.tajweedPageData(pageNumber),
              Quran.tajweedFontFace(pageNumber),
              Quran.chapters(),
            ])
              .then(function (results) {
                var pageInfo = {
                  page: pageNumber,
                  verses: results[0].verses || [],
                  font: results[1],
                  chapters: results[2],
                };

                document.fonts.add(pageInfo.font);

                return buildTajweedPage(pageInfo, pageInfo.chapters).then(
                  function (pageEl) {
                    pageEl.classList.add("qcf-live-page");
                    pageInfo.pageEl = pageEl;
                    return pageInfo;
                  }
                );
              })
              .catch(function (error) {
                delete tajweedPageJobs[pageNumber];
                throw error;
              });

            return tajweedPageJobs[pageNumber];
          }
          function preloadNextTajweedPage() {
            if (!tajweedPage || tajweedPage.page >= 604) return;

            prepareTajweedPage(tajweedPage.page + 1).catch(function (error) {
              console.warn("Could not preload the next Tajweed page:", error);
            });
          }

          preloadNextTajweedPage();
          var info = r[0][ch - 1],
            verses = r[1][0],
            fonts = r[1][1],
            fontVer = tajweedByVerse ? 0 : fonts.ver,   // coloured letters need real text, not the page's word pictures
            pending = {};
          root.classList.toggle("qpc", !!fontVer);
          // the "Mushaf Hafs" text font: on older TVs always, and under the tajweed colours (same calligraphy as the page)
          var hafs = !fontVer && (tajweedByVerse ? !!hafsByVerse : Quran.hafsText());
          root.classList.toggle("hafs", hafs);
          root.classList.toggle("tajweed-v4", !!tajweedPage);
          root.classList.toggle("tajweed-flow", !!tajweedByVerse && !tajweedPage);
          if (prefs.tajweed && !tajweedPage && !tajweedByVerse) App.toast("Tajweed colours could not be loaded");
          scroller.innerHTML = "";
          topSura.textContent = "سورة " + info.ar;
          scroller.style.fontSize = prefs.qsize + "px";

          // surah title frame, basmala, then every verse with its ornate number
          var bannerEl = nameFont ? surahBanner(info) : suraFrame(info);
          scroller.appendChild(bannerEl);
          var basmala = null;
          if (info.basmala)
            basmala = fontVer
              ? h("div", {
                  class: "mbasm g",
                  text: "\uFC41 \uFC42 \uFC43 \uFC44",
                  style: { fontFamily: "qpcv2p1" },
                })
              : h("div", {
                  class: "mbasm",
                  text: hafs ? Quran.BASMALA_HAFS : Quran.BASMALA,
                });
          var text = h("div", { class: "mflow", dir: "rtl", lang: "ar" });
          var ayahEls = {},
            wordEls = {},
            pageOf = {},
            chunks = [],
            chunk = null;
          verses.forEach(function (v, vi) {
            // verses go in inline groups (no effect on the lines): only the groups near the screen are drawn
            if (vi % 8 === 0) {
              chunk = h("span", { class: "mchunk" });
              chunks.push(chunk);
              text.appendChild(chunk);
            }
            var a = h("span", { class: "ayah" });
            wordEls[v.n] = {};
            pageOf[v.n] = v;
            var tajweedMarkup =
              tajweedByVerse && tajweedByVerse[ch + ":" + v.n];

            // tajweed in the flowing text: each word keeps its own element (so it still lights up), its letters coloured
            var plainCount = v.words.filter(function (w) { return !w.end; }).length;
            var ht = hafsByVerse ? hafsByVerse[ch + ":" + v.n] : null;
            if (ht && ht.length !== plainCount) ht = null;
            var tw = tajweedMarkup ? Quran.tajweedWords(tajweedMarkup, !!hafsByVerse) : null, twi = 0;
            if (tw && tw.length !== plainCount) tw = null;
            // with the mushaf font every word is its Hafs spelling: coloured where the rules line up, plain otherwise
            if (hafsByVerse && !ht) tw = null;
            if (hafsByVerse && ht && !tw) tw = ht.map(function (t) { return [{ t: t, c: "" }]; });
            else if (hafsByVerse && ht) tw = tw.map(function (parts, i) {
              var lead = parts.length && parts[0].t.indexOf("\u06DE") === 0 ? [{ t: "\u06DE ", c: "" }] : [];
              return lead.concat(Quran.hafsColoured(ht[i], parts));
            });
            {
              v.words.forEach(function (w) {
                var glyph = fontVer && w.g && w.gp && fonts.loaded[w.gp];
                var later = fontVer && w.g && w.gp && !glyph; // its page font is still on the way
                if (w.end) {
                  // the verse number never starts a line on its own: it stays joined to the verse's last word
                  if (a.lastChild && a.lastChild.nodeType === 3)
                    a.lastChild.nodeValue = " ";
                  // the mushaf font has its own verse-end ornament; otherwise our rosette with the number
                  // older TVs: the "Mushaf Hafs" font draws the verse rosette around the number itself
                  var ee = glyph
                    ? h("span", {
                        class: "end g",
                        text: w.g,
                        style: { fontFamily: "qpc" + fontVer + "p" + w.gp },
                      })
                    : hafs
                      ? h("span", { class: "end h", text: w.t })
                      : h("span", { class: "end" }, [h("b", { text: w.t })]);
                  if (later)
                    (pending[w.gp] = pending[w.gp] || []).push({
                      el: ee,
                      w: w,
                    });
                  a.appendChild(ee);
                  return;
                }
                var we = tw
                  ? twWord(tw[twi++])
                  : glyph
                  ? h("span", {
                      class: "w" + (isAllah(w.t) ? " allah" : ""),
                      text: w.g,
                      style: { fontFamily: "qpc" + fontVer + "p" + w.gp },
                    })
                  : h("span", {
                      class: "w" + (isAllah(w.t) ? " allah" : ""),
                      text: w.t,
                    });
                if (later)
                  (pending[w.gp] = pending[w.gp] || []).push({ el: we, w: w });
                wordEls[v.n][w.p] = we;
                a.appendChild(we);
                a.appendChild(document.createTextNode(" "));
              });
            }

            ayahEls[v.n] = a;
            // Al-Fatiha: the basmala is its verse 1 — on its own line, centred, as in the printed mushaf
            if (info.id === 1 && v.n === 1) a.className += " basm-line";
            chunk.appendChild(a);
            chunk.appendChild(document.createTextNode(" "));
          });
          scroller.appendChild(h("div", { class: "mbody" }, [basmala, text])); // basmala + verses (centred in the free space when the surah is short)
          // everything that moves sits on one layer that slides with a GPU transform (no re-drawing of the page)
          var track = h("div", { class: "mtrack" }),
            curSt = 0;
          while (scroller.firstChild) track.appendChild(scroller.firstChild);
          /* The highlights (verse band and recited word) are drawn on their own layers that slide with the text:
           changing anything inside the text makes the TV re-draw all of it (2 s for Al-Baqarah), these don't. */
          var hlBack = h("div", { class: "mhl" }),
            hlFront = h("div", { class: "mhl" });
          scroller.appendChild(hlBack);
          scroller.appendChild(track);
          scroller.appendChild(hlFront);
          var tajweedViewport = null;
          var tafsirPanel = null;
          var tafsirTitle = null;
          var tafsirStatus = null;
          var tafsirBody = null, tafsirClip = null, tafsirMore = null, tafsirStep = 0, tafsirPages = 1, tafsirAt = 0;
          var tafsirRequestId = 0;

          {
            tafsirPanel = h("section", {
              class: "qcf-tafsir-panel",
              dir: Quran.tafsirChoice(prefs).rtl ? "rtl" : "ltr",
            });

            tafsirTitle = h("h2", {
              class: "qcf-tafsir-title",
              text: Quran.tafsirChoice(prefs).title,
            });

            tafsirStatus = h("div", {
              class: "qcf-tafsir-status",
              text: "",
            });

            var tafsirLanguage = Quran.tafsirChoice(prefs).lang;
            var tafsirEnabled = !!prefs.tafsir;
            tafsirBody = h("div", { class: "qcf-tafsir-body", text: "" });
            function updateTafsirToggleLabel() {}
            var tafsirHeader = h("div", { class: "qcf-tafsir-header" });
            tafsirHeader.appendChild(tafsirTitle);
            tafsirPanel.appendChild(tafsirHeader);
            tafsirPanel.appendChild(tafsirStatus);
            // a long tafsir is read in pages inside its frame: CH ▲▼ on a remote (Page Up / Down on a keyboard),
            // a finger or the wheel elsewhere; the foot of the frame says which page it is
            tafsirClip = h("div", { class: "qcf-tafsir-clip" }, [tafsirBody]);
            tafsirMore = h("div", { class: "qcf-tafsir-more" });
            tafsirPanel.appendChild(tafsirClip);
            tafsirPanel.appendChild(tafsirMore);

            // the colour guide on the page (Options turns it off)
            // the colour guide speaks Arabic when the app does, and also when the tafsir beside it is Arabic
            var guideAr = I18N.rtl || Quran.tafsirChoice(prefs).lang === "arabic";
            var tajweedLegend = h("section", {
              class: "qcf-tajweed-legend",
              dir: guideAr ? "rtl" : "ltr",
            });
            var tajweedLegendHeader = h("div", {
              class: "qcf-tajweed-legend-header",
            });
            tajweedLegendHeader.appendChild(
              h("h3", {
                class: "qcf-tajweed-legend-title",
                text: guideAr ? "دليل ألوان التجويد" : T("Tajweed colour guide"),
              })
            );
            tajweedLegend.appendChild(tajweedLegendHeader);
            var tajweedLegendItems = (tajweedPage ? TAJWEED_PAGE_GUIDE : TAJWEED_FLOW_GUIDE).map(function (g) { return { color: g[0], label: guideAr ? g[1] : g[2] }; });
            tajweedLegendItems.forEach(function (item) {
              var legendItem = h("div", {
                class: "qcf-tajweed-legend-item",
              });
              legendItem.appendChild(
                h("span", {
                  class: "qcf-tajweed-legend-swatch",
                  "aria-hidden": "true",
                  style: {
                    backgroundColor: item.color,
                    color: item.color,
                  },
                })
              );
              legendItem.appendChild(h("span", { text: item.label }));
              tajweedLegend.appendChild(legendItem);
            });
            // the tafsir and the colour guide stand beside the page, each in its own small frame: the page's
            // frame holds the surah alone
            var side = h("div", { class: "q-side" });
            if (tafsirEnabled) side.appendChild(tafsirPanel);
            if (prefs.legend !== false && (tajweedPage || tajweedByVerse)) side.appendChild(tajweedLegend);
            if (side.firstChild) { root.appendChild(side); root.classList.add("with-side"); }
            if (!tajweedPage) tajweedLegend.className += " long";
          }
          if (tajweedPage && tajweedPage.pageEl) {
            tajweedViewport = h("div", { class: "qcf-live-viewport no-side" });

            tajweedPage.pageEl.classList.add("qcf-live-page");
            tajweedViewport.appendChild(tajweedPage.pageEl);
            // Keep the fixed legend outside the scrollable tafsir panel so it
            // cannot be clipped by that panel's overflow rules.
            scroller.appendChild(tajweedViewport);
          }
          setTimeout(function () { if (self._fitPage) self._fitPage(); }, 0);
          setTimeout(function () { if (self._fitPage) self._fitPage(); }, 600);
          // (sized here, once the frames beside the page have taken their room)
          if (nameFont) bannerEl.style.fontSize = Math.max(36, Math.round((scroller.clientWidth || 1600) * 0.046)) + "px";
          var hlWord = h("span", { class: "hlw" });
          hlWord.style.display = "none";
          hlFront.appendChild(hlWord);
          var hlAyahEl = null,
            hlWordEl = null;
          /* the tafsir is drawn as large as its frame allows: a short one in big letters, a long one smaller
             (down to a size still read from the sofa; what is longer than that fades out, the whole text is in Options) */
          /* A printed page's full lines are all the same width. They are drawn at the size at which the widest one
             just fills the page (the page is narrower with the frames beside it), never cut and never scrolled. */
          function fitPage(pageEl) {
            if (!pageEl || !document.documentElement.contains(pageEl)) return;
            var lines = pageEl.querySelectorAll(".qcf-row-words"), room = pageEl.clientWidth, widest = 0, i, BASE = 58;
            if (!room || !lines.length) return;
            for (i = 0; i < lines.length; i++) lines[i].style.fontSize = BASE + "px";
            for (i = 0; i < lines.length; i++) widest = Math.max(widest, lines[i].scrollWidth);
            var size = widest > room ? Math.max(30, Math.floor(BASE * room * 0.985 / widest)) : BASE;
            var all = pageEl.querySelectorAll(".qcf-tajweed-line");
            for (i = 0; i < all.length; i++) all[i].style.fontSize = size + "px";
          }
          self._fitPage = function () { if (tajweedPage) fitPage(tajweedPage.pageEl); };
          function fitTafsir() {
            if (!tafsirBody || !tafsirClip || !document.documentElement.contains(tafsirPanel)) return;
            var room = tafsirPanel.clientHeight - tafsirClip.offsetTop - 62;   // the foot keeps a line for the page count
            if (room < 60) return;
            tafsirClip.style.height = room + "px";
            var sizes = [34, 31, 28, 26, 24], size = 24;
            for (var i = 0; i < sizes.length; i++) {
              size = sizes[i];
              tafsirBody.style.setProperty("font-size", size + "px", "important");
              if (tafsirBody.offsetHeight <= room) break;
            }
            // whole lines only, and each page repeats the last line of the one before
            var lineH = parseFloat(getComputedStyle(tafsirBody).lineHeight) || size * 1.9;
            var shown = Math.max(1, Math.floor(room / lineH)) * lineH;
            if (tafsirBody.offsetHeight > room) tafsirClip.style.height = shown + "px";
            tafsirStep = Math.max(lineH, shown - lineH);
            var far = tafsirClip.scrollHeight - tafsirClip.clientHeight;   // how far it can really move
            tafsirPages = far <= 2 ? 1 : Math.ceil(far / tafsirStep - 0.05) + 1;
            tafsirTo(0);
          }
          function tafsirTo(n) {
            if (!tafsirClip) return false;
            tafsirAt = Math.max(0, Math.min(tafsirPages - 1, n));
            tafsirClip.scrollTop = Math.round(tafsirAt * tafsirStep);
            var ar = Quran.tafsirChoice().lang === "arabic";
            function num(v) { return ar ? arDigits(v) : String(v); }
            tafsirMore.textContent = tafsirPages > 1 ? num(tafsirAt + 1) + " / " + num(tafsirPages) + (Platform.touch ? "" : "   CH \u25B2\u25BC") : "";
            return tafsirPages > 1;
          }
          self._tafsirPage = function (d) { return tafsirTo(tafsirAt + d); };
          self._prefs = prefs;
          self._tafsirAgain = function () { if (curAyah > 0) updateTafsir(curAyah); };
          function updateTafsir(verseNumber) {
            if (
              !tafsirPanel ||
              !tafsirEnabled ||
              !verseNumber ||
              verseNumber < 1
            )
              return;

            var choice = Quran.tafsirChoice();
            var language = choice.lang, tafsirId = choice.id;
            var verseKey = ch + ":" + verseNumber;
            var requestId = ++tafsirRequestId;

            tafsirLanguage = language;
            tafsirPanel.dir = choice.rtl ? "rtl" : "ltr";
            tafsirTitle.textContent = choice.title;
            updateTafsirToggleLabel();
            tafsirStatus.textContent = choice.verse + (language === "arabic" ? arDigits(verseNumber) : verseNumber);
            tafsirBody.textContent = T("Loading…");
            fitTafsir();

            var pageInfo = pageOf[verseNumber];
            var pageNumber = pageInfo && pageInfo.page;

            if (!pageNumber) {
              tafsirBody.textContent =
                language === "arabic"
                  ? "لا تتوفر معلومات الصفحة لهذه الآية."
                  : "Page information is unavailable for this verse.";
              return;
            }
            // Warm the next physical page's tafsir in the background.
            // tafsirPage() caches the result, so it won't download again when needed.
            if (pageNumber < 604) {
              Quran.tafsirPage(tafsirId, pageNumber + 1).catch(
                function (error) {
                  console.warn("Could not preload next-page tafsir:", error);
                }
              );
            }
            Quran.tafsirPage(tafsirId, pageNumber)
              .then(function (byVerse) {
                if (requestId !== tafsirRequestId || curAyah !== verseNumber)
                  return;

                var item = byVerse[verseKey];

                // If this resource has no commentary on the page, try the single-verse route.
                if (!item) {
                  return Quran.tafsirText(tafsirId, verseKey);
                }

                return item;
              })
              .then(function (item) {
                if (requestId !== tafsirRequestId || curAyah !== verseNumber)
                  return;

                tafsirBody.textContent = item ? Quran.tafsirToPlainText(item.text) : choice.none;
                fitTafsir();
              })
              .catch(function (error) {
                if (requestId !== tafsirRequestId || curAyah !== verseNumber)
                  return;
                console.error(
                  "Could not load tafsir for " + verseKey + ":",
                  error
                );
                tafsirBody.textContent =
                  language === "arabic"
                    ? "تعذر تحميل التفسير."
                    : "Could not load tafsir.";
              });
          }
          function relRects(el) {
            // measured from the highlight layer itself (the text's first margin can push the track a little lower)
            var tb = hlBack.getBoundingClientRect(),
              sc =
                track.getBoundingClientRect().width /
                  (track.offsetWidth || 1) || 1;
            return Array.prototype.map.call(el.getClientRects(), function (r) {
              return {
                x: (r.left - tb.left) / sc,
                y: (r.top - tb.top) / sc,
                w: r.width / sc,
                h: r.height / sc,
              };
            });
          }
          function setTajweedHighlight(pageEl, verseKey, wordPosition) {
            if (!pageEl || !pageEl._verseEls || !pageEl._wordEls) return;

            pageEl
              .querySelectorAll(
                ".qcf-tajweed-ayah.qcf-ayah-active, " +
                  ".qcf-tajweed-word.qcf-word-active"
              )
              .forEach(function (glyph) {
                glyph.classList.remove("qcf-ayah-active", "qcf-word-active");
              });

            var verseGlyphs = pageEl._verseEls[verseKey] || [];
            verseGlyphs.forEach(function (glyph) {
              glyph.classList.add("qcf-ayah-active");
            });

            var wordGlyph =
              pageEl._wordEls[verseKey] &&
              pageEl._wordEls[verseKey][wordPosition];

            if (wordGlyph) wordGlyph.classList.add("qcf-word-active");
          }
          function drawAyahHL(el) {
            hlAyahEl = el;

            while (hlBack.firstChild) hlBack.removeChild(hlBack.firstChild);
            if (!el) return;
            relRects(el).forEach(function (r) {
              if (r.w < 1) return;
              hlBack.appendChild(
                h("div", {
                  class: "hla",
                  style: {
                    left: r.x + "px",
                    top: r.y + "px",
                    width: r.w + "px",
                    height: r.h + "px",
                  },
                })
              );
            });
          }
          function drawWordHL(we) {
            hlWordEl = we;

            var r = we && relRects(we)[0];
            // a word made of coloured pieces reports a box for each piece: the word's whole box is used
            if (r && we.firstElementChild) {
              var wb = we.getBoundingClientRect(), tb0 = hlBack.getBoundingClientRect(),
                sc0 = track.getBoundingClientRect().width / (track.offsetWidth || 1) || 1;
              r = { x: (wb.left - tb0.left) / sc0, y: (wb.top - tb0.top) / sc0, w: wb.width / sc0, h: wb.height / sc0 };
            }
            if (!r) {
              hlWord.style.display = "none";
              return;
            }
            hlWord.textContent = we.textContent;
            hlWord.style.fontFamily = we.style.fontFamily || "";
            hlWord.style.left = r.x + "px";
            hlWord.style.top = r.y + "px";
            hlWord.style.width = r.w + "px";
            hlWord.style.height = r.h + "px";
            hlWord.style.lineHeight = r.h + "px";
            hlWord.style.display = "block";
          }
          function redrawHL() {
            drawAyahHL(hlAyahEl);
            drawWordHL(hlWordEl);
          }
          /* draw only the verse groups from a screen above to two screens below what is shown */
          var chunkPos = null;
          function measureChunks() {
            chunkPos = chunks.map(function (c) {
              var t = c.offsetTop;
              return [t, t + c.offsetHeight];
            });
          }
          /* Each mushaf word is one big glyph of its own; a TV keeps the glyphs it draws in a small cache, and with too
           many different ones on the page at once it can draw pieces of the wrong glyph (broken letters, black
           blocks). So only the verse groups on screen, the page sliding in and a small margin are drawn. */
          var prevSt = null,
            trimT = null;
          function showWindow(st) {
            if (!chunkPos) measureChunks();
            var room = scroller.clientHeight || 900,
              from = prevSt == null ? st : Math.min(st, prevSt),
              to = prevSt == null ? st : Math.max(st, prevSt);
            var lo = from - room * 0.25,
              hi = to + room * 1.25;
            prevSt = st;
            // after the slide (0.45 s) only the new page is kept
            clearTimeout(trimT);
            if (from !== to)
              trimT = setTimeout(function () {
                showWindow(curSt);
              }, 600);
            chunks.forEach(function (c, i) {
              var on = chunkPos[i][1] >= lo && chunkPos[i][0] <= hi;
              if (c._on !== on) {
                c._on = on;
                c.style.visibility = on ? "" : "hidden";
              }
            });
          }
          // a short surah that doesn't fill the page sits in the middle of it, top to bottom
          function centerIfShort() {
            scroller.classList.remove("fits");
            var pad = parseFloat(getComputedStyle(text).paddingBottom) || 0;
            if (
              text.offsetTop + text.offsetHeight - pad <=
              scroller.clientHeight
            )
              scroller.classList.add("fits");
          }
          centerIfShort();
          showFrom(0);
          if (document.fonts && document.fonts.ready)
            document.fonts.ready.then(function () {
              if (!root.isConnected) return;
              centerIfShort();
              chunkPos = null;
              showFrom(curSt);
              redrawHL();
            });

          // player bar (hides itself after a few seconds, like the video player)
          var btn = h("div", { class: "qbtn", "data-autofocus": "1" });
          Focus.make(btn, function () {
            Quran.toggle();
          }); // the screen's one focusable item
          btn.innerHTML = PAUSE;
          var where = h("div", { class: "where" }),
            who = h("div", { class: "who" });
          var prog = h("div", { class: "qprog" }, [h("i")]),
            tm = h("div", { class: "qtime" });
          var hints = h("div", { class: "qhints" });
          [
            ["OK", T("Play / Pause")],
            ["▲ ▼", T("Previous · next verse")],
            ["◀ ▶", T("Next · previous surah")],
            [T(Platform.menuKey), T("Options")],
          ].forEach(function (x) {
            hints.appendChild(
              h("div", { class: "hint" }, [
                h("span", { class: "key", text: x[0] }),
                h("span", { text: x[1] }),
              ])
            );
          });
          var barEl = h("div", { class: "quran-bar" }, [
            btn,
            h("div", { class: "meta" }, [where, who]),
            prog,
            tm,
            hints,
          ]);
          if (Platform.touch || Platform.name === "pc") {
            // on a touchscreen or a PC (mouse) the key hints become buttons
            hints.innerHTML = "";
            [
              [
                "▲",
                function () {
                  self._goAyah(-1);
                },
              ],
              [
                "▼",
                function () {
                  self._goAyah(1);
                },
              ],
              [
                "◀",
                function () {
                  self._turn(1);
                },
              ],
              [
                "▶",
                function () {
                  self._turn(-1);
                },
              ],
              [
                "☰",
                function () {
                  self._options();
                },
              ],
            ].forEach(function (x) {
              var b = h("div", { class: "qtbtn", text: x[0] });
              Focus.make(b, function () {
                x[1]();
                self._showBar();
              });
              hints.appendChild(b);
            });
            root.addEventListener("click", function (e) {
              if (!(e.target.closest && e.target.closest(".focusable")))
                showBar();
            });
            if (Platform.name === "pc") {
              // a mouse moving over the page shows the controls
              var lastMove = 0;
              root.addEventListener(
                "mousemove",
                function () {
                  var n = Date.now();
                  if (n - lastMove > 400) {
                    lastMove = n;
                    showBar();
                  }
                },
                { passive: true }
              );
            }
            /* swipes: right / left = next / previous surah (pages turn right-to-left, as in a printed mushaf),
             up / down = next / previous verse */
            var sx = 0,
              sy = 0,
              st0 = 0;
            root.addEventListener(
              "touchstart",
              function (e) {
                if (e.touches.length === 1) {
                  sx = e.touches[0].clientX;
                  sy = e.touches[0].clientY;
                  st0 = Date.now();
                }
              },
              { passive: true }
            );
            root.addEventListener(
              "touchend",
              function (e) {
                var t = e.changedTouches[0];
                if (!t || Date.now() - st0 > 800) return;
                if (e.target.closest && e.target.closest(".quran-bar")) return;
                var dx = t.clientX - sx,
                  dy = t.clientY - sy,
                  ax = Math.abs(dx),
                  ay = Math.abs(dy);
                if (Math.max(ax, ay) < 50) return;
                if (ax > ay * 1.3) self._turn(dx > 0 ? 1 : -1);
                else if (ay > ax * 1.3) self._goAyah(dy < 0 ? 1 : -1);
                else return;
                self._showBar();
              },
              { passive: true }
            );
          }
          root.appendChild(barEl);
          var hideT;
          function showBar(ms) {
            barEl.classList.remove("off");
            clearTimeout(hideT);
            hideT = setTimeout(function () {
              if (!Quran.paused()) barEl.classList.add("off");
            }, ms || 4000);
          }
          self._showBar = showBar;

          var curAyah = 0,
            curWord = null,
            curTajweedWord = null,
            curTajweedLine = null,
            timing = null,
            endTimer = null;
          function setWhere() {
            var v = pageOf[Math.max(1, curAyah)] || {};
            where.textContent =
              suraLabel(info) +
              " · " +
              T(
                "Verse {0} of {1}",
                num(Math.max(1, curAyah)),
                num(info.verses)
              );
            who.textContent =
              Quran.reciterName(rec) +
              (v.page
                ? " · " + T("Page {0} · Juz {1}", num(v.page), num(v.juz))
                : "");
            if (v.page) pageNo.firstChild.textContent = Quran.arNum(v.page);
            if (v.juz) topJuz.textContent = "الجزء " + JUZ[v.juz - 1];
          }
          /* like turning a page: when the verse reaches the lower part of the screen, the text moves up so it sits near the top */
          /* The text moves a screen at a time, always by whole lines, and the visible area ends on a whole line:
           no line is ever cut in half at the edge of the page. */
          function lineH() {
            return parseFloat(getComputedStyle(text).lineHeight) || 130;
          }
          /* Lines are found from where the words really sit: a line that mixes page fonts can be a little taller than
           the line height, and counting fixed-height lines drifted until lines were cut at the page edges. */
          var flat = null;
          function words() {
            if (!flat) flat = [].slice.call(text.querySelectorAll(".w, .end"));
            return flat;
          }
          function lineTopAt(i) {
            // the top of the highest word on word i's line
            var w = words(),
              t = w[i].offsetTop,
              half = lineH() / 2,
              m = t,
              k;
            for (k = i - 1; k >= 0 && Math.abs(w[k].offsetTop - t) < half; k--)
              m = Math.min(m, w[k].offsetTop);
            for (
              k = i + 1;
              k < w.length && Math.abs(w[k].offsetTop - t) < half;
              k++
            )
              m = Math.min(m, w[k].offsetTop);
            return m;
          }
          function firstBelow(y) {
            // the first word that doesn't end above y
            var w = words(),
              lo = 0,
              hi = w.length;
            while (lo < hi) {
              var mid = (lo + hi) >> 1;
              if (w[mid].offsetTop + w[mid].offsetHeight > y) hi = mid;
              else lo = mid + 1;
            }
            return lo;
          }
          function showFrom(st) {
            scroller.style.height = "";
            var room = scroller.clientHeight;
            curSt = st;
            showWindow(st);
            track.style.transform =
              hlBack.style.transform =
              hlFront.style.transform =
                st ? "translateY(" + -st + "px)" : "";
            if (scroller.classList.contains("fits")) return;
            // the page ends just above the first line that doesn't fit completely
            var j = firstBelow(st + room);
            if (j < words().length)
              scroller.style.height =
                Math.max(lineH(), lineTopAt(j) - st - 2) + "px";
          }
          function keepVisible(el, force) {
            var w = el.classList.contains("ayah")
              ? el.querySelector(".w, .end")
              : el;
            if (!w) return;
            var top = w.offsetTop,
              bot = top + w.offsetHeight,
              st = curSt,
              hgt = scroller.clientHeight;
            if (!force && top >= st && bot <= st + hgt) return; // already in view
            var lt = lineTopAt(Math.max(0, words().indexOf(w)));
            showFrom(lt - text.offsetTop < lineH() / 2 ? 0 : lt - 6); // the first line: from the very top (title, basmala)
          }
          function markAyah(n, noSave) {
            if (n === curAyah) return;

            curAyah = n;
            if (n > 0) updateTafsir(n);

            if (pageOf[n] && self._needPage) self._needPage(pageOf[n].page);

            if (tajweedPage && tajweedPage.pageEl) {
              var verseKey = ch + ":" + n;

              function showTajweedVerse() {
                setTajweedHighlight(tajweedPage.pageEl, verseKey, null);

                var verseParts = tajweedPage.pageEl._verseEls[verseKey] || [];
                var firstPart = verseParts[0];
                var opening =
                  n === 1 && tajweedPage.pageEl._bismillahEls
                    ? tajweedPage.pageEl._bismillahEls[ch] || firstPart
                    : firstPart;
                var pageChanged = tajweedScrollPage !== tajweedPage.page;

                if (pageChanged) {
                  tajweedScrollPage = tajweedPage.page;
                  var firstPageVerse =
                    tajweedPage.pageEl.querySelector(".qcf-tajweed-ayah");
                  if (
                    firstPageVerse &&
                    firstPageVerse.getAttribute("data-verse-key") === verseKey
                  ) {
                    // Keep the first printed row visible when entering a page
                    // at its first ayah; otherwise the selected row is targeted below.
                    scroller.scrollTop = 0;
                  } else if (opening && opening.scrollIntoView) {
                    opening.scrollIntoView({
                      behavior: tajweedInitialView ? "auto" : "smooth",
                      block: "center",
                      inline: "nearest",
                    });
                  }
                } else if (opening && opening.scrollIntoView) {
                  opening.scrollIntoView({
                    behavior: tajweedInitialView ? "auto" : "smooth",
                    block: "center",
                    inline: "nearest",
                  });
                }
                tajweedInitialView = false;

                setWhere();
                if (n > 0 && !noSave) {
                  Quran.setPref("last", { ch: ch, ayah: n });
                }
              }

              if (tajweedPage.pageEl._verseEls[verseKey]) {
                showTajweedVerse();
              } else if (n > 0) {
                var requestId = (self._tajweedPageRequest || 0) + 1;
                self._tajweedPageRequest = requestId;

                Quran.tajweedPageForVerse(ch, n)
                  .then(function (pageData) {
                    return prepareTajweedPage(pageData.page);
                  })
                  .then(function (pageInfo) {
                    // Ignore an older request if playback has already moved on.
                    if (
                      requestId !== self._tajweedPageRequest ||
                      !tajweedViewport ||
                      !tajweedPage.pageEl
                    ) {
                      return;
                    }
                    pageInfo.pageEl.classList.add("qcf-live-page");
                    tajweedViewport.replaceChild(
                      pageInfo.pageEl,
                      tajweedPage.pageEl
                    );
                    tajweedPage = pageInfo;
                    fitPage(pageInfo.pageEl);
                    preloadNextTajweedPage();
                    curTajweedWord = null;
                    showTajweedVerse();
                  })
                  .catch(function (error) {
                    console.error("Could not change Tajweed page:", error);
                    App.toast("Could not load the next Tajweed page");
                  });
              }

              return;
            }

            if (ayahEls[n]) {
              keepVisible(ayahEls[n]);
              drawAyahHL(ayahEls[n]);
            } else if (n === 0) {
              showFrom(0);
              drawAyahHL(basmala);
            } else {
              drawAyahHL(null);
            }

            setWhere();
            if (n > 0 && !noSave) Quran.setPref("last", { ch: ch, ayah: n });
          }
          function markWord(p) {
            var we = (wordEls[curAyah] || {})[p] || null;

            if (tajweedPage && tajweedPage.pageEl) {
              var verseKey = ch + ":" + curAyah;
              var tajweedWord =
                tajweedPage.pageEl._wordEls[verseKey] &&
                tajweedPage.pageEl._wordEls[verseKey][p];

              if (tajweedWord === curTajweedWord) return;
              curTajweedWord = tajweedWord || null;

              setTajweedHighlight(
                tajweedPage.pageEl,
                verseKey,
                tajweedWord ? p : null
              );

              // A null word is valid when playback has no active word.
              if (tajweedWord) {
                var lineEl = tajweedWord.parentElement;

                while (
                  lineEl &&
                  !lineEl.classList.contains("qcf-tajweed-line")
                ) {
                  lineEl = lineEl.parentElement;
                }

                var lineNumber = lineEl && lineEl.getAttribute("data-line");

                if (lineEl && lineNumber !== curTajweedLine) {
                  curTajweedLine = lineNumber;

                  var lineRect = lineEl.getBoundingClientRect();
                  var areaRect = scroller.getBoundingClientRect();
                  var targetTop =
                    scroller.scrollTop +
                    lineRect.top -
                    areaRect.top -
                    scroller.clientHeight * 0.35;

                  scroller.scrollTo({
                    top: Math.max(0, targetTop),
                    behavior: "smooth",
                  });
                }
              }

              return;
            }

            if (we === curWord) return;
            curWord = we;

            if (we) keepVisible(we);
            drawWordHL(we);
          }
          function verseAt(ms) {
            var vs = timing.verses;
            for (var i = 0; i < vs.length; i++)
              if (ms < vs[i].to)
                return ms >= vs[i].from ? vs[i] : i === 0 ? null : vs[i - 1];
            return vs[vs.length - 1];
          }
          var savedAyah = null;
          var hold = null; // { from, until }: a verse just chosen with next / previous
          function onTime(ms) {
            if (!timing) return;
            if (hold) {
              // The audio clock is shifted back by syncMs. Keep the chosen
              // verse until that adjusted clock reaches its actual start.
              if ((ms < hold.from || ms >= hold.to) && Date.now() < hold.until)
                return;
              hold = null;
            }
            var v = verseAt(ms);
            if (!v) {
              markAyah(0);
              markWord(null);
            } else {
              if (prefs.repeat && curAyah > 0 && v.n !== curAyah) {
                goAyah(curAyah);
                return;
              } // repeat one verse
              markAyah(v.n);
              // remember the verse being recited (also the one the surah was opened at), so a redraw (new reciter,
              // text size) or "Continue" goes back exactly here
              if (v.n !== savedAyah) {
                savedAyah = v.n;
                Quran.setPref("last", { ch: ch, ayah: v.n });
              }
              var w = null;
              for (var i = 0; i < v.words.length; i++)
                if (ms >= v.words[i].from && ms < v.words[i].to) {
                  w = v.words[i];
                  break;
                }
              markWord(w ? w.p : null);
            }
            var d = Quran.duration();
            prog.firstChild.style.transform =
              "scaleX(" + (d ? Math.min(1, ms / d) : 0) + ")";
            var label = fmtTime(ms) + (d ? " / " + fmtTime(d) : "");
            if (label !== tm.textContent) tm.textContent = label;
          }
          function goAyah(n) {
            if (!timing) return;
            var v = timing.verses.filter(function (x) {
              return x.n === n;
            })[0];
            if (!v) return;
            hold = null;
            onTime(v.from + 1); // highlight and turn the page now
            hold = {
              from: v.from,
              to: v.to || Infinity,
              until: Date.now() + 5000,
            };
            Quran.seek(v.from);
            if (Quran.paused()) Quran.toggle();
          }
          function nextSura(dir) {
            var n = ch + dir;
            if (n >= 1 && n <= 114)
              App.go("quranRead", { ch: n }, { replace: true });
          }
          self._goAyah = function (d) {
            goAyah(
              Math.max(
                1,
                Math.min(info.verses, (curAyah > 0 ? curAyah : 0) + d)
              )
            );
          };
          self._turn = nextSura;
          self._toggle = function () {
            Quran.toggle();
          };
          self._options = function () {
            options(info, self);
          };
          self._cleanup = function () {
            clearTimeout(endTimer);
            clearTimeout(hideT);
          };

          // Show the selected starting ayah immediately. The page may begin
          // with the previous surah's last verses when both share one Mushaf page,
          // so wait until the reader is visible before scrolling to this surah.
          setWhere();
          requestAnimationFrame(function () {
            root.classList.remove("preparing");
            requestAnimationFrame(function () {
              if (!root.isConnected) return;
              markAyah(params.ayah || 1, true);
            });
          });
          /* the other pages' fonts, all added in one go once downloaded (one re-layout instead of one per page);
           sooner if the recitation reaches a page that is still waiting */
          function addReadyFonts() {
            var pages = Object.keys(pending),
              jobs = pages.map(function (p) {
                return Quran.fontFace(+p).then(
                  function (f) {
                    return [+p, f];
                  },
                  function () {
                    return null;
                  }
                );
              });
            return Promise.all(jobs).then(function (got) {
              if (!root.isConnected) return;
              var any = false;
              got.forEach(function (x) {
                if (!x || !pending[x[0]]) return;
                Quran.addFont(x[0], x[1]);
                any = true;
                pending[x[0]].forEach(function (it) {
                  it.el.style.fontFamily = "qpc" + fontVer + "p" + x[0];
                  if (it.w.end) {
                    it.el.className = "end g";
                    it.el.textContent = it.w.g;
                  } else it.el.textContent = it.w.g;
                });
                delete pending[x[0]];
              });
              if (!any) return;
              centerIfShort();
              chunkPos = null;
              if (curAyah > 0 && ayahEls[curAyah])
                keepVisible(ayahEls[curAyah], true);
              else showFrom(curSt);
              redrawHL();
            });
          }
          var fontsDone = !fontVer || !fonts.ready;
          if (!fontsDone)
            fonts.ready.then(function () {
              fontsDone = true;
              addReadyFonts();
            });
          self._needPage = function (page) {
            if (!fontsDone && pending[page])
              Quran.fontFace(page).then(addReadyFonts, function () {});
          };
          showBar(6000);
          Quran.recitation(rec.id, ch)
            .then(function (t) {
              if (self._run !== run) return;   // the screen was left while the recitation was being fetched
              timing = t;
              var sv =
                params.ayah &&
                t.verses.filter(function (x) {
                  return x.n === params.ayah;
                })[0];
              if (sv) {
                hold = {
                  from: sv.from,
                  to: sv.to || Infinity,
                  until: Date.now() + 5000,
                };
              }
              Quran.play(t.url, sv ? sv.from : 0, {
                time: onTime,
                state: function (s) {
                  btn.innerHTML = s === "paused" ? PLAY : PAUSE;
                  root.classList.toggle("loading", s === "loading");
                  if (s === "paused") {
                    barEl.classList.remove("off");
                    clearTimeout(hideT);
                  }
                },
                ended: function () {
                  markWord(null);
                  if (prefs.autoNext && ch < 114)
                    endTimer = setTimeout(function () {
                      nextSura(1);
                    }, 1500);
                  else btn.innerHTML = PLAY;
                },
                error: function () {
                  App.toast("Could not play this recitation");
                  btn.innerHTML = PLAY;
                },
              });
            })
            .catch(function (e) {
              App.toast(e.message);
            });
        })
        .catch(function (e) {
          scroller.innerHTML = "";
          scroller.appendChild(
            h("div", { class: "quran-error" }, [h("p", { text: e.message })])
          );
          root.classList.remove("preparing"); // show the message (the page is hidden until it is ready)
        });
    },
    onKey: function (e) {
      var c = e.keyCode;
      if (!this._toggle) return false;
      if (App.isBack(e)) return false;
      this._showBar();
      if (c === K.ENTER || c === K.PLAYPAUSE || c === K.PLAY || c === K.PAUSE) {
        this._toggle();
        return true;
      }
      // CH ▲▼ (Page Up / Down): the pages of a long tafsir beside the text
      if (c === K.CHUP || c === K.CHDN) {
        if (this._tafsirPage) this._tafsirPage(c === K.CHDN ? 1 : -1);
        return true;
      }
      if (c === K.UP || c === K.DOWN) {
        this._goAyah(c === K.DOWN ? 1 : -1);
        return true;
      }
      // Arabic reads right to left: ◀ goes on to the next surah, ▶ back
      if (c === K.LEFT || c === K.RIGHT || c === K.FF || c === K.RW) {
        this._turn(c === K.LEFT || c === K.FF ? 1 : -1);
        return true;
      }
      // options: Info / Menu, a colour button, or holding OK (every remote has one of them)
      if (c === K.INFO || c === K.YELLOW || c === K.BLUE || c === K.RED || c === K.GREEN) {
        this._options();
        return true;
      }
      return true;
    },
  };

  /* how far the highlight waits behind the audio (the TV's sound delay); the reader picks what matches his TV */
  var SYNC_STEPS = [0, 150, 300, 450, 600, 800];
  function syncLabel(ms) {
    return ms <= 0 ? T("No delay") : ms < 300 ? T("Slightly later") : ms === 300 ? T("Normal (TV)") : ms <= 450 ? T("Later") : T("Much later");
  }
  /* a long text in a window a remote can read: it is cut into blocks, ▲ ▼ step through them (the window follows),
     a finger or a wheel scrolls it. Recitation pauses while it is open. */
  function readingWindow(title, sub, load) {
    var wasPlaying = !Quran.paused();
    if (wasPlaying) Quran.toggle();
    App.modal(function (box, m) {
      box.classList.add("q-read");
      box.appendChild(h("h2", { text: title, dir: "auto" }));
      if (sub) box.appendChild(h("div", { class: "q-read-sub", text: sub, dir: "auto" }));
      var body = h("div", { class: "q-read-body", "data-zone": "qread" });
      body.appendChild(h("div", { class: "q-read-wait", text: T("Loading…") }));
      box.appendChild(body);
      var row = h("div", { class: "btn-row" });
      var close = Focus.make(h("div", { class: "btn primary", text: T("Close"), "data-autofocus": "1" }), function () { m.close(); });
      row.appendChild(close);
      box.appendChild(row);
      load().then(function (parts) {
        if (!body.isConnected) return;
        body.innerHTML = "";
        (parts && parts.length ? parts : [{ text: T("Nothing to show for this verse.") }]).forEach(function (p) {
          var el = h("div", { class: "q-read-par" + (p.cls ? " " + p.cls : ""), dir: "auto" }, p.node ? [p.node] : null);
          if (!p.node) el.textContent = p.text;
          body.appendChild(Focus.make(el, function () {}));
        });
        var first = body.querySelector(".focusable");
        if (first && Focus.current === close) Focus.set(first);
      }, function () {
        if (body.isConnected) { body.innerHTML = ""; body.appendChild(h("div", { class: "q-read-wait", text: T("Could not load it. Check the internet connection.") })); }
      });
    }, { onClose: function () { if (wasPlaying && Quran.paused()) Quran.toggle(); } });
  }
  // long paragraphs in blocks of a few lines, so each press of ▼ moves a comfortable step
  function blocks(text) {
    var out = [];
    String(text || "").split(/\n+/).forEach(function (par) {
      par = par.trim();
      while (par.length > 420) {
        var cutAt = par.lastIndexOf(" ", 380); if (cutAt < 200) cutAt = 380;
        out.push({ text: par.slice(0, cutAt) });
        par = par.slice(cutAt).trim();
      }
      if (par) out.push({ text: par });
    });
    return out;
  }
  function showTafsir(info) {
    var p = Quran.prefs(), l = p.last, n = l && l.ch === info.id && l.ayah > 0 ? l.ayah : 1;
    var id = Quran.tafsirChoice(p).id, key = info.id + ":" + n;
    readingWindow(T("Tafsir"), "سورة " + info.ar + " · " + T("Verse {0}", n), function () {
      return Quran.tafsirText(id, key).then(function (item) { return item ? blocks(Quran.tafsirToPlainText(item.text)) : []; });
    });
  }
  function showGuide(pageColours) {
    var list = pageColours ? TAJWEED_PAGE_GUIDE : TAJWEED_FLOW_GUIDE;
    var ar = I18N.rtl || Quran.tafsirChoice().lang === "arabic";
    readingWindow(ar ? "دليل ألوان التجويد" : T("Tajweed colour guide"), "", function () {
      return Promise.resolve(list.map(function (g) {
        return { cls: "q-guide", node: h("span", {}, [h("i", { style: { backgroundColor: g[0] } }), h("span", { text: ar ? g[1] : g[2] })]) };
      }));
    });
  }
  function options(info, view) {
    var p = Quran.prefs();
    var pages = !!p.tajweed && Quran.colourPages();
    // redraw at the verse being recited, not from the start
    function redraw() {
      var l = Quran.prefs().last;
      view.params.ayah = l && l.ch === info.id ? l.ayah : null;
      App.refresh();
    }
    var onOff = function (v) { return v ? "On" : "Off"; };
    var menuItems = [
      { label: "Reciter", value: Quran.reciterName(Quran.reciter()), a: "rec" },
      { label: "Text size", value: String(p.qsize), a: "size" },
      { head: "Tajweed" },
      { label: "Tajweed colours", value: onOff(p.tajweed), a: "tajweed" }
    ];
    if (p.tajweed) menuItems.push({ label: "Tajweed colour guide", a: "guide" });
    if (p.tajweed) menuItems.push({ label: "Colour guide on the page", value: onOff(p.legend !== false), a: "legend" });
    menuItems.push({ head: "Tafsir" }, { label: "Tafsir of this verse", a: "tafsirNow" });
    menuItems.push({ label: "Tafsir beside the page", value: onOff(p.tafsir), a: "tafsirSide" });
    var tc = Quran.tafsirChoice(p);
    menuItems.push({ label: "Tafsir language", value: tc.label, a: "tafsirLanguage" },
      { label: "Tafsir edition", value: tc.name, a: "tafsirEdition" },
      { head: "Recitation" },
      { label: "Repeat the current verse", value: onOff(p.repeat), a: "repeat" },
      { label: "Highlight timing", value: syncLabel(p.syncMs), a: "sync" },
      { label: "Continue to the next surah", value: onOff(p.autoNext), a: "next" },
      { head: "Surahs" },
      { label: "About this surah", a: "about" }, { label: "Next surah", a: "fwd" }, { label: "Previous surah", a: "bwd" }, { label: "All surahs", a: "list" });

    App.menu("سورة " + info.ar, menuItems).then(function (it) {
      if (!it) return;
      if (it.a === "tafsirNow") { showTafsir(info); return; }
      if (it.a === "guide") { showGuide(pages); return; }
      if (it.a === "legend") { Quran.setPref("legend", p.legend === false); redraw(); return; }
      if (it.a === "tafsirSide") { Quran.setPref("tafsir", !p.tafsir); redraw(); return; }
      if (it.a === "fwd" || it.a === "bwd") { if (view._turn) view._turn(it.a === "fwd" ? 1 : -1); return; }
      if (it.a === "tafsirLanguage") {
        Quran.loadTafsirCatalogs().then(function (catalogs) {
          var langs = Object.keys(Quran.TAFSIR_LANGS).filter(function (l) { return catalogs[l] && catalogs[l].length; });
          return App.menu("Tafsir language", langs.map(function (l) {
            return { label: Quran.TAFSIR_LANGS[l].name, value: String(catalogs[l].length), language: l, first: catalogs[l][0], checked: l === tc.lang };
          }));
        }).then(function (choice) {
          if (!choice) return;
          Quran.setPref("tafsirLanguage", choice.language);
          // a language opened for the first time starts with its first edition
          if (!Quran.tafsirChoice().id && choice.first) Quran.setTafsir(choice.language, Number(choice.first.id), Quran.tafsirLabel(choice.first, choice.language));
          if (view._tafsirAgain) view._tafsirAgain();
        }, function () { App.toast("Could not load the list of tafsirs"); });
        return;
      }
      if (it.a === "tafsirEdition") {
        Quran.loadTafsirCatalogs().then(function (catalogs) {
          return App.menu("Tafsir edition", (catalogs[tc.lang] || []).map(function (item) {
            return { label: Quran.tafsirLabel(item, tc.lang), name: Quran.tafsirLabel(item, tc.lang), id: Number(item.id), checked: Number(item.id) === Number(tc.id) };
          }));
        }).then(function (item) {
          if (!item) return;
          Quran.setTafsir(tc.lang, item.id, item.name);
          if (view._tafsirAgain) view._tafsirAgain();
        }, function () { App.toast("Could not load the list of tafsirs"); });
        return;
      }
      if (it.a === "about") {
        readingWindow(T("About this surah"), "سورة " + info.ar, function () {
          return Quran.chapterInfo(info.id).then(function (ci) {
            if (!ci || !ci.text) return [];
            var parts = blocks(Quran.tafsirToPlainText(ci.text));
            if (ci.source) parts.push({ text: ci.source, cls: "q-source" });
            return parts;
          });
        });
        return;
      }
      if (it.a === "rec") pickReciter().then(function (r) { if (r) redraw(); });
      if (it.a === "tajweed") { Quran.setPref("tajweed", !p.tajweed); redraw(); }
      if (it.a === "size")
        App.menu("Text size", [[52, "Small"], [64, "Large"], [76, "Larger"], [88, "Largest"]].map(function (z) {
          return { label: z[1], value: String(z[0]), s: z[0], checked: z[0] === p.qsize };
        })).then(function (x) { if (x) { Quran.setPref("qsize", x.s); redraw(); } });
      if (it.a === "repeat") {
        Quran.setPref("repeat", !p.repeat);
        App.toast(!p.repeat ? "Repeating this verse" : "Repeat off");
        if (view._prefs) view._prefs.repeat = !p.repeat;
      }
      if (it.a === "next") { Quran.setPref("autoNext", !p.autoNext); if (view._prefs) view._prefs.autoNext = !p.autoNext; App.toast(!p.autoNext ? "Continues to the next surah" : "Stops at the end of the surah"); }
      if (it.a === "sync")
        App.menu("Highlight timing", SYNC_STEPS.map(function (ms) {
          return { label: syncLabel(ms), value: ms ? T("{0} s after the voice", (ms / 1000).toFixed(2).replace(/0$/, "")) : T("With the audio clock"), ms: ms, checked: ms === p.syncMs };
        })).then(function (x) { if (x) { Quran.setPref("syncMs", x.ms); if (view._prefs) view._prefs.syncMs = x.ms; } });
      if (it.a === "list") App.go("quran", {}, { reset: true });
    });
  }
})();
