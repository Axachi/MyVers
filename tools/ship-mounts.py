"""Add swappable weapon mounts (VariPuck gimbals, fixed mounts, nose and ball turrets) to myvers/ships.json.

Reads scunpacked-data (https://github.com/StarCitizenWiki/scunpacked-data): ships/<class>.json and ship-items.json,
downloaded into one folder. Usage: python -I tools/ship-mounts.py <scunpacked folder> myvers/ships.json

What it writes:
  data["mounts"][class] = {"n": name, "s": size, "g": [gun port sizes]}
  ship["mt"] = [[label, stock mount class or None, stock name, [classes that fit]], ...]  one per swappable hardpoint
  a gun slot inside a swappable mount gets a 7th element: its index in ship["mt"]
  an empty or capped hardpoint (no guns, like the Hornet Ghost nose) is appended as ["Mount", max size, stock, name, 1, 0, index]
Slots that were there keep their place, so saved loadouts still line up. Safe to run again.
"""
import json, os, re, sys

DL, OUT = sys.argv[1], sys.argv[2]
items = json.load(open(os.path.join(DL, "ship-items.json"), encoding="utf8"))
IT = {i["className"]: i for i in items}

def tagset(s): return set(t.lstrip("$") for t in (s or "").split() if t)
def gunports(i):
    return [p.get("MaxSize") or p.get("Size") for p in i["stdItem"].get("Ports", [])
            if any(t.get("Type") == "WeaponGun" for t in p.get("CompatibleTypes", []))]

GENERIC = re.compile(r"^(Mount_Gimbal_S\d|Default_Fixed_Mount_S\d|BEHR_PC2_Dual_S\d)$")
CAND = [i for i in items if i["type"] == "Turret" and "PLACEHOLDER" not in (i.get("name") or "") and gunports(i)]

def fitting(hp, shiptags):
    subs, ok = None, False
    for t in hp.get("CompatibleTypes", []):
        if t.get("Type") == "Turret": ok, subs = True, t.get("SubTypes")
    if not ok: return []
    lo, hi = hp.get("MinSize") or 0, hp.get("MaxSize") or 0
    have = shiptags | set(hp.get("PortTags") or [])
    need = set(hp.get("RequiredTags") or [])
    out = []
    for i in CAND:
        if not lo <= i["size"] <= hi: continue
        if subs and i["subType"] not in subs: continue
        req = tagset(i.get("required_tags"))
        if req and not req <= have: continue
        if need and not need <= tagset(i.get("tags")): continue
        if not req and not GENERIC.match(i["className"]) and i["className"] != hp.get("ClassName"): continue
        out.append(i["className"])
    return out

def guns_in(x):
    out = []
    for c in x.get("Loadout") or []:
        if (c.get("Type") or "").startswith("WeaponGun") and c.get("ClassName"): out.append(c["ClassName"])
        else: out += guns_in(c)
    return out

def label(h):
    h = h.lower(); side = "Left " if "left" in h else "Right " if "right" in h else ""
    for k, v in (("nose", "nose"), ("chin", "chin"), ("center", "top centre"), ("top", "top"), ("bottom", "bottom"),
                 ("wing", "wing"), ("canard", "canard"), ("tip", "wing tip"), ("tail", "tail")):
        if k in h: return (side + v).capitalize()
    return (side + "mount").capitalize()

data = json.load(open(OUT, encoding="utf8"))
mounts, missing, added, groups = {}, [], 0, 0
for s in data["ships"]:
    s["slots"] = [sl[:6] if len(sl) > 6 else sl for sl in s["slots"] if sl[0] != "Mount"]
    s.pop("mt", None)
    f = os.path.join(DL, "ships", s["id"].lower() + ".json")
    if not os.path.exists(f): missing.append(s["id"]); continue
    g = json.load(open(f, encoding="utf8"))
    st = set(g.get("PortTags") or [])
    taken, mt = set(), []
    gunslots = [i for i, sl in enumerate(s["slots"]) if sl[0] == "WeaponGun"]
    for hp in g.get("Loadout") or []:
        if not hp.get("Editable"): continue
        fits = fitting(hp, st)
        if not fits: continue
        stock = hp.get("ClassName")
        t = hp.get("Type") or ""
        if stock and not t.startswith("Turret") and not t.startswith("Module"): continue
        cls = guns_in(hp)
        if stock and t.startswith("Turret") and not cls: continue  # tractor or sensor pods, not weapons
        # only offer a change when there is something else to pick
        if stock in fits and len(fits) == 1: continue
        k = len(mt)
        idx, ok = [], True
        for gc in cls:
            hit = next((i for i in gunslots if i not in taken and i not in idx and s["slots"][i][2] == gc), None)
            if hit is None: ok = False; break
            idx.append(hit)
        if not ok: continue
        taken.update(idx)
        for i in idx:
            sl = s["slots"][i]
            while len(sl) < 6: sl.append(0 if len(sl) == 5 else None)
            sl.append(k)
        for c in fits + ([stock] if stock and stock in IT and gunports(IT[stock]) else []):
            mounts[c] = {"n": IT[c]["name"], "s": IT[c]["size"], "g": gunports(IT[c])}
        mt.append([label(hp["HardpointName"]), stock, (IT[stock]["name"] if stock in IT else hp.get("Name")) if stock else None, fits])
        if not cls:
            s["slots"].append(["Mount", hp.get("MaxSize") or 0, stock, mt[-1][2], 1, 0, k]); added += 1
        groups += 1
    if mt: s["mt"] = mt
data["mounts"] = mounts
json.dump(data, open(OUT, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
print("mounts", len(mounts), "swappable hardpoints", groups, "empty or capped", added, "ships with no game file", len(missing), missing[:8])
