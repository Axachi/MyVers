"""Add personal storage (stowage, in SCU) to every ship and vehicle in myvers/ships.json.

Stowage is the ship's own lockable storage for personal items (armour, weapons, a delivery box), not cargo grid.
Reads scunpacked-data ships.json (https://github.com/StarCitizenWiki/scunpacked-data), field "Stowage".
Usage: python -I tools/stowage.py <scunpacked ships.json> [myvers/ships.json]
Writes ship["sto"] = SCU (rounded to 0.01); ships without stowage get no field. Safe to run again.
"""
import json, os, sys

SRC = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), "..", "myvers", "ships.json")
src = {v["ClassName"]: v for v in json.load(open(SRC, encoding="utf8"))}
data = json.load(open(OUT, encoding="utf8"))
n = 0
for s in data["ships"]:
    s.pop("sto", None)
    v = src.get(s["id"])
    if v and v.get("Stowage"):
        s["sto"] = round(v["Stowage"], 2); n += 1
with open(OUT, "w", encoding="utf8", newline="\n") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print(n, "of", len(data["ships"]), "ships have stowage")
