#!/usr/bin/env python3
"""Build site/data/carbon.json and site/data/world.json from public sources.

Plain Python 3, standard library only. No AI is involved.
Sources: Our World in Data CO2 dataset (CC BY 4.0, built on the Global Carbon Budget),
Our World in Data grapher series for CO2 in the air, temperature and sea level (planet view),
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
NE_LAND_URL = ("https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
               "ne_110m_land.geojson")
UA = {"User-Agent": "carbon-budget-data-refresh/1.0"}

# Planet view series, all published through Our World in Data grapher downloads (world rows only).
OWID_G = "https://ourworldindata.org/grapher/"
PLANET_SERIES = {
    "co2": "co2-long-term-concentration",     # NOAA GML (CC BY 4.0) from 1958, EPA ice core compilation (public domain) before
    "temp": "temperature-anomaly",            # Met Office Hadley Centre HadCRUT5 (Open Government Licence v3)
    "sea": "sea-level",                       # NOAA Climate.gov, Church and White (2011) and UHSLC (CC BY 4.0)
}
TEMP_BASE = (1850, 1900)   # OWID publishes the anomaly against 1861 to 1890. Re-based here to 1850 to 1900.
# Orthographic globe, drawn from the Natural Earth merged land outline. Centre of the view (degrees). A neutral Atlantic centred view.
GLOBE_LON0, GLOBE_LAT0 = 15.0, 15.0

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


# ------------------------------------------------------------------ planet view
def fetch_planet():
    """Download the three OWID series plus their metadata and record exactly what was pulled."""
    pulled = date.today().isoformat()
    info = {"pulled": pulled, "series": {}}
    for key, slug in PLANET_SERIES.items():
        fetch(f"{OWID_G}{slug}.csv?csvType=full&useColumnShortNames=true", RAW / f"owid-{slug}.csv")
        fetch(f"{OWID_G}{slug}.metadata.json", RAW / f"owid-{slug}.metadata.json")
        meta = json.loads((RAW / f"owid-{slug}.metadata.json").read_text(encoding="utf-8"))
        col = next(iter(meta["columns"].values()))
        ind = json.loads(urllib.request.urlopen(urllib.request.Request(col["fullMetadata"], headers=UA), timeout=120).read())
        info["series"][key] = {
            "owid_chart": f"{OWID_G}{slug}",
            "owid_last_updated": (ind.get("updatedAt") or "")[:10],
            "origins": [{k: o.get(k) for k in ("producer", "title", "datePublished", "dateAccessed", "urlMain", "urlDownload")}
                        | {"license": (o.get("license") or {}).get("name")} for o in ind.get("origins", [])
                        if "hemisphere" not in (o.get("urlDownload") or "")],
        }
    (RAW / "planet-sources.json").write_text(json.dumps(info, indent=1, ensure_ascii=False))
    return info


def _world(path, keycol):
    rows = [r for r in csv.DictReader(open(path, encoding="utf-8")) if r["entity"] == "World"]
    return rows


def build_planet():
    """site/data/planet.json: CO2 in the air (ppm), temperature anomaly (C vs 1850 to 1900),
    sea level (mm vs the 1993 to 2008 average, annual mean of quarters) and an orthographic land outline."""
    co2 = {int(r["year"]): float(r["co2_concentration"]) for r in _world(RAW / "owid-co2-long-term-concentration.csv", "year")
           if r["co2_concentration"] and Y0 <= int(r["year"]) <= Y1}
    raw_t = {int(r["year"]): float(r["near_surface_temperature_anomaly"])
             for r in _world(RAW / "owid-temperature-anomaly.csv", "year") if r["near_surface_temperature_anomaly"]}
    base = [raw_t[y] for y in range(TEMP_BASE[0], TEMP_BASE[1] + 1)]
    if len(base) != 51:
        raise SystemExit("temperature series has gaps in 1850 to 1900")
    shift = sum(base) / len(base)
    temp = {y: v - shift for y, v in raw_t.items() if Y0 <= y <= Y1}
    q = defaultdict(list)
    for r in _world(RAW / "owid-sea-level.csv", "quarter"):
        if r["sea_level_average"]:
            q[int(r["quarter"][:4])].append(float(r["sea_level_average"]))
    sea = {y: sum(v) / len(v) for y, v in q.items() if len(v) >= 3 and Y0 <= y <= Y1}   # at least 3 quarters
    src = json.loads((RAW / "planet-sources.json").read_text())
    return {
        "meta": {
            "pulled": src["pulled"],
            "owid_updated": {k: v["owid_last_updated"] for k, v in src["series"].items()},
            "temp_rebase": {"from": "1861 to 1890", "to": "1850 to 1900", "shift_c": round(shift, 4)},
            "sea_ref": "1993 to 2008 average",
            "ranges": {"co2": [min(co2), max(co2)], "temp": [min(temp), max(temp)], "sea": [min(sea), max(sea)]},
            "sources": src["series"],
        },
        "co2": pack(co2, 2), "temp": pack(temp, 3), "sea": pack(sea, 1),
        "land": build_land(),
    }


def build_land():
    """Land outlines on an orthographic globe of radius 100 (centre 0,0). Far side points are pushed to the limb."""
    gj = json.loads((RAW / "ne_110m_land.geojson").read_text())
    lam0, phi0 = math.radians(GLOBE_LON0), math.radians(GLOBE_LAT0)
    s0, c0 = math.sin(phi0), math.cos(phi0)

    def proj(lon, lat):
        lam, phi = math.radians(lon), math.radians(lat)
        x = math.cos(phi) * math.sin(lam - lam0)
        y = c0 * math.sin(phi) - s0 * math.cos(phi) * math.cos(lam - lam0)
        cosc = s0 * math.sin(phi) + c0 * math.cos(phi) * math.cos(lam - lam0)
        if cosc < 0:
            n = math.hypot(x, y) or 1e-9
            x, y = x / n, y / n
        return 100 * x, -100 * y, cosc >= 0

    def dense(ring):
        out = []
        for (a, b) in zip(ring, ring[1:]):
            n = max(1, int(max(abs(b[0] - a[0]), abs(b[1] - a[1])) // 2))
            for i in range(n):
                out.append((a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n))
        out.append(ring[-1])
        return out

    d = []
    for f in gj["features"]:
        geom = f["geometry"]
        polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
        for poly in polys:
            pts = [proj(lon, lat) for lon, lat in dense(poly[0])]
            if not any(v for _, _, v in pts):
                continue
            last, keep = None, []
            for x, y, _ in pts:
                if last is None or abs(x - last[0]) + abs(y - last[1]) >= 0.6:
                    keep.append((x, y))
                    last = (x, y)
            if len(keep) >= 3:
                d.append("M" + "L".join(f"{x:.1f},{y:.1f}" for x, y in keep) + "Z")
    return "".join(d)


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
    if not (RAW / "ne_110m_land.geojson").exists():
        fetch(NE_LAND_URL, RAW / "ne_110m_land.geojson")
    if "--download" in sys.argv or not (RAW / "planet-sources.json").exists():
        fetch_planet()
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
    (OUT / "planet.json").write_text(json.dumps(build_planet(), separators=(",", ":"), ensure_ascii=False))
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
