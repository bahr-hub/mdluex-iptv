package com.mdluex.iptv;

import android.annotation.SuppressLint;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.Collections;
import java.util.Locale;
import android.app.Activity;
import android.app.UiModeManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.SurfaceView;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import androidx.annotation.OptIn;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.Tracks;
import androidx.media3.common.VideoSize;
import androidx.media3.common.text.Cue;
import androidx.media3.common.text.CueGroup;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.SeekParameters;
import androidx.media3.exoplayer.upstream.DefaultBandwidthMeter;
import androidx.media3.extractor.DefaultExtractorsFactory;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Mdluex IPTV for Android TV: the shared TV app runs in a full-screen WebView; video plays in a native
 * ExoPlayer underneath it (the page turns see-through while a video plays).
 */
@OptIn(markerClass = UnstableApi.class)
public class MainActivity extends Activity {
    private WebView web;
    private SurfaceView surface;
    private FrameLayout root;
    private ExoPlayer player;
    private final Handler main = new Handler(Looper.getMainLooper());
    private String aspect = "fit";
    private int videoW = 16, videoH = 9;
    // read from the page's JavaScript thread, updated on the main thread
    private volatile long curTime = 0, curDuration = 0;
    private volatile boolean paused = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        startPage = pageOf(getIntent());
        main.post(() -> { try { phoneShortcut(getPackageManager().getComponentEnabledSetting(quranAlias()) != PackageManager.COMPONENT_ENABLED_STATE_DISABLED); } catch (Exception e) {} });
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        surface = new SurfaceView(this);
        root.addView(surface, new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER));
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        // phones with a notch / camera hole: tell the page where it is (as a share of the screen), so nothing is drawn
        // under it. Devices without one report 0 and look exactly as before.
        root.setOnApplyWindowInsetsListener((v, ins) -> {
            float l = 0, t = 0, r = 0, b = 0, w = Math.max(1, v.getWidth()), h = Math.max(1, v.getHeight());
            if (Build.VERSION.SDK_INT >= 28 && ins.getDisplayCutout() != null) {
                android.view.DisplayCutout c = ins.getDisplayCutout();
                l = c.getSafeInsetLeft() / w; t = c.getSafeInsetTop() / h; r = c.getSafeInsetRight() / w; b = c.getSafeInsetBottom() / h;
            }
            String j = String.format(Locale.US, "{\"l\":%.4f,\"t\":%.4f,\"r\":%.4f,\"b\":%.4f}", l, t, r, b);
            if (!j.equals(cutout)) {
                cutout = j;
                web.post(() -> web.evaluateJavascript("window.dispatchEvent(new Event('resize'))", null));
            }
            return ins;
        });
        root.addOnLayoutChangeListener((v, a, b2, c2, d, e, f, g, i) -> v.requestApplyInsets());

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true); // IPTV servers do not send CORS headers
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        // the app is laid out for 1920x1080: honour its viewport and fit it to the screen at any TV density
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        web.setInitialScale(0);
        webUa = s.getUserAgentString();   // the browser's own name, before the app's tag is added (see playerNames)
        s.setUserAgentString(s.getUserAgentString() + " MdluexAndroidTV/" + BuildConfigVersion.NAME);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient());
        web.addJavascriptInterface(new Bridge(), "MdxNative");
        // YouTube without ads: inside YouTube's player frame a script removes the ads from the video's data first
        try {
            if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.DOCUMENT_START_SCRIPT)) {
                java.io.InputStream in = getAssets().open("www/js/ytclean.js");
                java.io.ByteArrayOutputStream buf = new java.io.ByteArrayOutputStream();
                byte[] b = new byte[8192]; int n;
                while ((n = in.read(b)) > 0) buf.write(b, 0, n);
                in.close();
                java.util.Set<String> origins = new java.util.HashSet<>(java.util.Arrays.asList(
                        "https://www.youtube.com", "https://www.youtube-nocookie.com"));
                androidx.webkit.WebViewCompat.addDocumentStartJavaScript(web, buf.toString("UTF-8"), origins);
            }
        } catch (Exception e) { /* older WebView: ads are hidden and muted by the player page instead */ }
        // web debugging only in debug builds (never in the published APK)
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
        web.loadUrl("file:///android_asset/www/index.html");
        web.requestFocus();

        // Android 13+ (predictive back) hands Back to this callback instead of a key event:
        // send it to the app so Back closes the player / goes back instead of closing the app.
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::sendBack);
        }
    }

    private volatile String cutout = "{\"l\":0,\"t\":0,\"r\":0,\"b\":0}";
    private long lastBack;
    /** Back can arrive both as a key event and as a back callback: send it to the app only once. */
    private void sendBack() {
        long now = SystemClock.uptimeMillis();
        if (now - lastBack < 250) return;
        lastBack = now;
        web.evaluateJavascript("window.App&&App.key(10009)", null);
    }

    /** A TV (or TV box): TV mode, the Android TV (leanback) feature, or no touchscreen at all. */
    private boolean isTV() {
        UiModeManager ui = (UiModeManager) getSystemService(UI_MODE_SERVICE);
        PackageManager pm = getPackageManager();
        return (ui != null && ui.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION)
                || pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK)
                || !pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN);
    }

    private boolean isFireTV() {
        return getPackageManager().hasSystemFeature("amazon.hardware.fire_tv")
                || (Build.MANUFACTURER.equalsIgnoreCase("Amazon") && Build.MODEL.startsWith("AFT"));
    }

    /* ------------------------------------------------------------------ remote keys -> app */

    /** Android key code -> the key code the shared app understands (Tizen/web numbering). */
    private static int mapKey(int k) {
        switch (k) {
            case KeyEvent.KEYCODE_BACK: return 10009;
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: return 10252;
            case KeyEvent.KEYCODE_MEDIA_PLAY: return 415;
            case KeyEvent.KEYCODE_MEDIA_PAUSE: return 19;
            case KeyEvent.KEYCODE_MEDIA_STOP: return 413;
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: return 417;
            case KeyEvent.KEYCODE_MEDIA_REWIND: return 412;
            case KeyEvent.KEYCODE_CHANNEL_UP: case KeyEvent.KEYCODE_PAGE_UP: return 427;
            case KeyEvent.KEYCODE_CHANNEL_DOWN: case KeyEvent.KEYCODE_PAGE_DOWN: return 428;
            case KeyEvent.KEYCODE_PROG_RED: return 403;
            case KeyEvent.KEYCODE_PROG_GREEN: return 404;
            case KeyEvent.KEYCODE_PROG_YELLOW: return 405;
            case KeyEvent.KEYCODE_PROG_BLUE: return 406;
            case KeyEvent.KEYCODE_INFO: case KeyEvent.KEYCODE_MENU: return 457;
            default:
                if (k >= KeyEvent.KEYCODE_0 && k <= KeyEvent.KEYCODE_9) return 48 + (k - KeyEvent.KEYCODE_0);
                return 0; // arrows and OK go to the page as normal key presses
        }
    }

    /* Android TV and Fire TV remotes have no colored buttons. Holding OK opens the app's options
       menu (the same as Info / the Fire TV ☰ button); a short press still selects. So OK is held back
       until it is released or held long enough. */
    private KeyEvent okDown;
    private boolean okLong;
    private static boolean isOk(int k) {
        return k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_ENTER || k == KeyEvent.KEYCODE_NUMPAD_ENTER;
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (isOk(e.getKeyCode())) {
            if (e.getAction() == KeyEvent.ACTION_DOWN) {
                if (e.getRepeatCount() == 0) { okDown = KeyEvent.changeAction(e, KeyEvent.ACTION_DOWN); okLong = false; }
                else if (!okLong && okDown != null && (e.isLongPress() || e.getEventTime() - okDown.getDownTime() >= 600)) {
                    okLong = true;
                    web.evaluateJavascript("window.App&&App.key(457)", null);
                }
                return true;
            }
            if (e.getAction() == KeyEvent.ACTION_UP) {
                KeyEvent down = okDown;
                okDown = null;
                if (okLong || down == null) return true;
                super.dispatchKeyEvent(down);   // a short press: deliver it now, as a normal OK
                return super.dispatchKeyEvent(e);
            }
        }
        int code = mapKey(e.getKeyCode());
        if (code != 0) {
            if (code == 10009) {
                if (e.getAction() == KeyEvent.ACTION_UP) sendBack();
            } else if (e.getAction() == KeyEvent.ACTION_DOWN) {
                web.evaluateJavascript("window.App&&App.key(" + code + ")", null);
            }
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    /* ------------------------------------------------------------------ native player */

    /** Requests the shared app can't make itself (a Stalker portal needs a Cookie header, which web pages may not
     *  send). Runs on a background thread; the answer goes to window.__mdxHttp(id, status, body). */
    private final java.util.concurrent.ExecutorService net = java.util.concurrent.Executors.newFixedThreadPool(4);
    private void httpRequest(String id, String url, String headersJson, int timeoutMs) {
        net.execute(() -> {
            int status = 0; String body = "";
            java.net.HttpURLConnection c = null;
            try {
                c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                c.setConnectTimeout(Math.min(timeoutMs, 15000)); c.setReadTimeout(timeoutMs);
                c.setInstanceFollowRedirects(true);
                JSONObject h = new JSONObject(headersJson == null || headersJson.isEmpty() ? "{}" : headersJson);
                java.util.Iterator<String> keys = h.keys();
                while (keys.hasNext()) { String k = keys.next(); c.setRequestProperty(k, h.optString(k)); }
                status = c.getResponseCode();
                java.io.InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
                if (in != null) {
                    java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                    byte[] buf = new byte[16384]; int n; long total = 0;
                    while ((n = in.read(buf)) > 0) { out.write(buf, 0, n); total += n; if (total > 40L * 1024 * 1024) break; }
                    in.close();
                    body = out.toString("UTF-8");
                }
            } catch (Exception e) { status = 0; body = ""; }
            finally { if (c != null) c.disconnect(); }
            final String js = "window.__mdxHttp&&__mdxHttp(" + JSONObject.quote(id) + "," + status + "," + JSONObject.quote(body) + ")";
            main.post(() -> web.evaluateJavascript(js, null));
        });
    }

    private void js(String event, Object value) {
        String v = value instanceof String ? JSONObject.quote((String) value) : String.valueOf(value);
        main.post(() -> web.evaluateJavascript("window.__mdxNative&&__mdxNative('" + event + "'," + v + ")", null));
    }

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (player == null) return;
            curTime = player.getCurrentPosition();
            long d = player.getDuration();
            curDuration = d == C.TIME_UNSET || d < 0 ? 0 : d;
            paused = !player.getPlayWhenReady();
            js("time", curTime);
            main.postDelayed(this, 500);
        }
    };

    private void layoutSurface() {
        int w = root.getWidth(), h = root.getHeight();
        if (w == 0 || h == 0) return;
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(w, h, Gravity.CENTER);
        if (!"fill".equals(aspect) && videoW > 0 && videoH > 0) {
            float vr = (float) videoW / videoH, sr = (float) w / h;
            if (vr > sr) lp.height = Math.round(w / vr); else lp.width = Math.round(h * vr);
        }
        surface.setLayoutParams(lp);
    }

    /* headers for the next streams (a Stalker portal's MAG user agent and MAC cookie); set by the app before each play */
    private volatile String playHeaders = "{}";

    /* Some providers answer a player they do not know with an error ("bad HTTP status", mostly 403): the same channel
       plays on a TV and fails on a phone. So when a stream is refused, it is asked again as the players providers
       expect (VLC, a browser, FFmpeg, OkHttp), and the one that worked is remembered for that server. */
    private String[] playerNames() {
        return new String[] {
            "MdluexIPTV-AndroidTV/" + BuildConfigVersion.NAME,
            "VLC/3.0.21 LibVLC/3.0.21",
            webUa == null || webUa.isEmpty() ? "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36" : webUa,
            "Lavf/60.16.100",
            "okhttp/4.12.0"
        };
    }
    private String webUa = "";
    private final java.util.Map<String, Integer> nameFor = new java.util.HashMap<>();
    private static String hostOf(String url) { try { String h = Uri.parse(url).getHost(); return h == null ? "" : h; } catch (Exception e) { return ""; } }
    private int savedName(String host) {
        Integer i = nameFor.get(host);
        if (i != null) return i;
        try { return getSharedPreferences("mdx-player", MODE_PRIVATE).getInt("ua:" + host, 0); } catch (Exception e) { return 0; }
    }
    private void saveName(String host, int i) {
        Integer was = nameFor.get(host);
        if (was != null && was == i) return;
        nameFor.put(host, i);
        try { getSharedPreferences("mdx-player", MODE_PRIVATE).edit().putInt("ua:" + host, i).apply(); } catch (Exception ignored) {}
    }

    private void startPlayer(String url, long startMs, boolean live) { startPlayer(url, startMs, live, false, -1); }
    private void startPlayer(String url, long startMs, boolean live, boolean asHls) { startPlayer(url, startMs, live, asHls, -1); }

    /* asHls: play the address as HLS whatever its name says. Some servers answer a .ts (or .mp4/.mkv) address with
       an HLS playlist; ExoPlayer then fails with PARSING_CONTAINER_UNSUPPORTED, and the same address is tried as HLS. */
    private void startPlayer(String url, long startMs, boolean live, boolean asHls, int nameIdx) {
        releasePlayer();
        final String srcUrl = url; final long srcStart = startMs; final boolean srcLive = live, srcHls = asHls;
        final String srcHost = hostOf(url);
        final String[] names = playerNames();
        final int srcName = Math.max(0, Math.min(names.length - 1, nameIdx >= 0 ? nameIdx : savedName(srcHost)));
        String ua = names[srcName];
        boolean own = false;   // a portal's own player name is never replaced
        java.util.Map<String, String> extra = new java.util.HashMap<>();
        try {
            JSONObject hs = new JSONObject(playHeaders);
            java.util.Iterator<String> keys = hs.keys();
            while (keys.hasNext()) { String k = keys.next(); if ("User-Agent".equalsIgnoreCase(k)) { ua = hs.optString(k); own = true; } else extra.put(k, hs.optString(k)); }
        } catch (Exception ignored) {}
        final boolean ownName = own;
        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
                .setUserAgent(ua)
                .setDefaultRequestProperties(extra)
                .setAllowCrossProtocolRedirects(true) // load-balancer redirects
                .setConnectTimeoutMs(15000).setReadTimeoutMs(30000);
        // movies sent as plain .ts / files without an index: still seekable, and the duration is known
        DefaultExtractorsFactory extractors = new DefaultExtractorsFactory()
                .setConstantBitrateSeekingEnabled(true)
                .setConstantBitrateSeekingAlwaysEnabled(true);
        player = new ExoPlayer.Builder(this)
                // if the hardware decoder refuses a stream, try the next one instead of failing
                .setRenderersFactory(new DefaultRenderersFactory(this).setEnableDecoderFallback(true))
                .setMediaSourceFactory(new DefaultMediaSourceFactory(new DefaultDataSource.Factory(this, http), extractors))
                // adaptive streams start at a high quality (not the lowest) and step down only if the line is slow
                .setBandwidthMeter(new DefaultBandwidthMeter.Builder(this).setInitialBitrateEstimate(12_000_000L).build())
                // start when 2.5 s is ready (5 s after a stall), keep up to 50 s ahead for a smooth picture
                .setLoadControl(new DefaultLoadControl.Builder()
                        .setBufferDurationsMs(15000, 50000, 2500, 5000)
                        .setPrioritizeTimeOverSizeThresholds(true).build())
                .build();
        player.setSeekParameters(live ? SeekParameters.DEFAULT : SeekParameters.CLOSEST_SYNC);   // seeks land at once
        player.addAnalyticsListener(new androidx.media3.exoplayer.analytics.AnalyticsListener() {
            long[] under = new long[4]; int ui = 0;
            @Override public void onAudioSinkError(androidx.media3.exoplayer.analytics.AnalyticsListener.EventTime t, Exception e) { resyncSoon(); }
            @Override public void onAudioCodecError(androidx.media3.exoplayer.analytics.AnalyticsListener.EventTime t, Exception e) { resyncSoon(); }
            @Override public void onAudioUnderrun(androidx.media3.exoplayer.analytics.AnalyticsListener.EventTime t, int size, long ms, long since) {
                long now = android.os.SystemClock.elapsedRealtime();
                under[ui++ % 4] = now;
                if (ui >= 4 && now - under[ui % 4] < 10000) { ui = 0; resyncSoon(); }   // 4 underruns in 10 s: audio is stuck
            }
        });
        applyMaxHeight();
        player.setVideoSurfaceView(surface);
        MediaItem.Builder item = new MediaItem.Builder().setUri(Uri.parse(url));
        if (asHls || url.toLowerCase().contains(".m3u8")) item.setMimeType(MimeTypes.APPLICATION_M3U8);
        item.setLiveConfiguration(new MediaItem.LiveConfiguration.Builder().setMinPlaybackSpeed(1f).setMaxPlaybackSpeed(1f).build());
        player.addListener(new Player.Listener() {
            boolean readySent = false;
            @Override public void onPlaybackStateChanged(int st) {
                if (st == Player.STATE_BUFFERING) js("buffering", true);
                if (st == Player.STATE_READY) {
                    js("buffering", false);
                    if (!readySent) { readySent = true; js("ready", 0); if (!ownName) saveName(srcHost, srcName); }
                }
                if (st == Player.STATE_ENDED) js("end", 0);
            }
            @Override public void onPlayerError(PlaybackException err) {
                if (!srcHls && !srcUrl.toLowerCase().contains(".m3u8")
                        && err.errorCode == PlaybackException.ERROR_CODE_PARSING_CONTAINER_UNSUPPORTED) {
                    long at = srcLive || player == null ? 0 : Math.max(srcStart, player.getCurrentPosition());
                    main.post(() -> startPlayer(srcUrl, at, srcLive, true, srcName));
                    return;
                }
                int http = 0;
                for (Throwable c = err; c != null; c = c.getCause()) {
                    if (c instanceof androidx.media3.datasource.HttpDataSource.InvalidResponseCodeException) { http = ((androidx.media3.datasource.HttpDataSource.InvalidResponseCodeException) c).responseCode; break; }
                }
                // refused before it ever played: ask as the next kind of player (not for 404: the address itself is wrong)
                if (err.errorCode == PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS && !readySent && !ownName && http != 404 && srcName + 1 < names.length) {
                    main.post(() -> startPlayer(srcUrl, srcStart, srcLive, srcHls, srcName + 1));
                    return;
                }
                js("error", "Playback error: " + err.getErrorCodeName() + (http > 0 ? " (HTTP " + http + ")" : ""));
            }
            @Override public void onCues(CueGroup cues) {
                StringBuilder sb = new StringBuilder();
                for (Cue c : cues.cues) if (c.text != null) { if (sb.length() > 0) sb.append('\n'); sb.append(c.text); }
                js("subtitle", sb.toString());
            }
            @Override public void onVideoSizeChanged(VideoSize vs) {
                if (vs.width > 0 && vs.height > 0) {
                    videoW = Math.round(vs.width * vs.pixelWidthHeightRatio);
                    videoH = vs.height;
                    layoutSurface();
                }
            }
        });
        player.setMediaItem(item.build(), Math.max(0, startMs));
        player.prepare();
        player.setPlayWhenReady(true);
        paused = false;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        main.removeCallbacks(tick);
        main.postDelayed(tick, 500);
    }

    private void releasePlayer() {
        main.removeCallbacks(tick);
        if (player != null) { player.release(); player = null; }
        curTime = 0; curDuration = 0;
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private String tracksJson() {
        JSONObject out = new JSONObject();
        JSONArray audio = new JSONArray(), text = new JSONArray();
        try {
            if (player != null) {
                int gi = 0;
                for (Tracks.Group g : player.getCurrentTracks().getGroups()) {
                    for (int i = 0; i < g.length; i++) {
                        Format f = g.getTrackFormat(i);
                        String lang = f.language != null ? f.language.toUpperCase() : (f.label != null ? f.label : "Track " + (i + 1));
                        int index = gi * 100 + i;
                        if (g.getType() == C.TRACK_TYPE_AUDIO) {
                            audio.put(new JSONObject().put("index", index).put("label", lang + (f.channelCount > 0 ? " (" + f.channelCount + "ch)" : "")));
                            if (g.isTrackSelected(i)) out.put("audioCurrent", index);
                        } else if (g.getType() == C.TRACK_TYPE_TEXT) {
                            text.put(new JSONObject().put("index", index).put("label", lang));
                            if (g.isTrackSelected(i)) out.put("textCurrent", index);
                        }
                    }
                    gi++;
                }
            }
            out.put("audio", audio).put("text", text);
        } catch (Exception ignored) { }
        return out.toString();
    }

    private long lastResync = 0;
    /** Audio stopped or drifted: a seek to the same spot flushes both and starts them together again. */
    private void resync() {
        if (player == null) return;
        if (player.isCurrentMediaItemLive()) player.seekToDefaultPosition();
        else player.seekTo(Math.max(0, player.getCurrentPosition() - 200));
    }
    private void resyncSoon() {
        long now = android.os.SystemClock.elapsedRealtime();
        if (now - lastResync < 15000) return;   // at most every 15 s
        lastResync = now;
        main.postDelayed(this::resync, 300);
    }

    /** Highest video resolution to play (0 = no limit); kept for the next videos too. */
    private int maxHeight = 0;
    private void applyMaxHeight() {
        if (player == null) return;
        androidx.media3.common.TrackSelectionParameters.Builder b = player.getTrackSelectionParameters().buildUpon();
        if (maxHeight > 0) b.setMaxVideoSize(Integer.MAX_VALUE, maxHeight); else b.clearVideoSizeConstraints();
        player.setTrackSelectionParameters(b.build());
    }
    private String qualitiesJson() {
        JSONArray out = new JSONArray();
        try {
            if (player != null) {
                java.util.TreeMap<Integer, Integer> byH = new java.util.TreeMap<>(java.util.Collections.reverseOrder());
                for (Tracks.Group g : player.getCurrentTracks().getGroups()) {
                    if (g.getType() != C.TRACK_TYPE_VIDEO) continue;
                    for (int i = 0; i < g.length; i++) {
                        if (!g.isTrackSupported(i)) continue;
                        Format f = g.getTrackFormat(i);
                        if (f.height <= 0) continue;
                        Integer prev = byH.get(f.height);
                        if (prev == null || f.bitrate > prev) byH.put(f.height, Math.max(0, f.bitrate));
                    }
                }
                if (byH.size() > 1) for (java.util.Map.Entry<Integer, Integer> e : byH.entrySet())
                    out.put(new JSONObject().put("h", e.getKey()).put("bw", e.getValue()));
            }
        } catch (Exception ignored) { }
        return out.toString();
    }

    private void selectTrack(String type, int index) {
        if (player == null) return;
        int ttype = "AUDIO".equals(type) ? C.TRACK_TYPE_AUDIO : C.TRACK_TYPE_TEXT;
        if (index < 0) {
            player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon().setTrackTypeDisabled(ttype, true).build());
            return;
        }
        int gi = index / 100, ti = index % 100;
        java.util.List<Tracks.Group> groups = player.getCurrentTracks().getGroups();
        if (gi >= groups.size()) return;
        player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon()
                .setTrackTypeDisabled(ttype, false)
                .setOverrideForType(new TrackSelectionOverride(groups.get(gi).getMediaTrackGroup(), ti))
                .build());
        if (ttype == C.TRACK_TYPE_AUDIO) main.postDelayed(this::resync, 500);
    }

    /** Called from the shared app's JavaScript as window.MdxNative.* */
    private class Bridge {
        @JavascriptInterface public void setPlayHeaders(String json) { playHeaders = json == null || json.isEmpty() ? "{}" : json; }
        @JavascriptInterface public void play(String url, double startMs, boolean live) { main.post(() -> startPlayer(url, (long) startMs, live)); }
        @JavascriptInterface public void pause() { main.post(() -> { if (player != null) player.setPlayWhenReady(false); paused = true; }); }
        @JavascriptInterface public void resume() { main.post(() -> { if (player != null) player.setPlayWhenReady(true); paused = false; }); }
        @JavascriptInterface public void seek(double ms) { main.post(() -> { if (player != null) player.seekTo((long) ms); }); curTime = (long) ms; }
        @JavascriptInterface public void stop() { main.post(MainActivity.this::releasePlayer); }
        @JavascriptInterface public double getTime() { return curTime; }
        @JavascriptInterface public double getDuration() { return curDuration; }
        @JavascriptInterface public boolean isPaused() { return paused; }
        @JavascriptInterface public String tracks() {
            final String[] r = {"{\"audio\":[],\"text\":[]}"};
            final Object lock = new Object();
            synchronized (lock) {
                main.post(() -> { synchronized (lock) { r[0] = tracksJson(); lock.notifyAll(); } });
                try { lock.wait(1000); } catch (InterruptedException ignored) { }
            }
            return r[0];
        }
        @JavascriptInterface public void resync() { main.post(MainActivity.this::resync); }
        @JavascriptInterface public void setMaxHeight(double h) { main.post(() -> { maxHeight = (int) h; applyMaxHeight(); }); }
        @JavascriptInterface public String qualities() {
            final String[] r = {"[]"};
            final Object lock = new Object();
            synchronized (lock) {
                main.post(() -> { synchronized (lock) { r[0] = qualitiesJson(); lock.notifyAll(); } });
                try { lock.wait(1000); } catch (InterruptedException ignored) { }
            }
            return r[0];
        }
        @JavascriptInterface public void selectTrack(String type, double index) { main.post(() -> MainActivity.this.selectTrack(type, (int) index)); }
        @JavascriptInterface public void setAspect(String mode) { main.post(() -> { aspect = mode; layoutSurface(); }); }
        @JavascriptInterface public void keepAwake(boolean on) {
            main.post(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else if (player == null) getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
        @JavascriptInterface public void http(String id, String url, String headersJson, double timeoutMs) { httpRequest(id, url, headersJson, (int) timeoutMs); }
        @JavascriptInterface public void openUrl(String url) {
            main.post(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) { }
            });
        }
        /** "firetv" on Amazon Fire TV devices, otherwise "androidtv" */
        /** "firetv", "androidtv", or "mobile" (a phone or tablet: the only kind that gets touch controls) */
        @JavascriptInterface public String device() { return isFireTV() ? "firetv" : (isTV() ? "androidtv" : "mobile"); }
        /* where the screen's notch is: shares of the width / height on each side ({l,t,r,b}, 0 = none) */
        @JavascriptInterface public String cutout() { return cutout; }
        /* this device's home-network address (the app searches that network for a Mdluex IPTV Server) */
        @JavascriptInterface public String localIp() {
            try {
                for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                    if (!ni.isUp() || ni.isLoopback()) continue;
                    for (InetAddress a : Collections.list(ni.getInetAddresses()))
                        if (a instanceof Inet4Address && a.isSiteLocalAddress()) return a.getHostAddress();
                }
            } catch (Exception e) {}
            return "";
        }
        @JavascriptInterface public void exit() { main.post(MainActivity.this::finish); }
        /* 'quran' when opened from the "Mdluex Quran" icon (or its phone shortcut), otherwise '' */
        @JavascriptInterface public String startPage() { return startPage; }
        /* the "Mdluex Quran" icon / TV tile: on or off (Settings) */
        @JavascriptInterface public boolean quranShortcut() {
            return getPackageManager().getComponentEnabledSetting(quranAlias()) != PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
        }
        @JavascriptInterface public void setQuranShortcut(boolean on) {
            getPackageManager().setComponentEnabledSetting(quranAlias(),
                    on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
                    PackageManager.DONT_KILL_APP);
            main.post(() -> phoneShortcut(on));
        }
    }

    /* ------------------------------------------------------------------ "Mdluex Quran" */

    private String startPage = "";
    private android.content.ComponentName quranAlias() { return new android.content.ComponentName(this, getPackageName() + ".QuranLauncher"); }
    /** 'quran' for an intent from the Quran icon (the alias) or the phone shortcut (extra page=quran) */
    private static String pageOf(Intent i) {
        if (i == null) return "";
        if ("quran".equals(i.getStringExtra("page"))) return "quran";
        android.content.ComponentName c = i.getComponent();
        return c != null && c.getClassName().endsWith(".QuranLauncher") ? "quran" : "";
    }
    /** phones: "Quran" in the menu that opens when the app icon is held (follows the Settings switch) */
    private void phoneShortcut(boolean on) {
        if (Build.VERSION.SDK_INT < 25 || isTV()) return;
        try {
            android.content.pm.ShortcutManager sm = getSystemService(android.content.pm.ShortcutManager.class);
            if (sm == null) return;
            if (!on) { sm.removeAllDynamicShortcuts(); return; }
            Intent i = new Intent(Intent.ACTION_VIEW).setClass(this, MainActivity.class).putExtra("page", "quran");
            boolean ar = Locale.getDefault().getLanguage().equals("ar");
            android.content.pm.ShortcutInfo s = new android.content.pm.ShortcutInfo.Builder(this, "quran")
                    .setShortLabel(ar ? "القرآن الكريم" : "Quran")
                    .setLongLabel(ar ? "القرآن الكريم" : "Mdluex Quran")
                    .setIcon(android.graphics.drawable.Icon.createWithResource(this, R.mipmap.ic_quran))
                    .setIntent(i).build();
            sm.setDynamicShortcuts(Collections.singletonList(s));
        } catch (Exception e) { /* launchers without shortcuts */ }
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        // the Quran icon while the app is already open: straight into the Quran
        if ("quran".equals(pageOf(i))) { startPage = "quran"; web.evaluateJavascript("window.Platform&&Platform.relaunched('quran')", null); }
    }

    @Override protected void onPause() {
        super.onPause();
        if (player != null) { player.setPlayWhenReady(false); paused = true; }
        web.evaluateJavascript("window.App&&App.onHide&&App.onHide()", null);
    }

    @Override protected void onDestroy() {
        releasePlayer();
        web.destroy();
        super.onDestroy();
    }
}
