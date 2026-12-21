"""Add hoverbikes (gravlev vehicles: Dragonfly, Nox, X1, Pulse, HoverQuad) to myvers/ships.json.

scunpacked-data marks them neither IsSpaceship nor IsVehicle but IsGravlev, so the ship list left them out.
Usage: python -I tools/gravlev.py <scunpacked ships.json> [myvers/ships.json]
Each gets veh 1 (a ground vehicle in the Shipyard) and hov 1, stock components and guns, and buy and rent
prices from UEX Corp like tools/ship-prices.py. Safe to run again: existing hoverbikes are replaced.
"""
import importlib.util, json, os, sys

SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), "..", "myvers", "ships.json")
KEEP = ("Shield", "PowerPlant", "Cooler", "QuantumDrive", "WeaponGun", "WeaponMining")
# how to get the ones not sold in game (shown in the Shipyard); check starcitizen.tools/Wikelo after a patch
GET = {
    "XIAN_Nox_Collector_Mod": "Wikelo reward: the \"Noxy Mod\" contract at a Wikelo Emporium (Dasi Station near Hurston, Selo Station near Crusader, Kinga Station near microTech). "
                              "Guides list it at 4 Wikelo Favors; Wikelo trades one Favor for 50 MG Scrip, 50 Council Scrip, 50 Carinite or 12 Irradiated Valakkar Pearls (Grade AA). "
                              "Do his first contract, \"Arrive to System\", before the others open. Hand items in at the Emporium's freight elevator; the Nox waits in that station's inventory.",
}

spec = importlib.util.spec_from_file_location("prices", os.path.join(os.path.dirname(__file__), "ship-prices.py"))
prices = importlib.util.module_from_spec(spec); spec.loader.exec_module(prices)


def slots(loadout, out):
    for e in loadout:
        t = (e.get("Type") or "").split(".")[0]
        if t in KEEP and e.get("ClassName"):
            out.append([t, e.get("MaxSize") or 0, e["ClassName"], None, 1])
        if e.get("Loadout"):
            slots(e["Loadout"], out)
    return out


src = [v for v in json.load(open(SRC, encoding="utf8")) if v.get("IsGravlev")]
data = json.load(open(OUT, encoding="utf8"))
data["ships"] = [s for s in data["ships"] if not s.get("hov")]
new = []
for v in sorted(src, key=lambda v: v["Name"]):
    s = {"id": v["ClassName"], "n": v["Name"], "m": (v.get("Manufacturer") or {}).get("Name", ""), "r": v.get("Role", ""), "car": v.get("Career", ""),
         "sz": v.get("Size", 1), "crew": v.get("Crew", 1), "cargo": v.get("Cargo", 0), "shp": v.get("ShieldHp", 0), "veh": 1, "hov": 1,
         "ins": round((v.get("Insurance") or {}).get("StandardClaimTime", 0), 2), "slots": slots(v.get("Loadout") or [], [])}
    if v.get("Stowage"): s["sto"] = round(v["Stowage"], 2)
    if v["ClassName"] in GET: s["get"] = GET[v["ClassName"]]
    s["slots"] = [x for x in s["slots"] if x[0] == "WeaponGun" or x[2] in data["comps"]]
    new.append(s)
data["ships"] += new

# prices for the hoverbikes only, so the other ships keep the prices they were checked with
vehicles = {v["id"]: v for v in prices.get("vehicles")}
terminals = {t["id"]: t for t in prices.get("terminals")}
by_name = {s["n"].lower(): s for s in new}
for rows, key, price in ((prices.get("vehicles_purchases_prices_all"), "buy", "price_buy"), (prices.get("vehicles_rentals_prices_all"), "rent", "price_rent")):
    for x in rows:
        v, t = vehicles.get(x["id_vehicle"]), terminals.get(x["id_terminal"])
        if v and t and x.get(price):
            s = by_name.get(prices.ALIAS.get(v["name_full"], v["name_full"]).lower())
            if s: s.setdefault(key, []).append([int(x[price]), prices.place(t)])
for s in new:
    for key in ("buy", "rent"):
        if key in s: s[key].sort()

with open(OUT, "w", encoding="utf8", newline="\n") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
for s in new:
    print(s["n"], "|", len(s["slots"]), "slots |", "buy " + str(s["buy"][0][0]) if "buy" in s else "not sold", "|", ("rent " + str(s["rent"][0][0])) if "rent" in s else "")
