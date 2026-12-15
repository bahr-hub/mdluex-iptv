/* Quran: surah list and a full-screen mushaf (two facing pages of the Madani mushaf, 15 lines each, laid out
   exactly as printed) that plays a recitation and highlights the verse and the word being recited, in real time.
   Text, page layout, recitations and word timings come from the free Quran.com API. */
var Quran = (function () {
  var API = "https://api.quran.com/api/v4";
  var QF_PROXY = "https://mdluex-iptvs.vercel.app/api/quran";
  var qfReciters = null;
  var qfRecitersLoading = null;

  var tafsirCatalogCache = null;

  function loadTafsirCatalogs() {
    if (tafsirCatalogCache) return tafsirCatalogCache;

    tafsirCatalogCache = Promise.all([
      getJSON(QF_PROXY + "/tafsirs?language=ar"),
      getJSON(QF_PROXY + "/tafsirs?language=en"),
    ])
      .then(function (results) {
        var arabicRecords = (results[0].tafsirs || []).filter(function (item) {
          return String(item.language_name || "").toLowerCase() === "arabic";
        });

        var englishRecords = (results[1].tafsirs || []).filter(function (item) {
          return String(item.language_name || "").toLowerCase() === "english";
        });

        return {
          arabic: arabicRecords,
          english: englishRecords,
        };
      })
      .catch(function (error) {
        // Let a later attempt retry if the request failed.
        tafsirCatalogCache = null;
        throw error;
      });

    return tafsirCatalogCache;
  }
  function tafsirLabel(item, displayLanguage) {
    var translated = item.translated_name;

    if (
      translated &&
      String(translated.language_name || "").toLowerCase() ===
        displayLanguage &&
      translated.name
    ) {
      return translated.name;
    }

    return item.name || item.slug || String(item.id);
  }
  var tafsirTextCache = {};

  function tafsirText(tafsirId, verseKey) {
    var cacheKey = tafsirId + ":" + verseKey;

    if (tafsirTextCache[cacheKey]) {
      return tafsirTextCache[cacheKey];
    }

    var url =
      QF_PROXY +
      "/tafsir?tafsirId=" +
      encodeURIComponent(tafsirId) +
      "&verseKey=" +
      encodeURIComponent(verseKey);

    tafsirTextCache[cacheKey] = getJSON(url)
      .then(function (data) {
        return data && Array.isArray(data.tafsirs) && data.tafsirs.length
          ? data.tafsirs[0]
          : null;
      })
      .catch(function (error) {
        delete tafsirTextCache[cacheKey];
        throw error;
      });

    return tafsirTextCache[cacheKey];
  }

  var tafsirPageCache = {};

  function tafsirPage(tafsirId, pageNumber) {
    var cacheKey = tafsirId + ":" + pageNumber;

    if (tafsirPageCache[cacheKey]) {
      return tafsirPageCache[cacheKey];
    }

    var url =
      QF_PROXY +
      "/tafsir?tafsirId=" +
      encodeURIComponent(tafsirId) +
      "&pageNumber=" +
      encodeURIComponent(pageNumber);

    tafsirPageCache[cacheKey] = getJSON(url)
      .then(function (data) {
        var byVerse = {};

        (data.tafsirs || []).forEach(function (item) {
          if (item && item.verse_key) {
            byVerse[item.verse_key] = item;
          }
        });

        return byVerse;
      })
      .catch(function (error) {
        delete tafsirPageCache[cacheKey];
        throw error;
      });

    return tafsirPageCache[cacheKey];
  }

  function tafsirToPlainText(html) {
    var source = String(html || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n\n");

    if (typeof DOMParser !== "undefined") {
      var doc = new DOMParser().parseFromString(source, "text/html");
      doc.querySelectorAll("script, style").forEach(function (node) {
        node.remove();
      });
      return (doc.body.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
    }

    return source.replace(/<[^>]*>/g, "").trim();
  }

  function loadQfReciters() {
    if (qfReciters) return Promise.resolve(qfReciters);
    if (qfRecitersLoading) return qfRecitersLoading;

    qfRecitersLoading = getJSON(QF_PROXY + "/reciters")
      .then(function (data) {
        var list = data && Array.isArray(data.reciters) ? data.reciters : [];

        qfReciters = list
          .filter(function (r) {
            return r && Number.isFinite(Number(r.id));
          })
          .map(function (r) {
            var translated = r.translated_name || {};
            var arabicName =
              translated.language_name === "arabic" && translated.name
                ? translated.name
                : r.name;

            return {
              id: Number(r.id),
              ar: arabicName || r.name,
              en: r.name || arabicName,
              style: r.style && r.style.name ? r.style.name : "",
            };
          });

        if (!qfReciters.length) {
          throw new Error("Quran Foundation returned no reciters");
        }

        return qfReciters;
      })
      .catch(function (error) {
        qfRecitersLoading = null;
        throw error;
      });

    return qfRecitersLoading;
  }
  /* reciters with word-by-word timings on Quran.com (each word lights up). k: the name and style used to spot the
     same recording on mp3quran.net (m = murattal, j = mujawwad, t = teacher; others have no twin there) */
  function allReciters() {
    return loadQfReciters();
  }
  var RECITERS = [
    {
      id: 6,
      ar: "محمود خليل الحصري",
      en: "Mahmoud Khalil Al-Husary",
      k: "محمود خليل الحصري|m",
    },
    {
      id: 2,
      ar: "عبد الباسط عبد الصمد (مرتل)",
      en: "Abdul Basit (Murattal)",
      k: "عبد الباسط عبد الصمد|m",
    },
    {
      id: 1,
      ar: "عبد الباسط عبد الصمد (مجود)",
      en: "Abdul Basit (Mujawwad)",
      k: "عبد الباسط عبد الصمد|j",
    },
    {
      id: 12,
      ar: "محمود خليل الحصري (المعلم)",
      en: "Al-Husary (Teacher)",
      k: "محمود خليل الحصري|t",
    },
    {
      id: 9,
      ar: "محمد صديق المنشاوي",
      en: "Muhammad Siddiq Al-Minshawi",
      k: "محمد صديق المنشاوي|m",
    },
    {
      id: 3,
      ar: "عبد الرحمن السديس",
      en: "Abdur-Rahman As-Sudais",
      k: "عبد الرحمن السديس|m",
    },
    { id: 10, ar: "سعود الشريم", en: "Saud Ash-Shuraym", k: "سعود الشريم|m" },
    {
      id: 4,
      ar: "أبو بكر الشاطري",
      en: "Abu Bakr Al-Shatri",
      k: "أبو بكر الشاطري|m",
    },
    { id: 5, ar: "هاني الرفاعي", en: "Hani Ar-Rifai", k: "هاني الرفاعي|m" },
    { id: 97, ar: "ياسر الدوسري", en: "Yasser Al-Dosari", k: "ياسر الدوسري|m" },
    {
      id: 161,
      ar: "خليفة الطنيجي",
      en: "Khalifa Al-Tunaiji",
      k: "خليفة الطنيجي|m",
    },
    {
      id: 173,
      ar: "مشاري راشد العفاسي (تسجيل آخر)",
      en: "Mishari Alafasy (another recording)",
    },
    {
      id: 168,
      ar: "محمد صديق المنشاوي (مع الأطفال)",
      en: "Al-Minshawi (with children)",
    },
  ];
  /* Every other Hafs reciter on mp3quran.net (other readings are left out: the page shows the Hafs text). Whole-surah
     recordings; most come with the time of every verse, so the verse lights up (ids "m" + their timing id), the
     rest play without highlighting (ids "u" + recording id). A recording that is also one of Quran.com's reciters
     above is not listed again: that reciter is used instead, with its word highlighting. Kept for a week. */
  var MP3Q = "https://mp3quran.net/api/v3",
    MORE_KEY = "mdx-qreciters-v3",
    MORE_TTL = 7 * 864e5;
  var more = null,
    moreAt = 0,
    moreLoading = null;
  function readMore() {
    if (!more)
      try {
        var c = JSON.parse(localStorage.getItem(MORE_KEY) || "null");
        if (c && c.list) {
          more = c;
          moreAt = c.t;
        }
      } catch (e) {}
    return more ? more.list : [];
  }
  function srv(u) {
    return String(u || "")
      .toLowerCase()
      .replace(/^https?:\/\/(www\.)?/, "")
      .replace(/\/+$/, "");
  }
  /* a reciter's name in comparable form: no vowel signs, one spelling of alef / ya / ta marbuta, no titles */
  function nameKey(s) {
    s = String(s || "")
      .replace(/[ً-ٰٟـ]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/(^|\s)(الشيخ|شيخ|القارئ)(?=\s)/g, " ")
      .replace(/عبد\s+/g, "عبد")
      .replace(/ابو\s+/g, "ابو");
    return s.split(/\s+/).filter(Boolean);
  }
  function sameName(a, b) {
    a = nameKey(a);
    b = nameKey(b);
    return !!(
      a.length &&
      b.length &&
      (a.join("") === b.join("") ||
        (a[0] === b[0] && a[a.length - 1] === b[b.length - 1]))
    );
  }
  function styleOf(moshafName) {
    var s = String(moshafName || "");
    return /مجود/.test(s)
      ? "j"
      : /معلم/.test(s)
        ? "t"
        : /- *مرتل *$/.test(s)
          ? "m"
          : ""; // other recordings (a year, a place…) stay apart
  }
  function loadMore() {
    readMore();
    if (more && Date.now() - moreAt < MORE_TTL)
      return Promise.resolve(more.list);
    if (moreLoading) return moreLoading;
    moreLoading = Promise.all([
      getJSON(MP3Q + "/ayat_timing/reads"),
      getJSON(MP3Q + "/reciters?language=eng"),
      getJSON(MP3Q + "/reciters?language=ar"),
    ])
      .then(function (r) {
        var timed = {},
          enBy = {};
        (Array.isArray(r[0]) ? r[0] : []).forEach(function (x) {
          if (x && x.folder_url) timed[srv(x.folder_url)] = x.id;
        });
        ((r[1] && r[1].reciters) || []).forEach(function (rc) {
          (rc.moshaf || []).forEach(function (m) {
            enBy[srv(m.server)] = {
              name: String(rc.name || "").trim(),
              style: (String(m.name || "").split(" - ")[1] || "").trim(),
            };
          });
        });
        function label(name, style) {
          return style && !/murattal|مرتل/i.test(style)
            ? name + " (" + style + ")"
            : name;
        }
        var list = [],
          dup = {},
          seen = {};
        ((r[2] && r[2].reciters) || []).forEach(function (rc) {
          (rc.moshaf || []).forEach(function (m) {
            if (!/حفص/.test(m.name || "") || !m.server) return;
            var s = srv(m.server),
              read = timed[s],
              arName = String(rc.name || "").trim(),
              en = enBy[s] || {};
            var id = read != null ? "m" + read : "u" + m.id,
              st = styleOf(m.name);
            // the same recording as a Quran.com reciter: use that one (it lights up every word)
            var twin =
              st &&
              RECITERS.filter(function (w) {
                return (
                  w.k &&
                  w.k.split("|")[1] === st &&
                  sameName(w.k.split("|")[0], arName)
                );
              })[0];
            if (twin) {
              dup[id] = twin.id;
              return;
            }
            var e = {
              id: id,
              ar: label(
                arName,
                (String(m.name || "").split(" - ")[1] || "").trim(),
              ),
              en: label(en.name || arName, en.style),
              server: m.server.replace(/\/?$/, "/"),
              read: read != null ? read : null,
              surahs:
                String(m.surah_list || "").split(",").length < 114
                  ? String(m.surah_list || "")
                  : null,
            };
            e.same =
              nameKey(arName).join("") +
              "|" +
              String(m.name || "")
                .split(" - ")
                .slice(1)
                .join(" - ")
                .replace(/\s+/g, ""); // reciter + recording style
            var key = e.same + "|" + (read != null ? 1 : 0);
            if (seen[key]) return; // listed twice by the site
            seen[key] = 1;
            list.push(e);
          });
        });
        // a reciter with timings makes the same name without timings redundant
        var withTimes = {};
        list.forEach(function (e) {
          if (e.read != null) withTimes[e.same] = e.id;
        });
        list = list.filter(function (e) {
          var t = e.read == null && withTimes[e.same];
          if (t) dup[e.id] = t;
          return !t;
        });
        if (!list.length) throw new Error("empty");
        list.forEach(function (e) {
          delete e.same;
        });
        more = { t: Date.now(), list: list, dup: dup };
        moreAt = more.t;
        try {
          localStorage.setItem(MORE_KEY, JSON.stringify(more));
        } catch (e) {}
        return more.list;
      })
      .catch(function () {
        return readMore();
      })
      .then(function (l) {
        moreLoading = null;
        return l;
      });
    return moreLoading;
  }
  /* every reciter in three groups: each word lights up (Quran.com), each verse lights up, no highlighting;
     inside a group in alphabetical order of the screen's language */

  var BASMALA = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
  var BASMALA_HAFS = "بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ"; // the same in the QPC Hafs spelling (for the "Mushaf Hafs" font)
  var AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
  function arNum(n) {
    return String(n).replace(/\d/g, function (d) {
      return AR_DIGITS[+d];
    });
  }

  function getJSON(url, ms) {
    var ctl =
      typeof AbortController !== "undefined" ? new AbortController() : null;
    var t = setTimeout(function () {
      if (ctl) ctl.abort();
    }, ms || 15000);
    return fetch(url, { signal: ctl ? ctl.signal : undefined })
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
            T("Could not load the Quran. Check the internet connection."),
          );
        },
      );
  }

  var tajweedTextCache = {};

  var tajweedPageCache = {};

  function tajweedPageData(page) {
    page = Number(page);

    if (!Number.isInteger(page) || page < 1 || page > 604) {
      return Promise.reject(new Error("Invalid Tajweed Mushaf page: " + page));
    }

    if (tajweedPageCache[page]) {
      return tajweedPageCache[page];
    }

    var url = QF_PROXY + "/tajweed-page?page=" + encodeURIComponent(page);

    tajweedPageCache[page] = getJSON(url).catch(function (error) {
      delete tajweedPageCache[page];
      throw error;
    });

    return tajweedPageCache[page];
  }
  function loadTajweedPage(page) {
    return Promise.all([tajweedPageData(page), tajweedFontFace(page)]).then(
      function (results) {
        var font = results[1];
        document.fonts.add(font);

        return {
          page: Number(page),
          data: results[0],
          fontFamily: font.family,
        };
      },
    );
  }
  var tajweedLookupCache = {};

  function tajweedLookup(chapter) {
    chapter = Number(chapter);

    if (!Number.isInteger(chapter) || chapter < 1 || chapter > 114) {
      return Promise.reject(new Error("Invalid chapter number: " + chapter));
    }

    if (tajweedLookupCache[chapter]) {
      return tajweedLookupCache[chapter];
    }

    var url =
      QF_PROXY + "/tajweed-lookup?chapter=" + encodeURIComponent(chapter);

    tajweedLookupCache[chapter] = getJSON(url).catch(function (error) {
      delete tajweedLookupCache[chapter];
      throw error;
    });

    return tajweedLookupCache[chapter];
  }
  function tajweedPageForVerse(chapter, verseNumber) {
    chapter = Number(chapter);
    verseNumber = Number(verseNumber);

    return tajweedLookup(chapter).then(function (lookup) {
      var pages = lookup.pages || {};
      var pageNumber = Object.keys(pages).filter(function (page) {
        var range = pages[page];
        var from = String(range.from).split(":");
        var to = String(range.to).split(":");

        return Number(from[1]) <= verseNumber && Number(to[1]) >= verseNumber;
      })[0];
      if (!pageNumber) {
        throw new Error(
          "Could not find a Tajweed page for " + chapter + ":" + verseNumber,
        );
      }

      return tajweedPageData(Number(pageNumber)).then(function (data) {
        return {
          page: Number(pageNumber),
          verses: data.verses || [],
        };
      });
    });
  }

  function tajweedTexts(chapter) {
    if (tajweedTextCache[chapter]) {
      return tajweedTextCache[chapter];
    }

    var url = QF_PROXY + "/tajweed?chapter=" + encodeURIComponent(chapter);

    tajweedTextCache[chapter] = getJSON(url)
      .then(function (data) {
        var byVerse = {};

        (data.verses || []).forEach(function (verse) {
          if (verse && verse.verse_key && verse.text_uthmani_tajweed) {
            byVerse[verse.verse_key] = verse.text_uthmani_tajweed;
          }
        });

        return byVerse;
      })
      .catch(function (error) {
        delete tajweedTextCache[chapter];
        throw error;
      });

    return tajweedTextCache[chapter];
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
    return Object.assign(
      {
        reciter: 6,
        qsize: 64,
        autoNext: true,
        repeat: false,
        tajweed: false,
        tafsirAr: 16,
        tafsirEn: 169,
        tafsirLanguage: "arabic",
        last: null,
        syncMs: DEFAULT_SYNC,
      },
      Store.settings().quran || {},
    );
  }
  function setPref(k, v) {
    var p = prefs();
    p[k] = v;
    Store.setSetting("quran", p);
    return p;
  }
  function reciter(id) {
    id = Number(id || prefs().reciter);

    if (!qfReciters || !qfReciters.length) {
      return { id: id, ar: "", en: "" };
    }

    return (
      qfReciters.filter(function (r) {
        return r.id === id;
      })[0] || qfReciters[0]
    );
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
    chaptersCache = getJSON(API + "/chapters?language=ar")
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
        "?words=true&word_fields=text_uthmani,text_qpc_hafs,code_v2,v2_page",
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
      getJSON(API + "/quran/verses/code_v2?chapter_number=" + ch),
      getJSON(API + "/quran/verses/uthmani?chapter_number=" + ch),
      hafs
        ? getJSON(API + "/quran/verses/qpc_hafs?chapter_number=" + ch).then(
            null,
            function () {
              return null;
            },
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
              text[v.verse_key] || [],
            );
            if (built && r[2] && !putHafs(built, qpc[v.verse_key] || []))
              built = null;
            return built || exactVerse(ch, n);
          }),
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
      surahNameFontJob =
        typeof FontFace === "undefined"
          ? Promise.reject(new Error("no FontFace"))
          : new FontFace(
              "qfSurahNames",
              "url(https://static-cdn.tarteel.ai/qul/fonts/surah-names/v2/surah-name-v2.woff2)",
            )
              .load()
              .then(function (font) {
                document.fonts.add(font);
                return font;
              })
              .catch(function (error) {
                surahNameFontJob = null;
                throw error;
              });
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
                previousRow.words[previousRow.words.length - 1].verseKey,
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
      }),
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
                function () {},
              );
            }),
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

    var url =
      QF_PROXY +
      "/chapter?reciterId=" +
      encodeURIComponent(rid) +
      "&chapter=" +
      encodeURIComponent(ch);

    audioCache[k] = getJSON(url)
      .then(function (data) {
        var a = data && data.audio_file;

        if (!a || !a.audio_url) {
          throw new Error(
            "No audio file was returned for this reciter and chapter",
          );
        }

        return {
          url: a.audio_url,
          verses: (a.timestamps || []).map(function (t) {
            return {
              n: +String(t.verse_key).split(":")[1],
              from: +t.timestamp_from,
              to: +t.timestamp_to,
              words: (t.segments || [])
                .filter(function (s) {
                  return Array.isArray(s) && s.length >= 3;
                })
                .map(function (s) {
                  return {
                    p: +s[0],
                    from: +s[1],
                    to: +s[2],
                  };
                }),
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

  function appendTajweedMarkup(target, markup) {
    var parsed = new DOMParser().parseFromString(
      "<div>" + String(markup || "") + "</div>",
      "text/html",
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
    RECITERS: RECITERS,
    allReciters: allReciters,
    tajweedTexts: tajweedTexts,
    appendTajweedMarkup: appendTajweedMarkup,
    tajweedFontFace: tajweedFontFace,
    tajweedPageData: tajweedPageData,
    tafsirPage: tafsirPage,
    tafsirToPlainText: tafsirToPlainText,
    qfSurahNameFont: qfSurahNameFont,
    tajweedPageForVerse: tajweedPageForVerse,
    loadTafsirCatalogs: loadTafsirCatalogs,
    tafsirLabel: tafsirLabel,
    tafsirText: tafsirText,
    tajweedPageRows: tajweedPageRows,
    loadTajweedPage: loadTajweedPage,
    tajweedLookup: tajweedLookup,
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

  function suraTile(c) {
    var el = h("div", { class: "sura", data: { key: "sura:" + c.id } }, [
      h("div", { class: "no", text: num(c.id) }),
      h("div", { class: "tx" }, [
        h("div", { class: "ar", text: c.ar }),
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
      return Promise.all([Quran.chapters(), Quran.allReciters()])
        .then(function (results) {
          var list = results[0];
          wrap.innerHTML = "";
          var p = Quran.prefs(),
            last = p.last && list[p.last.ch - 1];
          var top = h("div", { class: "btn-row", "data-zone": "qtop" });
          if (last) {
            var cont = Focus.make(
              h("div", { class: "btn primary", "data-autofocus": "1" }),
              function () {
                App.go("quranRead", { ch: last.id, ayah: p.last.ayah });
              },
            );
            cont.innerHTML = PLAY;
            cont.appendChild(
              h("span", {
                text: T(
                  "Continue: {0}, verse {1}",
                  suraLabel(last),
                  num(p.last.ayah),
                ),
              }),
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
            }),
          );
          top.appendChild(rb);
          // banner: the title in Quran script over a geometric pattern
          wrap.appendChild(
            h("div", { class: "quran-banner" }, [
              h("div", { class: "qb-title", text: "القرآن الكريم" }),
              h("div", {
                class: "qb-sub",
                text: T(
                  "Listen and read along: the verse and the word being recited light up as you listen.",
                ),
              }),
              top,
            ]),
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
        var currentId = Quran.prefs().reciter;

        var items = list.map(function (r) {
          var label = Quran.reciterName(r);
          if (r.style) label += " (" + r.style + ")";

          return {
            label: label,
            id: r.id,
            checked: r.id === Number(currentId),
          };
        });

        return App.menu(T("Choose a reciter"), items, {
          cls: "reciter-menu",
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
        chapterList,
      );

      var pageEl = h("div", {
        class: "qcf-tajweed-page",
        dir: "rtl",
        "data-page": pageData.page,
      });
      pageEl._verseEls = {};
      pageEl._wordEls = {};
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
          line.replaceChildren();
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
            }),
          );
          order.appendChild(
            h("span", {
              class: "qcf-surah-fact-number",
              text: arabicDigits(row.chapter),
            }),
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
              text: "surah" + String(row.chapter).padStart(3, "0"),
            }),
          );

          title.appendChild(
            h("span", {
              class: "qcf-surah-place",
              text: placeLabel,
            }),
          );

          // Left side in RTL layout: verse count and Makkan/Madinan label
          var details = h("div", {
            class: "qcf-surah-fact qcf-surah-details",
          });
          details.appendChild(
            h("span", {
              class: "qcf-surah-fact-label",
              text: "آياتها",
            }),
          );
          details.appendChild(
            h("span", {
              class: "qcf-surah-fact-number",
              text: arabicDigits(surahInfo.verses || ""),
            }),
          );
          banner.appendChild(order);
          banner.appendChild(title);
          banner.appendChild(details);
          line.appendChild(banner);
        } else if (row.type === "bismillah") {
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
                  }),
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
  function isAllah(word) {
    return /^(و|ف)?(ب|ت|ل)?(ٱ|ا)?لله(م)?$/.test(word.replace(MARKS, ""));
  }

  V.quranRead = {
    title: "",
    nav: "quran",
    leave: function () {
      Quran.stop();
      document.getElementById("app-root").classList.remove("immersive");
      if (window.Preview) Preview.suspend(false);
      if (this._cleanup) this._cleanup();
    },
    render: function (main, params) {
      var self = this;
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
        ]),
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
        ]),
      );
      var ch = params.ch,
        prefs = Quran.prefs(),
        rec = null;

      root.classList.add("preparing"); // hidden until text, fonts and decorations are all ready
      return Promise.all([
        Quran.chapters(),
        Quran.verses(ch).then(function (vs) {
          return Quran.mushafFonts(vs, params.ayah).then(function (f) {
            return [vs, f];
          });
        }),
        Quran.decorations(),
        Quran.allReciters(),
        prefs.tajweed ? Quran.tajweedTexts(ch) : Promise.resolve(null),
        prefs.tajweed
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
                        },
                      );
                    });
                  },
                );
              },
            )
          : Promise.resolve(null),
      ])
        .then(function (r) {
          rec = Quran.reciter();
          var tajweedByVerse = r[4];
          var tajweedPage = r[5];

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
                new Error("Invalid Tajweed page: " + pageNumber),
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
                  },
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
            fontVer = fonts.ver,
            pending = {};
          root.classList.toggle("qpc", !!fontVer);
          var hafs = !fontVer && Quran.hafsText(); // older TVs: the "Mushaf Hafs" text font
          root.classList.toggle("hafs", hafs);
          root.classList.toggle("tajweed-v4", !!tajweedPage);
          scroller.innerHTML = "";
          topSura.textContent = "سورة " + info.ar;
          scroller.style.fontSize = prefs.qsize + "px";

          // surah title frame, basmala, then every verse with its ornate number
          scroller.appendChild(suraFrame(info));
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

            if (prefs.tajweed && tajweedMarkup) {
              a.classList.add("tajweed-ayah");
              Quran.appendTajweedMarkup(a, tajweedMarkup);
            } else {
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
                var we = glyph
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
          var tafsirBody = null;
          var tafsirRequestId = 0;

          if (tajweedPage && tajweedPage.pageEl) {
            tajweedViewport = h("div", {
              class: "qcf-live-viewport",
            });
            tafsirPanel = h("section", {
              class: "qcf-tafsir-panel",
              dir: prefs.tafsirLanguage === "english" ? "ltr" : "rtl",
            });

            tafsirTitle = h("h2", {
              class: "qcf-tafsir-title",
              text: prefs.tafsirLanguage === "arabic" ? "التفسير" : "Tafsir",
            });

            tafsirStatus = h("div", {
              class: "qcf-tafsir-status",
              text: "",
            });

            var tafsirLanguage =
              prefs.tafsirLanguage === "english" ? "english" : "arabic";
            var tafsirEnabled = !!Quran.prefs().tafsirEnabled;
            tafsirBody = h("div", {
              class: "qcf-tafsir-body",
              text:
                tafsirLanguage === "english"
                  ? "Tafsir is stopped. Press Start Tafsir to load it."
                  : "التفسير متوقف. اضغط تشغيل التفسير لجلبه.",
            });
            var tafsirToggle = h("button", {
              class: "qcf-tafsir-toggle",
              type: "button",
              text:
                tafsirLanguage === "english"
                  ? tafsirEnabled
                    ? "Stop Tafsir"
                    : "Start Tafsir"
                  : tafsirEnabled
                    ? "إيقاف التفسير"
                    : "تشغيل التفسير",
            });
            function updateTafsirToggleLabel() {
              tafsirLanguage =
                Quran.prefs().tafsirLanguage === "english"
                  ? "english"
                  : "arabic";
              tafsirToggle.textContent =
                tafsirLanguage === "english"
                  ? tafsirEnabled
                    ? "Stop Tafsir"
                    : "Start Tafsir"
                  : tafsirEnabled
                    ? "إيقاف التفسير"
                    : "تشغيل التفسير";
              tafsirToggle.setAttribute("aria-label", tafsirToggle.textContent);
            }
            updateTafsirToggleLabel();
            tafsirToggle.setAttribute("aria-pressed", String(tafsirEnabled));
            tafsirToggle.addEventListener("click", function () {
              tafsirEnabled = !tafsirEnabled;
              Quran.setPref("tafsirEnabled", tafsirEnabled);
              updateTafsirToggleLabel();
              tafsirToggle.setAttribute("aria-pressed", String(tafsirEnabled));
              tafsirPanel.classList.toggle(
                "qcf-tafsir-disabled",
                !tafsirEnabled,
              );
              if (tafsirEnabled) {
                if (curAyah > 0) updateTafsir(curAyah);
              } else {
                tafsirRequestId++;
                tafsirStatus.textContent = "";
                tafsirBody.textContent =
                  tafsirLanguage === "english"
                    ? "Tafsir is stopped. Its data will not be fetched."
                    : "التفسير متوقف. لن يتم جلب بياناته.";
              }
            });
            tafsirPanel.classList.toggle("qcf-tafsir-disabled", !tafsirEnabled);

            var tafsirHeader = h("div", { class: "qcf-tafsir-header" });
            tafsirHeader.appendChild(tafsirTitle);
            tafsirHeader.appendChild(tafsirToggle);
            tafsirPanel.appendChild(tafsirHeader);
            tafsirPanel.appendChild(tafsirStatus);
            tafsirPanel.appendChild(tafsirBody);

            // Persistent Tajweed color key; no hide/show control.
            var tajweedLegend = h("section", {
              class: "qcf-tajweed-legend",
              dir: "rtl",
            });
            var tajweedLegendHeader = h("div", {
              class: "qcf-tajweed-legend-header",
            });
            tajweedLegendHeader.appendChild(
              h("h3", {
                class: "qcf-tajweed-legend-title",
                text: "دليل ألوان التجويد",
              }),
            );
            tajweedLegend.appendChild(tajweedLegendHeader);
            var tajweedLegendItems = [
              { color: "#AAAAAA", label: "حروف لا تُنطق / لام شمسية" },
              { color: "#537FFF", label: "مد طبيعي" },
              { color: "#4050FF", label: "مد جائز" },
              { color: "#000EBC", label: "مد لازم" },
              { color: "#2144C1", label: "مد واجب" },
              { color: "#DD0008", label: "قلقلة" },
              { color: "#D500B7", label: "إخفاء شفوي" },
              { color: "#9400A8", label: "إخفاء" },
              { color: "#26BFFD", label: "إقلاب" },
              { color: "#169200", label: "إدغام" },
              { color: "#A1A1A1", label: "إدغام متجانسين / متقاربين" },
              { color: "#FF7E1E", label: "غُنّة" },
            ];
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
                }),
              );
              legendItem.appendChild(h("span", { text: item.label }));
              tajweedLegend.appendChild(legendItem);
            });
            tajweedViewport.appendChild(tafsirPanel);

            tajweedPage.pageEl.classList.add("qcf-live-page");
            tajweedViewport.appendChild(tajweedPage.pageEl);
            // Keep the fixed legend outside the scrollable tafsir panel so it
            // cannot be clipped by that panel's overflow rules.
            tajweedViewport.appendChild(tajweedLegend);
            scroller.appendChild(tajweedViewport);
          }
          var hlWord = h("span", { class: "hlw" });
          hlWord.style.display = "none";
          hlFront.appendChild(hlWord);
          var hlAyahEl = null,
            hlWordEl = null;
          function updateTafsir(verseNumber) {
            if (
              !tafsirPanel ||
              !tafsirEnabled ||
              !verseNumber ||
              verseNumber < 1
            )
              return;

            var currentPrefs = Quran.prefs();
            var language =
              currentPrefs.tafsirLanguage === "english" ? "english" : "arabic";
            var tafsirId =
              language === "english"
                ? currentPrefs.tafsirEn
                : currentPrefs.tafsirAr;
            var verseKey = ch + ":" + verseNumber;
            var requestId = ++tafsirRequestId;

            tafsirLanguage = language;
            tafsirPanel.dir = language === "arabic" ? "rtl" : "ltr";
            tafsirTitle.textContent =
              language === "arabic" ? "التفسير" : "Tafsir";
            updateTafsirToggleLabel();
            tafsirStatus.textContent =
              (language === "arabic" ? "الآية " : "Verse ") + verseKey;
            tafsirBody.textContent = "Loading…";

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
                },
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

                tafsirBody.textContent = item
                  ? Quran.tafsirToPlainText(item.text)
                  : language === "arabic"
                    ? "لا يتوفر تفسير لهذه الآية."
                    : "No tafsir is available for this verse.";
              })
              .catch(function (error) {
                if (requestId !== tafsirRequestId || curAyah !== verseNumber)
                  return;
                console.error(
                  "Could not load tafsir for " + verseKey + ":",
                  error,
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
                  ".qcf-tajweed-word.qcf-word-active",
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
                }),
              );
            });
          }
          function drawWordHL(we) {
            hlWordEl = we;

            var r = we && relRects(we)[0];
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
            [Platform.colorKeys ? "INFO" : T(Platform.menuKey), T("Options")],
          ].forEach(function (x) {
            hints.appendChild(
              h("div", { class: "hint" }, [
                h("span", { class: "key", text: x[0] }),
                h("span", { text: x[1] }),
              ]),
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
                { passive: true },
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
              { passive: true },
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
              { passive: true },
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
                num(info.verses),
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
            if (tajweedPage && n > 0) updateTafsir(n);

            if (pageOf[n] && self._needPage) self._needPage(pageOf[n].page);

            if (tajweedPage && tajweedPage.pageEl) {
              var verseKey = ch + ":" + n;

              function showTajweedVerse() {
                setTajweedHighlight(tajweedPage.pageEl, verseKey, null);

                var verseParts = tajweedPage.pageEl._verseEls[verseKey] || [];
                var firstPart = verseParts[0];

                if (firstPart && firstPart.scrollIntoView) {
                  firstPart.scrollIntoView({
                    behavior: "smooth",
                    block: "center",
                    inline: "nearest",
                  });
                }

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
                      tajweedPage.pageEl,
                    );
                    tajweedPage = pageInfo;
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
                tajweedWord ? p : null,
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
              // the sound has not reached the chosen verse yet (seek in progress, or the highlight's small delay): keep it
              if (
                (ms < hold.from - 30 || ms >= hold.to) &&
                Date.now() < hold.until
              )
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
                Math.min(info.verses, (curAyah > 0 ? curAyah : 0) + d),
              ),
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
                  },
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
              timing = t;
              var sv =
                params.ayah &&
                t.verses.filter(function (x) {
                  return x.n === params.ayah;
                })[0];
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
            h("div", { class: "quran-error" }, [h("p", { text: e.message })]),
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
      if (c === K.UP || c === K.DOWN) {
        this._goAyah(c === K.DOWN ? 1 : -1);
        return true;
      }
      // Arabic reads right to left: ◀ goes on to the next surah, ▶ back
      if (c === K.LEFT || c === K.RIGHT || c === K.FF || c === K.RW) {
        this._turn(c === K.LEFT || c === K.FF ? 1 : -1);
        return true;
      }
      if (c === K.INFO || c === K.YELLOW || c === K.BLUE) {
        this._options();
        return true;
      }
      return true;
    },
  };

  /* how far the highlight waits behind the audio (the TV's sound delay); the reader picks what matches his TV */
  var SYNC_STEPS = [0, 150, 300, 450, 600, 800];
  function syncLabel(ms) {
    return ms <= 0
      ? T("No delay")
      : ms < 300
        ? T("Slightly later")
        : ms === 300
          ? T("Normal (TV)")
          : ms <= 450
            ? T("Later")
            : T("Much later");
  }
  function options(info, view) {
    var p = Quran.prefs();
    // redraw at the verse being recited, not from the start
    function redraw() {
      var l = Quran.prefs().last;
      view.params.ayah = l && l.ch === info.id ? l.ayah : null;
      App.refresh();
    }
    var menuItems = [
      { label: "Reciter", value: Quran.reciterName(Quran.reciter()), a: "rec" },
      { label: "Text size", value: String(p.qsize), a: "size" },
      {
        label: "Tajweed colors",
        value: p.tajweed ? "On" : "Off",
        a: "tajweed",
      },
      {
        label: "Repeat the current verse",
        value: p.repeat ? "On" : "Off",
        a: "repeat",
      },
      { label: "Highlight timing", value: syncLabel(p.syncMs), a: "sync" },
      {
        label: "Continue to the next surah",
        value: p.autoNext ? "On" : "Off",
        a: "next",
      },
      { label: "All surahs", a: "list" },
    ];

    if (p.tajweed) {
      menuItems.push(
        {
          label: "Tafsir language",
          value: p.tafsirLanguage === "english" ? "English" : "العربية",
          a: "tafsirLanguage",
        },
        {
          label: "Tafsir edition",
          value: String(
            p.tafsirLanguage === "english" ? p.tafsirEn : p.tafsirAr,
          ),
          a: "tafsirEdition",
        },
      );
    }

    App.menu("سورة " + info.ar, menuItems).then(function (it) {
      if (!it) return;
      if (it.a === "tafsirLanguage") {
        App.menu("Choose tafsir language", [
          {
            label: "العربية",
            value: "Arabic",
            language: "arabic",
            checked: p.tafsirLanguage === "arabic",
          },
          {
            label: "English",
            value: "English",
            language: "english",
            checked: p.tafsirLanguage === "english",
          },
        ]).then(function (choice) {
          if (!choice) return;
          Quran.setPref("tafsirLanguage", choice.language);
          redraw();
        });
        return;
      }
      if (it.a === "tafsirEdition") {
        var arabic = p.tafsirLanguage === "arabic";

        pickTafsir(
          arabic ? "arabic" : "english",
          arabic ? "tafsirAr" : "tafsirEn",
          arabic ? "arabic" : "english",
        );
        return;
      }
      if (it.a === "rec")
        pickReciter().then(function (r) {
          if (r) redraw();
        });
      if (it.a === "tajweed") {
        Quran.setPref("tajweed", !p.tajweed);
        redraw();
      }
      function pickTafsir(language, prefKey, displayLanguage) {
        Quran.loadTafsirCatalogs()
          .then(function (catalogs) {
            var choices = catalogs[language].map(function (item) {
              return {
                label: Quran.tafsirLabel(item, displayLanguage),
                value: String(item.id),
                id: Number(item.id),
                checked: Number(item.id) === Number(p[prefKey]),
              };
            });

            return App.menu(
              language === "arabic"
                ? "Choose Arabic tafsir"
                : "Choose English tafsir",
              choices,
            );
          })
          .then(function (item) {
            if (!item) return;
            Quran.setPref(prefKey, item.id);
            redraw();
          })
          .catch(function (error) {
            console.error("Could not load tafsir choices:", error);
            App.toast("Could not load tafsir choices");
          });
      }
      if (it.a === "size")
        App.menu(
          "Text size",
          [
            [52, "Small"],
            [64, "Large"],
            [76, "Larger"],
            [88, "Largest"],
          ].map(function (s) {
            return {
              label: s[1],
              value: String(s[0]),
              s: s[0],
              checked: s[0] === p.qsize,
            };
          }),
        ).then(function (x) {
          if (x) {
            Quran.setPref("qsize", x.s);
            redraw();
          }
        });
      if (it.a === "repeat") {
        Quran.setPref("repeat", !p.repeat);
        App.toast(!p.repeat ? "Repeating this verse" : "Repeat off");
        redraw();
      }
      if (it.a === "next") {
        Quran.setPref("autoNext", !p.autoNext);
        redraw();
      }
      if (it.a === "sync")
        App.menu(
          "Highlight timing",
          SYNC_STEPS.map(function (ms) {
            return {
              label: syncLabel(ms),
              value: ms
                ? T(
                    "{0} s after the voice",
                    (ms / 1000).toFixed(2).replace(/0$/, ""),
                  )
                : T("With the audio clock"),
              ms: ms,
              checked: ms === p.syncMs,
            };
          }),
        ).then(function (x) {
          if (x) {
            Quran.setPref("syncMs", x.ms);
            redraw();
          }
        });
      if (it.a === "list") App.go("quran", {}, { reset: true });
    });
  }
})();