"""Add in-game shop prices for ship components to myvers/ships.json.

Prices and shops come from the UEX Corp public API (https://uexcorp.space),
which players keep up to date from the in-game terminals. Run it again after a
patch, together with ship-prices.py:

    python tools/component-prices.py

Each component in ships.json "comps" that UEX lists gets
    "buy": [[aUEC, "Shop, Place (Planet, System)"], ...]   cheapest first
Components with no "buy" are not sold in shops (loot, crafting or pledge only).
"""
import json
import os
import re
import urllib.request

API = "https://api.uexcorp.space/2.0/"
SHIPS = os.path.join(os.path.dirname(__file__), "..", "myvers", "ships.json")


def get(path):
    req = urllib.request.Request(API + path, headers={"User-Agent": "myvers-data-script"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)["data"]


def place(t):
    shop = t["name"].split(" - ")[0]
    where = t.get("city_name") or t.get("space_station_name") or t.get("outpost_name") or ""
    around = [x for x in (t.get("planet_name"), t.get("star_system_name")) if x and x not in where]
    return shop + (", " + where if where else "") + (" (" + ", ".join(around) + ")" if around else "")


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def main():
    terminals = {t["id"]: t for t in get("terminals")}
    rows = get("items_prices_all")

    with open(SHIPS, encoding="utf8") as f:
        data = json.load(f)
    by_name = {}
    for c in data["comps"].values():
        c.pop("buy", None)
        by_name.setdefault(norm(c["n"]), []).append(c)

    for x in rows:
        t = terminals.get(x["id_terminal"])
        if not t or not x.get("price_buy"):
            continue
        for c in by_name.get(norm(x.get("item_name") or ""), []):
            row = [int(x["price_buy"]), place(t)]
            if row not in c.setdefault("buy", []):
                c["buy"].append(row)

    for c in data["comps"].values():
        if "buy" in c:
            c["buy"].sort()

    with open(SHIPS, "w", encoding="utf8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    n = sum("buy" in c for c in data["comps"].values())
    print(n, "of", len(data["comps"]), "components are sold in shops.")


if __name__ == "__main__":
    main()
