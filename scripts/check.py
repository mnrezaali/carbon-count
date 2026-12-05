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
