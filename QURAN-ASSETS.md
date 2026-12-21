# Quran reader: designs, assets and where they come from

Everything the Quran reader uses or could use: what is in the app today, what Quran.com and others publish,
free-licence decorations, fonts, and the terms attached to each. Checked 10 December 2026.

Local previews (not in git, `dist/` is ignored):
- `dist/quran-assets.html`: gallery of every asset below, loaded live from its source.
- `dist/mushaf-design/index.html`: mockup of a page built only from free-licence decorations (not used).
- `dist/mushaf-design/fonts.html`: side-by-side of the fallback-font candidates.

---

## 1. What the reader uses today

| Part | Source | Licence / terms |
|---|---|---|
| Surah list, verse text, page numbers, word positions | Quran.com API v4, `https://api.quran.com/api/v4` (`/chapters`, `/quran/verses/code_v2`, `/quran/verses/uthmani`, `/verses/by_key`) | Quran Foundation developer terms (section 7) |
| Mushaf page text (Tizen 4+, Windows, Android, browsers) | QPC v2 page fonts, one per page: `https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p{1..604}.woff2` | Quran Foundation terms; the glyphs are King Fahd Complex's |
| Basmala | Glyphs U+FC41–FC44 of the page-1 QPC v2 font (`qpcv2p1`) | as above |
| Verse-end rosettes | The QPC v2 font's own end glyph; on older TVs the Hafs font's own; our `q-ayah.svg` rosette if neither font is there | ours |
| Text on Tizen 3 and older, and LG webOS | Bundled KFGQPC HAFS Uthmanic Script 2.2 (`app/fonts/UthmanicHafs_V22.woff2`, "Mushaf Hafs" in `app/css/app.css`) with the `qpc_hafs` text; it draws the verse rosettes itself. Scheherazade New ("Mushaf Bold") stays as the next font in line | KFGQPC licence (`app/fonts/KFGQPC-LICENSE.txt`); Scheherazade: OFL |
| Titles in the surah list and banner | Bundled Amiri Quran (`app/fonts/amiri-quran.woff2`) | SIL OFL 1.1 |
| Frame, rope border, surah cartouche, medals, top bar, verse-end and ayah marks | Our own SVGs in `app/images/`: `q-frame`, `q-rope`, `q-cart`, `q-medal`, `q-bar`, `q-end`, `q-ayah` | drawn for this app, no outside licence |
| Word-by-word recitations | Quran.com `/chapter_recitations/{id}/{surah}?segments=true`; audio on `download.quranicaudio.com`. Muhammad Jibreel uses the matched MP3Quran v4 recording and `/word-timings` endpoint | Quran Foundation terms for Quran.com sources; no licence stated by the MP3Quran API |
| Verse-by-verse recitations (92) and recitations without highlighting (132), all Hafs; a recording that is also one of the 14 Quran.com reciters is listed once, as word by word | mp3quran.net API v3: `/ayat_timing/reads`, `/ayat_timing?surah=&read=`, `/reciters?language=eng\|ar`; audio `cdn.mp3quran.net/audio/<reciter>/<rN>/NNN.mp3` | no licence stated; free public API with open CORS |

Which TVs get which text: `oldTvEngine()` in `app/js/quran.js`. LG webOS always uses the bundled font (the QPC glyphs
draw as black blocks there). Samsung uses the real font from Tizen 4, the bundled one on Tizen 3 and 2.x.

---

## 2. Quran.com / Quran Foundation assets

| Asset | Format | Where | Sign-in | Licence |
|---|---|---|---|---|
| QPC v1 page fonts (older King Fahd print) | woff2, 604 | `https://verses.quran.foundation/fonts/quran/hafs/v1/woff2/pN.woff2` | no | Quran Foundation terms |
| QPC v2 page fonts (used now) | woff2, 604 | `.../hafs/v2/woff2/pN.woff2` | no | as above |
| QPC v4 tajweed colour page fonts | woff2 COLRv1, 604 | `.../hafs/v4/colrv1/woff2/pN.woff2` (uses `code_v2` text); needs a new engine (Chrome 98+): Windows, Android, newest TVs only | no | as above |
| Surah names calligraphy font v1 | woff2 (ligatures `surah001`…`surah114`, each includes "سورة") | `https://verses.quran.foundation/fonts/quran/surah-names/v1/sura_names.woff2`, also in Quran.com's site repo | no | repo is MIT; CDN under Quran Foundation terms |
| KFGQPC HAFS Uthmanic Script (plain-text mushaf font) | woff2 | Quran.com's copy v1.8: `https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.woff2` | no | the font's own licence, see section 6 |
| Basmala calligraphy | SVG | `https://raw.githubusercontent.com/quran/quran.com-frontend-next/production/public/bismillah.svg` | no | repo MIT |
| Text in other encodings | JSON | `/quran/verses/qpc_hafs`, `/quran/verses/imlaei`, `/quran/verses/uthmani_simple`, `/quran/verses/indopak`, `/quran/verses/uthmani_tajweed` (`?chapter_number=N`) | no | Quran Foundation terms |

