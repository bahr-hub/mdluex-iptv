/* Full-screen player: OSD, seeking, resume saving, live zapping, tracks, sleep timer, next episode, YouTube. */
var PlayerUI = (function () {
  var layer = null, osd = null, S = null;   // S = current session
  var hideTimer, saveTimer, seekTimer, zapTimer, sleepTimer, nextTimer;
  var lastSave = 0;

  function $(id) { return document.getElementById(id); }

  /* ---------- session lifecycle ---------- */
  function begin(session) {
    if (S) teardown(false);
    if (window.Preview) Preview.suspend(true);   // no banner preview may start behind the player
    S = session;
    S.seekPending = null; S.seekReps = 0; S.aspect = 'fit';
    layer = $('player-layer'); osd = $('osd');
    layer.classList.remove('hidden');
    $('subtitle-box').textContent = '';
    applySubStyle();
    if (!Focus.hasLayer() || Focus.root() !== layer) Focus.pushLayer(layer);
    App.addKeyHandler(onKey);
    App.onHide = function () { save(true); if (S && (S.kind !== 'yt' || yt.direct)) Player.pause(); };
  }
  function teardown(refresh) {
    if (!S) return;
    save(true);
    clearTimeout(hideTimer); clearTimeout(seekTimer); clearTimeout(zapTimer); clearInterval(nextTimer);
    clearTimeout(S.retryT); clearTimeout(digitTimer); digits = '';
    if (S.kind === 'yt') stopYouTube(); else Player.stop();
    App.removeKeyHandler(onKey);
    S = null;
    osd.innerHTML = '';
    layer.classList.add('hidden');
    Focus.popLayer(layer);
    App.onHide = null;
    if (window.Preview) Preview.suspend(false);
    if (refresh) App.refresh();
  }
  function exit() { clearTimeout(sleepTimer); sleepTimer = null; teardown(true); }

  /* ---------- touch: on-screen buttons over the video (touchscreens only) ---------- */
  var TOUCH_ICON = {
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    back10: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.6"/><path d="M4 4v4.6h4.6"/><text x="12" y="15.5" font-size="7" text-anchor="middle" fill="currentColor" stroke="none" font-family="Arial" font-weight="700">10</text></svg>',
    fwd10: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.4-5.7L20 8.6"/><path d="M20 4v4.6h-4.6"/><text x="12" y="15.5" font-size="7" text-anchor="middle" fill="currentColor" stroke="none" font-family="Arial" font-weight="700">10</text></svg>',
    playpause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 4v16l8-8zM14 5h3v14h-3zm5 0h3v14h-3z"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    chup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg>',
    chdown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>',
    fav: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>'
  };
  /* episode buttons and panel: drawn icons (the emoji look different on every TV) */
  var EP_ICON = {
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h2.4v14H6zM20 5v14L9.6 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.6 5H18v14h-2.4zM4 5l10.4 7L4 19z"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };
  /* ---------- Windows app: mouse controls (a desktop player bar instead of remote-key hints) ----------
     Buttons answer the mouse only, so the keyboard keeps the TV keys (arrows seek, Enter plays / pauses). */
  var PC = Platform.name === 'pc';
  var PC_ICON = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4.5h4v15H6zm8 0h4v15h-4z"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5m6-7-7 7 7 7"/></svg>',
    vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5"/></svg>',
    subs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 11.5h3M12.5 11.5h4.5M7 15h7.5M16.5 15H17" stroke-linecap="round"/></svg>'
  };
  function pcVideo() { return document.getElementById('html5-player'); }
  function pcVolume() { var v = Store.settings().volume; return v == null ? 1 : Math.max(0, Math.min(1, +v)); }
  function pcBtn(icon, title, fn, cls) {
    var b = h('div', { class: 'pcb' + (cls ? ' ' + cls : ''), html: icon, title: T(title) });
    b.addEventListener('click', function (e) { e.stopPropagation(); fn(b); if (S) showOsd(); });
    return b;
  }
  function pcPaint() {
    if (!PC || !S || !S.pcPlay) return;
    var p = S.paused();
    S.pcPlay.innerHTML = p ? PC_ICON.play : PC_ICON.pause;
    S.pcPlay.title = T(p ? 'Play (Space)' : 'Pause (Space)');
  }
  function pcControls(kind) {
    var v = pcVideo();
    if (v) { v.volume = pcVolume(); v.muted = !!Store.settings().muted; }
    var left = h('div', { class: 'grp' }), right = h('div', { class: 'grp' });
    S.pcPlay = pcBtn(PC_ICON.pause, 'Pause (Space)', function () { if (S.kind === 'live') Player.toggle(); else togglePause(); setTimeout(pcPaint, 80); }, 'big');
    left.appendChild(S.pcPlay);
    if (kind === 'live') {
      left.appendChild(pcBtn(TOUCH_ICON.chup, 'Previous channel', function () { zap(-1); }));
      left.appendChild(pcBtn(TOUCH_ICON.chdown, 'Next channel', function () { zap(1); }));
    } else {
      left.appendChild(pcBtn(TOUCH_ICON.back10, 'Back 10 seconds (◀)', function () { jump(-10000); }));
      left.appendChild(pcBtn(TOUCH_ICON.fwd10, 'Forward 10 seconds (▶)', function () { jump(10000); }));
    }
    // volume: mute button and a slider (remembered)
    var range = h('input', { type: 'range', min: '0', max: '100', step: '1', value: String(Math.round(pcVolume() * 100)), class: 'pc-range' });
    var muteB = pcBtn(Store.settings().muted ? PC_ICON.mute : PC_ICON.vol, 'Mute', function (b) {
      var m = !Store.settings().muted; Store.setSetting('muted', m);
      var vv = pcVideo(); if (vv) vv.muted = m;
      if (S && S.kind === 'yt') ytSend({ cmd: m ? 'mute' : 'unmute' });   // YouTube plays in its own frame
      b.innerHTML = m ? PC_ICON.mute : PC_ICON.vol;
    });
    var paintRange = function () { range.style.setProperty('--v', range.value + '%'); };
    paintRange();
    range.addEventListener('input', function () {
      paintRange();
      var val = +range.value / 100, vv = pcVideo();
      Store.setSetting('volume', val);
      if (vv) { vv.volume = val; if (val > 0 && vv.muted) { vv.muted = false; Store.setSetting('muted', false); muteB.innerHTML = PC_ICON.vol; } }
      if (S && S.kind === 'yt') {
        ytSend({ cmd: 'volume', v: Math.round(val * 100) });
        if (val > 0 && Store.settings().muted) { Store.setSetting('muted', false); muteB.innerHTML = PC_ICON.vol; ytSend({ cmd: 'unmute' }); }
      }
      showOsd();
    });
    range.addEventListener('click', function (e) { e.stopPropagation(); });
    left.appendChild(h('div', { class: 'pc-vol' }, [muteB, range]));
    if (kind === 'live') {
      right.appendChild(pcBtn(TOUCH_ICON.list, 'Channel list', function () { openZap(); }));
      right.appendChild(pcBtn(TOUCH_ICON.fav, 'Favourite', function () { toggleLiveFav(); }));
    }
    right.appendChild(pcBtn(PC_ICON.subs, 'Audio, subtitles and more', function () { optionsMenu(); }));
    if (window.MdxPC && MdxPC.button) right.appendChild(MdxPC.button());
    setTimeout(pcPaint, 0);
    return h('div', { class: 'pc-ctl' }, [left, right]);
  }
  function pcBack() { return pcBtn(PC_ICON.back, 'Back', function () { exit(); }, 'pc-back'); }
  if (PC) {
    // Space plays / pauses
    document.addEventListener('keydown', function (e) {
      if (!S || e.keyCode !== 32 || !layer || layer.classList.contains('hidden')) return;
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      e.preventDefault(); e.stopPropagation();
      if (S.kind === 'live') Player.toggle(); else togglePause();
      showOsd(); setTimeout(pcPaint, 80);
    }, true);
    // one click on the picture plays / pauses (a double click is full screen, so wait a moment to tell them apart)
    var clickT = null;
    document.addEventListener('click', function (e) {
      if (!S || !layer || layer.classList.contains('hidden') || !layer.contains(e.target)) return;
      if (e.target.closest && e.target.closest('.pcb, .pc-ctl, .osd-bar, .osd-eps, .ep-panel, .zap-list, .focusable, .fs-btn, .modal')) return;
      if (S.kind === 'yt') return;
      clearTimeout(clickT);
      clickT = setTimeout(function () {
        if (!S) return;
        if (S.kind === 'live') Player.toggle(); else togglePause();
        showOsd(); setTimeout(pcPaint, 80);
      }, 260);
    });
    document.addEventListener('dblclick', function () { clearTimeout(clickT); });
  }

  function touchControls(list) {
    var box = h('div', { class: 'touch-ctl' });
    list.forEach(function (x) {
      var b = h('div', { class: 'tbtn t-' + x[0], html: TOUCH_ICON[x[0]] });
      Focus.make(b, function () { x[1](); if (S) showOsd(); });
      box.appendChild(b);
    });
    return box;
  }
  // a pointer moving over the video shows the controls; a click on the timeline jumps there
  if (!Platform.touch) {
    document.addEventListener('mousemove', function (e) {
      if (S && layer && !layer.classList.contains('hidden') && layer.contains(e.target) && !S.epPanel) showOsd();
    }, { passive: true });
    document.addEventListener('click', function (e) {
      var bar = e.target.closest && e.target.closest('.osd-bar');
      if (!S || !bar || S.kind === 'live') return;
      var r = bar.getBoundingClientRect(), f = (e.clientX - r.left) / (r.width || 1);
      if (I18N.rtl && getComputedStyle(bar).direction === 'rtl') f = 1 - f;
      var d = curDur(); if (d > 0) { seekTo(Math.max(0, Math.min(1, f)) * d); showOsd(); }
    });
  }
  // a tap on the video (not on a button) shows or hides the controls
  if (Platform.touch) document.addEventListener('click', function (e) {
    if (!S || !layer || layer.classList.contains('hidden') || !layer.contains(e.target)) return;
    if (e.target.closest && e.target.closest('.focusable, .osd-bar, .zap-list, .ep-panel')) return;
    if (S.epPanel) { closeEpPanel(); return; }   // a tap beside the episode list closes it
    if (osd.classList.contains('off')) showOsd(); else if (!S.paused()) osd.classList.add('off');
  });

  /* ---------- progress saving (resume) ---------- */
  function curTime() { return S.kind === 'yt' ? ytTime() : Player.time(); }
  function curDur() { return S.kind === 'yt' ? ytDuration() : (Player.duration() || S.durationHint || 0); }
  function save(force) {
    if (!S || !S.key || S.kind === 'live') return;
    var now = Date.now();
    if (!force && now - lastSave < 5000) return;
    var pos = curTime(), dur = curDur();
    if (!dur || pos < 1000) return;
    lastSave = now;
    var data = Object.assign({ pos: pos, dur: dur, done: pos / dur > 0.92 }, S.meta, epNext());
    Store.saveProgress(S.key, data);
  }
  function markDone() { if (S && S.key) Store.saveProgress(S.key, Object.assign({ pos: curDur(), dur: curDur(), done: true }, S.meta, epNext())); }
  // an episode remembers which one follows it: Continue Watching then offers it (none after the last episode)
  function epNext() {
    if (!S || S.kind !== 'episode') return {};
    var n = S.nextEp;
    return { next: n ? { id: n.ep.id, season: n.season, epNum: n.ep.episode_num, title: n.ep.title || '' } : null };
  }

  /* ---------- OSD ---------- */
  function showOsd(ms) {
    if (!S) return;
    osd.classList.remove('off'); updateBar(); pcPaint();
    clearTimeout(hideTimer);
    if (ms !== 0) hideTimer = setTimeout(function () {
      if (S && !S.paused() && S.seekPending == null && !S.blocking) osd.classList.add('off');
    }, ms || 4000);
  }
  function buildVodOsd() {
    osd.innerHTML = '';
    var top = h('div', { class: 'osd-top' }, [
      h('div', {}, [h('div', { class: 't', text: S.title, dir: 'auto' }), S.sub ? h('div', { class: 's', text: S.sub, dir: 'auto' }) : null]),
      clockRow()]);
    var fill = h('div', { class: 'fill' }), knob = h('div', { class: 'knob' }), tip = h('div', { class: 'seek-tip hidden' });
    var bar = h('div', { class: 'osd-bar' }, [fill, knob, tip]);
    var tCur = h('span'), tLeft = h('span');
    var hints = h('div', { class: 'osd-hints' });
    var list = [['OK', 'Play / Pause'], ['◀ ▶', 'Seek'], ['▲', 'Audio · Subtitles · More'], ['BACK', 'Exit']];
    if (S.kind === 'episode') { list.splice(3, 0, ['▼', 'Episodes']); if (Platform.colorKeys) list.splice(4, 0, ['CH ▲▼', 'Next / previous episode']); }
    if (S.kind === 'yt' && (S.nextEp || S.prevEp)) list.splice(3, 0, ['▼', 'Next / previous video']);
    list.forEach(function (x) { hints.appendChild(h('div', { class: 'hint' }, [h('span', { class: 'key', text: x[0] }), h('span', { text: T(x[1]) })])); });
    var bottom = h('div', { class: 'osd-bottom' }, [bar, h('div', { class: 'osd-times' }, [tCur, tLeft]), hints]);
    /* episodes: [Previous] [All episodes] [Next] (▼ to reach them). From Kerolosashraf7 (issue #3).
       YouTube: [Previous video] [Next video] of the same channel, once the channel's list is known. */
    S.epBtns = null; S.epSel = null;
    var isYt = S.kind === 'yt';
    if (S.kind === 'episode' || (isYt && (S.nextEp || S.prevEp))) {
      var epLabel = function (x) { return x.yt ? x.yt.title : T('S{0}:E{1}', x.season, x.ep.episode_num || '') + (x.ep.title ? ' · ' + x.ep.title : ''); };
      var mk = function (which, x, action) {
        var b = h('div', { class: 'ep-btn ' + which + (x ? '' : ' disabled') }, [
          h('span', { class: 'ico', html: EP_ICON[which] }),
          h('span', { class: 'txt' }, [h('span', { class: 'lab', text: T(which === 'prev' ? (isYt ? 'Previous video' : 'Previous episode') : (isYt ? 'Next video' : 'Next episode')) }),
            h('span', { class: 'name', text: x ? epLabel(x) : T('None'), dir: 'auto' })])]);
        if (x) Focus.make(b, action);   // tappable on touchscreens
        return b;
      };
      var listBtn = isYt ? null : Focus.make(h('div', { class: 'ep-btn list' }, [h('span', { class: 'ico', html: EP_ICON.list }),
        h('span', { class: 'txt' }, [h('span', { class: 'lab', text: T('All episodes') }), h('span', { class: 'name', text: T('Season {0}', (S.meta && S.meta.season) || '') })])]),
        function () { openEpPanel(); });
      S.epBtns = { prev: mk('prev', S.prevEp, function () { playPrev(); }), list: listBtn, next: mk('next', S.nextEp, function () { playNext(); }) };
      bottom.appendChild(h('div', { class: 'osd-eps' }, [S.epBtns.prev, S.epBtns.list, S.epBtns.next].filter(Boolean)));
    }
    var center = h('div', { class: 'osd-center hidden' });
    osd.appendChild(top); osd.appendChild(center); osd.appendChild(bottom);
    if (PC) { hints.style.display = 'none'; bottom.appendChild(pcControls('vod')); osd.appendChild(pcBack()); }
    if (Platform.touch) {
      hints.style.display = 'none';
      osd.appendChild(touchControls([['close', exit], ['back10', function () { jump(-10000); }], ['playpause', togglePause], ['fwd10', function () { jump(10000); }], ['more', optionsMenu]]));
      bar.addEventListener('click', function (e) {   // tap the timeline to jump there
        var r = bar.getBoundingClientRect(), d = curDur();
        if (d && r.width) { seekTo(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * d); showOsd(); }
      });
      /* drag along the timeline: the time follows the finger, the jump happens on release */
      var dragAt = function (e) {
        var t = e.touches[0] || e.changedTouches[0], r = bar.getBoundingClientRect(), d = curDur();
        if (!t || !d || !r.width) return;
        S.seekPending = Math.max(0, Math.min(1, (t.clientX - r.left) / r.width)) * d;
        updateBar(); showOsd(0);
      };
      bar.addEventListener('touchstart', dragAt, { passive: true });
      bar.addEventListener('touchmove', function (e) { e.preventDefault(); dragAt(e); }, { passive: false });
      bar.addEventListener('touchend', function (e) {
        if (S.seekPending == null) return;
        e.preventDefault();   // no extra click: this jump is the one
        var to = S.seekPending; S.seekPending = null; seekTo(to); showOsd();
      });
    }
    S.ui = { fill: fill, knob: knob, tip: tip, tCur: tCur, tLeft: tLeft, center: center };
    updateBar();
  }
  function updateBar() {
    if (!S || !S.ui || !S.ui.fill) return;
    // hidden timeline: no drawing over the video (it is redrawn the moment it shows again)
    if (S.seekPending == null && osd.classList.contains('off')) { S.ui.last = ''; return; }
    var dur = curDur(), t = S.seekPending != null ? S.seekPending : curTime();
    var pct = dur ? Math.min(100, t / dur * 100) : 0;
    var key = Math.floor(t / 1000) + '/' + Math.floor(dur / 1000) + '/' + (pct * 10 | 0);
    if (S.seekPending == null && key === S.ui.last) return;   // same second and same spot: nothing to redraw
    S.ui.last = key;
    S.ui.fill.style.width = pct + '%'; S.ui.knob.style.left = pct + '%';
    S.ui.tCur.textContent = fmtTime(t);
    S.ui.tLeft.textContent = dur ? '-' + fmtTime(dur - t) : '';
    if (S.seekPending != null) { S.ui.tip.classList.remove('hidden'); S.ui.tip.style.left = pct + '%'; S.ui.tip.textContent = fmtTime(t); }
    else S.ui.tip.classList.add('hidden');
  }
  function flashCenter(icon) {
    if (!S.ui || !S.ui.center) return;
    S.ui.center.innerHTML = ICON[icon];
    S.ui.center.classList.remove('hidden');
    clearTimeout(S.ui.cTimer);
    S.ui.cTimer = setTimeout(function () { if (S && S.ui && !S.paused()) S.ui.center.classList.add('hidden'); }, 800);
  }

  /* the clock at the top right of the controls; on the Windows app with the full screen button beside it */
  function clockRow() {
    var c = h('div', { class: 'clock', text: fmtClock() });
    return c;
  }
  function buildLiveOsd(epg) {
    osd.innerHTML = '';
    var ch = S.channel;
    var info = h('div', {}, [h('div', { class: 't', dir: 'auto' }, [ch.name, h('span', { class: 'live-badge', text: T('LIVE') })])]);
    var now = epg && epg[0], next = epg && epg[1];
    if (now) info.appendChild(h('div', { class: 'now', text: T('Now: {0}', now.title), dir: 'auto' }));
    if (next) info.appendChild(h('div', { class: 'next', text: T('{0}  Next: {1}', fmtClock(new Date(next.start)), next.title), dir: 'auto' }));
    var top = h('div', { class: 'osd-top' }, [h('div'), clockRow()]);
    var row = h('div', { class: 'osd-live' }, [
      h('div', { class: 'num', text: ch.num ? String(ch.num) : '' }),
      h('div', { class: 'logo', style: { backgroundImage: ch.icon ? 'url("' + ch.icon + '")' : 'none' } }), info]);
    var bottom = h('div', { class: 'osd-bottom' }, [row]);
    if (now && now.end > now.start) bottom.appendChild(h('div', { class: 'bar', style: { marginTop: '20px' } }, [h('i', { style: { width: Math.min(100, (Date.now() - now.start) / (now.end - now.start) * 100) + '%' } })]));
    var hints = h('div', { class: 'osd-hints' });
    [['▲ ▼', 'Change channel'], ['◀', 'Channel list'], ['OK', 'Info'], Platform.colorKeys ? ['Y', 'Favorite'] : [Platform.menuKey, 'Options'], ['BACK', 'Exit']].forEach(function (x) {
      hints.appendChild(h('div', { class: 'hint' }, [h('span', { class: 'key', text: x[0] }), h('span', { text: T(x[1]) })]));
    });
    bottom.appendChild(hints);
    osd.appendChild(top); osd.appendChild(bottom);
    if (PC) { hints.style.display = 'none'; bottom.appendChild(pcControls('live')); osd.appendChild(pcBack()); }
    if (Platform.touch) {
      hints.style.display = 'none';
      osd.appendChild(touchControls([['close', exit], ['chup', function () { zap(-1); }], ['playpause', function () { Player.toggle(); }], ['chdown', function () { zap(1); }], ['list', openZap], ['fav', toggleLiveFav]]));
    }
    S.ui = {};
  }

  /* Subtitle text as the stream sends it: <br>, \N (ASS) and real newlines become line breaks; <i>, <b>, <u> are kept;
     other tags ({\an8}, <font ...>) are dropped; &amp; and friends are decoded. Built as DOM nodes, never as HTML. */
  var ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', lrm: '‎', rlm: '‏' };
  function decodeEnt(s) {
    return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, function (all, e) {
      if (e.charAt(0) === '#') { var n = e.charAt(1).toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return isFinite(n) && n > 0 ? String.fromCharCode(n) : ''; }
      return ENT[e.toLowerCase()] != null ? ENT[e.toLowerCase()] : all;
    });
  }
  function subNodes(t, into) {
    t = String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\r?\n?<br\s*\/?>\r?\n?/gi, '\n').replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '').replace(/<br\s*\/?>/gi, '\n').replace(/\\[Nn]/g, '\n').replace(/\\h/g, ' ').replace(/\{\\[^}]*\}/g, '');
    var re = /<(\/?)([a-z]+)[^>]*>/gi, m, last = 0, stack = [into];
    function text(s) { if (s) stack[stack.length - 1].appendChild(document.createTextNode(decodeEnt(s))); }
    while ((m = re.exec(t))) {
      text(t.slice(last, m.index)); last = re.lastIndex;
      var tag = m[2].toLowerCase();
      if (tag !== 'i' && tag !== 'b' && tag !== 'u') continue;
      if (!m[1]) { var el = document.createElement(tag); stack[stack.length - 1].appendChild(el); stack.push(el); }
      else for (var k = stack.length - 1; k > 0; k--) if (stack[k].tagName.toLowerCase() === tag) { stack.length = k; break; }
    }
    text(t.slice(last));
  }

  /* live TV format for the current server: what was found to work there, else the setting */
  function liveFmt() { var a = App.api; return a && a.liveFormat ? a.liveFormat() : Store.settings().liveFormat; }
  function curLiveFmt() { return S && S.fmtTry && S.channel && S.fmtTry.ch === S.channel.id ? S.fmtTry.f : liveFmt(); }
  function setLiveFmt(f) { var a = App.api; if (a && a.setLiveFormat) a.setLiveFormat(f); else Store.setSetting('liveFormat', f); }

  /* ---------- player callbacks ---------- */
  function wire() {
    Player.on({
      buffering: function (on) { $('player-spinner').classList.toggle('hidden', !on); },
      ready: function () {
        $('player-spinner').classList.add('hidden');
        if (!S) return;
        S.retried = false; applyPrefs();
        if (S.kind === 'live' && S.channel) {
          S.readyCh = S.channel.id;
          // the other format played where the usual one failed: keep using it on this server
          if (S.fmtTry && S.fmtTry.ch === S.channel.id) { setLiveFmt(S.fmtTry.f); S.fmtTry = null; }
        }
        // playing again (also after an error): the timeline hides by itself as usual
        if (!S.blocking) showOsd();
        // a stream that plays well for half a minute starts with a fresh set of automatic retries
        clearTimeout(S.okTimer); S.okTimer = setTimeout(function () { if (S) S.errTries = 0; }, 30000);
      },
      time: function (t) { if (!S) return; if (t > 0) S.lastPos = t; updateBar(); save(false); maybeShowNextUp(); },
      end: function () { onEnded(); },
      error: function (msg) { onError(msg); },
      subtitle: function (t) { var b = $('subtitle-box'); b.innerHTML = ''; if (t) { var sp = h('span', { dir: 'auto' }); subNodes(t, sp); if (sp.textContent.trim()) b.appendChild(sp); } },
      toast: App.toast
    });
  }
  function onError(msg) {
    if (!S) return;
    if (S.kind === 'yt' && yt.direct && !S.ytEmbedded) {
      S.ytEmbedded = true;
      var at = S.lastPos || curTime() || 0;
      Player.stop(); yt.direct = false;
      ytEmbed(S.video, at);
      return;
    }
    $('player-spinner').classList.add('hidden');
    /* A stream that breaks (dropped connection, a damaged piece of the file, the provider restarting) is reopened by
       itself, up to 3 times with growing waits, and continues from the same moment; only then the error shows. */
    /* A channel that fails before it ever played: first try the other format (TS <-> HLS) at once. Some providers
       now answer TS addresses with HLS; the one that works is then kept for this server. */
    if (S.kind === 'live' && S.channel && S.readyCh !== S.channel.id && S.fmtFlipped !== S.channel.id && App.api && App.api.setLiveFormat) {
      S.fmtFlipped = S.channel.id;
      S.fmtTry = { ch: S.channel.id, f: liveFmt() === 'ts' ? 'm3u8' : 'ts' };
      retryLater(function () { startStream(0); }, 300);
      return;
    }
    // the other format failed too: go back to the usual one for the normal retries
    if (S.kind === 'live' && S.channel && S.fmtTry && S.fmtTry.ch === S.channel.id) S.fmtTry = null;
    var n = S.errTries = (S.errTries || 0) + 1;
    if (S.kind !== 'yt' && n <= 3) {
      clearTimeout(S.okTimer);
      var at = S.kind === 'live' ? 0 : (S.lastPos || curTime() || 0);
      App.toast(n === 1 ? 'Reconnecting…' : T('Reconnecting… ({0} of 3)', n));
      retryLater(function () { startStream(at); }, 1200 * n);
      return;
    }
    S.blocking = true;
    var box = h('div', { class: 'err-box' }, [h('h2', { text: T('Playback problem') }), h('p', { text: msg })]);
    var row = h('div', { class: 'btn-row', style: { justifyContent: 'center' } });
    row.appendChild(Focus.make(h('div', { class: 'btn primary', text: T('Try again'), 'data-autofocus': '1' }), function () { box.remove(); S.blocking = false; S.retried = false; S.errTries = 0; startStream(S.kind === 'live' ? 0 : (S.lastPos || curTime())); }));
    if (S.kind === 'live') row.appendChild(Focus.make(h('div', { class: 'btn', text: T('Switch to {0}', curLiveFmt() === 'ts' ? 'HLS' : 'TS') }), function () {
      setLiveFmt(curLiveFmt() === 'ts' ? 'm3u8' : 'ts'); S.fmtTry = null; box.remove(); S.blocking = false; S.errTries = 0; startStream();
    }));
    if (S.kind === 'yt') row.appendChild(Focus.make(h('div', { class: 'btn', text: T('Open in YouTube app') }), function () { var id = S.video.id; exit(); Channel.openInYouTubeApp(id); }));
    row.appendChild(Focus.make(h('div', { class: 'btn', text: T('Exit') }), exit));
    box.appendChild(row);
    osd.appendChild(box);
    showOsd(0);
    Focus.first(box);
  }
  function onEnded() {
    if (!S) return;
    if (S.kind === 'live') { onError('The channel stopped.'); return; }
    markDone();
    if (S.kind === 'episode' && S.nextEp && Store.settings().autoNext) { showNextUp(true); return; }
    if (S.kind === 'yt' && S.nextEp && ytAutoNext()) { showNextUp(true); return; }
    exit();
  }

  /* ---------- next episode ---------- */
  function maybeShowNextUp() {
    if (!S || (S.kind !== 'episode' && S.kind !== 'yt') || !S.nextEp || S.nextShown) return;
    var d = curDur(), t = curTime();
    if (d > 60000 && d - t < 25000) showNextUp(false);
  }
  function showNextUp(ended) {
    if (!S || S.nextShown === 'ended') return;
    S.nextShown = ended ? 'ended' : 'soon';
    var old = osd.querySelector('.next-up'); if (old) old.remove();
    var n = S.nextEp, left = 10, inMsg = n.yt ? 'Next video in {0}s' : 'Next episode in {0}s';
    var lab = h('div', { class: 'l', text: ended ? T(inMsg, left) : T('Up next') });
    var box = h('div', { class: 'next-up' }, [lab, h('div', { class: 't', text: n.yt ? n.yt.title : T('S{0}:E{1}', n.season, n.ep.episode_num || '') + ' · ' + (n.ep.title || ''), dir: 'auto' })]);
    var row = h('div', { class: 'btn-row' });
    var playNow = Focus.make(h('div', { class: 'btn primary small', text: T('Play next') }), function () { playNext(); });
    row.appendChild(playNow);
    row.appendChild(Focus.make(h('div', { class: 'btn small', text: ended ? 'Exit' : 'Hide' }), function () { clearInterval(nextTimer); box.remove(); if (ended) exit(); }));
    box.appendChild(row);
    osd.appendChild(box);
    showOsd(0);
    Focus.set(playNow);
    clearInterval(nextTimer);
    if (ended) nextTimer = setInterval(function () {
      left--; lab.textContent = T(inMsg, left);
      if (left <= 0) { clearInterval(nextTimer); playNext(); }
    }, 1000);
  }
  /* switching episodes resumes where you stopped (same rule as Resume / Continue Watching) */
  function resumeAt(ep) { var p = Store.progress('episode:' + ep.id); return Store.inProgress(p) ? p.pos : 0; }
  /* the season's episodes in a panel on the right, while the video keeps playing (Kerolosashraf7, issue #3) */
  function seasonsOf() { var eps = (S.ctx && S.ctx.info && S.ctx.info.episodes) || {}; return Object.keys(eps).sort(function (a, b) { return a - b; }); }
  function epDuration(e) {
    var i = e.info || {}, s = Number(i.duration_secs) || 0;
    if (!s && i.duration) { var p = String(i.duration).split(':').map(Number); s = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : 0; }
    return s ? T('{0} min', Math.round(s / 60)) : '';
  }
  function renderEpPanel(season) {
    var box = S.epPanel, seasons = seasonsOf(), list = (S.ctx.info.episodes || {})[season] || [];
    box.season = season;
    box.innerHTML = '';
    var si = seasons.indexOf(String(season));
    box.appendChild(h('div', { class: 'ep-panel-head' }, [
      h('div', { class: 'series', text: S.title, dir: 'auto' }),
      h('div', { class: 'season' }, [seasonArrow(I18N.rtl ? 'right' : 'left', si - 1), h('span', { text: T('Season {0}', season) }), seasonArrow(I18N.rtl ? 'left' : 'right', si + 1)])]));
    function seasonArrow(txt, to) {   // tappable on touchscreens
      var a = h('span', { class: 'arr' + (to >= 0 && to < seasons.length ? '' : ' off'), html: EP_ICON[txt] });
      if (to >= 0 && to < seasons.length) a.addEventListener('click', function (ev) { ev.stopPropagation(); renderEpPanel(seasons[to]); });
      return a;
    }
    if (Platform.touch) box.appendChild(Focus.make(h('div', { class: 'ep-close', html: EP_ICON.close }), function () { closeEpPanel(); }));
    var inner = h('div', { class: 'inner', 'data-zone': 'eplist' }), curEl = null;
    list.forEach(function (e) {
      var p = Store.progress('episode:' + e.id), isCur = S.meta && String(S.meta.id) === String(e.id);
      var state = isCur ? h('span', { class: 'st now', text: '▶ ' + T('Playing') })
        : Store.isWatched(p) ? h('span', { class: 'st done', text: '✓' })
        : Store.inProgress(p) ? h('span', { class: 'st prog' }, [h('i', { style: { width: Math.round(p.pos / p.dur * 100) + '%' } })]) : null;
      var el = h('div', { class: 'ep-row' + (isCur ? ' current' : '') }, [
        h('span', { class: 'n', text: T('E{0}', e.episode_num || '') }),
        h('span', { class: 't', text: e.title || T('Episode {0}', e.episode_num || ''), dir: 'auto' }),
        h('span', { class: 'd', text: epDuration(e) }), state]);
      Focus.make(el, function () {
        if (isCur) { closeEpPanel(); return; }
        clearInterval(nextTimer); save(true);
        var ctx = S.ctx;
        playEpisode({ series: ctx.series, info: ctx.info, season: season, epId: e.id, backdrop: ctx.backdrop }, resumeAt(e));
      });
      if (isCur) curEl = el;
      inner.appendChild(el);
    });
    if (!list.length) inner.appendChild(h('div', { class: 'note', text: T('No episodes in this season.') }));
    box.appendChild(inner);
    box.appendChild(h('div', { class: 'ep-panel-hints', text: T('▲▼ Move   OK Play') + (seasons.length > 1 ? '   ' + T('◀▶ Season') : '') + '   ' + T('BACK Close') }));
    var first = inner.querySelector('.focusable');
    if (curEl || first) Focus.set(curEl || first);
  }
  function openEpPanel() {
    if (!S || S.kind !== 'episode' || !S.ctx || !S.ctx.info) return;
    closeEpPanel(true);
    S.epPanel = h('div', { class: 'ep-panel' });
    osd.appendChild(S.epPanel);
    showOsd(0);
    renderEpPanel(String((S.meta && S.meta.season) || seasonsOf()[0]));
  }
  function closeEpPanel(quiet) {
    if (!S || !S.epPanel) return;
    if (S.epPanel.parentNode) S.epPanel.parentNode.removeChild(S.epPanel);
    S.epPanel = null;
    if (!quiet) showOsd();
  }
  function epPanelKey(c) {
    if (c === K.UP || c === K.DOWN) { Focus.move(c === K.UP ? 'up' : 'down'); return true; }
    if (c === K.ENTER) { Focus.select(); return true; }
    if (c === K.LEFT || c === K.RIGHT) {
      var fwd = I18N.rtl ? K.LEFT : K.RIGHT;
      var ss = seasonsOf(), i = ss.indexOf(String(S.epPanel.season)) + (c === fwd ? 1 : -1);
      if (i >= 0 && i < ss.length) renderEpPanel(ss[i]);
      return true;
    }
    return true;
  }
  function playPrev() {
    if (!S || !S.prevEp) return;
    clearInterval(nextTimer);
    save(true);
    if (S.prevEp.yt) { ytGo(S.prevEp.yt); return; }
    var ctx = S.ctx, p = S.prevEp;
    playEpisode({ series: ctx.series, info: ctx.info, season: p.season, epId: p.ep.id, backdrop: ctx.backdrop }, resumeAt(p.ep));
  }
  function epMode(sel) {
    if (!S || !S.epBtns) return;
    S.epSel = sel;
    ['prev', 'list', 'next'].forEach(function (w) { if (S.epBtns[w]) S.epBtns[w].classList.toggle('sel', sel === w); });
    if (sel) showOsd(0); else showOsd();
  }
  function epKey(c) {
    var order = ['prev', 'list', 'next'].filter(function (w) { return w === 'list' ? !!S.epBtns.list : (w === 'prev' ? S.prevEp : S.nextEp); });
    var at = order.indexOf(S.epSel);
    if (I18N.rtl && (c === K.LEFT || c === K.RIGHT)) c = c === K.LEFT ? K.RIGHT : K.LEFT;   // the row runs right-to-left in Arabic
    if (c === K.LEFT && at > 0) epMode(order[at - 1]);
    else if (c === K.RIGHT && at < order.length - 1) epMode(order[at + 1]);
    else if (c === K.ENTER) { var w = S.epSel; epMode(null); if (w === 'prev') playPrev(); else if (w === 'next') playNext(); else openEpPanel(); }
    else if (c === K.UP) epMode(null);
    return true;
  }
  function playNext() {
    if (!S || !S.nextEp) return;
    clearInterval(nextTimer);
    if (!S.nextShown || S.nextShown === 'soon') markDone();
    if (S.nextEp.yt) { ytGo(S.nextEp.yt); return; }
    var ctx = S.ctx, n = S.nextEp;
    playEpisode({ series: ctx.series, info: ctx.info, season: n.season, epId: n.ep.id, backdrop: ctx.backdrop }, resumeAt(n.ep));
  }

  /* ---------- keys ---------- */
  function onKey(e) {
    if (!S) return false;
    var c = e.keyCode;
    // let buttons inside the player (error box, next-up) take OK / arrows
    var cur = Focus.current;
    var inBox = cur && layer.contains(cur) && (cur.closest('.err-box') || cur.closest('.next-up'));
    if (inBox && (c === K.ENTER || c === K.LEFT || c === K.RIGHT)) {
      if (c === K.ENTER) Focus.select(); else Focus.move(c === K.LEFT ? 'left' : 'right');
      showOsd(0);
      return true;
    }
    if (S.blocking && !App.isBack(e)) return true;
    if (S.epPanel && App.isBack(e)) { closeEpPanel(); return true; }
    if (S.epSel && App.isBack(e)) { epMode(null); return true; }
    if (App.isBack(e) || c === K.STOP) {
      if (S.zapOpen) { closeZap(); return true; }
      exit(); return true;
    }
    return S.kind === 'live' ? liveKey(e) : vodKey(e);
  }
  function vodKey(e) {
    var c = e.keyCode;
    if (S.epPanel) return epPanelKey(c);
    if (S.epSel) return epKey(c);
    switch (c) {
      case K.ENTER: case K.PLAYPAUSE: togglePause(); return true;
      case K.PLAY: if (S.paused()) togglePause(); return true;
      case K.PAUSE: if (!S.paused()) togglePause(); return true;
      case K.LEFT: case K.RIGHT: stepSeek(c === K.RIGHT ? 1 : -1, e.repeat); return true;
      case K.FF: case K.RW: jump(c === K.FF ? 30000 : -30000); return true;
      case K.UP: case K.INFO: optionsMenu(); return true;
      case K.DOWN: if (S.epBtns) epMode(S.nextEp ? 'next' : S.epBtns.list ? 'list' : 'prev'); else showOsd(); return true;
      case K.CHUP: if (S.nextEp) playNext(); return true;
      case K.CHDN: if (S.prevEp) playPrev(); return true;
      case K.GREEN: if (S.prevEp) playPrev(); return true;
      case K.RED: seekTo(0); App.toast('Restarted from the beginning'); return true;
      case K.BLUE: if (S.nextEp) playNext(); return true;
    }
    return true;
  }
  function togglePause() {
    if (S.kind === 'yt') ytToggle(); else Player.toggle();
    var paused = S.paused();
    if (S.ui && S.ui.center) { S.ui.center.innerHTML = ICON[paused ? 'pause' : 'play']; S.ui.center.classList.toggle('hidden', !paused); if (!paused) flashCenter('play'); }
    showOsd(paused ? 0 : 3000);
    save(true);
  }
  function stepSeek(dir, repeat) {
    if (S.seekPending == null) { S.seekPending = curTime(); S.seekReps = 0; }
    /* Each press while the jump is still being chosen counts, held or tapped (some remotes never say "held", so
       tapping used to stay at the smallest step for ever): the first 5 presses move one step each, the next 7 three
       steps each, and after that twelve. The step itself is the viewer's choice (Settings: 10, 30 or 60 seconds). */
    S.seekReps++;
    var base = (+Store.settings().seekStep || 10) * 1000;
    var step = S.seekReps > 12 ? base * 12 : S.seekReps > 5 ? base * 3 : base;
    var d = curDur();
    S.seekPending = Math.max(0, Math.min(d ? d - 3000 : Infinity, S.seekPending + dir * step));
    updateBar(); showOsd(0);
    clearTimeout(seekTimer);
    seekTimer = setTimeout(function () {
      if (!S) return;
      seekTo(S.seekPending); S.seekPending = null; S.seekReps = 0; updateBar(); showOsd();
    }, 800);
  }
  function jump(ms) { seekTo(Math.max(0, curTime() + ms)); flashCenter(ms > 0 ? 'play' : 'restart'); showOsd(); }
  function seekTo(ms) { if (S.kind === 'yt') ytSeek(ms); else Player.seek(ms); updateBar(); }

  /* subtitle look: 3 fonts x 3 sizes, for every video (Settings-wide); works for the app's own subtitle line
     (Samsung, Android) and for subtitles the TV draws itself (LG, browsers) */
  var SUB_FONTS = [['standard', 'Standard'], ['bold', 'Tajawal (bold, outlined)'], ['classic', 'Naskh (classic, boxed)']];
  var SUB_SIZES = [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']];
  function applySubStyle() {
    var st = Store.settings(), l = $('player-layer');
    SUB_FONTS.forEach(function (f) { l.classList.toggle('sub-font-' + f[0], (st.subFont || 'standard') === f[0]); });
    SUB_SIZES.forEach(function (z) { l.classList.toggle('sub-size-' + z[0], (st.subSize || 'm') === z[0]); });
  }
  function subStyleMenu() {
    var st = Store.settings(), items = [{ head: 'Font' }];
    SUB_FONTS.forEach(function (f) { items.push({ label: f[1], k: 'subFont', v: f[0], checked: (st.subFont || 'standard') === f[0] }); });
    items.push({ head: 'Size' });
    SUB_SIZES.forEach(function (z) { items.push({ label: z[1], k: 'subSize', v: z[0], checked: (st.subSize || 'm') === z[0] }); });
    App.menu('Subtitle style', items).then(function (it) {
      if (S) showOsd();
      if (!it) return;
      Store.setSetting(it.k, it.v); applySubStyle();
      if (S) subStyleMenu();   // stay in the menu so font and size can both be set
    });
  }

  /* audio / subtitle / picture choices, remembered per movie and per series (all its episodes) */
  function prefKey() { return !S ? null : S.meta && S.meta.seriesId ? 'series:' + S.meta.seriesId : S.key; }
  function loadPrefs() { var k = prefKey(); S.pref = (k && Store.trackPref(k)) || {}; if (S.pref.aspect) S.aspect = S.pref.aspect; }
  function savePref(name, v) { var k = prefKey(); S.pref[name] = v; if (k) Store.setTrackPref(k, S.pref); }
  // the stream's track list is often filled a moment after 'ready', so try a few times
  function applyPrefs() {
    var p = S.pref || {}, tries = 0, sess = S;
    if (p.aspect && p.aspect !== 'fit') Player.setAspect(p.aspect);
    if (p.audio == null && p.text == null) return;
    (function go() {
      if (S !== sess) return;
      var tr = Player.tracks(), done = true;
      if (p.audio != null) { var a = findTrack(tr.audio, p.audio); if (a) { if (tr.audioCurrent !== a.index) Player.selectTrack('AUDIO', a.index); } else done = false; }
      if (p.text != null) {
        if (p.text.off) Player.selectTrack('TEXT', -1);
        else { var t = findTrack(tr.text, p.text); if (t) { if (tr.textCurrent !== t.index) Player.selectTrack('TEXT', t.index); } else done = false; }
      }
      if (!done && ++tries < 6) setTimeout(go, 1500);
    })();
  }
  // match by label first (indexes can differ between episodes), then by index
  function findTrack(list, want) {
    return list.filter(function (x) { return x.label === want.label; })[0] || list.filter(function (x) { return x.index === want.index; })[0] || null;
  }
  function optionsMenu() {
    showOsd(0);
    if (S.kind === 'yt') { ytOptions(); return; }
    var items = [], tr = S.kind === 'yt' ? { audio: [], text: [] } : Player.tracks(), p = S.pref || {};
    // what the viewer picked wins over what the player reports (TVs often report the stream's default)
    var aCur = tr.audioCurrent, tCur = tr.textCurrent, tOff = tr.textCurrent == null;
    if (p.audio) { var pa = findTrack(tr.audio, p.audio); if (pa) aCur = pa.index; }
    if (p.text) { if (p.text.off) tOff = true; else { var pt = findTrack(tr.text, p.text); if (pt) { tCur = pt.index; tOff = false; } } }
    if (tr.audio.length > 1) {
      items.push({ head: 'Audio' });
      tr.audio.forEach(function (a) { items.push({ label: a.label, a: 'audio', index: a.index, checked: aCur === a.index }); });
    }
    if (tr.text.length) {
      items.push({ head: 'Subtitles' });
      items.push({ label: 'Off', a: 'text', index: -1, checked: tOff });
      tr.text.forEach(function (t) { items.push({ label: t.label, a: 'text', index: t.index, checked: !tOff && tCur === t.index }); });
    }
    // resolution choice: the stream's list is read only when this is opened
    var qCap = +(Store.settings().maxHeight || 0);
    if (S.kind !== 'yt' && Player.canChooseQuality()) items.push({ label: 'Quality', value: qCap ? T('Up to {0}', qCap + 'p') : 'Auto', a: 'qualitymenu' });
    if (S.kind !== 'yt') {
      items.push({ head: 'Picture' });
      [['fit', 'Fit to screen'], ['fill', 'Stretch'], ['auto', 'Original aspect']].forEach(function (x) { items.push({ label: x[1], a: 'aspect', mode: x[0], checked: S.aspect === x[0] }); });
    }
    items.push({ head: 'More' });
    if (S.kind !== 'yt') items.push({ label: 'Subtitle style', value: T((SUB_FONTS.filter(function (f) { return f[0] === (Store.settings().subFont || 'standard'); })[0] || SUB_FONTS[0])[1]) + ' · ' + T((SUB_SIZES.filter(function (z) { return z[0] === (Store.settings().subSize || 'm'); })[0] || SUB_SIZES[1])[1]), a: 'substyle' });
    if (S.kind !== 'yt') items.push({ label: 'Fix audio / picture sync', a: 'resync' });
    items.push({ label: 'Sleep timer', value: sleepTimer ? 'On' : 'Off', a: 'sleep' });
    items.push({ label: 'Restart from beginning', a: 'restart' });
    if (S.kind === 'episode') items.push({ label: 'All episodes', a: 'eplist' });
    if (S.prevEp) items.push({ label: 'Previous episode', a: 'prev' });
    if (S.nextEp) items.push({ label: 'Next episode', a: 'next' });
    App.menu(S.title, items).then(function (it) {
      if (!S) return;
        if (!it) { showOsd(); return; }   // closed with Back: let the timeline hide again
      if (it.a === 'audio') { Player.selectTrack('AUDIO', it.index); savePref('audio', { index: it.index, label: it.label }); App.toast(T('Audio: {0}', it.label)); }
      if (it.a === 'text') { Player.selectTrack('TEXT', it.index); savePref('text', it.index < 0 ? { off: true } : { index: it.index, label: it.label }); App.toast(T('Subtitles: {0}', T(it.label))); }
      if (it.a === 'aspect') { S.aspect = it.mode; Player.setAspect(it.mode); savePref('aspect', it.mode); }
      if (it.a === 'qualitymenu') { qualityMenu(); return; }
      if (it.a === 'sleep') sleepMenu();
      if (it.a === 'resync') { Player.resync(); App.toast('Audio and picture lined up again'); }
      if (it.a === 'substyle') { subStyleMenu(); return; }
      if (it.a === 'restart') seekTo(0);
      if (it.a === 'next') playNext();
      if (it.a === 'prev') playPrev();
      if (it.a === 'eplist') { openEpPanel(); return; }
      showOsd();
    });
  }
  function qualityMenu() {
    showOsd(0);
    App.toast('Checking the available qualities…');
    Player.loadQualities(function (q) {
      if (!S) return;
      if (q.list.length < 2) { App.toast('This video comes in one quality only'); showOsd(); return; }
      var qCap = +(Store.settings().maxHeight || 0), items = [{ label: 'Auto (best for your connection)', h: 0, checked: !qCap }];
      q.list.forEach(function (v) {
        items.push({ label: v.h + 'p', value: v.bw ? (v.bw / 1e6).toFixed(1) + ' Mbps' : '', h: v.h, checked: !!qCap && (q.current ? q.current === v.h : qCap === v.h) });
      });
      App.menu('Quality', items).then(function (it) {
        if (S) showOsd();
        if (!it || !S) return;
        Store.setSetting('maxHeight', it.h); Player.setQuality(it.h);
        App.toast(T('Quality: {0}', it.h ? it.h + 'p' : T('Auto')));
      });
    });
  }
  function sleepMenu() {
    App.menu('Sleep timer', [{ label: 'Off', m: 0 }, { label: T('{0} minutes', 15), m: 15 }, { label: T('{0} minutes', 30), m: 30 }, { label: T('{0} minutes', 60), m: 60 }, { label: T('{0} minutes', 90), m: 90 }])
      .then(function (it) {
        if (S) showOsd();
        if (!it) return;
        clearTimeout(sleepTimer); sleepTimer = null;
        if (it.m) {
          sleepTimer = setTimeout(function () {
            sleepTimer = null;
            if (S) exit();
            App.toast('Sleep timer: playback stopped');
          }, it.m * 60000);
          App.toast(T('Playback will stop in {0}', it.label));
        } else App.toast('Sleep timer off');
      });
  }

  /* ---------- live ---------- */
  function liveKey(e) {
    var c = e.keyCode;
    if (S.zapOpen) {
      if (c === K.UP || c === K.DOWN) { Focus.move(c === K.UP ? 'up' : 'down'); return true; }
      if (c === K.ENTER) { Focus.select(); return true; }
      if (c === K.LEFT || c === K.RIGHT) { closeZap(); return true; }
      return true;
    }
    switch (c) {
      case K.UP: case K.CHUP: zap(-1); return true;      // up = previous in list (like a channel list)
      case K.DOWN: case K.CHDN: zap(1); return true;
      case K.LEFT: openZap(); return true;
      case K.ENTER: showOsd(6000); return true;
      case K.INFO: if (Platform.colorKeys) showOsd(6000); else liveOptions(); return true;
      case K.YELLOW: toggleLiveFav(); return true;
      case K.PLAYPAUSE: case K.PAUSE: case K.PLAY: Player.toggle(); return true;
    }
    if (c >= 48 && c <= 57) { digit(c - 48); return true; }
    return true;
  }
  function toggleLiveFav() {
    var on = Store.toggleFav('live', { id: S.channel.id, name: S.channel.name, icon: S.channel.icon, num: S.channel.num });
    App.toast(on ? 'Added to favorites' : 'Removed from favorites');
  }
  /* remotes without colored buttons: favorite and the channel list from one menu */
  function liveOptions() {
    showOsd(0);
    var fav = Store.isFav('live', S.channel.id);
    App.menu(S.channel.name, [{ label: fav ? 'Remove from favorites' : 'Add to favorites', a: 'fav' }, { label: 'Channel list', a: 'list' }])
      .then(function (it) {
        if (!S) return;
        if (!it) { showOsd(); return; }   // closed with Back: let the timeline hide again
        if (it.a === 'fav') toggleLiveFav();
        if (it.a === 'list') openZap();
        showOsd();
      });
  }
  /* a reopen after an error, a moment later: only for the same session and the same channel (a retry left over from
     a channel already zapped away from used to open again over the new one), and dropped by any new start */
  function retryLater(fn, ms) {
    var sess = S, ch = S.channel;
    clearTimeout(S.retryT);
    S.retryT = setTimeout(function () { if (S === sess && S.channel === ch && !S.blocking) fn(); }, ms);
  }
  /* another channel: its own count of tries */
  function newChannel() { clearTimeout(S.retryT); S.errTries = 0; }
  function zap(dir) {
    var list = S.list;
    if (!list || list.length < 2) return;
    newChannel();
    S.index = (S.index + dir + list.length) % list.length;
    S.channel = list[S.index];
    buildLiveOsd(null); showOsd(5000);
    clearTimeout(zapTimer);
    zapTimer = setTimeout(function () { if (S) startStream(); }, 500);
  }
  var digits = '', digitTimer;
  function digit(d) {
    digits += d;
    App.toast(T('Channel {0}', digits), 1500);
    clearTimeout(digitTimer);
    digitTimer = setTimeout(function () {
      var n = Number(digits); digits = '';
      if (!S || !S.list) return;   // the player was closed meanwhile
      newChannel();
      var i = S.list.findIndex(function (c) { return Number(c.num) === n; });
      if (i < 0) { App.toast(T('Channel {0} is not in this list', n)); return; }
      S.index = i; S.channel = S.list[i]; buildLiveOsd(null); showOsd(5000); startStream();
    }, 1500);
  }
  function openZap() {
    var box = h('div', { class: 'zap-list' }, [h('h3', { text: T('Channels') })]);
    var inner = h('div', { class: 'inner', 'data-zone': 'zap' });
    var curEl = null;
    /* Only the channels around the one playing are built (200 each way), and more as the focus nears either end:
       "All Channels" can hold thousands, and building them all, each with its full-size logo, froze the picture and
       could run the TV out of memory. Logos are the small saved copies, loaded only near the screen. */
    var list = S.list, STEP = 200, lo = Math.max(0, S.index - STEP), hi = Math.min(list.length, S.index + STEP + 1);
    function rowFor(i) {
      var ch = list[i], logo = h('div', { class: 'logo' });
      if (ch.icon) {
        var li = h('img', { alt: '', class: 'logo-img' });
        li.onerror = function () { li.remove(); };
        logo.appendChild(li);
        Cache.lazy(li, ch.icon, 184);
      }
      var el = h('div', { class: 'ch' + (i === S.index ? ' playing' : '') }, [
        h('div', { class: 'num', text: ch.num ? String(ch.num) : '' }), logo,
        h('div', { class: 'name', text: ch.name, dir: 'auto' })]);
      Focus.make(el, function () { closeZap(); newChannel(); S.index = i; S.channel = ch; buildLiveOsd(null); showOsd(4000); startStream(); },
        function () { if (i >= hi - 10 && hi < list.length) growDown(); if (i <= lo + 9 && lo > 0) growUp(); });
      return el;
    }
    function growDown() { for (var to = Math.min(list.length, hi + STEP); hi < to; hi++) inner.appendChild(rowFor(hi)); }
    function growUp() {
      var to = Math.max(0, lo - STEP), frag = document.createDocumentFragment(), before = inner.scrollHeight;
      for (var i = to; i < lo; i++) frag.appendChild(rowFor(i));
      lo = to;
      inner.insertBefore(frag, inner.firstChild);
      inner.scrollTop += inner.scrollHeight - before;   // the rows on screen stay where they were
    }
    for (var zi = lo; zi < hi; zi++) { var zel = rowFor(zi); if (zi === S.index) curEl = zel; inner.appendChild(zel); }
    box.appendChild(inner);
    osd.appendChild(box);
    S.zapOpen = box;
    osd.classList.remove('off'); clearTimeout(hideTimer);
    Focus.set(curEl || inner.firstChild);
  }
  function closeZap() { if (S.zapOpen) { S.zapOpen.remove(); S.zapOpen = null; showOsd(); } }

  /* ---------- start a stream ---------- */
  function startStream(startMs) {
    if (!S) return;
    clearTimeout(S.retryT);
    var api = App.api;
    if (S.kind === 'live') {
      var ch = S.channel;
      S.url = api.liveUrl({ stream_id: ch.id }, curLiveFmt());
      Store.pushRecentChannel({ id: ch.id, name: ch.name, icon: ch.icon, num: ch.num });
      buildLiveOsd(null); showOsd(5000);
      api.shortEpg(ch.id).then(function (epg) {
        if (!S || S.channel !== ch) return;
        var now = Date.now();
        buildLiveOsd(epg.filter(function (x) { return x.end > now; }));
        if (S.zapOpen) osd.appendChild(S.zapOpen);
      });
      Player.open(S.url, { live: true, title: ch.name });
      return;
    }
    Player.open(S.url, { startMs: startMs || 0, title: S.title, durationHint: S.durationHint });
    buildVodOsd(); showOsd();
    if (startMs > 0) App.toast(T('Resuming from {0}', fmtTime(startMs)));
  }

  function common(session) {
    wire();
    begin(session);
    S.paused = function () { return S.kind === 'yt' ? ytPaused() : Player.paused(); };
    loadPrefs();
  }

  /* ---------- public: live / movie / episode ---------- */
  function playLive(ch, list) {
    list = (list && list.length) ? list : [ch];
    var idx = list.findIndex(function (c) { return String(c.id) === String(ch.id); });
    common({ kind: 'live', channel: ch, list: list, index: idx < 0 ? 0 : idx });
    startStream();
  }
  /* 18+ titles: hidden by Settings → stop; otherwise a warning that it isn't for children.
     Known at once from the name or category; otherwise from the details' age rating when they arrive. */
  function adultNotice(item, infoP, key) {
    function act() {
      if (!S || S.key !== key) return;
      if (Store.settings().hideAdult) { exit(); App.toast('This title is 18+ and is hidden by your settings', 5000); }
      else App.toast('Not safe to watch with family or children: this may contain adult or 18+ content.', 7000);
    }
    if (Api.isAdult(item, null, App.api)) { setTimeout(act, 600); return; }
    if (infoP) infoP.then(function (info) { if (Api.isAdult(null, info)) act(); }, function () {});
  }
  function playMovie(m, startMs) {
    var api = App.api;
    common({ kind: 'movie', title: m.name, key: 'movie:' + m.id, url: api.movieUrl(m.id, m.ext), durationHint: m.dur || 0,
      meta: { type: 'movie', id: m.id, title: m.name, poster: m.icon, ext: m.ext } });
    startStream(startMs);
    adultNotice(m, Promise.resolve().then(function () { return api.vodInfo ? api.vodInfo(m.id) : null; }).then(function (d) { return d && d.info; }), 'movie:' + m.id);
  }
  function findEpisode(info, epId) {
    var eps = info.episodes || {}, seasons = Object.keys(eps).sort(function (a, b) { return a - b; }), flat = [];
    seasons.forEach(function (se) { (eps[se] || []).forEach(function (e) { flat.push({ season: se, ep: e }); }); });
    var i = flat.findIndex(function (x) { return String(x.ep.id) === String(epId); });
    return { cur: flat[i], next: i >= 0 ? flat[i + 1] : null, prev: i > 0 ? flat[i - 1] : null };
  }
  function playEpisode(ctx, startMs) {
    var api = App.api, f = findEpisode(ctx.info, ctx.epId);
    if (!f.cur) { App.toast('Episode not found'); return; }
    var e = f.cur.ep, ei = e.info || {};
    var title = ctx.series.name;
    common({ kind: 'episode', ctx: ctx, title: title, sub: T('S{0}:E{1}', f.cur.season, e.episode_num || '') + ' · ' + (e.title || ''),
      key: 'episode:' + e.id, url: api.episodeUrl(e.id, e.container_extension), durationHint: ei.duration_secs ? ei.duration_secs * 1000 : 0,
      nextEp: f.next, prevEp: f.prev, nextShown: false,
      meta: { type: 'episode', id: e.id, title: e.title, seriesId: ctx.series.id, seriesName: title, season: f.cur.season, epNum: e.episode_num,
        poster: ctx.series.icon, thumb: ei.movie_image || ctx.series.icon, backdrop: ctx.backdrop, ext: e.container_extension } });
    startStream(startMs);
    adultNotice(ctx.series, Promise.resolve(ctx.info && ctx.info.info), 'episode:' + e.id);
  }

  /* ---------- YouTube (played through the Mdluex TV Player page on GitHub Pages) ---------- */
  var yt = { frame: null, t: 0, d: 0, state: -1, timer: null, readyTimer: null };
  function ytSend(cmd) {
    try { if (yt.frame && yt.frame.contentWindow) yt.frame.contentWindow.postMessage(JSON.stringify(cmd), '*'); } catch (e) {}
  }
  function onYtMessage(e) {
    if (!yt.frame || e.source !== yt.frame.contentWindow) return;
    var m; try { m = JSON.parse(e.data); } catch (x) { return; }
    if (!m || m.src !== 'mdx-yt' || !S || S.kind !== 'yt') return;
    if (m.ev === 'ready') {
      clearTimeout(yt.readyTimer);
      // Windows: the app's volume and mute apply to YouTube too
      if (PC) { ytSend({ cmd: 'volume', v: Math.round(pcVolume() * 100) }); if (Store.settings().muted) ytSend({ cmd: 'mute' }); }
    }
    if (m.ev === 'time') {
      var nt = (m.t || 0) * 1000;
      // the video is really moving: hide the spinner/cover right away (don't wait for the "playing" event)
      if (nt > yt.t + 100 && yt.state !== 2) {
        $('player-spinner').classList.add('hidden');
        $('yt-holder').classList.remove('covered');
        clearTimeout(yt.readyTimer);
      }
      yt.t = nt; yt.d = (m.d || 0) * 1000; updateBar();
      if (!m.ad) save(false);   // during an ad the page reports the video's last real position: nothing new to save
    }
    // an ad: the app's controls step aside so YouTube's ad box (and its Skip button) can be seen and clicked
    if (m.ev === 'ad') {
      $('yt-holder').classList.toggle('ad', !!m.on);
      // the player page covers the ad with its own "your video starts after the ad" screen and mutes it: the app's
      // cover and spinner step aside for it, and the "did not start" timer stops — the video follows the ad by itself
      if (m.on) { $('yt-holder').classList.remove('covered'); $('player-spinner').classList.add('hidden'); clearTimeout(yt.readyTimer); }

    }
    if (m.ev === 'state') {
      yt.state = m.state;
      var inAd = $('yt-holder').classList.contains('ad');
      $('yt-holder').classList.toggle('covered', m.state !== 1 && !inAd);
      $('player-spinner').classList.toggle('hidden', inAd || (m.state !== 3 && m.state !== -1));
      if (m.state === 1) clearTimeout(yt.readyTimer);
    }
    if (m.ev === 'info') { var w = infoWaiters.splice(0); w.forEach(function (fn) { fn(m); }); }
    // "ended" can arrive when an ad ends: only a real end (the last seconds of the video) closes it
    if (m.ev === 'ended') { if (m.ad || $('yt-holder').classList.contains('ad') || (yt.d && yt.t < yt.d - 5000)) ytSend({ cmd: 'play' }); else onEnded(); }
    if (m.ev === 'error') {
      clearTimeout(yt.readyTimer);
      var why = { 2: 'Invalid video', 5: 'The TV cannot play this video', 100: 'Video not found or private', 101: 'The owner does not allow playing this video in apps', 150: 'The owner does not allow playing this video in apps', 153: 'YouTube rejected the player', 'api-load': 'Could not load the YouTube player' }[m.code] || T('YouTube error {0}', m.code);
      onError(T('{0}. You can open it in the YouTube app instead.', T(why)));
    }
  }
  window.addEventListener('message', onYtMessage);

  /* Samsung and LG: YouTube's player can't be kept from showing ads there, so the video's own stream plays in the
     app's player (360p, no ads; see Channel.stream). "YouTube without ads" in Settings (on by default there) turns
     it off for HD in YouTube's player, with any ad hidden and muted. Windows and Android remove the ads from
     YouTube's player itself (app/js/ytclean.js), in HD. */
  function ytDirectWanted() { return (Platform.name === 'tizen' || Platform.name === 'webos') && Store.settings().ytNoAds !== false; }
  function playYouTube(v, startMs) {
    common({ kind: 'yt', video: v, title: v.title, sub: v.ch || 'Mdluex Industries', key: v.trailer ? null : 'yt:' + v.id,
      meta: { type: 'yt', id: v.id, title: v.title } });
    yt.t = startMs || 0; yt.d = 0; yt.state = -1; yt.adSeen = false; yt.direct = false;
    if (ytDirectWanted()) { ytDirect(v, startMs); return; }
    ytEmbed(v, startMs);
  }
  function ytDirect(v, startMs) {
    var mine = S;
    yt.direct = true;
    $('player-spinner').classList.remove('hidden');
    buildVodOsd(); showOsd();
    if (startMs > 0) App.toast(T('Resuming from {0}', fmtTime(startMs)));
    if (!v.trailer) ytFindNeighbours(v);   // a trailer: no channel list, it just ends
    Channel.stream(v.id).then(function (st) {
      if (S !== mine) return;
      S.durationHint = st.duration || 0;
      // Samsung: HD from YouTube's separate picture and sound streams, when the TV's browser engine can play them
      var hd = !st.live && st.videos && st.videos.length && Player.canDash(st.videos[0].mime, st.audio.mime);
      var plain = function () {
        if (!st.url) { yt.direct = false; ytEmbed(v, startMs); return; }   // no 360p stream for this video: YouTube's player
        S.url = st.url;
        Player.open(st.url, { startMs: st.live ? 0 : (startMs || 0), live: st.live, title: v.title, durationHint: S.durationHint });
      };
      if (!hd) { plain(); return; }
      // only when YouTube lets the whole video be read (else it would start and stop a few seconds in)
      var f = ytPickHd(st, +ytQuality());
      Channel.readable([f, st.audio]).then(function (ok) {
        if (S !== mine) return;
        if (!ok) { plain(); return; }
        S.ytStream = st;
        ytOpenHd(f, startMs || 0);
      });
    }, function () {
      if (S !== mine) return;
      yt.direct = false; ytEmbed(v, startMs);   // YouTube refused: its own player then
    });
  }
  // the quality asked for, or the nearest below it (else the lowest there is)
  function ytPickHd(st, want) {
    return st.videos.filter(function (f) { return f.q <= want; })[0] || st.videos[st.videos.length - 1];
  }
  function ytOpenHd(f, startMs) {
    S.ytQ = f.q; S.url = 'ytdash:' + S.video.id;
    Player.open(S.url, { startMs: startMs || 0, title: S.title, durationHint: S.durationHint, dash: { video: f, audio: S.ytStream.audio, duration: S.ytStream.duration } });
  }
  function ytEmbed(v, startMs) {
    yt.direct = false;
    var holder = $('yt-holder');
    holder.style.display = 'block';
    holder.innerHTML = '';
    holder.classList.add('covered');   // hidden until YouTube actually plays
    $('player-spinner').classList.remove('hidden');
    buildVodOsd(); showOsd();
    if (yt.frame) yt.frame = null;
    yt.frame = document.createElement('iframe');
    yt.frame.setAttribute('allow', 'autoplay; encrypted-media');
    yt.frame.src = Channel.playerUrl(v.id, { mode: 'full', start: Math.floor((startMs || 0) / 1000),
      fit: v.short || Channel.isShort(v.id) });
    applyYtQuality(yt.frame);
    holder.appendChild(yt.frame);
    if (startMs > 0) App.toast(T('Resuming from {0}', fmtTime(startMs)));
    if (!v.trailer) ytFindNeighbours(v);   // a trailer: no channel list, it just ends
    clearTimeout(yt.readyTimer);
    yt.readyTimer = setTimeout(function () {
      if (S && S.kind === 'yt' && yt.state !== 1) onError('YouTube did not start. Check the internet connection, or open it in the YouTube app.');
    }, 25000);
  }
  /* Quality: YouTube picks its resolution from the player's size, so we size the player accordingly
     and scale it to the screen. */
  var YT_SIZES = { '1080': [1920, 1080], '720': [1280, 720], '480': [854, 480], '360': [640, 360] };
  function ytQuality() { var q = Store.settings().ytQuality; return YT_SIZES[q] ? q : '720'; }
  /* ...and fitted to the player area, centred both ways: the area is 1920x1080 on TVs, but a Windows window (or a
     phone) can be wider or taller, which used to leave the picture in the top-left corner with a bar beside it */
  function applyYtQuality(f) {
    var s = YT_SIZES[ytQuality()], box = $('yt-holder');
    var W = (box && box.offsetWidth) || 1920, H = (box && box.offsetHeight) || 1080;
    var k = Math.min(W / s[0], H / s[1]);
    f.style.width = s[0] + 'px'; f.style.height = s[1] + 'px';
    f.style.left = Math.round((W - s[0] * k) / 2) + 'px'; f.style.top = Math.round((H - s[1] * k) / 2) + 'px';
    f.style.transform = 'scale(' + k + ')';
  }
  // the window changed size (Windows: resized, full screen on / off; phones: turned): fit it again
  window.addEventListener('resize', function () { if (yt.frame) setTimeout(function () { if (yt.frame) applyYtQuality(yt.frame); }, 50); });
  var infoWaiters = [];
  function ytInfo() {
    return new Promise(function (res) {
      infoWaiters.push(res);
      ytSend({ cmd: 'info' });
      setTimeout(function () { var i = infoWaiters.indexOf(res); if (i >= 0) { infoWaiters.splice(i, 1); res(null); } }, 1200);
    });
  }
  function ytOptions() {
    (yt.direct ? Promise.resolve(null) : ytInfo()).then(function (info) {
      if (!S || S.kind !== 'yt') return;
      info = info || { rates: [1], rate: 1, tracks: [], captions: null };
      var q = ytQuality(), items = [{ head: 'Quality' }], tv = Platform.name === 'tizen' || Platform.name === 'webos';
      var hdList = yt.direct && S.ytQ && S.ytStream ? S.ytStream.videos : null;
      if (hdList) hdList.forEach(function (f) { items.push({ label: T('{0}p · no ads', f.q), a: 'hdq', v: f.q, checked: f.q === S.ytQ }); });
      else if (tv) items.push({ label: 'No ads, when YouTube allows it', a: 'noads', v: true, checked: yt.direct });
      if (!yt.direct) [['1080', '1080p (Full HD)'], ['720', '720p (recommended)'], ['480', '480p'], ['360', '360p (slow internet)']].forEach(function (x) {
        items.push({ label: x[1], a: 'q', v: x[0], checked: q === x[0] });
      });
      if (tv && yt.direct) items.push({ label: 'HD · YouTube player (ads hidden)', a: 'noads', v: false, checked: false });
      if (info.rates && info.rates.length > 1) {
        items.push({ head: 'Speed' });
        info.rates.forEach(function (r) { items.push({ label: r === 1 ? 'Normal' : r + '×', a: 'rate', v: r, checked: r === info.rate }); });
      }
      items.push({ head: 'Subtitles' });
      items.push({ label: 'Off', a: 'cc', v: null, checked: !info.captions });
      (info.tracks || []).forEach(function (t) { items.push({ label: t.name, a: 'cc', v: t.code, checked: info.captions === t.code }); });
      if (!(info.tracks || []).length) items.push({ label: 'No subtitles for this video', a: 'none' });
      items.push({ head: 'More' });
      items.push({ label: 'Sleep timer', value: sleepTimer ? 'On' : 'Off', a: 'sleep' });
      items.push({ label: 'Restart from beginning', a: 'restart' });
      items.push({ label: 'Open in YouTube app', a: 'app' });
      App.menu(S.title, items).then(function (it) {
        if (!S) return;
        if (!it) { showOsd(); return; }   // closed with Back: let the timeline hide again
        if (it.a === 'q') {
          Store.setSetting('ytQuality', it.v); App.toast(T('Quality: {0}', T(it.label)));
          if (Platform.name === 'tizen' || Platform.name === 'webos') Store.setSetting('ytNoAds', false);
          if (yt.frame) applyYtQuality(yt.frame);
        }
        if (it.a === 'hdq' && it.v !== S.ytQ) {   // another quality of the same video, from the same moment
          if (YT_SIZES[String(it.v)]) Store.setSetting('ytQuality', String(it.v));
          var at = curTime();
          ytOpenHd(S.ytStream.videos.filter(function (f) { return f.q === it.v; })[0], at);
          App.toast(T('Quality: {0}', it.v + 'p'));
        }
        if (it.a === 'noads' && it.v !== yt.direct) {   // switch players, continuing from the same moment
          Store.setSetting('ytNoAds', it.v); save(true);
          playYouTube(S.video, curTime());
          return;
        }
        if (it.a === 'rate') { ytSend({ cmd: 'rate', r: it.v }); App.toast(T('Speed: {0}', T(it.label))); }
        if (it.a === 'cc') { ytSend({ cmd: 'captions', lang: it.v }); App.toast(T('Subtitles: {0}', T(it.label))); }
        if (it.a === 'sleep') sleepMenu();
        if (it.a === 'restart') seekTo(0);
        if (it.a === 'app') { var id = S.video.id; exit(); Channel.openInYouTubeApp(id); }
        showOsd();
      });
    });
  }

  /* ---------- the next video from the same channel ----------
     The channel's videos (newest first, as on its page): "next" is the one after the current, i.e. the next older.
     A video opened from Continue Watching doesn't say its channel: YouTube's oEmbed names it, then it is looked up. */
  var ytLists = {};
  function ytChannelId(v) {
    if (v.chId) return Promise.resolve(v.chId);
    return fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + v.id))
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (o) { return Channel.resolve(o.author_url || ''); })
      .then(function (found) { var id = found && found[0] && found[0].id; if (!id) throw new Error('no channel'); v.chId = id; return id; });
  }
  function ytChannelList(v) {
    return ytChannelId(v).then(function (id) {
      if (!ytLists[id]) ytLists[id] = Channel.of(id).tabs().catch(function (e) { delete ytLists[id]; throw e; });
      return ytLists[id];
    }).then(function (t) {
      var short = v.short || Channel.isShort(v.id);
      var list = (short ? t.shorts : t.videos) || [];
      return list.map(function (x) {
        if (!short || x.short) return x;
        var c = {}; for (var k in x) c[k] = x[k]; c.short = true; return c;   // (no Object.assign on older TVs)
      });
    });
  }
  // the videos before and after this one in its channel's list (null when there is none)
  function ytNeighbours(v) {
    return ytChannelList(v).then(function (list) {
      for (var i = 0; i < list.length; i++) if (list[i].id === v.id) return { prev: list[i - 1] || null, next: list[i + 1] || null };
      return { prev: null, next: null };
    }, function () { return { prev: null, next: null }; });
  }
  function ytAutoNext() { return Store.settings().ytAutoNext !== false; }
  function ytGo(v) { var p = Store.progress('yt:' + v.id); playYouTube(v, Store.inProgress(p) ? p.pos : 0); }
  // once the channel's list is known, the Previous / Next video buttons appear under the timeline
  function ytFindNeighbours(v) {
    var mine = S;
    ytNeighbours(v).then(function (nb) {
      if (!S || S !== mine || (!nb.prev && !nb.next)) return;
      S.prevEp = nb.prev ? { yt: nb.prev } : null;
      S.nextEp = nb.next ? { yt: nb.next } : null;
      if (S.epSel || S.nextShown) return;
      var off = osd.classList.contains('off');
      buildVodOsd();
      if (off) osd.classList.add('off');
    });
  }

  function ytTime() { return yt.direct ? Player.time() : yt.t; }
  function ytDuration() { return yt.direct ? (Player.duration() || (S && S.durationHint) || 0) : yt.d; }
  function ytPaused() { return yt.direct ? Player.paused() : yt.state === 2; }
  function ytToggle() { if (yt.direct) { Player.toggle(); return; } ytSend({ cmd: 'toggle' }); yt.state = yt.state === 1 ? 2 : 1; }
  function ytSeek(ms) { if (yt.direct) { Player.seek(Math.max(0, ms)); return; } yt.t = Math.max(0, ms); ytSend({ cmd: 'seek', t: yt.t / 1000 }); }
  function stopYouTube() {
    if (yt.direct) { yt.direct = false; Player.stop(); }
    clearTimeout(yt.readyTimer);
    var holder = $('yt-holder');
    holder.innerHTML = ''; holder.style.display = 'none';
    yt.frame = null; yt.state = -1;
  }

  return { playLive: playLive, playMovie: playMovie, playEpisode: playEpisode, playYouTube: playYouTube, exit: exit };
})();
