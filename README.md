# MyVers

A Star Citizen fan companion for mining, selling, crafting and ship loadouts. It is one static web page: no build step, no server code and no account. Everything you type is saved in your own browser.

## What it does

| Menu | Pages |
|---|---|
| **Start** | Task tiles, a search for ores, pages, blueprints and ships, and your home location |
| **Mine** | **Plan a run** (a wizard from where you are to the rock, refinery and best sell) · **Scan and crack** (ping decoder plus rock check: can your laser, modules and gadgets break this rock?) · **Spots** (best spawn rates per system, with a map) · **Playbook** (head and gadget per rock type, Golem tips, bring list) |
| **Sell** | **My haul** (refinery, what to keep over your quality line, where each ore pays most) · **Ore prices** (spawns, sell points and refining for every resource) · **At my location** (what the station sells and buys) |
| **Craft** | **Blueprints** (recipes, minimum quality, which missions drop them) |
| **Ships** | **Mining ships** (Golem, Prospector, MOLE, ROC, ATLS and their laser heads) · **Shipyard** (stock loadout, upgrades, and where to buy or rent each ship) |
| **Tools** | **Tools** (signature matrix and community links) · **Overlay** (a small page to pin on top of the game: signature decoder, nearest refinery and your last ore request; open `myvers/#overlay` in its own window) |

Any ore name opens an ore card with where it spawns, sells and refines.

Game data is from patch **4.10.3** (collected 26 to 28 November 2026). Prices and spawns change every patch, so check in game before you trust a number.

## Download

Current version: **v1.0.0** (game data from patch 4.10.3).

1. Download the zip from [Releases](https://github.com/Axachi/MyVers/releases) (or [v1.0.0 directly](https://github.com/Axachi/MyVers/archive/refs/tags/v1.0.0.zip)) and unzip it anywhere.
2. Install [Python](https://www.python.org/downloads/) if you do not have it.
3. Double-click **`start-myvers.cmd`**. It starts a small local server and opens MyVers in your browser.

Extras in the zip:

- **`start-overlay.cmd`** opens the in-game overlay in its own small window (pin it on top with PowerToys, Win+Ctrl+T).
- **`tools\shard-watch.ps1`** lists the shards you joined today and shows your current shard in MyVers (Tools > Shard watch, and the header):
  `powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\shard-watch.ps1`

## Run it locally

The page loads `crafting.json` and `ships.json` with `fetch`, so open it through a small web server rather than by double-clicking the file:

```sh
python -m http.server 8765 --directory myvers
```

Then open <http://127.0.0.1:8765/>.

## Put it on GitHub Pages

1. Push this repository to GitHub.
2. In the repository, open **Settings → Pages**, pick **Deploy from a branch**, the `main` branch and the `/ (root)` folder.
3. The root `index.html` forwards to `myvers/`, so the site opens at `https://<your-user>.github.io/<repo>/`.

## Project layout

```
index.html             forwards to myvers/
start-myvers.cmd       starts the local server and opens the app
start-overlay.cmd      opens the in-game overlay in a small window
myvers/index.html      the app: HTML, CSS and JavaScript in one file
myvers/crafting.json   blueprints, materials and missions
myvers/ships.json      ships, their components, and buy/rent prices
tools/shard-watch.ps1  lists today's shards and feeds Shard watch in the app
tools/overlay-opacity.ps1  makes the overlay window see-through
tools/ship-prices.py   refreshes ship prices in ships.json from UEX Corp (run after a patch)
```

Saved data lives in `localStorage` under keys that start with `vmb-` (plan, haul, rock check, home and current location, owned ships and blueprints). Clearing the site's data resets the app.

## Contributing

Corrections to game data are the most useful help. Open an issue with the patch number and a source (a wiki page, a video or a screenshot of the terminal). Keep the app a single static page with no build step.

## Credits and licence

See [CREDITS.md](CREDITS.md) for where the data and images come from. The code is under the [MIT licence](LICENSE); the game data and images keep their own licences and owners.

This is an unofficial Star Citizen fan site, not affiliated with the Cloud Imperium group of companies. All content on this site not authored by its host or users is property of its respective owners. Star Citizen®, Roberts Space Industries® and Cloud Imperium® are registered trademarks of Cloud Imperium Rights LLC.
