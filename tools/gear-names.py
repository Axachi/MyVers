#!/usr/bin/env python3
"""Rebuild myvers/gear.json: the shop names of armor, undersuits, backpacks and hand weapons by their class name.

Game.log only gives class names (rsi_deckcrew_armor_light_core_01_01_01), the second screen shows "MacFlex Core".
Source: the Star Citizen Wiki API, https://api.star-citizen.wiki. Run again after a game patch:

    python tools/gear-names.py
"""
import json, os, urllib.request
from concurrent.futures import ThreadPoolExecutor

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "myvers", "gear.json")
API = "https://api.star-citizen.wiki/api/%s?page%%5Bsize%%5D=200&page%%5Bnumber%%5D=%d"


def page(kind, n):
    req = urllib.request.Request(API % (kind, n), headers={"User-Agent": "MyVers/1.0", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def main():
    rows = []
    with ThreadPoolExecutor(4) as pool:
        first = list(pool.map(lambda k: (k, page(k, 1)), ("armor", "weapons", "clothes")))
        for _, d in first:
            rows += d["data"]
        rest = [(k, n) for k, d in first for n in range(2, d["meta"]["last_page"] + 1)]
        for d in pool.map(lambda x: page(*x), rest):
            rows += d["data"]
    names = {}
    for r in rows:
        kind = r.get("classification") or ""
        cls, name = r.get("class_name"), (r.get("name") or "").strip()
        if not cls or not name or "PLACEHOLDER" in name.upper():
            continue
        if kind.startswith(("FPS.Armor", "FPS.Weapon")) or "ndersuit" in kind or "undersuit" in cls or "flightsuit" in cls:
            names[cls.lower()] = name
    if len(names) < 500:
        raise SystemExit("Only %d names came back: gear.json is left as it was." % len(names))
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        json.dump(names, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    print(len(names), "names,", os.path.getsize(OUT) // 1024, "KB")


if __name__ == "__main__":
    main()