Quran.com's site repo `github.com/quran/quran.com-frontend-next` is archived (read-only since 1 Dec 2026). Its README
says the open `api.quran.com` / `api.qurancdn.com` endpoints are deprecated in favour of the authenticated
Quran Foundation API (`https://api-docs.quran.foundation`, client credentials from `https://dev-console.quran.foundation`).
They still work today; the reader depends on them, so a move to the new API should be planned.

## 3. QUL (Quranic Universal Library, `qul.tarteel.ai`, by Tarteel / Quran Foundation)

547 resources. Every font and SVG page shows "Licence: Not yet confirmed". The FAQ says commercial use is allowed
but to check each resource. File downloads need a free account; the items marked "CDN" below also load directly.

| Asset | Format | Where |
|---|---|---|
| Surah header calligraphy, one per surah 2–114 (none for Al-Fatiha) | SVG | CDN: `https://static-cdn.tarteel.ai/qul/fonts/svg/header-surah-svg/surah-NNN.svg` |
| Juz header calligraphy, 30 | SVG | CDN: `https://static-cdn.tarteel.ai/qul/fonts/svg/header-juz-svg/juz-NN.svg` |
| KFGQPC HAFS Uthmanic Script v2.2 | ttf, woff2 | CDN: `https://static-cdn.tarteel.ai/qul/fonts/UthmanicHafs_V22.woff2` (also `.ttf`) |
| Surah header colour font (QCF_SurahHeader_COLOR), per-page header fonts p1–p604 | ttf, woff, woff2 | account: `/resources/font/surah-header-font` |
| Surah name header font (header-surah-name) | ttf, woff, woff2 | account: `/resources/font/surah-name-header-font` |
| Surah name fonts v2, v4, v4 colour | ttf, woff, woff2 | account |
| Juz name fonts (header-juz, juz-name) | ttf, woff, woff2 | account |
| QPC v1 / v2 / v4 tajweed page fonts, Digital Khatt, Me Quran, IndoPak, Warsh/Qaloun/Douri/Sousi/Shuba fonts | ttf, woff2, otf | account |
| 12 mushaf layouts (page / line / word positions), one 604-page SVG mushaf | SQLite, DOCX, ZIP | account: `/resources/mushaf-layout` |

None of Quran.com, QUL or mp3quran publish page frames, borders, corner ornaments, hizb or rub marks as separate
art. The ornate frame of the printed Madani mushaf belongs to the King Fahd Complex print and is not released.

## 4. mp3quran.net

| Asset | Where | Notes |
|---|---|---|
| Whole mushaf pages | `https://www.mp3quran.net/api/quran_pages_svg/NNN.svg` (604) | vector text, surah titles and verse-end rosettes; no frame; licence not stated |
| Verse outline on each page | in `ayat_timing` (`polygon`, `page`) | could light a verse on those pages |
| Reciters, recordings, verse timings | `https://mp3quran.net/api/v3/...` (section 1) | 244 reciters, 115 with timings; open CORS |

## 5. Free-licence decorations (checked on each source page)

No credit needed: Public domain, CC0, Openclipart (site-wide CC0), publicdomainvectors.org, freesvg.org.
Credit needed: CC BY. Credit and same licence for changed artwork: CC BY-SA. Fonts: ship `OFL.txt`.

**Ornament glyphs in free fonts (SIL OFL):** Amiri Quran and Scheherazade New draw U+06DD ۝ with the number inside
(write the mark first, then the digits, inside U+202D…U+202C), U+06DE ۞ rub el hizb, U+06E9 ۩ sajdah,
U+FD3E/FD3F ﴾﴿. Scheherazade New has three rosette styles (feature `cv80`).

**Verse rosettes and hizb marks (SVG)**
| Item | Licence | File |
|---|---|---|
| Ayah, Ayah2, Ayah3 (coloured ۝) | Public domain | `upload.wikimedia.org/wikipedia/commons/8/87/Ayah.svg`, `/b/bc/Ayah2.svg`, `/b/ba/Ayah3.svg` |
| Aya-277 (numbered rosette) | Public domain | `/f/fd/Aya-277.svg` |
| Rub El-Hizb | CC0 | `/a/a1/Rub_El-Hizb.svg` |
| ROUB EL HIZB 06DE | Public domain | `/b/b0/ROUB_EL_HIZB_06DE.svg` |
| Interlaced Rub el Hizb (Lanouq) | CC BY 4.0 | `/0/02/Interlaced_Rub_el_Hizb.svg` |
| Curvy / Rub El Hizb / Outline (Dudaweyll) | CC BY-SA 4.0 | `/1/15/...`, `/a/ab/Rub_El_Hizb.svg`, `/1/1e/Rub_El_Hizb_Outline.svg` |
| Rub-el-hizb icon (Delapouite, game-icons.net) | CC BY 3.0 | `game-icons.net/icons/ffffff/000000/1x1/delapouite/rub-el-hizb.svg` |
| Islamic star (8-point medallion) | Public domain | `publicdomainvectors.org/download/80186` |

