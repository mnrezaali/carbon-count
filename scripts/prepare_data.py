#!/usr/bin/env python3
"""Build site/data/carbon.json and site/data/world.json from public sources.

Plain Python 3, standard library only. No AI is involved.
Sources: Our World in Data CO2 dataset (CC BY 4.0, built on the Global Carbon Budget)
and Natural Earth (public domain) for country outlines.

Usage: python3 scripts/prepare_data.py [--download]
"""
import csv
import json
import math
import re
import sys
import urllib.request
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "site" / "data"
CSV_URL = "https://raw.githubusercontent.com/owid/co2-data/master/owid-co2-data.csv"
CODEBOOK_URL = "https://raw.githubusercontent.com/owid/co2-data/master/owid-co2-codebook.csv"
NE_URL = ("https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
          "ne_110m_admin_0_countries.geojson")
UA = {"User-Agent": "carbon-budget-data-refresh/1.0"}

Y0, Y1 = 1850, 2025

# Remaining 1.5C budget, 50% likelihood, from 1 January 2027, Global Carbon Budget 2026
# (Friedlingstein et al., ESSD preprint essd-2026-895, CC BY 4.0). All in GtCO2.
BUDGET = {
    "central": 150,   # average of the two methods below (headline figure of the report)
    "low": 85,        # update of the IGCC (Forster et al.) estimate
    "high": 210,      # update of the IPCC AR6 estimate
    "total_2026": 43.3,   # projected 2026 total anthropogenic CO2 (fossil + land use)
    "fossil_2026": 38.2,  # projected 2026 fossil CO2, incl. cement carbonation
    "luc_2026": 5.1,      # projected 2026 land-use CO2
    "fossil_change_2026": -0.004,  # projected change in fossil CO2, 2026 vs 2025
    "total_1850_2025": 2765,  # cumulative total anthropogenic CO2 1850-2025 (context only)
}

GROUPS = {"European Union (27)": "EU27"}
ID_FIX = {"Kosovo": "KOS"}  # code used by the map file


def fetch(url, dest):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=300) as r:
        dest.write_bytes(r.read())
    print("downloaded", dest.name)


# ------------------------------------------------------------------ map
EE = (1.340264, -0.081106, 0.000893, 0.003796)
SCALE = 1000 / (2 * 2.70646)


def project(lon, lat):
    a1, a2, a3, a4 = EE
    lam = math.radians(lon)
    th = math.asin(math.sqrt(3) / 2 * math.sin(math.radians(lat)))
    t2 = th * th
    t6 = t2 ** 3
    x = 2 * math.sqrt(3) * lam * math.cos(th) / (3 * (9 * a4 * t6 * t2 + 7 * a3 * t6 + 3 * a2 * t2 + a1))
    y = th * (a4 * t6 * t2 + a3 * t6 + a2 * t2 + a1)
    return round(500 + x * SCALE, 1), round(250 - y * SCALE, 1)


def build_world():
    gj = json.loads((RAW / "ne_110m.geojson").read_text())
    paths = []
    for f in gj["features"]:
        p = f["properties"]
        iso = p.get("ADM0_A3") or p.get("ISO_A3")
        if iso == "ATA":
            continue
        geom = f["geometry"]
        polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
        d = []
        for poly in polys:
            ring = poly[0]
            pts, last = [], None
            for lon, lat in ring:
                q = project(lon, lat)
                if last is None or abs(q[0] - last[0]) + abs(q[1] - last[1]) >= 1.0:
                    pts.append(q)
                    last = q
            if len(pts) >= 3:
                d.append("M" + "L".join(f"{x:g},{y:g}" for x, y in pts) + "Z")
        if d:
            paths.append({"id": iso, "d": "".join(d)})
    return {"width": 1000, "height": 500, "paths": paths}


# ------------------------------------------------------------------ data
def num(s):
    return float(s) if s not in ("", None) else None


def pack(series, digits):
    """series: {year: value}. Returns {"s": first_year, "v": [values, null for gaps]} or None."""
    ys = [y for y, v in series.items() if v is not None and Y0 <= y <= Y1]
    if not ys:
        return None
    a, b = min(ys), max(ys)
    vals = []
    for y in range(a, b + 1):
        v = series.get(y)
        vals.append(None if v is None else (round(v, digits) if digits else int(round(v))))
    return {"s": a, "v": vals}


