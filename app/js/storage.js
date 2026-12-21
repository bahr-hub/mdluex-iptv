/* Persistent storage: playlists, settings, watch progress, favorites, history. */
var Store = (function () {
  var P = 'mdx_';

  /* Values are read from localStorage once and then kept in memory: every card on a screen asks for the watch
     progress, favourites and active playlist, and parsing them again each time slowed the TV down. */
  var mem = {};
  function get(k, d) {
    if (Object.prototype.hasOwnProperty.call(mem, k)) return mem[k] === undefined ? d : mem[k];
    var v;
    try { var raw = localStorage.getItem(P + k); v = raw == null ? undefined : JSON.parse(raw); } catch (e) { v = undefined; }
    mem[k] = v;
    return v === undefined ? d : v;
  }
  function set(k, v) {
    mem[k] = v;
    try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (e) { console.warn('storage full', e); }
    if (typeof Backup !== 'undefined') Backup.touch(k);   // the copy outside the app's data follows (backup.js)
  }
  function del(k) { mem[k] = undefined; try { localStorage.removeItem(P + k); } catch (e) {} if (typeof Backup !== 'undefined') Backup.touch(k); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  var DEFAULT_SETTINGS = {
    pin: '0000',
    lockAdult: true,
    hideAdult: true,     // on by default (family TVs); turning it off asks for the PIN
    autoNext: true,
    clock24: true,
    liveFormat: typeof Platform !== 'undefined' ? Platform.defaultLiveFormat : 'ts',
    hideEmpty: true
  };

  /* ---- playlists ---- */
  function playlists() { return get('playlists', []); }
  function savePlaylist(pl) {
    var list = playlists();
    if (!pl.id) pl.id = uid();
    var i = list.findIndex(function (p) { return p.id === pl.id; });
    if (i >= 0) list[i] = pl; else list.push(pl);
    set('playlists', list);
    return pl;
  }
  function removePlaylist(id) {
    set('playlists', playlists().filter(function (p) { return p.id !== id; }));
    ['progress_', 'favs_', 'recent_', 'account_', 'tracks_'].forEach(function (k) { del(k + id); });
    if (get('active') === id) del('active');
  }
  function active() {
    var list = playlists(), id = get('active');
    return list.find(function (p) { return p.id === id; }) || list[0] || null;
  }
  function setActive(id) { set('active', id); }

  /* ---- settings ---- */
  function settings() {
    var s = Object.assign({}, DEFAULT_SETTINGS, get('settings', {}));
    /* the 18+ filter is on unless the viewer turned it off in Settings: earlier versions saved "off" (the old
       default) along with any other setting, which isn't a choice */
    if (!s.adultChosen) s.hideAdult = true;
    return s;
  }
  function setSetting(k, v) { var s = settings(); s[k] = v; set('settings', s); return s; }

  /* ---- watch progress (resume) ---- */
  function pid() { var a = active(); return a ? a.id : 'none'; }
  function progressAll() { return get('progress_' + pid(), {}); }
  function progress(key) { return progressAll()[key] || null; }
  function saveProgress(key, data) {
    var all = progressAll();
    data.updated = Date.now();
    all[key] = Object.assign(all[key] || {}, data);
    var keys = Object.keys(all);
    if (keys.length > 400) {
      keys.sort(function (a, b) { return all[a].updated - all[b].updated; });
      keys.slice(0, keys.length - 400).forEach(function (k) { delete all[k]; });
    }
    set('progress_' + pid(), all);
  }
  function removeProgress(key) { var all = progressAll(); delete all[key]; set('progress_' + pid(), all); }
  function isWatched(p) { return !!(p && (p.done || (p.dur > 0 && p.pos / p.dur > 0.92))); }
  function inProgress(p) { return !!(p && !isWatched(p) && p.pos > 30000); }
  /* Movies and videos stay while half-watched. A series stays until its last episode is watched: its latest
     episode is shown — to resume, or, once finished, as "up next" (the player notes the next episode in `next`;
     the last episode has none). Removing a series hides it until one of its episodes is watched again. */
  function continueWatching() {
    var all = progressAll(), hidden = get('cwhide_' + pid(), {});
    var list = Object.keys(all).map(function (k) { return Object.assign({ key: k }, all[k]); })
      .sort(function (a, b) { return b.updated - a.updated; });
    var seen = {}, out = [];
    list.forEach(function (p) {
      if (!p.seriesId) { if (inProgress(p)) out.push(p); return; }
      if (seen[p.seriesId]) return;   // only the latest episode of each series decides
      seen[p.seriesId] = 1;
      if (hidden[p.seriesId] && p.updated <= hidden[p.seriesId]) return;
      if (inProgress(p)) out.push(p);
      else if (isWatched(p) && p.next) out.push(Object.assign({}, p, { upNext: p.next }));
      // just started (under 30 s): that episode is the one to watch
      else if (!isWatched(p)) out.push(Object.assign({}, p, { upNext: { id: p.id, season: p.season, epNum: p.epNum, title: p.title } }));
    });
    return out.slice(0, 30);
  }
  function hideFromContinue(key) {
    var p = progressAll()[key];
    if (p && p.seriesId) { var h = get('cwhide_' + pid(), {}); h[p.seriesId] = Date.now(); set('cwhide_' + pid(), h); }
    else removeProgress(key);
  }
  function lastEpisodeOf(seriesId) {
    var all = progressAll(), best = null;
    Object.keys(all).forEach(function (k) {
      var p = all[k];
      if (String(p.seriesId) === String(seriesId) && (!best || p.updated > best.updated)) best = Object.assign({ key: k }, p);
    });
    return best;
  }
  function clearProgress() { del('progress_' + pid()); }

  /* ---- favorites ---- */
  function favs() { return get('favs_' + pid(), { live: [], movie: [], series: [] }); }
  function isFav(type, id) { return favs()[type].some(function (f) { return String(f.id) === String(id); }); }
  function toggleFav(type, item) {
    var f = favs();
    var exists = f[type].some(function (x) { return String(x.id) === String(item.id); });
    if (exists) f[type] = f[type].filter(function (x) { return String(x.id) !== String(item.id); });
    else f[type].unshift(item);
    set('favs_' + pid(), f);
    return !exists;
  }

  /* ---- recently watched channels ---- */
  function recentChannels() { return get('recent_' + pid(), []); }
  function pushRecentChannel(ch) {
    var list = recentChannels().filter(function (c) { return String(c.id) !== String(ch.id); });
    list.unshift(ch);
    set('recent_' + pid(), list.slice(0, 30));
  }
  function clearRecent() { del('recent_' + pid()); }

  /* ---- audio / subtitle / picture choice per movie or series ---- */
  function trackPref(key) { return get('tracks_' + pid(), {})[key] || null; }
  function setTrackPref(key, v) {
    var all = get('tracks_' + pid(), {});
    v.updated = Date.now(); all[key] = v;
    var keys = Object.keys(all);
    if (keys.length > 300) { keys.sort(function (a, b) { return all[a].updated - all[b].updated; }); keys.slice(0, keys.length - 300).forEach(function (k) { delete all[k]; }); }
    set('tracks_' + pid(), all);
  }

  /* ---- account cache (last good server answer) ---- */
  function accountCache() { return get('account_' + pid(), null); }
  function saveAccountCache(info) { set('account_' + pid(), { info: info, checkedAt: Date.now() }); }

  return {
    playlists: playlists, savePlaylist: savePlaylist, removePlaylist: removePlaylist, active: active, setActive: setActive,
    settings: settings, setSetting: setSetting,
    progress: progress, saveProgress: saveProgress, removeProgress: removeProgress, continueWatching: continueWatching, hideFromContinue: hideFromContinue,
    lastEpisodeOf: lastEpisodeOf, isWatched: isWatched, inProgress: inProgress, clearProgress: clearProgress,
    favs: favs, isFav: isFav, toggleFav: toggleFav,
    recentChannels: recentChannels, pushRecentChannel: pushRecentChannel, clearRecent: clearRecent,
    trackPref: trackPref, setTrackPref: setTrackPref,
    accountCache: accountCache, saveAccountCache: saveAccountCache
  };
})();
