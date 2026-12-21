/* Which TV system we run on, and the few things that differ between them.
   Everything else (screens, design, features) is shared by Samsung Tizen, LG webOS and Android TV. */
var Platform = (function () {
  var ua = navigator.userAgent || '';
  var name =
    typeof tizen !== 'undefined' ? 'tizen' :
    typeof MdxNative !== 'undefined' ? 'android' :
    (typeof PalmServiceBridge !== 'undefined' || /Web0S|webOS/i.test(ua)) ? 'webos' :
    typeof MdxPC !== 'undefined' ? 'pc' :   // the Windows app (platforms/windows)
    'browser';
  /* Android builds tell us the device family: 'firetv', 'androidtv' or 'mobile' (phone / tablet) */
  var device = '';
  try { if (name === 'android' && MdxNative.device) device = String(MdxNative.device()); } catch (e) {}
  /* Samsung and LG remotes have red/green/yellow/blue buttons; Android TV and Fire TV remotes don't,
     so there the item actions live in an options menu (Fire TV: the ☰ button; any Android remote: hold OK). */
  var colorKeys = name !== 'android' && name !== 'pc';   // PC: a right click opens an item's options instead
  /* touch controls (swipe to scroll, tap, on-screen player buttons) only on Android phones and tablets:
     the Android app checks TV mode / Android TV / touchscreen itself, so TVs and TV boxes never get them. */
  var touch = (name === 'android' && device === 'mobile') || (name === 'browser' && /[?&]touch=1/.test(location.search));
  /* phones (not tablets) get a bigger layout: the screen is small and held close (see App fit) */
  var phone = touch && (Math.min(window.screen.width, window.screen.height) < 600 || /[?&]phone=1/.test(location.search));

  var awake = false, ssHooked = false, relaunchCb = null;
  /* LG webOS system services (luna://...) without LG's helper library */
  function luna(uri, params, cb) {
    try {
      var b = new PalmServiceBridge();
      b.onservicecallback = function (r) { if (cb) { try { cb(JSON.parse(r)); } catch (e) { cb({}); } } };
      b.call(uri, JSON.stringify(params || {}));
      return true;
    } catch (e) { return false; }
  }

  return {
    name: name,
    luna: name === 'webos' ? luna : null,   // LG system services (the player asks the TV's media service for subtitles)
    version: '1.6.13',
    device: device,
    fireTV: device === 'firetv',
    colorKeys: colorKeys,
    touch: touch,
    phone: phone,
    /* the label for the key that opens the options menu, where there are no colored buttons */
    menuKey: device === 'firetv' ? '☰' : touch ? 'Long-press' : name === 'pc' ? 'Right-click' : 'Hold OK',
    isTV: name !== 'browser',
    /* The TV's on-screen keyboard shrinks the window: TVs keep their full-HD layout. */
    keepFullHD: name !== 'browser' && name !== 'pc',   // a PC window fits the whole layout in, width and height

    /* key codes for "Back" on each remote */
    isBackKey: function (code) { return code === 10009 || code === 461 || code === 27; },

    registerKeys: function () {
      if (name !== 'tizen') return;
      try {
        var keys = ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind',
          'ChannelUp', 'ChannelDown', 'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue', 'Info',
          '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
        if (tizen.tvinputdevice.registerKeyBatch) tizen.tvinputdevice.registerKeyBatch(keys);
        else keys.forEach(function (k) { try { tizen.tvinputdevice.registerKey(k); } catch (e) {} });
      } catch (e) {}
    },

    /* no screen saver while sound plays without a video (the Quran): the TV's player does this itself for videos */
    keepAwake: function (on) {
      on = !!on;
      if (awake === on) return;
      awake = on;
      try {
        if (name === 'tizen' && webapis.appcommon) {
          var S = webapis.appcommon.AppCommonScreenSaverState;
          webapis.appcommon.setScreenSaver(on ? S.SCREEN_SAVER_OFF : S.SCREEN_SAVER_ON, function () {}, function () {});
        } else if (name === 'android' && MdxNative.keepAwake) MdxNative.keepAwake(on);
        else if (name === 'webos' && on && !ssHooked) {
          // LG: answer "not now" each time the TV asks whether it may start the screen saver
          ssHooked = true;
          luna('luna://com.webos.service.tvpower/power/registerScreenSaverRequest', { subscribe: true, clientName: 'com.mdluex.iptv' }, function (r) {
            if (awake && r && r.timestamp) luna('luna://com.webos.service.tvpower/power/responseScreenSaverRequest', { clientName: 'com.mdluex.iptv', ack: false, timestamp: r.timestamp });
          });
        }
      } catch (e) {}
    },

    exit: function () {
      try {
        if (name === 'tizen') tizen.application.getCurrentApplication().exit();
        else if (name === 'android') MdxNative.exit();
        else if (name === 'webos') window.close();
        else if (name === 'pc') MdxPC.send('exit');
        else return false;
        return true;
      } catch (e) { return false; }
    },

    /* Open a YouTube video in the TV's own YouTube app */
    openYouTube: function (id) {
      try {
        if (name === 'tizen') {
          var data = new tizen.ApplicationControlData('PAYLOAD', [JSON.stringify({ values: 'v=' + id })]);
          var ctrl = new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/view', null, null, null, [data]);
          tizen.application.launchAppControl(ctrl, '111299001912', function () {}, function () { App.toast('Could not open the YouTube app'); });
          return true;
        }
        if (name === 'android') { MdxNative.openUrl('https://www.youtube.com/watch?v=' + id); return true; }
        if (name === 'webos') {
          return luna('luna://com.webos.applicationManager/launch', { id: 'youtube.leanback.v4', params: { contentTarget: 'v=' + id } });
        }
      } catch (e) {}
      window.open('https://www.youtube.com/watch?v=' + id, '_blank');
      return false;
    },

    /* the notch / camera hole of a phone, as shares of the screen on each side; all 0 elsewhere */
    cutout: function () {
      try { if (name === 'android' && MdxNative.cutout) { var c = JSON.parse(MdxNative.cutout()); if (c) return { l: +c.l || 0, t: +c.t || 0, r: +c.r || 0, b: +c.b || 0 }; } } catch (e) {}
      return { l: 0, t: 0, r: 0, b: 0 };
    },

    /* This TV's home-network address, or null: cb('192.168.1.20') */
    localIp: function (cb) {
      var done = false; function fin(ip) { if (done) return; done = true; cb(ip && /^\d+\.\d+\.\d+\.\d+$/.test(ip) && ip !== '0.0.0.0' ? ip : null); }
      try {
        if (name === 'tizen' && typeof webapis !== 'undefined' && webapis.network) { fin(webapis.network.getIp()); return; }
        if (name === 'android') { fin(MdxNative.localIp()); return; }
        if (name === 'webos' && luna('luna://com.webos.service.connectionmanager/getStatus', {}, function (r) {
          fin((r.wired && r.wired.state === 'connected' && r.wired.ipAddress) || (r.wifi && r.wifi.ipAddress) || null);
        })) { setTimeout(function () { fin(null); }, 3000); return; }
      } catch (e) {}
      fin(null);
    },

    /* Live TV default: webOS plays HLS most reliably; Samsung and Android (ExoPlayer) handle MPEG-TS */
    defaultLiveFormat: name === 'webos' ? 'm3u8' : 'ts',

    /* Which screen the app was opened for: 'quran' from the "Mdluex Quran" icon, otherwise ''. */
    startPage: function () { return pageFrom(launchInfo()); },
    /* The "Mdluex Quran" icon was used while the app was already open: cb('quran') */
    onRelaunch: function (cb) {
      if (name === 'webos') document.addEventListener('webOSRelaunch', function (e) { cb(pageFrom((e && e.detail) || launchInfo())); });
      else if (name === 'tizen') window.addEventListener('appcontrol', function () { cb(pageFrom(launchInfo())); });
      else if (name === 'android') relaunchCb = cb;   // MainActivity calls Platform.relaunched('quran')
    },
    relaunched: function (page) { if (relaunchCb) relaunchCb(page || ''); },

    /* The "Mdluex Quran" icon in the TV's / PC's app list, switched on and off in Settings.
       Android: a second launcher entry; Windows: desktop and Start menu shortcuts; LG: a launch point.
       Samsung can't add icons from inside an app: there it is a small companion app the installer adds. */
    quranShortcut: {
      supported: name === 'android' || name === 'pc' || name === 'webos',
      get: function () {
        try {
          if (name === 'android') return !!MdxNative.quranShortcut();
          if (name === 'pc') return !!MdxPC.quranShortcut;
          if (name === 'webos') return !!localStorage.getItem('mdx-quran-lp');
        } catch (e) {}
        return false;
      },
      /* cb(ok): false when the TV refused */
      set: function (on, cb) {
        cb = cb || function () {};
        try {
          if (name === 'android') { MdxNative.setQuranShortcut(!!on); cb(true); return; }
          if (name === 'pc') { MdxPC.quranShortcut = !!on; MdxPC.send(on ? 'quran-shortcut:on' : 'quran-shortcut:off'); cb(true); return; }
          if (name === 'webos') {
            var lp = localStorage.getItem('mdx-quran-lp');
            if (!on) {
              if (!lp) { cb(true); return; }
              luna('luna://com.webos.applicationManager/removeLaunchPoint', { launchPointId: lp }, function (r) {
                if (r && r.returnValue !== false) localStorage.removeItem('mdx-quran-lp');
                cb(!!(r && r.returnValue !== false));
              });
              return;
            }
            if (lp) { cb(true); return; }
            var dir = decodeURIComponent(location.pathname).replace(/[^\/]*$/, '');   // the app's folder on the TV
            luna('luna://com.webos.applicationManager/addLaunchPoint', {
              id: 'com.mdluex.iptv', title: 'Mdluex Quran', icon: dir + 'quran-icon-80.png', largeIcon: dir + 'quran-icon-130.png',
              bgImage: dir + 'webos-bg.png', iconColor: '#222222', params: { page: 'quran' }
            }, function (r) {
              if (r && r.returnValue !== false && r.launchPointId) { try { localStorage.setItem('mdx-quran-lp', r.launchPointId); } catch (e) {} cb(true); }
              else cb(false);
            });
            return;
          }
        } catch (e) {}
        cb(false);
      }
    }
  };
  /* what the app was launched with (a shortcut or another app asks for a screen) */
  function launchInfo() {
    try {
      if (name === 'android' && MdxNative.startPage) return { page: String(MdxNative.startPage() || '') };
      if (name === 'pc') return { page: MdxPC.startPage || '' };
      if (name === 'webos') {
        var s = (window.webOSSystem && webOSSystem.launchParams) || (window.PalmSystem && PalmSystem.launchParams) || '';
        return typeof s === 'string' ? (s ? JSON.parse(s) : {}) : s;
      }
      if (name === 'tizen') {
        var rc = tizen.application.getCurrentApplication().getRequestedAppControl(), out = {};
        ((rc && rc.appControl && rc.appControl.data) || []).forEach(function (d) { out[d.key] = d.value && d.value[0]; });
        return out;
      }
      if (name === 'browser') { var m = /[?&]page=(\w+)/.exec(location.search); return { page: m ? m[1] : '' }; }
    } catch (e) {}
    return {};
  }
  function pageFrom(p) { return p && p.page === 'quran' ? 'quran' : ''; }
})();
/* Windows app: it starts in full screen; Esc leaves full screen (then Esc goes back as usual), F11 or Alt+Enter
   switches it */