**Frames, corners, medallions (SVG)**
| Item | Licence | File |
|---|---|---|
| Islamic borders and corners (ornamentsart) | CC0 | `openclipart.org/download/205661` |
| Islamic corners (ornamentsart) | CC0 | `openclipart.org/download/205664` |
| Islamic modern ornaments | CC0 | `openclipart.org/download/205689` (also 205690, 205691, unchecked) |
| Ornamental Islamic frame | Public domain | `publicdomainvectors.org/download/47370` |
| Islamic frame (ornate 8-point) | Public domain | `publicdomainvectors.org/download/80187` (1.6 MB) |
| Islamic ornamental design (round band) | Public domain | `publicdomainvectors.org/download/74112` |
| Arabic round decor (medallion) | Public domain | `publicdomainvectors.org/download/70746` (1.1 MB) |
| Islamic decorative frame; Black ornate octagonal frame | CC0 | `freesvg.org/islamic-decorative-frame-vector-image`, `freesvg.org/black-ornate-octagonal-frame` (download from the page) |
| Filet arabesque (thin rule) | CC BY 4.0 | `upload.wikimedia.org/wikipedia/commons/0/0c/Filet_arabesque.svg` |

**Patterns and arabesques (SVG)**
| Item | Licence | File |
|---|---|---|
| Arabesque frieze | CC0 | `upload.wikimedia.org/wikipedia/commons/3/3d/Arabesque-153980_1280_.svg` |
| 8-symmetric quasi-arabesque | Public domain | `/e/e7/8symmetric-quasi-arabesque.svg` |
| Islamic geometric pattern (Moelja) | CC BY-SA 4.0 | `/3/3a/Islamic_geometric_pattern.svg` |
| Girih ten-pointed star pattern | CC BY-SA 4.0 | `/3/39/Girih_tiles_and_an_interlaced_ten-pointed_star_pattern.svg` |
| Islamic star draft | CC BY-SA 4.0 | `/f/f7/Islamic_star_draft3.svg` |
| Islamic Geometric Tile 1–9 (GDJ), Decagonal tiling kit | CC0 | `openclipart.org/download/223175` … `223184`, `193842` |

**Left out:** King Fahd Complex artwork and repos built from it (batoulapps/quran-svg, quran-qcf4, open-mushaf):
its licence forbids reproduction without written approval. SVG Repo (no redistribution "as is"), ClipArt ETC
(paid for commercial use), Freepik / Vecteezy / stock sites.

## 6. Text font for TVs that can't use the page fonts

| Font | Looks like the printed mushaf | Licence | Size |
|---|---|---|---|
| Scheherazade New (before 1.6.8, now the second font in line) | no, generic Naskh | OFL | 79 KB |
| Amiri Quran | no, its own Naskh; some pause signs float | OFL | 46 KB |
| **KFGQPC HAFS Uthmanic Script v2.2 (used from 1.6.8)** | **yes, same calligraphy, draws the verse-number rosettes itself** | King Fahd Complex licence inside the font: free to use, copy and distribute; not to be sold or modified | 107 KB |
| KFGQPC HAFS Uthmanic Script v1.8 (Quran.com's copy) | yes | same | 88 KB |

The Hafs font needs the matching text: `/quran/verses/qpc_hafs?chapter_number=N` (field `text_qpc_hafs`, the verse
number is the last token) instead of `/quran/verses/uthmani`. It must be bundled unmodified (no subsetting, no
renaming). It draws a little smaller than Scheherazade at the same size (the reader sets it to 1.1em).
How the reader lines it up: the verse is built from `code_v2` + `uthmani` as before, then the `qpc_hafs` words are put
on the same words (`putHafs` in `app/js/quran.js`). They match one to one in all verses but three (15:7, 27:20, 36:22,
where لوما / مالي are joined); those use `/verses/by_key` with `text_qpc_hafs` per word.

## 7. Terms that apply

- **Quran Foundation developer terms** (`api-docs.quran.foundation/legal/developer-terms`, updated 20 Nov 2026):
  fonts and mushaf images from their API or CDN may be cached or bundled as part of an app, with an account and the
  credit "Quran data provided by Quran Foundation" shown somewhere reasonable; not offered separately (no asset
  packs, no public repository of the files); Quran text never altered; other content cached at most a week.
  Commercial use is allowed.
- **King Fahd Complex fonts** (QPC, KFGQPC Hafs): free use and distribution of the unmodified font; no sale,
  no modification.
- **SIL OFL**: bundle freely with `OFL.txt`; a changed or subset font must drop a Reserved Font Name if it has one.

## 8. Credits

The tajweed page view (colour fonts, surah banners, colour guide), the tafsir panel and the MP3Quran reciters with
timings were contributed by [Abdelrahman Ahmed Ismail](https://www.facebook.com/1080604380/) ([@bahr-hub](https://github.com/bahr-hub)). In the app they read Quran.com's API directly
(the Quran Foundation API with a short-lived token from the app's key page when there is one, the public API otherwise).
