// Prints headline figures using the same maths as the page. Run: node scripts/check.js
const fs = require("fs"), path = require("path");
const CB = require("../site/calc.js");
const data = JSON.parse(fs.readFileSync(path.join(__dirname, "../site/data/carbon.json")));
const M = CB.model(data);
const names = ["United States", "China", "European Union (27)", "India", "Malaysia"];
function show(opts, year) {
  const C = CB.compute(M, opts);
  console.log(JSON.stringify(opts), "year", year, "pot Gt", (C.B / 1000).toFixed(1), "world used %", (100 * C.wCum[year - M.y0] / C.B).toFixed(1));
  names.forEach(n => {
    const r = C.rows.find(r => r.e.name === n), a = CB.at(C, r, year, M);
    console.log(" ", n.padEnd(20), a ? ["actual Gt", (a.actual / 1000).toFixed(1), "slice Gt", (a.slice / 1000).toFixed(1), "ratio", a.ratio.toFixed(2), "diff Gt", (a.diff / 1000).toFixed(1)].join(" ") : "n/a");
  });
  return C;
}
const out = {};
show({ start: 1850, basis: "ter" }, 2025);
show({ start: 1990, basis: "ter" }, 2025);
show({ start: 1990, basis: "con" }, 2024);
show({ start: 1850, basis: "ter", remaining: 85 }, 2025);
show({ start: 1850, basis: "ter", remaining: 210 }, 2025);
const C = CB.compute(M, { start: 1850, basis: "ter" });
const over = C.rows.filter(r => !r.e.group && CB.at(C, r, 2025, M) && CB.at(C, r, 2025, M).ratio > 1);
console.log("over slice at 2025 (1850, ter):", over.length, "of", C.rows.filter(r => !r.e.group && CB.at(C, r, 2025, M)).length);
console.log("unassigned share (1850):", (100 * C.unassignedShare).toFixed(2) + "%");

// Planet view: the label (budget left from 1 January 2027, years at 2025's rate), the ring fill and the series values for a few years.
const P = JSON.parse(fs.readFileSync(path.join(__dirname, "../site/data/planet.json")));
const pv = (s, y) => { const i = y - s.s; return i >= 0 && i < s.v.length ? s.v[i] : null; };
[85, 150, 210].forEach(R => {
  const c = CB.compute(M, { start: 1850, basis: "ter", remaining: R });
  console.log("planet label: ", R, "GtCO2 left from 1 Jan 2027, about", (c.Rf / M.wCo2[2025 - M.y0]).toFixed(1), "years at 2025's rate; bracket", (100 * c.Rf / c.B).toFixed(1) + "% of ring");
});
[1900, 1990, 2025].forEach(y => {
  const used = C.wCum[y - M.y0];
  console.log("planet", y, "ring filled %", (100 * used / C.B).toFixed(1), "| co2 ppm", pv(P.co2, y), "temp C", pv(P.temp, y), "sea mm", pv(P.sea, y));
});
