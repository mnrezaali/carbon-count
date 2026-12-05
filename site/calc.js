/* Carbon budget maths. Pure functions, no DOM, so the page and the checks share one implementation. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CB = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function unpack(p, n, y0) {
    var a = new Array(n);
    for (var i = 0; i < n; i++) a[i] = null;
    if (!p) return a;
    for (var k = 0; k < p.v.length; k++) a[p.s - y0 + k] = p.v[k];
    return a;
  }

  /* Turn the compact JSON into plain arrays indexed by year - y0. */
  function model(data) {
    var m = data.meta, n = m.y1 - m.y0 + 1;
    var ents = data.e.map(function (e) {
      return {
        id: e.id, name: e.n, group: !!e.g,
        pop: unpack(e.pop, n, m.y0), co2: unpack(e.co2, n, m.y0), con: unpack(e.con, n, m.y0),
        gdp: unpack(e.gdp, n, m.y0), cpg: unpack(e.cpg, n, m.y0), ccg: unpack(e.ccg, n, m.y0),
        hasCon: !!e.con
      };
    });
    return { meta: m, n: n, y0: m.y0, y1: m.y1, ents: ents,
             wPop: unpack(data.world.pop, n, m.y0), wCo2: unpack(data.world.co2, n, m.y0) };
  }

  /* opts: { start: 1850|1990, basis: "ter"|"con", remaining: GtCO2 (default central) } */
  function compute(M, opts) {
    var S = opts.start, basis = opts.basis, b = M.meta.budget;
    var R = opts.remaining != null ? opts.remaining : b.central;
    var i0 = S - M.y0, n = M.n, last = n - 1;
    // Budget pot on the same footing as the country figures (fossil and cement CO2, Mt).
    var worldSum = 0, wPY = 0, wCum = new Array(n);
    for (var i = 0; i < n; i++) {
      if (i >= i0) { worldSum += M.wCo2[i] || 0; wPY += M.wPop[i] || 0; }
      wCum[i] = i >= i0 ? worldSum : null;
    }
    var F26 = (M.wCo2[last] || 0) * (1 + b.fossil_change_2026);
    var fossilShare = b.fossil_2026 / b.total_2026;
    var Rf = R * 1000 * fossilShare;
    var B = worldSum + F26 + Rf;
    var endY = basis === "con" ? 2024 : M.y1;
    var rows = M.ents.map(function (e) {
      var cum = new Array(n), run = 0, ok = true, py = 0;
      for (var i = 0; i < n; i++) {
        if (i >= i0) py += e.pop[i] || 0;
        if (i < i0) { cum[i] = null; continue; }
        var v = basis === "con" ? e.con[i] : (e.co2[i] == null ? 0 : e.co2[i]);
        if (v == null) ok = false;
        run += v || 0;
        cum[i] = ok ? run : null;
      }
      var slice = B * py / wPY;
      return { e: e, cum: cum, slice: slice, py: py };
    });
    // Share of emissions not assigned to any country (international aviation and shipping and similar).
    var assigned = 0;
    rows.forEach(function (r) { if (!r.e.group) for (var i = i0; i < n; i++) assigned += r.e.co2[i] || 0; });
    return { S: S, basis: basis, R: R, B: B, F26: F26, Rf: Rf, fossilShare: fossilShare, worldSum: worldSum,
             wCum: wCum, rows: rows, endY: endY, i0: i0,
             unassignedShare: 1 - assigned / worldSum };
  }

  function at(C, row, year, M) {
    var c = row.cum[year - M.y0];
    if (c == null) return null;
    return { actual: c, slice: row.slice, ratio: c / row.slice, diff: c - row.slice };
  }

  /* Scatter point for one entity and year, or null. */
  function point(C, row, year, M) {
    var i = year - M.y0, e = row.e;
    if (e.group) return null;
    var g = e.gdp[i], p = e.pop[i], c = row.cum[i];
    var inten = C.basis === "con" ? e.ccg[i] : e.cpg[i];
    if (g == null || !p || c == null || inten == null) return null;
    return { gdpPc: g, cumPc: c * 1e6 / (p * 1000), cum: c, pop: p * 1000, inten: inten };
  }

  function fmtMt(mt) {
    var a = Math.abs(mt);
    if (a >= 1000) return (mt / 1000).toLocaleString("en-GB", { maximumFractionDigits: a >= 100000 ? 0 : (a >= 10000 ? 1 : 2) }) + " Gt";
    if (a >= 10) return mt.toLocaleString("en-GB", { maximumFractionDigits: 0 }) + " Mt";
    return mt.toLocaleString("en-GB", { maximumFractionDigits: a >= 1 ? 1 : 2 }) + " Mt";
  }

  return { model: model, compute: compute, at: at, point: point, fmtMt: fmtMt };
});
