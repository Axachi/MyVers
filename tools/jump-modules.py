"""Add jump modules to myvers/ships.json.

A jump module sits in a port on the quantum drive and is what lets a ship use a jump point
between systems. A quantum drive bought in a shop has that port empty, so a ship that gets a
new quantum drive can still quantum inside a system but cannot jump until a module is fitted.

Reads scunpacked-data (https://github.com/StarCitizenWiki/scunpacked-data): ships/<class>.json and
ship-items.json, downloaded into one folder. Shop prices come from the UEX Corp public API
(https://uexcorp.space, category 86 "Jump Modules").
Usage: python -I tools/jump-modules.py <scunpacked folder> myvers/ships.json

What it writes:
  data["comps"][class] = {"n", "t": "JumpDrive", "s", "g", "c", "m", "al", "tu", "fe", "buy"}
      al: alignment rate, tu: tuning rate, fe: fuel use multiplier (lower is better)
  a ship whose stock quantum drive holds a jump module gets one slot appended:
      ["JumpDrive", size, stock module class, None, 1]
  a ship with an empty port on its stock quantum drive gets ["JumpDrive", size, None, None, 1]
Appending keeps every other slot in its place, so saved loadouts still line up. Safe to run again.
"""
import json, os, sys, urllib.request

DL, OUT = sys.argv[1], sys.argv[2]
API = "https://api.uexcorp.space/2.0/"
CLASS = {"Civilian": "Civilian", "Military": "Military", "Industrial": "Industrial", "Stealth": "Stealth", "Competition": "Competition"}


def get(path):
    req = urllib.request.Request(API + path, headers={"User-Agent": "myvers-data-script"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)["data"]


def place(t):
    shop = t["name"].split(" - ")[0]
    where = t.get("city_name") or t.get("space_station_name") or t.get("outpost_name") or ""
    around = [x for x in (t.get("planet_name"), t.get("star_system_name")) if x and x not in where]
    return shop + (", " + where if where else "") + (" (" + ", ".join(around) + ")" if around else "")


def find(o, key):
    if isinstance(o, dict):
        if key in o: return o[key]
        for v in o.values():
            r = find(v, key)
            if r is not None: return r
    elif isinstance(o, list):
        for v in o:
            r = find(v, key)
            if r is not None: return r
    return None


items = json.load(open(os.path.join(DL, "ship-items.json"), encoding="utf8"))
data = json.load(open(OUT, encoding="utf8"))

# the modules themselves
for i in items:
    if i["type"] != "JumpDrive" or "PLACEHOLDER" in (i.get("name") or ""): continue
    sd, dd = i["stdItem"], i["stdItem"].get("DescriptionData") or {}
    jd = sd.get("JumpDrive") or {}
    data["comps"][i["className"]] = {
        "n": i["name"], "t": "JumpDrive", "s": i["size"], "g": dd.get("Grade") or "",
        "c": CLASS.get(dd.get("Class"), dd.get("Class") or ""), "m": (sd.get("Manufacturer") or {}).get("Name") or i.get("manufacturer"),
        "al": jd.get("AlignmentRate"), "tu": jd.get("TuningRate"), "fe": jd.get("FuelUsageEfficiencyMultiplier"),
    }

# shop prices
try:
    terminals = {t["id"]: t for t in get("terminals")}
    names = {}
    for c in data["comps"].values():
        if c["t"] == "JumpDrive": c.pop("buy", None); names.setdefault(c["n"].lower(), []).append(c)
    for it in get("items?id_category=86"):
        for c in names.get((it.get("name") or "").lower(), []):
            for x in get("items_prices?id_item=%d" % it["id"]):
                t = terminals.get(x["id_terminal"])
                if not t or not x.get("price_buy"): continue
                row = [int(x["price_buy"]), place(t)]
                if row not in c.setdefault("buy", []): c["buy"].append(row)
            if "buy" in c: c["buy"].sort()
except Exception as e:
    print("no shop prices:", e)

# the stock module on each ship
added, empty, none, missing = 0, 0, 0, []
it = {i["className"]: i for i in items}
for s in data["ships"]:
    if any(sl[0] == "JumpDrive" for sl in s["slots"]): continue
    f = os.path.join(DL, "ships", s["id"].lower() + ".json")
    if not os.path.exists(f): missing.append(s["id"]); continue
    ports = (find(json.load(open(f, encoding="utf8")), "JumpDrives") or {}).get("Ports") or []
    port = next((p for p in ports if p.get("ClassName") in data["comps"]), None)
    if port:
        s["slots"].append(["JumpDrive", data["comps"][port["ClassName"]]["s"], port["ClassName"], None, 1]); added += 1; continue
    # no module in the stock loadout, but the stock quantum drive has a port for one: an empty slot
    qd = next((it[sl[2]] for sl in s["slots"] if sl[0] == "QuantumDrive" and sl[2] in it), None)
    jp = qd and next((p for p in qd["stdItem"].get("Ports", []) if any(t.get("Type") == "JumpDrive" for t in p.get("CompatibleTypes", []))), None)
    if jp: s["slots"].append(["JumpDrive", jp.get("MaxSize") or 1, None, None, 1]); empty += 1
    else: none += 1

with open(OUT, "w", encoding="utf8", newline="\n") as fh:
    json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
mods = [c for c in data["comps"].values() if c["t"] == "JumpDrive"]
print("modules", [(c["n"], c["s"], len(c.get("buy", []))) for c in mods], "ships with a module", added, "empty port", empty, "no port", none, "no game file", len(missing), missing[:8])
