# MyVers

A Star Citizen fan companion for mining, selling, crafting and ship loadouts. It is one static web page: no build step, no server code and no account. Everything you type is saved in your own browser.

## What it does

| Menu | Pages |
|---|---|
| **Start** | **Search everything**: ores, ping numbers, places, ships, parts, blueprints, missions, goods, guides and pages, all in one box. Also task tiles and your home location |
| **Mine** | **Plan a run** (a wizard from where you are to the rock, refinery and best sell) · **Scan and crack** (ping decoder plus rock check: can your laser, modules and gadgets break this rock?) · **Spots** (best spawn rates per system, with a map) · **Playbook** (head and gadget per rock type, Golem tips, bring list) |
| **Sell** | **My haul** (refinery, what to keep over your quality line, where each ore pays most) · **Ore prices** (spawns, sell points and refining for every resource) · **At my location** (what the station sells and buys) |
| **Craft** | **Blueprints** (recipes, minimum quality, which missions drop them) |
| **Ships** | **Mining ships** (Golem, Prospector, MOLE, ROC, ATLS and their laser heads) · **Shipyard** (stock loadout, upgrades, and where to buy or rent each ship) |
| **Tools** | **Tools** (shard watch, live game data and community links) · **Overlay** (a small window to pin on top of the game, with the same search; every page opens inside it, with a *Back* button; open `myvers/#overlay` in its own window) · **Second screen** (a cockpit for another monitor) · the **Settings** button holds theme, clock, text size, overlay colours and what the live data shows |

**One search.** The same search box is on the Start page, in the overlay and in the side panel of the second screen and the phone app. Try `gold`, `7170` (a ping number), `quant 38k` (can I crack it?), `gold, quant` (ping numbers side by side), `fr66`, `golem`, `daymar` or `nyx 1`. Press `/` on any page to jump to it.

Any ore name opens an ore card with where it spawns, sells and refines.

**Live game data (Alpha 5.0 and later).** With Star Citizen's Game Telemetry on, the overlay shows where you are, your ship's hull, shields and fuel, your quantum trip with its ETA, your tracked mission and your aUEC, and MyVers sets *I am at* for you. It only sends an action to the game when you tap a button on the second screen, or when you turn on the emergency helmet in Settings. See Tools > Live game data.

