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
