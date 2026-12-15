"""Add ship missiles and torpedoes, with stats and shop prices, to myvers/ships.json.

Stats come from scunpacked-data by the Star Citizen Wiki (game files); shops
and prices from the UEX Corp public API. Run it again after a patch:

    python tools/missile-data.py

ships.json gets a "miss" table:
    key: {"n": name, "s": size, "sig": "IR" | "EM" | "CS", "dmg": damage,
          "lock": lock time s, "rng": lock range m, "spd": speed m/s,
          "m": maker, "buy": [[aUEC, "Shop, Place"], ...] cheapest first}
"""
import json
import os
import re
import urllib.request

SCU = "https://raw.githubusercontent.com/StarCitizenWiki/scunpacked-data/master/ship-items.json"
API = "https://api.uexcorp.space/2.0/"
SHIPS = os.path.join(os.path.dirname(__file__), "..", "myvers", "ships.json")
SIG = {"Infrared": "IR", "Electromagnetic": "EM", "CrossSection": "CS"}


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "myvers-data-script"})
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.load(r)


def place(t):
    shop = t["name"].split(" - ")[0]
    where = t.get("city_name") or t.get("space_station_name") or t.get("outpost_name") or ""
    around = [x for x in (t.get("planet_name"), t.get("star_system_name")) if x and x not in where]
    return shop + (", " + where if where else "") + (" (" + ", ".join(around) + ")" if around else "")


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def main():
    miss = {}
    for i in fetch(SCU):
        cn, name = i.get("className", ""), i.get("name") or ""
        if i.get("type") != "Missile" or i.get("subType") not in ("Missile", "Torpedo"):
            continue
        if not cn.startswith("MISL_") or re.search(r"Template|CitCon|PLACEHOLDER", cn + name) or not name:
            continue
        m = (i.get("stdItem") or {}).get("Missile") or {}
        t, g = m.get("Targeting") or {}, m.get("GCS") or {}
        if not m.get("DamageTotal"):
            continue
        miss[cn] = {"n": name, "s": i.get("size"), "sig": SIG.get(t.get("TrackingSignalType"), ""),
                    "dmg": round(m["DamageTotal"]), "lock": t.get("LockTime"), "rng": t.get("LockRangeMax"),
                    "spd": g.get("LinearSpeed"),
                    "m": (((i.get("stdItem") or {}).get("Manufacturer") or {}).get("Name") or "")}

    terminals = {t["id"]: t for t in fetch(API + "terminals")["data"]}
    by_name = {}
    for c in miss.values():
        by_name.setdefault(norm(c["n"]), []).append(c)
    for x in fetch(API + "items_prices_all")["data"]:
        t = terminals.get(x["id_terminal"])
        if not t or not x.get("price_buy"):
            continue
        for c in by_name.get(norm(x.get("item_name") or ""), []):
            row = [int(x["price_buy"]), place(t)]
            if row not in c.setdefault("buy", []):
                c["buy"].append(row)
    for c in miss.values():
        if "buy" in c:
            c["buy"].sort()

    with open(SHIPS, encoding="utf8") as f:
        data = json.load(f)
    data["miss"] = miss
    with open(SHIPS, "w", encoding="utf8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print(len(miss), "missiles,", sum("buy" in c for c in miss.values()), "sold in shops.")


if __name__ == "__main__":
    main()