if (Platform.name === 'pc') {
  MdxPC.full = true;
  var FS_ICON = {
    enter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    leave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'
  };
  MdxPC.setFull = function (on) {
    MdxPC.full = !!on;
    MdxPC.send(on ? 'fullscreen:on' : 'fullscreen:off');
    Array.prototype.forEach.call(document.querySelectorAll('.fs-btn'), function (b) { paint(b); });
  };
  function paint(b) { b.innerHTML = FS_ICON[MdxPC.full ? 'leave' : 'enter']; b.title = MdxPC.full ? 'Exit full screen (Esc)' : 'Full screen (F11)'; }
  /* a full screen button (the top bar has one; the player's controls add their own next to their clock) */
  MdxPC.button = function () {
    var b = document.createElement('div');
    b.className = 'fs-btn';
    b.onclick = function (e) { e.stopPropagation(); MdxPC.setFull(!MdxPC.full); };
    paint(b);
    return b;
  };
  document.addEventListener('keydown', function (e) {
    var toggle = e.keyCode === 122 || (e.keyCode === 13 && e.altKey);
    if (toggle || (e.keyCode === 27 && MdxPC.full)) {
      e.preventDefault(); e.stopPropagation();
      MdxPC.setFull(toggle ? !MdxPC.full : false);
    }
  }, true);
  // a double click on the video or an empty spot switches full screen (not on buttons, cards or text boxes)
  document.addEventListener('dblclick', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('.focusable, input, textarea, select, a, .fs-btn, .btn, .card, .set-row, .menu-item')) return;
    if (window.getSelection) { try { window.getSelection().removeAllRanges(); } catch (x) {} }
    MdxPC.setFull(!MdxPC.full);
  });
  // the full screen button, right of the clock
  (function addButton() {
    var right = document.getElementById('top-right');
    if (!right) { document.addEventListener('DOMContentLoaded', addButton); return; }
    if (document.getElementById('fs-btn')) return;
    var b = MdxPC.button();
    b.id = 'fs-btn';
    right.appendChild(b);
  })();
}
document.documentElement.className += ' platform-' + Platform.name + (Platform.fireTV ? ' platform-firetv' : '') + (Platform.touch ? ' touch' : '') + (Platform.phone ? ' phone' : '');
