"""Add in-game buy and rent prices to myvers/ships.json.

Prices and showrooms come from the UEX Corp public API (https://uexcorp.space),
which players keep up to date from the in-game terminals. Run it again after a
patch:

    python tools/ship-prices.py

Each ship in ships.json gets
    "buy":  [[aUEC, "Shop, Place (Planet, System)"], ...]   cheapest first
    "rent": [[aUEC per day, "Shop, Place (Planet, System)"], ...]
and the file gets "prices": {"src": "UEX Corp", "date": "YYYY-MM-DD"}.
"""
import datetime
import json
import os
import urllib.request

API = "https://api.uexcorp.space/2.0/"
SHIPS = os.path.join(os.path.dirname(__file__), "..", "myvers", "ships.json")

# UEX full names that differ from the names in ships.json
ALIAS = {
    "Grey's Market Basher": "Grey's Basher",
    "Grey's Market Shiv": "Grey's Shiv",
    "Origin 85X": "Origin 85X Limited",
    "Origin M50": "Origin M50 Interceptor",
    "Origin 600i Explorer": "Origin 600i",
    "Tumbril Nova Tank": "Tumbril Nova",
    "Drake Dragonfly Black": "Drake Dragonfly",
}


def get(path):
    req = urllib.request.Request(API + path, headers={"User-Agent": "myvers-data-script"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)["data"]


def place(t):
    shop = t["name"].split(" - ")[0]
    where = t.get("city_name") or t.get("space_station_name") or t.get("outpost_name") or ""
    around = [x for x in (t.get("planet_name"), t.get("star_system_name")) if x and x not in where]
    return shop + (", " + where if where else "") + (" (" + ", ".join(around) + ")" if around else "")


def main():
    vehicles = {v["id"]: v for v in get("vehicles")}
    terminals = {t["id"]: t for t in get("terminals")}
    buys, rents = get("vehicles_purchases_prices_all"), get("vehicles_rentals_prices_all")

    with open(SHIPS, encoding="utf8") as f:
        data = json.load(f)
    by_name = {s["n"].lower(): s for s in data["ships"]}
    for s in data["ships"]:
        s.pop("buy", None)
        s.pop("rent", None)

    skipped, newest = set(), 0
    for rows, key, price in ((buys, "buy", "price_buy"), (rents, "rent", "price_rent")):
        for x in rows:
            v, t = vehicles.get(x["id_vehicle"]), terminals.get(x["id_terminal"])
            if not v or not t or not x.get(price):
                continue
            full = ALIAS.get(v["name_full"], v["name_full"])
            s = by_name.get(full.lower())
            if not s:
                skipped.add(v["name_full"])
                continue
            s.setdefault(key, []).append([int(x[price]), place(t)])
            newest = max(newest, x.get("date_modified") or 0)

    for s in data["ships"]:
        for key in ("buy", "rent"):
            if key in s:
                s[key].sort()
    data["prices"] = {"src": "UEX Corp", "date": datetime.date.fromtimestamp(newest).isoformat()}

    with open(SHIPS, "w", encoding="utf8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))

    print(sum("buy" in s for s in data["ships"]), "ships can be bought,",
          sum("rent" in s for s in data["ships"]), "can be rented. Data from", data["prices"]["date"])
    if skipped:
        print("Not in ships.json (skipped):", ", ".join(sorted(skipped)))


if __name__ == "__main__":
    main()