def build_data():
    rows = list(csv.DictReader(open(RAW / "owid-co2-data.csv", encoding="utf-8")))
    by = defaultdict(dict)
    iso = {}
    for r in rows:
        by[r["country"]][int(r["year"])] = r
        if r["iso_code"]:
            iso[r["country"]] = r["iso_code"]
    ents = []
    for name, code in iso.items():
        if code.startswith("OWID"):
            continue
        ents.append((name, ID_FIX.get(name, code), 0))
    ents.append(("Kosovo", "KOS", 0))
    for name, gid in GROUPS.items():
        ents.append((name, gid, 1))
    out = []
    for name, code, grp in sorted(set(ents), key=lambda e: e[0]):
        d = by[name]
        pop = {y: num(r["population"]) for y, r in d.items()}
        co2 = {y: num(r["co2"]) for y, r in d.items()}
        con = {y: num(r["consumption_co2"]) for y, r in d.items() if y >= 1990}
        gdp = {y: (num(r["gdp"]) / num(r["population"]) if num(r["gdp"]) and num(r["population"]) else None)
               for y, r in d.items()}
        cpg = {y: num(r["co2_per_gdp"]) for y, r in d.items()}
        ccg = {y: num(r["consumption_co2_per_gdp"]) for y, r in d.items()}
        # consumption series with a gap year cannot be summed honestly: drop it
        cy = sorted(y for y, v in con.items() if v is not None)
        if cy and any(con.get(y) is None for y in range(cy[0], cy[-1] + 1)):
            con = {}
        e = {"id": code, "n": name, "g": grp,
             "pop": pack({y: (v / 1000 if v is not None else None) for y, v in pop.items()}, 0),
             "co2": pack(co2, 3), "con": pack(con, 3),
             "gdp": pack(gdp, 0), "cpg": pack(cpg, 3), "ccg": pack(ccg, 3)}
        if not e["pop"] or not (e["co2"] or e["con"]):
            continue
        out.append({k: v for k, v in e.items() if v is not None})
    W = by["World"]
    world = {"pop": pack({y: (num(r["population"]) / 1000 if num(r["population"]) else None) for y, r in W.items()}, 0),
             "co2": pack({y: num(r["co2"]) for y, r in W.items()}, 3)}
    return out, world


def main():
    RAW.mkdir(parents=True, exist_ok=True)
    if "--download" in sys.argv or not (RAW / "owid-co2-data.csv").exists():
        fetch(CSV_URL, RAW / "owid-co2-data.csv")
        fetch(CODEBOOK_URL, RAW / "owid-co2-codebook.csv")
    if not (RAW / "ne_110m.geojson").exists():
        fetch(NE_URL, RAW / "ne_110m.geojson")
    OUT.mkdir(parents=True, exist_ok=True)
    ents, world = build_data()
    meta = {
        "y0": Y0, "y1": Y1, "built": date.today().isoformat(),
        "budget": BUDGET,
        "consumption_from": 1990, "gdp_to": 2022,
        "source": "Our World in Data CO2 dataset, built on the Global Carbon Budget 2026",
    }
    payload = {"meta": meta, "world": world, "e": ents}
    (OUT / "carbon.json").write_text(json.dumps(payload, separators=(",", ":"), ensure_ascii=False))
    wj = build_world()
    (OUT / "world.json").write_text(json.dumps(wj, separators=(",", ":"), ensure_ascii=False))
    # name check: no vendor or model names in built files
    banned = re.compile(r"openai|anthropic|claude|chatgpt|gemini|grok|deepseek|copilot|mistral|llama|\bgpt", re.I)
    for p in OUT.glob("*.json"):
        m = banned.search(p.read_text(encoding="utf-8"))
        if m:
            raise SystemExit(f"banned name in {p.name}: {m.group(0)}")
    print("entities:", len(ents), "paths:", len(wj["paths"]))
    for p in sorted(OUT.glob("*.json")):
        print(p.name, p.stat().st_size)


if __name__ == "__main__":
    main()