**Android app.** On a phone or tablet MyVers opens on the live screen: your ship, your character, the trip, the mission and the buttons, sent from your PC over home Wi-Fi. A built-in guide helps you connect. The other pages are there too and work offline. Download `MyVers.apk` on your phone from the [MyVers for Android release](https://github.com/Axachi/MyVers/releases/tag/android) and open it to install.

Game data is from patch **4.10.3** (collected 26 to 28 November 2026), with the planet Nyx I added from 5.0 (23 December 2026). Prices and spawns change every patch, so check in game before you trust a number.

## Download

Current version: **v1.6.0** (game data from patch 4.10.3; live game data needs Alpha 5.0). Windows; Node.js is optional, for live game data. There is also an [Android app](https://github.com/Axachi/MyVers/releases/tag/android).

1. **[Download MyVers](https://github.com/Axachi/MyVers/archive/refs/heads/main.zip)** and unzip it: right-click the file and pick *Extract All*.
2. In the unzipped folder, double-click **`start-myvers.cmd`**. MyVers asks where you want it: **Second screen**, **Overlay**, **Full app** or **Phone only (server mode)**, which opens no window and just sends live data to the phone app. Tick *Remember this* to skip the question next time (change it with *Startup choice* on the M icon). It opens in its own window (no browser tabs), and a round **M** icon appears by the clock.
3. Next time, start **MyVers** from the Start menu or the desktop (added on the first start). To stop it, right-click the M icon and pick *Quit MyVers*.

If Windows says it protected your PC, click *More info*, then *Run anyway*.

### Live game data (optional, Star Citizen Alpha 5.0 and later)

Shows your location, ship, quantum trip, mission and aUEC in MyVers while you play. You do not need the Star Citizen SDK; MyVers already has what it needs from it.

1. Install **[Node.js](https://nodejs.org)**: pick the **LTS** version and click through the installer with the normal choices. You only do this once.
2. Quit MyVers (right-click the M icon by the clock, *Quit MyVers*) and start it again. The first start takes a little longer while it sets itself up.
3. In Star Citizen, open **Options**, then **Comms, FOIP, VR & Head Tracking**, and set **Game Telemetry** to **Yes**. To use the buttons on the second screen, also set **Game Telemetry Actions** to **Yes**.
4. Copy the **Game Telemetry Passphrase** shown there.
5. In MyVers, open **Tools**, scroll to **Live game data**, paste the passphrase and click **Save**. It should say **Live** within a few seconds.

Optional: set *Game Telemetry Debug Info* to Yes as well, and MyVers gets your shard name straight from the game.

### On your phone (Android)

1. On the phone, open the [MyVers for Android release](https://github.com/Axachi/MyVers/releases/tag/android) and tap **MyVers.apk** to download it.
2. Open the downloaded file. Android asks to allow installs from your browser: tap *Settings*, turn on *Allow from this source*, go back and tap **Install**. If Play Protect warns about an unknown app, tap *More details*, then *Install anyway*.
3. Open the app. Its **connect guide** shows what to do and this phone's address. On the PC, open **Tools > Live game data**, tick **Let my phone read it over home Wi-Fi**, type the phone's address and press **Let only this phone in**. Windows asks you first. The rule lets that one address reach Node.js on TCP port 47801, on private networks only.
4. Type the **PC address** into the app and tap **Connect**. The app shows a 6-digit number: type it in MyVers on the PC. The phone and the PC must be on the same Wi-Fi, with any VPN on the phone off. **Find my phone** on Tools lists the devices on your network, for when the phone's address has changed.

**Away from home (optional).** At home you only need Wi-Fi. To use the app elsewhere, we suggest [ZeroTier](https://www.zerotier.com), a free app that puts your phone and PC on one private network, with nothing to open on your router. Install it on both and let both join your own network. Then open **Tools > Live game data > Away from home** on the PC, press **Allow my ZeroTier network** once (Windows Firewall also checks ZeroTier traffic, so Windows asks you first), and type the PC address shown there into the app. Only the MyVers port opens, only to your ZeroTier network, and each phone must still pair with a number.

**It does not connect?** Tap **Test the connection** in the app. It says what is wrong and makes a log you can share, or turn into a GitHub report that you see before you send it (home addresses are hidden there). On the PC, `tools/telemetry/phone.log` lists the phones that got through, and `powershell -ExecutionPolicy Bypass -File tools\phone-watch.ps1` shows for 75 seconds whether a phone's knock arrives at all, also when the firewall then stops it.

Phone access is encrypted, and every phone has its own key, so others on your Wi-Fi can neither read your data nor press a button. A wrong number refuses the phone. **Remove** on Tools ends a phone's access at once and then closes its address in Windows Firewall (Windows asks you first). **Turn ZeroTier access off** does the same for ZeroTier. How it works: `tools/telemetry/secure.mjs`.

### On a second monitor or touch screen

1. Double-click **`start-second-screen.cmd`**, or right-click the M icon by the clock and pick *Open second screen*.
2. MyVers opens full size on your other monitor, as a cockpit: your ship, its systems and an event log. Tap **Full screen** to hide the window frame.
3. With more than two monitors, `start-second-screen.cmd 2` picks monitor 2.

Also in the folder:

- **`start-overlay.cmd`** opens the in-game overlay in its own small window (pin it on top with PowerToys, Win+Ctrl+T).
- **`start-shard-watch.cmd`** runs only the shard helper, for when you use MyVers online.
- **`start-second-screen.cmd`** opens the second screen full size on your other monitor: a 3D hologram of your ship with its shields, or of your character with the armor, helmet and weapons you wear (read from Game.log), your ship's systems, speed, quantum trip, mission, vitals and an event log. It switches between Flight and On foot by itself, turns red for a missile, a badly damaged hull or a missing helmet, and *Search panel* opens the overlay beside it. Made for a touch screen. `start-second-screen.cmd 2` picks monitor 2. Also on the M icon by the clock.
  - **Buttons:** set *Game Telemetry Actions* to **Yes** in the game (right below *Game Telemetry*) and the tiles become buttons: power, engines, shields, weapons, landing gear, lights, door locks, VTOL, SCM/NAV and the flight assists, plus Flight ready, Request landing, Cargo loading, doors, night vision and head tracking on/off. On foot: helmet, flashlight, visor, mobiGlas, star map and head tracking on/off. MyVers uses CIG's official Telemetry for this, so it needs no keybinds, and it only acts when you tap (except the emergency helmet, if you turn it on). Switching off the power or the engines takes two taps. The game offers no action for coolers, life support, gravity or radar. Turn the buttons off in Settings.
  - **Power levels:** Min, -, + and Max for weapons, engines and shields, and Reset, in the Ship systems card. The game's Telemetry has no action for power levels and does not tell the current level, so here MyVers brings the game to the front and presses its key once for each tap (F5 to F8 with Alt, or the keyboard keys you chose in the game). PC only.
  - **Social:** a page with all 33 emotes, selfie cam and voice channel through the official Telemetry, so they need no keybinds. On the PC it also has Accept invite, Reject invite, Chat window and CommLink; those press the game's key ([, ], F12 and F11, or the keyboard keys you chose).
  - **Ship ports and helmet:** *Open ship ports* (also in the phone app) and the *Helmet* button on the PC press the game's own keys. The Helmet button then checks that the helmet really moved. *Emergency: put my helmet on by itself in bad air* in Settings is off by default; it works on foot only and tries at most three times.
  - **Hologram styles:** Solid, X-ray and Wireframe, for the ship and for your character.
  - **Your own armor as a hologram (PC only, optional):** *Scan my armor* on the On foot page takes pictures of your character while you turn the camera around it, and makes a turning hologram of them. It shows whenever you wear that set; other sets keep the drawn shapes. It needs Python with `pip install opencv-python numpy`, and [isnet-general-use.onnx](https://github.com/danielgatis/rembg/releases/tag/v0.0.0) (179 MB) in `tools/cutout/`. Everything runs on your PC. The pictures show Star Citizen's artwork, so keep them to yourself: they stay in `myvers/models/suits/`, which is never in Git.
  - **Side menu:** big buttons on the right for settings, ping, search, contracts and more; the search opens every other page in the same panel, and a second tap folds it away.
  - **Ping window:** a small window over the game that reads the signature number you aim at, names the ore and says it aloud. Turn on *Display Signature Values* in the game (Game Settings, Emissions HUD). It looks only at the middle of the game's picture and keeps nothing.
  - **Head tracking:** with [OpenTrack](https://github.com/opentrack/opentrack/releases) installed, *Tools* and *Settings* get a Head tracking card: pick the tracker (webcam, Tobii, Eyeware Beam, phone, infrared clip or one of your own profiles), start, stop and recenter. The Flight and On foot pages get a **Head tracker** on/off button that works with your own profiles too. The second screen gets a *Recenter view* button. MyVers makes its own OpenTrack profiles from yours and leaves yours alone. It uses Scroll Lock (recenter), right Ctrl+Insert (start) and right Ctrl+Delete (stop). In the game, set the head tracking source to TrackIR. PC only.

## How it works

`start-myvers.cmd` runs `tools\shard-watch.ps1` in the background (tray icon, no window), a small PowerShell helper that serves the app on <http://localhost:47800/>, finds Star Citizen's `Game.log` by itself, and lists the shards you join (Tools > Shard watch, and the badge in the header). It only reads the log; nothing is sent anywhere. Any other static web server works for the app too (`python -m http.server 8765 --directory myvers`), just without Shard watch.

When [Node.js](https://nodejs.org) is installed, the helper also starts `tools\telemetry\bridge.mjs`, which reads the game's Telemetry service (127.0.0.1:2942) and serves a small summary on <http://localhost:47801/>. On the first start it installs its two packages with npm. To turn it on in the game: Options > Comms, FOIP, VR & Head Tracking > Game Telemetry: Yes, then paste the Game Telemetry Passphrase into Tools > Live game data. The passphrase stays on your PC in `tools\telemetry\settings.json`. Phone access is off until you tick it on Tools; then the phone needs the pairing code shown there. `node tools/telemetry/mock-game.mjs` plays a fake game for testing.

## Put it on GitHub Pages

1. Push this repository to GitHub.
2. In the repository, open **Settings → Pages**, pick **Deploy from a branch**, the `main` branch and the `/ (root)` folder.
3. The root `index.html` forwards to `myvers/`, so the site opens at `https://<your-user>.github.io/<repo>/`.

## Project layout

```
index.html             forwards to myvers/
start-myvers.cmd       starts MyVers and Shard watch (double-click)
start-shard-watch.cmd  starts only the shard helper
start-overlay.cmd      opens the in-game overlay in a small window
start-second-screen.cmd  opens the second screen on your other monitor (tools/second-screen.ps1)
myvers/index.html      the app: HTML, CSS and JavaScript in one file
myvers/crafting.json   blueprints, materials and missions
tools/telemetry/blueprints.mjs   ticks the blueprints you earn in game, read from the game logs
myvers/ships.json      ships, their components, and buy/rent prices
tools/shard-watch.ps1  the helper: serves the app and reads Game.log for Shard watch
tools/ship-power.ps1  presses the game's keys for the power level, chat and invite buttons
tools/head-tracking.ps1  starts, stops and recenters OpenTrack and switches its tracker
tools/start-choice.ps1  the question at startup: second screen, overlay, full app or phone only
tools/ping-reader.ps1  reads the signature number for the Ping window
tools/suit-scan.py, suit-scan.ps1  make a hologram of your own armor from pictures (Scan my armor)
tools/overlay-opacity.ps1  makes the overlay window see-through
tools/ship-prices.py   refreshes ship prices in ships.json from UEX Corp (run after a patch)
tools/gear-names.py    refreshes the armor and weapon names in gear.json from the Star Citizen Wiki API (run after a patch)
myvers/holo.js         draws the 3D hologram: our own shapes, made from formulas, no game models
myvers/models/         ship models you added yourself (tools/ship-model.py makes them). Never in Git or the app, they belong to Cloud Imperium; a phone you paired gets them from your PC
myvers/hulls.js        the hull of every ship and vehicle for the hologram, one short recipe each
myvers/suits.js        the armor sets and helmet types for the hologram, picked from what you wear
tools/telemetry/       live game data helper (Node.js; gear.mjs reads your worn gear from Game.log) and the Telemetry protocol files from CIG's SDK
android/               the Android app: MyVers in a WebView, built by .github/workflows/android.yml
```

Saved data lives in `localStorage` under keys that start with `vmb-` (plan, haul, rock check, home and current location, owned ships and blueprints). Clearing the site's data resets the app.

## Contributing

Corrections to game data are the most useful help. Open an issue with the patch number and a source (a wiki page, a video or a screenshot of the terminal). Keep the app a single static page with no build step.

## Credits and licence

See [CREDITS.md](CREDITS.md) for where the data and images come from. The code is under the [MIT licence](LICENSE); the game data and images keep their own licences and owners.

This is an unofficial Star Citizen fan site, not affiliated with the Cloud Imperium group of companies. All content on this site not authored by its host or users is property of its respective owners. Star Citizen®, Roberts Space Industries® and Cloud Imperium® are registered trademarks of Cloud Imperium Rights LLC.
