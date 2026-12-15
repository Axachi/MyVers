"""Write myvers/goods.json: where every commodity can be bought, with box sizes.

Prices, stock and container sizes come from the UEX Corp public API
(https://uexcorp.space), which players keep up to date from the in-game
terminals. Run it again now and then:

    python tools/commodity-buy.py

goods.json:
    {"src": "UEX Corp", "date": "YYYY-MM-DD",
     "goods": {name: [[aUEC per SCU, "Terminal, Place", SCU in stock, "1,2,4,8", "YYYY-MM-DD"], ...]}}
cheapest first.
"""
import json
import os
import time
import urllib.request

API = "https://api.uexcorp.space/2.0/"
OUT = os.path.join(os.path.dirname(__file__), "..", "myvers", "goods.json")


def get(path):
    req = urllib.request.Request(API + path, headers={"User-Agent": "myvers-data-script"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)["data"]


def place(t):
    shop = t["name"].split(" - ")[0]
    where = t.get("city_name") or t.get("space_station_name") or t.get("outpost_name") or ""
    around = [x for x in (t.get("moon_name"), t.get("planet_name"), t.get("star_system_name")) if x and x not in where and x not in shop]
    name = shop if not where or where in shop else shop + ", " + where
    return name + (" (" + ", ".join(around) + ")" if around else "")


def main():
    terminals = {t["id"]: t for t in get("terminals")}
    goods = {}
    for x in get("commodities_prices_all"):
        t = terminals.get(x["id_terminal"])
        if not t or not x.get("price_buy") or not x.get("commodity_name"):
            continue
        day = time.strftime("%Y-%m-%d", time.gmtime(x.get("date_modified") or 0))
        goods.setdefault(x["commodity_name"], []).append(
            [round(x["price_buy"]), place(t), int(x.get("scu_buy") or 0), x.get("container_sizes") or "", day])
    for rows in goods.values():
        rows.sort()
    with open(OUT, "w", encoding="utf8", newline="\n") as f:
        json.dump({"src": "UEX Corp", "date": time.strftime("%Y-%m-%d"), "goods": goods}, f, ensure_ascii=False, separators=(",", ":"))
    print(len(goods), "commodities,", sum(len(r) for r in goods.values()), "shops.")


if __name__ == "__main__":
    main()
