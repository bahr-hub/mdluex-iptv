<p align="right"><a href="README.ar.md"><b>اقرأ بالعربية 🇪🇬</b></a></p>

# Mdluex IPTV

### 👉 Install it on your TV: **[iptv.mdluex.com](https://iptv.mdluex.com)**
Pick your TV and follow the pictures — with download buttons for the newest version (English and Arabic).

Watch your IPTV subscription on your smart TV in a clean, Netflix-style app: live TV, movies and series, all in
one place. It also includes the **Mdluex Industries** YouTube channel, which you can watch with no subscription at all.

Works on **Samsung**, **LG**, **Android TV / Google TV** and **Amazon Fire TV**.

> **⚠️ Important — Mdluex IPTV is only a media player.**
> It does **not** provide, host, sell or include any channels, movies, series, playlists or other content, and it is
> not affiliated with any IPTV provider. It does **not** provide hacked, pirated or cracked content and must not be used
> to access illegal content. Use it only with content and subscriptions you have the legal right to use — you alone
> are responsible for what you watch with it. See the full [Disclaimer](#disclaimer).

> **Good to know:** You sign in with the IPTV subscription you already have (the *server address*, *username* and
> *password* your provider gave you — often called an "Xtream Codes" login).

![Mdluex IPTV home screen](docs/screens/home.png)

## Contents
- [Install it on your TV](#install)
- [First time: add your subscription](#first-time)
- [Using the remote](#remote)
- [What it can do](#features)
- [Updating](#updating)
- [Problems and questions](#help)
- [Screenshots and video](#screenshots)
- [Disclaimer](#disclaimer)
- [License](#license)

<a id="install"></a>
## Install it on your TV
Pick your TV:

| Your TV | How hard? | Go to |
|---|---|---|
| **Amazon Fire TV** (Stick, Cube, Fire TV smart TVs) | Easy — about 5 minutes | [Fire TV](#firetv) |
| **Android TV / Google TV** (Chromecast, Shield, Mi Box, Sony, TCL, Hisense…) | Easy — about 5 minutes | [Android TV](#androidtv) |
| **Samsung** (2018 and newer) | Medium — needs a phone or computer once | [Samsung](#samsung) |
| **LG** (webOS TVs from 2017 to the latest, maybe some older) | Harder — needs a computer once | [LG](#lg) |
| **Windows PC** (Windows 10 and 11) | Easy — unzip and open | [Windows](#windows) |

<a id="firetv"></a>
### Amazon Fire TV
1. On your Fire TV, search for **Downloader** in the app store and install it (it's free).
2. Go to **Settings → My Fire TV → Developer options → Install unknown apps** and turn it on for **Downloader**.
   - Don't see *Developer options*? Go to **Settings → My Fire TV → About**, click on your device's name
     **7 times**, then go back — it appears.
3. Open **Downloader**, type the code **`2805086`** and press **Go**
   (or type the address [`mdluex.github.io/mdluex-iptv/apk`](https://mdluex.github.io/mdluex-iptv/apk/)).
4. The newest version downloads by itself. Choose **Install**, then **Open**.
5. Later you'll find it under **Your Apps & Channels**.

> Some of the newest Fire TV devices run **Vega OS** instead of Fire OS. Those can't install apps from outside
> Amazon's store, so Mdluex IPTV won't work on them.

<a id="androidtv"></a>
### Android TV / Google TV
1. On your TV, install a free app that can download files, such as **Downloader** from the Google Play Store.
2. Open it, type the code **`2805086`** and press **Go**
   (or go to the address [`mdluex.github.io/mdluex-iptv/apk`](https://mdluex.github.io/mdluex-iptv/apk/)).
3. When Android asks, allow it to **install unknown apps**, then choose **Install**.
4. Open **Mdluex IPTV** from your apps.

You can also download the file ending in **`-android.apk`** from the
[latest release](https://github.com/mdluex/mdluex-iptv/releases/latest) on a computer, copy it to a USB stick and
open it on the TV with a file manager.

<a id="samsung"></a>
### Samsung
Samsung TVs only accept apps from outside their store when the app is made for *your* TV. A free tool called
**Apps2Samsung** does that for you.

**Step 1 — on the TV: turn on Developer Mode**
1. Open **Apps** on the TV.
2. Press **1 2 3 4 5** on the remote (on remotes without numbers, use the on-screen number pad). A *Developer Mode*
   window opens.
3. Switch it **On**, and in **Host PC IP** type the address of the phone or computer you'll use in step 2.
   (On a phone: Settings → Wi-Fi → your network → IP address.)
4. Turn the TV off and on again.

**Step 2 — on your phone or computer: install the app with Apps2Samsung**
1. Download **[Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung/releases/latest)** (Windows, Mac, Linux, Android or iPhone).
   The phone or computer must be on the same Wi-Fi as the TV.
2. Open Apps2Samsung and find **Mdluex IPTV** in its app list (under *Media servers & players*, or use search).
3. Install it. The first time, it asks you to sign in with a free Samsung account — Samsung requires this to make the
   app work on your TV.

> Don't see it in the list? In Apps2Samsung open **Settings → Installing → Your sources**, add
> `github.com/mdluex/mdluex-iptv`, and look again.

<details>
<summary><b>Prefer a Windows computer? Use the one-click installer instead</b></summary>

1. Do *Step 1* above, using your computer's address as **Host PC IP**.
2. On the computer, download the file ending in **`.zip`** from the
   [latest release](https://github.com/mdluex/mdluex-iptv/releases/latest), unzip it and double-click
   **`Install-MdluexIPTV.cmd`**.
3. Follow the screens: it finds your TV, sets up everything it needs, asks you to sign in with your Samsung account
   once, and installs the app. Run it again any time to update.
</details>

<a id="lg"></a>
### LG
LG only allows apps from outside its store through its own **Developer Mode** app, plus a free community app store
called **Homebrew Channel**. You set this up once; after that, installing and updating is easy. You need a computer
(Windows, Mac or Linux) on the same Wi-Fi as the TV for about 10 minutes.

✅ Mdluex IPTV is **tested and working on LG webOS** TVs.

**Step 1 — on the TV: turn on Developer Mode**
1. On a phone or computer, create a free LG Developer account at
   [webostv.developer.lge.com](https://webostv.developer.lge.com) (**Sign in** → create an account).
2. On the TV, open the **LG Content Store**, search for **Developer Mode** and install it.
3. Open **Developer Mode**, sign in with that account and turn **Dev Mode Status** on. The TV restarts.
4. Open **Developer Mode** again and turn **Key Server** on. Write down the TV's **IP address** and the
   6-character **passphrase** shown in the app (capital letters matter).
   - Key Server only has to be on while you add the TV in step 2. It's normal that it's off again after a restart.

**Step 2 — on a computer: install Homebrew Channel**
1. Download **[webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop/releases/latest)** (free, for
   Windows, macOS and Linux) and install it.
2. Choose **Add device** and type the TV's IP address and the passphrase. Leave the other settings as they are.
3. Open **Apps**, find **Homebrew Channel** in the list and choose **Install**. It appears on the TV.

**Step 3 — on the TV: install Mdluex IPTV from Homebrew Channel**
1. Open **Homebrew Channel → Settings** and turn on **webosbrew.org Non-free software** (Mdluex IPTV is in that list).
2. Go back to the app list, find **Mdluex IPTV** and choose **Install**. New versions show up there by themselves.

> **Developer Mode only lasts for a limited time.** The Developer Mode app shows what's left as **Remain Session**
> (on current TVs up to 1000 hours, about 6 weeks; older TVs had less). Before it runs out, open **Developer Mode**
> and press **Extend** — the TV must be online. If it runs out, the TV removes the apps you installed this way: turn
> **Dev Mode Status** on again and reinstall. Only rooted TVs (an advanced step not covered here) keep Homebrew Channel
> apps without this timer.

<details>
<summary><b>Rather install from a Windows PC in one click? Use the LG installer</b></summary>

1. On the TV, do **Step 1** above (Developer Mode with **Dev Mode Status** and **Key Server** on). Leave the Developer
   Mode screen open: it shows the TV's IP address and a 6-letter passphrase.
2. On a Windows 10 / 11 PC on the same network, download **`MdluexIPTV-vX.Y.Z-lg-installer.zip`** from the
   [latest release](https://github.com/mdluex/mdluex-iptv/releases/latest), extract it and double-click
   **`Install-MdluexIPTV-LG.cmd`**.
3. It finds the TV, asks for the passphrase, then installs and opens Mdluex IPTV. No Homebrew Channel and no extra
   software needed. To update, run the newer installer.

</details>

<details>
<summary><b>Rather install the file directly? Use webOS Dev Manager</b></summary>

1. Do *Step 1*, then add the TV in webOS Dev Manager as in *Step 2*.
2. Download the file ending in **`-lg-webos.ipk`** (for example `MdluexIPTV-vX.Y.Z-lg-webos.ipk`) from the
   [latest release](https://github.com/mdluex/mdluex-iptv/releases/latest).
3. In webOS Dev Manager open **Apps**, choose to install a package file (`.ipk`) and pick that file. Do the same with
   each new version to update.
</details>

<a id="windows"></a>
### Windows PC
The same app on your computer, with mouse controls. It plays every IPTV format (TS, MKV, HEVC, AC3 sound…) through the
FFmpeg that comes with it.

1. Download **`MdluexIPTV-vX.Y.Z-windows.zip`** from the [latest release](https://github.com/mdluex/mdluex-iptv/releases/latest).
2. Right-click it → **Extract All…** and keep the folder somewhere (for example Documents).
3. Open **`MdluexIPTV.exe`**. The first time, Windows may say *"Windows protected your PC"* because the app is new:
   click **More info** → **Run anyway**. Keep `ffmpeg.exe` in the same folder.
4. Add your playlist. It opens in full screen: **Esc** leaves full screen, **F11** or a double click switches it.
   Right-click a poster or channel for its options.

Needs Windows 10 or 11 with the Microsoft Edge WebView2 Runtime (part of Windows 11 and updated Windows 10).

<a id="first-time"></a>
## First time: add your subscription
1. Open **Mdluex IPTV** and choose **Add IPTV playlist**.
2. Fill in what your IPTV provider gave you:
   - **Name** — anything you like, e.g. *My IPTV*
   - **Server address** — e.g. `http://example.com:8080`
   - **Username** and **Password**
3. Save. Your channels, movies and series load, and your subscription's expiry date shows at the top.

**Easier: type it on your phone.** The *Add playlist* window also shows a **QR code**. Scan it with your phone's
camera, type the login there (or paste your M3U link — it fills in the rest), and press **Send**. It appears on the TV
and is saved by itself. It's sent encrypted, with a key that only your TV has.

Just want to look around first? Open the **Quran** or **Watch Mdluex Channel** — no subscription needed.
You can add more than one subscription and switch between them in **Settings**.

<a id="remote"></a>
## Using the remote
The arrows move around, **OK** selects and **Back** goes back. A few extras depend on your remote:

| To… | Samsung / LG remote | Fire TV remote | Other Android TV remotes |
|---|---|---|---|
| Add to or remove from **My List** | 🟡 Yellow button | **☰** (Menu) | **Hold OK** |
| Remove from **Continue Watching** | 🔴 Red button | **☰** (Menu) | **Hold OK** |
| Change channel while watching | **CH ▲▼** or **▲▼** | **▲▼** | **▲▼** |
| Show the channel list while watching | **◀** | **◀** | **◀** |
| Rewind / fast-forward | **◀ ▶** (hold to go faster) | same | same |
| Audio language, subtitles, picture size, sleep timer, next episode | **▲** while watching | same | same |

The bottom of the screen always shows which buttons do what on the screen you're on.

<a id="features"></a>
## What it can do
- **Continue where you stopped** — movies, episodes and videos remember your spot.
- **Live TV** with channel logos, a TV guide (what's on now and next), favourites and recently watched channels. The channel you stop on plays in the preview card, with sound.
- **Movies and series** with posters, *Recently Added*, *My List*, seasons and episodes, and the next episode
  playing by itself. In the player, press ▼ for **Previous / All episodes / Next** (or CH ▲▼): switching episodes
  resumes where you stopped, and *All episodes* lists the season beside the video.
- **Search** across channels, movies, series and Mdluex videos.
- **Choose audio language and subtitles** (remembered for each movie and series), change the picture size, and set a **sleep timer**.
- **Parental lock** for adult categories with a PIN (the starting PIN is **0000** — change it in Settings).
- **Arabic or English** — the app follows your TV's language automatically, and in Arabic the whole app reads
  right-to-left. Change it any time in **Settings → Language**.
- **Your subscription's expiry date** is always shown, and the app keeps working with the last known details if the
  server is slow.
- **Mdluex Industries channel** — watch the YouTube channel inside the app, no subscription needed.
- **Your own YouTube channels** — in **YouTube Channels**, choose **Add channel** and search by name, @handle or link.
  Their latest videos show on Home too. (Mdluex Industries always stays.)
- **Quran** — choose a surah and a reciter, and listen while you read: the page looks like a printed mushaf and the
  verse and the word being recited light up as you listen. More than 180 reciters, 21 of them timed word by word,
  repeat a verse, continue to the next surah, and it remembers where you stopped. In **Options** (Info, or hold OK)
  you can turn on the **tajweed colours** with their colour guide, and the **tafsir** beside the page in eight
  languages. ▲▼ move between verses, ◀▶ between surahs, CH ▲▼ turn the tafsir's pages.
- **Android phones** — a bigger layout made for the phone screen, and touch everywhere: scroll with your finger,
  tap to open, long-press for options, drag the timeline to seek, swipe in the Quran, and in Live TV the first tap
  previews a channel and the second plays it.
- **Older TVs too** — Samsung from 2018 (Tizen 4) and LG webOS TVs from 2017 (webOS 3.5) to the latest models, and possibly some older sets.

<a id="updating"></a>
## Updating
- **Fire TV / Android TV:** do the install steps again (Downloader → code **`2805086`**). Your
  subscription and favourites are kept.
- **Samsung:** Apps2Samsung shows when there's an update — install it from there.
- **LG:** Homebrew Channel shows when there's an update.

<a id="help"></a>
## Problems and questions
**A live channel freezes or won't play.**
Go to **Settings → Live TV stream type** and switch between *MPEG-TS* and *HLS*. One of them usually works better
with your provider. If it still doesn't play, the channel may be down at your provider.

**It says my login is wrong or my account expired.**
Check the server address, username and password with your IPTV provider. Mdluex IPTV can't fix a subscription
problem — only your provider can.

**"Too many connections".**
Your subscription allows a limited number of screens at once. Stop watching on another device and try again.

**Samsung: Apps2Samsung can't find or connect to my TV.**
Make sure the phone/computer and the TV are on the same Wi-Fi. Routers sometimes change addresses: check the
address of your phone/computer again, put it in the TV's **Developer Mode → Host PC IP**, and restart the TV.

**Samsung: the one-click installer says `install failed[118012]`.**
The TV won't accept the app's signature. Run the installer again — it now gives the TV permission and removes an
old copy signed by someone else, then retries. If it still fails, use **Apps2Samsung** instead.

**LG: the app disappeared or stopped opening after a few weeks.**
LG's Developer Mode time ran out and the TV removed the apps. Open the **Developer Mode** app on the TV, sign in, turn
**Dev Mode Status** on again, then reinstall Homebrew Channel and Mdluex IPTV. Next time press **Extend** before it
runs out.

**LG: webOS Dev Manager can't connect to my TV ("timeout").**
Check that the computer and TV are on the same Wi-Fi, that **Dev Mode Status** and **Key Server** are on, and that you
typed the TV's current IP address and passphrase. Routers can change the TV's address — give the TV a fixed address in
your router if it keeps changing. Some webOS TVs from other brands don't allow developer installs
at all — then use an Android TV / Google TV / Fire TV device (with HDMI-CEC on, the TV's remote controls it).

**I forgot my parental PIN.**
The starting PIN is **0000**. If you changed it and forgot it, uninstall the app and install it again (on Fire TV and
Android TV you can instead clear the app's data in the TV's app settings). This also removes your saved
subscription, so you'll need to add it again.

**Does it cost anything? Does it include channels?**
The app is free. It doesn't include any channels — you need your own IPTV subscription that you have the legal right
to use (see the [Disclaimer](#disclaimer)).

Still stuck? Email **[hello@mdluex.com](mailto:hello@mdluex.com)** or [open an issue](https://github.com/mdluex/mdluex-iptv/issues) — tell us your TV model and what happens.

<a id="screenshots"></a>
## Screenshots and video
[![Mdluex IPTV demo – click to watch the video](docs/demo-preview.gif)](docs/demo.mp4)

▶ **[Watch the demo video (2:44)](docs/demo.mp4)** — the app at TV size (1920×1080) with a real IPTV subscription.

| | |
|---|---|
| ![Movies](docs/screens/movies.png) | ![Movie details](docs/screens/movie-details.png) |
| Movies — Arabic and English, every category | Movie details |
| ![Series](docs/screens/series.png) | ![Series details](docs/screens/series-details.png) |
| Series (titles without a poster show their initials) | Series, seasons and episodes |
| ![Episode buttons in the player](docs/screens/player-episodes.png) | ![All episodes beside the video](docs/screens/episode-list.png) |
| Previous · All episodes · Next | The whole season beside the video |
| ![Live TV](docs/screens/live-tv.png) | ![Search](docs/screens/search.png) |
| Live TV — the channel plays in the preview | Search channels, movies and series |
| ![Quran](docs/screens/quran.png) | ![Quran reader](docs/screens/quran-reader.png) |
| The Holy Quran | Read along: the verse and word being recited light up |
| ![Quran with tajweed and tafsir](docs/screens/quran-tajweed.png) | |
| Tajweed colours, with the tafsir and the colour guide beside the page | |
| ![YouTube channel](docs/screens/youtube-channel.png) | ![Add a playlist with your phone](docs/screens/add-playlist-qr.png) |
| Mdluex Industries on YouTube | Add your playlist by scanning a QR code |

## Run your own IPTV server
Have your own movies, series or channels? **[Mdluex IPTV Server](server/README.md)** is a free server program for
Windows with an easy web admin panel. It works with this app and with other IPTV players.

## Support the app
Mdluex IPTV is free and has no ads. If you enjoy it, you can support it on **[Patreon](https://patreon.com/mdluex)** or
**[InstaPay](https://ipn.eg/S/mdluex/instapay/0lbsYt)** (`mdluex@instapay`, Egypt) — the app also shows both as QR codes in *Settings → Donate*.

## For developers
How to build, test and release the app: **[DEVELOPERS.md](DEVELOPERS.md)**.

<a id="disclaimer"></a>
## Disclaimer
- **Mdluex IPTV is only a media player.** It does not provide, host, sell or include any channels, movies, series,
  playlists or other content, and it is not affiliated with, endorsed by or connected to any IPTV provider.
- It does **not** provide hacked, pirated, cracked or otherwise illegal content, and it **must not** be used to access
  such content.
- **Use it only with content and subscriptions you have the legal right to use.**
- **You alone are responsible** for the content you access with this app and for having the rights or licences to
  it. The author (**Mahmoud Salah / Mdluex Industries**) is not responsible for any misuse of the app or of
  **Mdluex IPTV Server**.

This notice is not legal advice. If you are unsure whether you may watch something, ask the content owner or your
provider before using it.

<a id="license"></a>
## License
**Free to use, not free to copy** — see [LICENSE](LICENSE). The code is published so you can see how the app works
and check that it is safe; it is **not open source**.

- ✅ You may install the official app from this page (or the stores below) and use it **for free** on your own
  devices, read the code, and share links to this page.
- ❌ **Not allowed without my written permission:** copying the app or any part of its code, design or graphics
  into another project, making modified versions or apps based on it, re-uploading or re-hosting its files,
  rebranding it, selling it, using it for **paid IPTV subscriptions or a reseller business**, or publishing it on an
  app store.
- This license covers **every version**, earlier releases included, from 11 December 2026.

The free community stores of [Apps2Samsung / TV-Store](https://github.com/Apps2Samsung/tizen-community-packages)
and the [webOS Homebrew Channel](https://github.com/webosbrew/apps-repo) have permission to list Mdluex IPTV and
share the unchanged official releases from this page.

Want to use it commercially? **Contact me first** at **[hello@mdluex.com](mailto:hello@mdluex.com)**.

## Thanks

- [@Kerolosashraf7](https://github.com/Kerolosashraf7): older LG TVs, the LG live preview, episode controls.
- [Abdelrahman Ahmed Ismail](https://www.facebook.com/1080604380/) ([@bahr-hub](https://github.com/bahr-hub)): the Quran's tajweed colours, tafsir and more reciters.

## Author
**Mahmoud Salah** — website **[www.mdluex.com](https://www.mdluex.com)** · support & business **[hello@mdluex.com](mailto:hello@mdluex.com)** · [Mdluex Industries on YouTube](https://www.youtube.com/@Mdlu3x)
