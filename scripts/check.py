#!/usr/bin/env python3
"""Independent check of the headline figures straight from the raw CSV (no built JSON, no page code).
Actual emissions use the dataset's own cumulative_co2 column; the budget pot and slices follow the method panel."""
import csv
from collections import defaultdict

rows = list(csv.DictReader(open("data/raw/owid-co2-data.csv", encoding="utf-8")))
by = defaultdict(dict)
for r in rows:
    by[r["country"]][int(r["year"])] = r
f = lambda s: float(s) if s else 0.0
Y1 = 2025
CHG, FOSSIL, TOTAL = -0.004, 38.2, 43.3
for S in (1850, 1990):
    W = by["World"]
    world_sum = sum(f(W[y]["co2"]) for y in range(S, Y1 + 1))
    pot = world_sum + f(W[Y1]["co2"]) * (1 + CHG) + 150 * 1000 * FOSSIL / TOTAL
    wpy = sum(f(W[y]["population"]) for y in range(S, Y1 + 1))
    print(f"start {S}: pot {pot/1000:.1f} Gt")
    for n in ["United States", "China", "European Union (27)", "India", "Malaysia"]:
        d = by[n]
        actual = f(d[Y1]["cumulative_co2"]) - (f(d[S - 1]["cumulative_co2"]) if S - 1 in d else 0)
        py = sum(f(d[y]["population"]) for y in range(S, Y1 + 1) if y in d)
        sl = pot * py / wpy
        print(f"  {n:20s} actual {actual/1000:7.1f}  slice {sl/1000:7.1f}  ratio {actual/sl:5.2f}  diff {(actual-sl)/1000:7.1f}")

# Planet view series, straight from the raw Our World in Data downloads (independent of planet.json).
import json
planet = json.load(open("site/data/planet.json"))
def series(s, y):
    i = y - s["s"]
    return s["v"][i] if 0 <= i < len(s["v"]) else None
w = lambda path: [r for r in csv.DictReader(open(path, encoding="utf-8")) if r["entity"] == "World"]
co2 = {int(r["year"]): float(r["co2_concentration"]) for r in w("data/raw/owid-co2-long-term-concentration.csv") if r["co2_concentration"]}
ta = {int(r["year"]): float(r["near_surface_temperature_anomaly"]) for r in w("data/raw/owid-temperature-anomaly.csv") if r["near_surface_temperature_anomaly"]}
shift = sum(ta[y] for y in range(1850, 1901)) / 51
sea_q = defaultdict(list)
for r in w("data/raw/owid-sea-level.csv"):
    if r["sea_level_average"]:
        sea_q[int(r["quarter"][:4])].append(float(r["sea_level_average"]))
print("planet series check (raw vs planet.json):")
for y in (1900, 1990, 2020, 2025):
    sea = sum(sea_q[y]) / len(sea_q[y]) if len(sea_q.get(y, [])) >= 3 else None
    print(f"  {y}: co2 {co2.get(y)} vs {series(planet['co2'], y)} | temp {ta[y]-shift:.3f} vs {series(planet['temp'], y)} | sea {None if sea is None else round(sea,1)} vs {series(planet['sea'], y)}")
print(f"  temperature re-base shift (1861-1890 to 1850-1900 mean) {shift:.4f}")
