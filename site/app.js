(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var M, C, W, rowById = {}, byId = {};
  var S = { view: "share", start: 1850, basis: "ter", remaining: 150, year: 1850, speed: 1, playing: false,
            sel: null, list: [], sort: "cum" };
  var ALIAS = { SDS: "SSD", PSX: "PSE" };
  var DEFAULT_N = 12;
  var timer = null;

  function fmt(n, d) { return Number(n).toLocaleString("en-GB", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function gt(mt, d) { return fmt(mt / 1000, d == null ? 1 : d) + "\u00a0Gt"; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pct(r) { var p = r * 100; return (p < 10 ? fmt(p, 1) : fmt(p, 0)) + "%"; }
  function signGt(mt) { return (mt >= 0 ? "+" : "-") + gt(Math.abs(mt), Math.abs(mt) >= 100000 ? 0 : 1); }

  /* ---------- colours ---------- */
  var DIV = [[0, [47, 111, 208]], [.25, [143, 183, 234]], [.5, [238, 242, 245]], [.75, [240, 165, 143]], [1, [217, 68, 47]]];
  var SEQ = [[0, [79, 109, 240]], [.38, [176, 79, 200]], [.7, [255, 123, 84]], [1, [255, 217, 102]]];
  function ramp(stops, t) {
    t = Math.max(0, Math.min(1, t));
    for (var i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i], k = (t - a[0]) / (b[0] - a[0]);
        return "rgb(" + [0, 1, 2].map(function (j) { return Math.round(a[1][j] + (b[1][j] - a[1][j]) * k); }).join(",") + ")";
      }
    }
    return "rgb(" + stops[stops.length - 1][1].join(",") + ")";
  }
  function ratioColour(r) { return ramp(DIV, (Math.max(-1, Math.min(1, Math.log10(Math.max(r, 1e-6)))) + 1) / 2); }
  var I_LO = Math.log10(0.05), I_HI = Math.log10(1.5);
  function intenColour(v) { return ramp(SEQ, (Math.log10(Math.max(v, 1e-4)) - I_LO) / (I_HI - I_LO)); }

  /* ---------- state helpers ---------- */
  function endYear() {
    var e = C.endY;
    if (S.view === "income") e = Math.min(e, M.meta.gdp_to);
    return e;
  }
  function recompute() {
    C = CB.compute(M, { start: S.start, basis: S.basis, remaining: S.remaining });
    rowById = {};
    C.rows.forEach(function (r) {
      rowById[r.e.id] = r;
      r.cross = null;
      for (var y = S.start; y <= C.endY; y++) {
        var c = r.cum[y - M.y0];
        if (c == null) break;
        if (c > r.slice) { r.cross = y; break; }
      }
    });
    if (S.year < S.start) S.year = S.start;
    if (S.year > endYear()) S.year = endYear();
    defaultList();
    fixedAxes = null;
  }
  function defaultList() {
    var keep = S.list.filter(function (id) { return rowById[id]; });
    if (!S.listCustom) {
      var cands = C.rows.filter(function (r) { return !r.e.group && r.cum[C.endY - M.y0] != null; });
      cands.sort(function (a, b) { return b.cum[C.endY - M.y0] - a.cum[C.endY - M.y0]; });
      keep = cands.slice(0, DEFAULT_N).map(function (r) { return r.e.id; });
      var eu = C.rows.filter(function (r) { return r.e.group && r.cum[C.endY - M.y0] != null; })[0];
      if (eu) keep.push(eu.e.id);
    }
    S.list = keep;
  }

  /* ---------- map ---------- */
  var pathEls = {};
  function buildMap() {
    var svg = $("map");
    svg.setAttribute("viewBox", "0 15 1000 430");
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    var ns = "http://www.w3.org/2000/svg", frag = document.createDocumentFragment();
    W.paths.forEach(function (p) {
      var id = ALIAS[p.id] || p.id, el = document.createElementNS(ns, "path");
      el.setAttribute("d", p.d); el.dataset.id = id;
      frag.appendChild(el); (pathEls[id] = pathEls[id] || []).push(el);
    });
    svg.appendChild(frag);
    var tip = $("mapTip");
    svg.addEventListener("mousemove", function (e) {
      var t = e.target; if (!t.dataset || !t.dataset.id) { tip.hidden = true; return; }
      tip.innerHTML = tipHtml(t.dataset.id); tip.hidden = false;
      var wr = $("mapWrap").getBoundingClientRect(), x = e.clientX - wr.left + 14, y = e.clientY - wr.top + 14;
      if (x + 250 > wr.width) x = e.clientX - wr.left - 260;
      tip.style.left = Math.max(4, x) + "px"; tip.style.top = Math.max(4, y) + "px";
    });
    svg.addEventListener("mouseleave", function () { tip.hidden = true; });
    svg.addEventListener("click", function (e) {
      var id = e.target.dataset && e.target.dataset.id;
      if (id && rowById[id]) { addToList(id); select(id); }
    });
  }
  function tipHtml(id) {
    var r = rowById[id];
    if (!r) return '<div class="tip-name">' + esc(id) + '</div><div class="tip-sub">No data</div>';
    var a = CB.at(C, r, S.year, M);
    if (!a) return '<div class="tip-name">' + esc(r.e.name) + '</div><div class="tip-sub">' + (S.basis === "con" ? "No consumption data" : "No data") + '</div>';
    return '<div class="tip-name">' + esc(r.e.name) + '</div><div class="tip-sub">Emitted ' + CB.fmtMt(a.actual) + ' of a ' + CB.fmtMt(a.slice) + ' slice (' + pct(a.ratio) + ')</div>';
  }
  function paintMap() {
    Object.keys(pathEls).forEach(function (id) {
      var r = rowById[id], a = r && !r.e.group ? CB.at(C, r, S.year, M) : null;
      var col = a ? ratioColour(a.ratio) : "";
      pathEls[id].forEach(function (el) { el.style.fill = col; el.classList.toggle("hl", id === S.sel); });
    });
  }

  /* ---------- list ---------- */
  function addToList(id) {
    if (S.list.indexOf(id) < 0) { S.list.push(id); S.listCustom = true; }
  }
  function renderRows() {
    var ids = S.list.slice(), end = C.endY - M.y0, yi = S.year - M.y0;
    var axisMax = 1.5;
    ids.forEach(function (id) { var r = rowById[id], c = r.cum[end]; if (c != null) axisMax = Math.max(axisMax, c / r.slice); });
    axisMax = Math.ceil(axisMax * 2) / 2;
    ids.sort(function (a, b) {
      var ra = rowById[a], rb = rowById[b];
      if (S.sort === "name") return ra.e.name.localeCompare(rb.e.name);
      var va = ra.cum[end], vb = rb.cum[end];
      if (va == null) return 1; if (vb == null) return -1;
      return S.sort === "ratio" ? vb / rb.slice - va / ra.slice : vb - va;
    });
    var html = ids.map(function (id) {
      var r = rowById[id], c = r.cum[yi], a = c != null ? { actual: c, ratio: c / r.slice, diff: c - r.slice } : null;
      var w = a ? Math.min(1, a.ratio / axisMax) * 100 : 0;
      return '<li class="row' + (id === S.sel ? " sel" : "") + (a ? "" : " none") + '" data-id="' + id + '" tabindex="0">' +
        '<span class="nm">' + esc(r.e.name) + (r.e.group ? "<small>group</small>" : "") + '</span>' +
        '<span class="bar"><i style="width:' + w + "%;background:" + (a ? ratioColour(a.ratio) : "transparent") + '"></i><b style="left:' + (100 / axisMax) + '%"></b></span>' +
        '<span class="pc">' + (a ? pct(a.ratio) : "n/a") + '</span>' +
        '<span class="df">' + (a ? CB.fmtMt(a.actual) + " of " + CB.fmtMt(r.slice) : (S.basis === "con" ? "No consumption data" : "No data")) + '</span>' +
        '<button class="x" data-x="' + id + '" aria-label="Remove ' + esc(r.e.name) + '">&times;</button></li>';
    }).join("");
    $("rows").innerHTML = html;
  }

  /* ---------- detail card ---------- */
  function renderDetail() {
    var el = $("detail"), r = S.sel && rowById[S.sel];
    if (!r) { el.innerHTML = '<p class="hint">Pick a country on the map or in the list to see its numbers.</p>'; return; }
    var a = CB.at(C, r, S.year, M), basis = S.basis === "con" ? "consumption based" : "territorial";
    var h = '<h3>' + esc(r.e.name) + '</h3><div class="meta">' + S.start + " to " + S.year + ", " + basis + '</div>';
    if (!a) { el.innerHTML = h + '<p class="fine">' + (S.basis === "con" ? "No consumption based data for this country." : "No data for this country.") + '</p>'; return; }
    var ps = r.py / C.rows.filter(function (q) { return !q.e.group; }).reduce(function (s, q) { return s + q.py; }, 0);
    h += '<dl><dt>Emitted so far</dt><dd>' + CB.fmtMt(a.actual) + '</dd>' +
      '<dt>Equal per person slice</dt><dd>' + CB.fmtMt(a.slice) + '</dd>' +
      '<dt>Difference</dt><dd>' + signGt(a.diff) + '</dd>' +
      '<dt>Used of its slice</dt><dd>' + pct(a.ratio) + '</dd>' +
      '<dt>Share of person years</dt><dd>' + fmt(ps * 100, ps < .1 ? 1 : 1) + '%</dd></dl>';
    h += r.cross ? '<p class="line">' + (r.cross <= S.year ? "Used up its whole slice in " : "Uses up its whole slice in ") + r.cross + '.</p>' :
      '<p class="line">Has not used up its whole slice by ' + C.endY + '.</p>';
    h += '<canvas id="spark" aria-label="Cumulative emissions against the slice over time"></canvas>' +
      '<p class="fine">Line is cumulative emissions. The dashed line is the slice.</p>';
    el.innerHTML = h;
    drawSpark(r);
  }
  function drawSpark(r) {
    var cv = $("spark"); if (!cv) return;
    var dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    var g = cv.getContext("2d"); g.scale(dpr, dpr);
    var n = C.endY - S.start + 1, max = Math.max(r.slice, r.cum[C.endY - M.y0] || 0) * 1.08;
    var X = function (y) { return 4 + (y - S.start) / Math.max(1, n - 1) * (w - 8); }, Y = function (v) { return h - 4 - v / max * (h - 10); };
    g.strokeStyle = "rgba(255,255,255,.5)"; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(4, Y(r.slice)); g.lineTo(w - 4, Y(r.slice)); g.stroke(); g.setLineDash([]);
    g.strokeStyle = "rgba(143,208,230,.35)"; g.lineWidth = 1.5; g.beginPath();
    var started = false;
    for (var y = S.start; y <= C.endY; y++) { var c = r.cum[y - M.y0]; if (c == null) continue; if (!started) { g.moveTo(X(y), Y(c)); started = true; } else g.lineTo(X(y), Y(c)); }
    g.stroke();
    g.strokeStyle = "#f2b45a"; g.lineWidth = 2; g.beginPath(); started = false;
    for (y = S.start; y <= S.year; y++) { c = r.cum[y - M.y0]; if (c == null) continue; if (!started) { g.moveTo(X(y), Y(c)); started = true; } else g.lineTo(X(y), Y(c)); }
    g.stroke();
    var cc = r.cum[S.year - M.y0]; if (cc != null) { g.fillStyle = "#f2b45a"; g.beginPath(); g.arc(X(S.year), Y(cc), 3.5, 0, 7); g.fill(); }
  }

  /* ---------- scatter ---------- */
  var fixedAxes = null, hits = [];
  function axes() {
    if (fixedAxes) return fixedAxes;
    var xl = 1e9, xh = 0, yl = 1e9, yh = 0;
    C.rows.forEach(function (r) {
      for (var y = S.start; y <= Math.min(C.endY, M.meta.gdp_to); y++) {
        var p = CB.point(C, r, y, M); if (!p || p.cumPc <= 0) continue;
        xl = Math.min(xl, p.gdpPc); xh = Math.max(xh, p.gdpPc); yl = Math.min(yl, p.cumPc); yh = Math.max(yh, p.cumPc);
      }
    });
    fixedAxes = { x0: Math.log10(Math.max(xl, 200)) - .05, x1: Math.log10(xh) + .05, y0: Math.log10(Math.max(yl, 1e-3)) - .1, y1: Math.log10(yh) + .1 };
    return fixedAxes;
  }
  function drawScatter() {
    var cv = $("sc"), wrap = $("scWrap"), dpr = window.devicePixelRatio || 1;
    var w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
    cv.width = w * dpr; cv.height = h * dpr;
    var g = cv.getContext("2d"); g.scale(dpr, dpr); g.clearRect(0, 0, w, h);
    var A = axes(), L = w < 520 ? 44 : 58, B = 46, T = 10, R = 14;
    var X = function (v) { return L + (Math.log10(v) - A.x0) / (A.x1 - A.x0) * (w - L - R); };
    var Y = function (v) { return h - B - (Math.log10(v) - A.y0) / (A.y1 - A.y0) * (h - B - T); };
    g.font = "11.5px system-ui,sans-serif"; g.fillStyle = "#8fa7b6"; g.strokeStyle = "rgba(140,200,230,.12)"; g.lineWidth = 1;
    [300, 1000, 3000, 10000, 30000, 100000].forEach(function (v) {
      if (Math.log10(v) < A.x0 || Math.log10(v) > A.x1) return;
      var x = X(v); g.beginPath(); g.moveTo(x, T); g.lineTo(x, h - B); g.stroke();
      g.textAlign = "center"; g.fillText("$" + (v >= 1000 ? v / 1000 + "k" : v), x, h - B + 15);
    });
    [0.01, 0.1, 1, 10, 100, 1000].forEach(function (v) {
      if (Math.log10(v) < A.y0 || Math.log10(v) > A.y1) return;
      var y = Y(v); g.beginPath(); g.moveTo(L, y); g.lineTo(w - R, y); g.stroke();
      g.textAlign = "right"; g.fillText(fmt(v, v < 1 ? 2 : 0), L - 6, y + 4);
    });
    g.textAlign = "center"; g.fillStyle = "#a9bfcc";
    g.fillText("GDP per person, international dollars, 2011 prices (log scale)", L + (w - L - R) / 2, h - 8);
    g.save(); g.translate(13, T + (h - B - T) / 2); g.rotate(-Math.PI / 2);
    g.fillText("Tonnes of CO\u2082 per person since " + S.start + " (log scale)", 0, 0); g.restore();
    var pts = [];
    C.rows.forEach(function (r) {
      var p = CB.point(C, r, S.year, M); if (!p || p.cumPc <= 0) return;
      pts.push({ r: r, p: p, x: X(p.gdpPc), y: Y(p.cumPc), rad: Math.max(2.5, Math.min(24, Math.sqrt(p.pop / 1e6) * .62)) });
    });
    pts.sort(function (a, b) { return b.rad - a.rad; });
    if (S.sel && rowById[S.sel]) {            // path through time for the picked country
      var r = rowById[S.sel], first = true;
      g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.4; g.beginPath();
      for (var y = S.start; y <= S.year; y++) {
        var q = CB.point(C, r, y, M); if (!q || q.cumPc <= 0) continue;
        if (first) { g.moveTo(X(q.gdpPc), Y(q.cumPc)); first = false; } else g.lineTo(X(q.gdpPc), Y(q.cumPc));
      }
      g.stroke();
    }
    pts.forEach(function (o) {
      g.beginPath(); g.arc(o.x, o.y, o.rad, 0, 7);
      g.fillStyle = intenColour(o.p.inten); g.globalAlpha = .82; g.fill(); g.globalAlpha = 1;
      g.lineWidth = o.r.e.id === S.sel ? 2.2 : .6; g.strokeStyle = o.r.e.id === S.sel ? "#fff" : "rgba(2,10,20,.7)"; g.stroke();
    });
    hits = pts.slice().reverse();
    $("scCaption").textContent = "Each dot is a country in " + S.year + ". Right means richer, up means more CO\u2082 per person since " + S.start +
      ", and colour is that year's CO\u2082 per dollar of GDP. " + pts.length + " countries have income data this year. Income data ends in 2022.";
  }
  function scatterEvents() {
    var cv = $("sc"), tip = $("scTip");
    function find(e) {
      var rc = cv.getBoundingClientRect(), x = e.clientX - rc.left, y = e.clientY - rc.top;
      for (var i = 0; i < hits.length; i++) { var o = hits[i], dx = o.x - x, dy = o.y - y; if (dx * dx + dy * dy <= (o.rad + 3) * (o.rad + 3)) return { o: o, x: x, y: y }; }
      return null;
    }
    cv.addEventListener("mousemove", function (e) {
      var f = find(e); if (!f) { tip.hidden = true; return; }
      var p = f.o.p;
      tip.innerHTML = '<div class="tip-name">' + esc(f.o.r.e.name) + '</div><div class="tip-sub">GDP per person $' + fmt(p.gdpPc) + '<br>Since ' + S.start + ': ' + fmt(p.cumPc, p.cumPc < 10 ? 1 : 0) + ' t per person (' + CB.fmtMt(p.cum) + ')<br>' + fmt(p.inten, 2) + ' kg CO\u2082 per $ of GDP</div>';
      tip.hidden = false;
      var w = cv.clientWidth, x = f.x + 14; if (x + 260 > w) x = f.x - 270;
      tip.style.left = Math.max(4, x) + "px"; tip.style.top = Math.max(4, f.y + 12) + "px";
    });
    cv.addEventListener("mouseleave", function () { tip.hidden = true; });
    cv.addEventListener("click", function (e) { var f = find(e); if (f) { select(f.o.r.e.id); } });
  }

  /* ---------- headline and stats ---------- */
  function renderIndex() {
    var yi = S.year - M.y0, used = C.wCum[yi], share = used / C.B;
    $("headline").innerHTML = "By " + S.year + ", the world has used <span class=\"num\">" + fmt(share * 100, 1) + "%</span> of its 1.5&deg;C carbon budget.";
    $("meterFill").style.width = Math.min(100, share * 100) + "%";
    $("sYear").textContent = S.year; $("yearBig").textContent = S.year;
    $("sUsed").textContent = gt(used, 0) + " of " + gt(C.B, 0);
    var n = 0, over = 0, cross = [];
    C.rows.forEach(function (r) {
      if (r.e.group) return;
      var c = r.cum[yi]; if (c == null) return;
      n++; if (c > r.slice) over++;
      if (r.cross === S.year) cross.push(r.e.name);
    });
    $("sOver").textContent = over + " of " + n;
    $("sCross").textContent = cross.length ? cross.slice(0, 4).join(", ") + (cross.length > 4 ? " and " + (cross.length - 4) + " more" : "") : "None";
  }

  /* ---------- modes ---------- */
  function setNote(msg) { $("modeNote").textContent = msg || ""; }
  function syncButtons() {
    document.querySelectorAll("[data-view]").forEach(function (b) { b.classList.toggle("on", b.dataset.view === S.view); });
    document.querySelectorAll("[data-start]").forEach(function (b) {
      b.classList.toggle("on", +b.dataset.start === S.start);
      if (b.dataset.start === "1850") { b.disabled = S.basis === "con"; b.title = S.basis === "con" ? "Consumption based data starts in 1990" : ""; }
    });
    document.querySelectorAll("[data-basis]").forEach(function (b) { b.classList.toggle("on", b.dataset.basis === S.basis); });
    $("viewShare").hidden = S.view !== "share"; $("viewIncome").hidden = S.view !== "income";
    var sl = $("slider"); sl.min = S.start; sl.max = endYear(); sl.value = S.year;
    $("tMin").textContent = S.start; $("tMax").textContent = endYear();
    $("remaining").value = String(S.remaining);
  }
  function render() {
    syncButtons(); renderIndex();
    if (S.view === "share") { paintMap(); renderRows(); renderDetail(); }
    else drawScatter();
  }
  function select(id) {
    S.sel = S.sel === id ? null : id;
    if (S.view === "share") { paintMap(); renderRows(); renderDetail(); } else drawScatter();
  }
  function setYear(y) {
    y = Math.max(S.start, Math.min(endYear(), y)); S.year = y; $("slider").value = y;
    renderIndex();
    if (S.view === "share") { paintMap(); renderRows(); if (S.sel) renderDetail(); } else drawScatter();
  }
  function stop() { S.playing = false; clearInterval(timer); $("play").innerHTML = "&#9654;"; $("play").setAttribute("aria-label", "Play"); }
  function play() {
    if (S.playing) { stop(); return; }
    if (S.year >= endYear()) setYear(S.start);
    S.playing = true; $("play").innerHTML = "&#10074;&#10074;"; $("play").setAttribute("aria-label", "Pause");
    var base = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 400 : 130;
    clearInterval(timer);
    timer = setInterval(function () {
      if (S.year >= endYear()) { stop(); return; }
      setYear(S.year + 1);
    }, base / S.speed);
  }
  function setStart(v) { S.start = v; recompute(); setNote(""); render(); }
  function setBasis(b) {
    var msg = "";
    S.basis = b;
    if (b === "con" && S.start !== 1990) { S.start = 1990; msg = "Consumption based data starts in 1990, so the count now starts there."; }
    if (b === "con") msg = msg || "Consumption based data runs from 1990 to 2024 and covers about 120 countries. The rest are grey.";
    recompute(); setNote(msg); render();
  }

  /* ---------- wiring ---------- */
  function wire() {
    document.addEventListener("click", function (e) {
      var t = e.target.closest("button,li.row"); if (!t) return;
      if (t.dataset.view) { S.view = t.dataset.view; stop(); if (S.year > endYear()) S.year = endYear(); fixedAxes = null; render(); if (S.view === "income") setTimeout(drawScatter, 0); return; }
      if (t.dataset.start) { setStart(+t.dataset.start); return; }
      if (t.dataset.basis) { setBasis(t.dataset.basis); return; }
      if (t.dataset.speed) { S.speed = +t.dataset.speed; document.querySelectorAll("[data-speed]").forEach(function (b) { b.classList.toggle("on", b === t); }); if (S.playing) { stop(); play(); } return; }
      if (t.dataset.x) { S.list = S.list.filter(function (i) { return i !== t.dataset.x; }); S.listCustom = true; renderRows(); e.stopPropagation(); return; }
      if (t.classList.contains("row")) { select(t.dataset.id); }
    });
    document.addEventListener("keydown", function (e) {
      if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("row")) { e.preventDefault(); select(e.target.dataset.id); }
    });
    $("play").addEventListener("click", play);
    $("slider").addEventListener("input", function (e) { stop(); setYear(+e.target.value); });
    $("remaining").addEventListener("change", function (e) { S.remaining = +e.target.value; recompute(); render(); });
    $("sort").addEventListener("change", function (e) { S.sort = e.target.value; renderRows(); });
    $("reset").addEventListener("click", function () { S.listCustom = false; defaultList(); renderRows(); });
    $("add").addEventListener("change", function (e) {
      var v = e.target.value.trim().toLowerCase(), hit = C.rows.filter(function (r) { return r.e.name.toLowerCase() === v; })[0];
      if (hit) { addToList(hit.e.id); select(hit.e.id); if (S.sel !== hit.e.id) select(hit.e.id); }
      e.target.value = "";
      renderRows();
    });
    window.addEventListener("resize", function () { if (S.view === "income") drawScatter(); else if (S.sel) renderDetail(); });
    scatterEvents();
  }

  /* ---------- start ---------- */
  function boot(data, world) {
    M = CB.model(data); W = world;
    $("countryList").innerHTML = M.ents.map(function (e) { return '<option value="' + esc(e.name) + '">'; }).join("");
    $("built").textContent = "Data built " + M.meta.built + ". " + M.meta.source + ".";
    recompute(); buildMap(); wire(); render();
    var b = CB.compute(M, { start: 1850, basis: "ter" }), b2 = CB.compute(M, { start: 1990, basis: "ter" });
    $("unassigned").textContent = fmt(b.unassignedShare * 100, 1) + "%";
    $("potA").textContent = fmt(b.B / 1000, 0); $("potB").textContent = fmt(b2.B / 1000, 0);
    var qs = new URLSearchParams(location.search);       // optional deep links: ?view=income&start=1990&basis=con&year=2000&pick=USA
    if (qs.get("view") === "income") S.view = "income";
    if (qs.get("start") === "1990") S.start = 1990;
    if (qs.get("basis") === "con") { S.basis = "con"; S.start = 1990; }
    recompute();
    S.year = +qs.get("year") || endYear();
    if (qs.get("pick") && rowById[qs.get("pick")]) S.sel = qs.get("pick");
    S.year = Math.max(S.start, Math.min(endYear(), S.year));
    render();
  }
  Promise.all([fetch("data/carbon.json").then(function (r) { return r.json(); }), fetch("data/world.json").then(function (r) { return r.json(); })])
    .then(function (a) { boot(a[0], a[1]); })
    .catch(function () { $("headline").textContent = "Could not load the data. Please reload."; });
})();
