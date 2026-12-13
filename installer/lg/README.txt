MDLUEX IPTV - INSTALL ON YOUR LG TV
===================================
Works on LG webOS Smart TVs from 2017 (webOS 3.5) to the latest models, and possibly some older sets, with a Windows 10 or 11 PC on the same network.

1) ON THE TV (once)
   - Make a free LG developer account on a phone or PC: webostv.developer.lge.com (Sign in > create account).
   - On the TV open the LG Content Store, search for "Developer Mode" and install it.
   - Open Developer Mode, sign in with that account and switch "Dev Mode Status" ON. The TV restarts.
   - Open Developer Mode again and switch "Key Server" ON.
     Leave this screen open: it shows the TV's IP address and a 6-letter passphrase.

2) ON THE PC
   - Extract this whole zip to a folder.
   - Double-click  Install-MdluexIPTV-LG.cmd
   - It finds the TV by itself (or asks for the IP address), then asks for the passphrase.
   - Mdluex IPTV is copied to the TV, installed and opened. Nothing else is installed on your PC.

3) DONE
   Mdluex IPTV stays in the TV's Apps list.
   To update: download the newer release and run the installer again (your settings are kept).
   Developer Mode lasts a limited time: open the Developer Mode app and press "Extend" before it runs out,
   or the TV removes apps installed this way.

Prefer to install from the TV itself? Mdluex IPTV is in the Homebrew Channel (turn on
"webosbrew.org Non-free software" in its Settings) - see https://iptv.mdluex.com

If the PC says "OpenSSH Client" is missing: Windows Settings > Apps > Optional features > Add a feature >
OpenSSH Client, then run the installer again.

Mdluex IPTV is only a player: it includes no channels or videos. Use it with your own IPTV subscription.

LICENSE: free to use on your own devices, not free to copy. Copying or reusing its code, modified versions,
re-uploading it, selling it or using it for paid subscriptions / an IPTV business need written permission
from the author first - see https://github.com/mdluex/mdluex-iptv/blob/main/LICENSE
https://github.com/mdluex/mdluex-iptv  -  by Mahmoud Salah / Mdluex Industries
