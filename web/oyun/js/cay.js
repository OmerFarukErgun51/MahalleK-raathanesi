// Çay ocağı yakın plan: demlikten dem, semaverden su. 480x270 piksel sahne, x2 büyütülür.
var MK = window.MK || (window.MK = {});
(function () {
  "use strict";
  const R = MK.R, sh = MK.shade, INK = "#2a1a12";
  const C = MK.CAY_CFG = { FILL: 0.86, DEM_RATE: 0.2, SU_RATE: 0.3, tolGood: [0.04, 0.05], tolOk: [0.08, 0.10] };
  const GX = 224, GB = 200, GH = 80;
  const PROFILE = [[0, 12], [0.1, 14], [0.3, 16], [0.55, 10], [0.78, 14], [1, 18]];
  function hw(t) {
    t = Math.max(0, Math.min(1, t));
    for (let i = 1; i < PROFILE.length; i++) if (t <= PROFILE[i][0]) {
      const [a, wa] = PROFILE[i - 1], [b, wb] = PROFILE[i], u = (t - a) / (b - a), s = u * u * (3 - 2 * u);
      return Math.round(wa + (wb - wa) * s);
    }
    return 18;
  }
  const SCX = 336;
  const REST = { x: SCX, y: 45 }, ANG = -40, SPOUT = { x: -22, y: -10 }, TIP = { x: 216, y: 80 };
  const NOZ = { x: 231, y: 110 };
  const rot = (p, d) => { const a = d * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return { x: p.x * c - p.y * s, y: p.x * s + p.y * c }; };
  const o = rot(SPOUT, ANG), POUR = { x: TIP.x - o.x, y: TIP.y - o.y };

  function demlikSprite() {
    return MK.paint("demlik2", 48, 36, (c, r) => {
      const cx = 24, cy = 20;
      for (let dy = -11; dy <= 11; dy++) {
        const w = Math.round(15 * Math.sqrt(1 - (dy / 11.6) ** 2));
        r(cx - w, cy + dy, 2 * w, 1, "#fbf8f2");
        r(cx + Math.round(w * 0.45), cy + dy, w - Math.round(w * 0.45), 1, "#e9e2d5");
        r(cx + w - 2, cy + dy, 2, 1, "#d8d0c2");
      }
      r(cx - 11, cy - 7, 3, 6, "#ffffff"); r(cx - 8, cy - 9, 3, 2, "#ffffff");
      for (let dy = -2; dy <= 1; dy++) { const w = Math.round(15 * Math.sqrt(1 - (dy / 11.6) ** 2)); r(cx - w, cy + dy, 2 * w, 1, dy === -2 ? "#d9483a" : "#c23b2c"); }
      for (let x = -12; x <= 12; x += 4) { r(cx + x, cy - 4, 1, 1, "#d4a73b"); r(cx + x + 2, cy + 3, 1, 1, "#d4a73b"); }
      r(cx - 8, cy + 11, 16, 2, "#d8d0c2"); r(cx - 7, cy + 13, 14, 1, "#c9c0b0");
      r(cx - 7, cy - 12, 14, 2, "#fbf8f2"); r(cx - 5, cy - 14, 10, 2, "#fbf8f2"); r(cx - 3, cy - 15, 6, 1, "#e9e2d5"); r(cx + 3, cy - 13, 3, 2, "#e4ddd0");
      r(cx - 1, cy - 18, 3, 3, "#c23b2c"); r(cx - 1, cy - 18, 1, 1, "#e06050");
      const sp = [[9, 22], [7, 20], [6, 18], [5, 16], [4, 14], [3, 12], [2, 10]];
      sp.forEach(([x, y], i) => { r(x, y - 1, 4, 3, "#fbf8f2"); r(x, y + 1, 4, 1, "#e4ddd0"); if (i > 3) r(x, y - 1, 1, 1, "#ffffff"); });
      r(36, 12, 7, 3, "#f1ebe0"); r(40, 12, 3, 17, "#f1ebe0"); r(36, 26, 7, 3, "#f1ebe0"); r(42, 14, 1, 13, "#d8d0c2");
    });
  }

  let S = null, done = null, ui = null;
  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  MK.Cay = {
    open(order, cb) {
      const type = MK.TEA_TYPES.find(t => t.name === order.variant) || MK.TEA_TYPES[1];
      S = { phase: "pour", dem: 0, su: 0, pose: 0, flowDem: 0, flowSu: 0, holdDem: false, holdSu: false, spilled: false, spillT: 0, type, table: order.table };
      done = cb; buildUI(); MK.mini.open(this);
    },
    state: () => S,
    update(dt) {
      if (!S) return;
      if (S.phase !== "pour") { S.pose = Math.max(0, S.pose - dt * 4); S.flowDem = S.flowSu = 0; return; }
      const ap = (v, t, s) => v < t ? Math.min(t, v + s) : Math.max(t, v - s);
      S.pose = ap(S.pose, S.holdDem ? 1 : 0, dt * 4.5);
      S.flowDem = ap(S.flowDem, S.holdDem && S.pose > 0.97 ? 1 : 0, dt * 8);
      S.flowSu = ap(S.flowSu, S.holdSu ? 1 : 0, dt * 10);
      S.dem += S.flowDem * C.DEM_RATE * dt; S.su += S.flowSu * C.SU_RATE * dt;
      if (!S.spilled && S.dem + S.su > 1) { S.spilled = true; S.holdDem = S.holdSu = false; }
      if (S.spilled) { S.spillT += dt; if (S.spillT > 0.8) finish(); }
      ui.serve.disabled = S.dem + S.su < 0.05;
      ui.dem.classList.toggle("on", S.holdDem); ui.su.classList.toggle("on", S.holdSu);
    },
    key(code, down) {
      if (!S) return;
      if (code === "KeyD") S.holdDem = down && S.phase === "pour";
      if (code === "KeyS") S.holdSu = down && S.phase === "pour";
      if (down && (code === "Enter" || code === "Space")) S.phase === "pour" ? finish() : take();
      if (down && code === "Escape" && S.phase === "pour") cancel();
    },
    draw(c, now) {
      const sc = MK.mini.small, x = sc.getContext("2d");
      drawScene(x, now / 1000);
      c.imageSmoothingEnabled = false; c.drawImage(sc, 0, 0, MK.W, MK.H);
    },
    score,
  };

  function score() {
    const total = S.dem + S.su, ratio = total > 0 ? S.dem / total : 0, d = ratio - S.type.r, f = total - C.FILL;
    let stars;
    if (S.spilled || total < 0.5) stars = 0;
    else if (Math.abs(d) <= C.tolGood[0] && Math.abs(f) <= C.tolGood[1]) stars = 3;
    else if (Math.abs(d) <= C.tolOk[0] && Math.abs(f) <= C.tolOk[1]) stars = 2;
    else stars = 1;
    const color = Math.abs(d) <= 0.04 ? "Renk tam istediği gibi" : d > 0 ? (d > 0.1 ? "Çok demli olmuş" : "Biraz koyu olmuş") : (d < -0.1 ? "Çok açık olmuş" : "Biraz açık olmuş");
    const fill = S.spilled ? "Bardak taştı" : Math.abs(f) <= 0.05 ? "Doluluk tam çizgide" : f < 0 ? "Bardak eksik kalmış" : "Ağzına kadar dolmuş";
    const title = stars === 3 ? "Tam kıvamında!" : stars === 2 ? "Fena değil" : stars === 1 ? "İdare eder" : S.spilled ? "Çay taştı!" : "Bu çay olmamış";
    return { stars, color, fill, title, ratio };
  }
  function finish() {
    if (S.phase !== "pour" || (S.dem + S.su <= 0.05 && !S.spilled)) return;
    S.phase = "result"; S.holdDem = S.holdSu = false; S.result = score();
    MK.mini.result(S.result.title, S.result.stars, [S.result.color, S.result.fill],
      [["İstenen", MK.teaColor(S.type.r)], ["Senin", MK.teaColor(S.result.ratio)]], S.result.stars ? "Tepsiye al" : "Yine de götür", take);
  }
  function take() { const st = S.result.stars, cb = done; close(); cb(st); }
  function cancel() { const cb = done; close(); cb(null); }
  function close() { S = null; done = null; MK.mini.close(); }

  function buildUI() {
    const box = MK.mini.box; box.innerHTML = "";
    const ticket = el("div", "ticket");
    ticket.append(el("div", "t-head", "SİPARİŞ"), el("div", "t-table", typeof S.table === "number" ? "Masa " + S.table : "DENEME · sayılmaz"), el("div", "t-name", S.type.name));
    const sw = el("div", "t-legend");
    MK.TEA_TYPES.forEach(t => {
      const d = el("div", "t-dot" + (t === S.type ? " on" : ""));
      d.append(el("i", null), el("span", null, t.name)); d.firstChild.style.background = MK.teaColor(t.r);
      sw.append(d);
    });
    ticket.append(sw, el("div", "t-note", "Rengi tuttur,<br>altın çizgiye kadar doldur"));
    const side = el("div", "side");
    const dem = el("button", "btn hold dem", "DEM<small>basılı tut · D</small>");
    const su = el("button", "btn hold su", "SU<small>basılı tut · S</small>");
    const serve = el("button", "btn go", "SERVİS ET");
    const back = el("button", "btn back", "Vazgeç");
    side.append(dem, su, serve, back);
    box.append(ticket, side);
    const hold = (b, k) => {
      b.addEventListener("pointerdown", e => { if (S && S.phase === "pour") { S[k] = true; b.setPointerCapture(e.pointerId); } e.preventDefault(); });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(n => b.addEventListener(n, () => { if (S) S[k] = false; }));
    };
    hold(dem, "holdDem"); hold(su, "holdSu");
    serve.onclick = finish; back.onclick = cancel;
    ui = { dem, su, serve };
  }

  // --- Sahne ---
  let bgCache = null;
  function background() {
    if (bgCache) return bgCache;
    bgCache = MK.makeCanvas(480, 270);
    const c = bgCache.getContext("2d");
    R(c, 0, 0, 480, 270, "#efe3c8");
    for (let i = 0; i < 260; i++) R(c, Math.floor(MK.hash(i, 3) * 480), 10 + Math.floor(MK.hash(i, 9) * 150), 2 + (i % 2), 1, i % 3 ? "#e6d8ba" : "#f5ead3");
    R(c, 0, 0, 480, 8, "#3a2618"); R(c, 0, 8, 480, 3, "#5e3b22");
    for (let x = 0; x < 480; x += 16) {
      const y = 164;
      R(c, x, y, 16, 16, "#2a58a0"); R(c, x + 1, y + 1, 14, 14, "#3567b2");
      R(c, x + 7, y + 2, 2, 12, "#eef2f8"); R(c, x + 2, y + 7, 12, 2, "#eef2f8");
      R(c, x + 5, y + 5, 6, 6, "#eef2f8"); R(c, x + 6, y + 6, 4, 4, "#3aa0a8"); R(c, x + 7, y + 7, 2, 2, "#c23b2c");
    }
    R(c, 0, 162, 480, 2, "#c9a24a"); R(c, 0, 180, 480, 2, "#1f3f75"); R(c, 0, 182, 480, 10, "#5e3b22"); R(c, 0, 182, 480, 2, "#7a5232");
    R(c, 36, 60, 150, 8, INK); R(c, 37, 61, 148, 6, "#8f5530"); R(c, 37, 61, 148, 1, "#b0744a");
    for (const bx of [48, 172]) { R(c, bx, 68, 6, 10, INK); R(c, bx + 1, 68, 4, 9, "#74411f"); }
    for (let i = 0; i < 7; i++) {
      const x = 46 + i * 16;
      for (let y = 0; y < 18; y++) { const w = [5, 5, 6, 6, 5, 4, 4, 5, 6, 7, 7, 7, 7, 6, 6, 6, 6, 7][y]; R(c, x + 6 - w, 42 + y, 2 * w, 1, "#6f8a8f"); R(c, x + 7 - w, 42 + y, 2 * w - 2, 1, y < 2 ? "#dfe9ea" : "#eef5f6"); }
      R(c, x + 2, 46, 1, 10, "#ffffff"); R(c, x, 59, 12, 1, "#d4a73b");
    }
    R(c, 160, 40, 20, 20, INK); R(c, 161, 41, 18, 18, "#fbf8f2"); R(c, 161, 47, 18, 4, "#c23b2c"); R(c, 166, 36, 8, 5, INK); R(c, 167, 37, 6, 3, "#fbf8f2");
    R(c, 0, 192, 480, 18, "#ddd6c8"); R(c, 0, 192, 480, 2, "#f4efe6");
    for (let i = 0; i < 30; i++) R(c, Math.floor(MK.hash(i, 77) * 470), 195 + Math.floor(MK.hash(77, i) * 12), 6, 1, "#cfc7b8");
    R(c, 0, 208, 480, 2, "#b9b2a5"); R(c, 0, 210, 480, 60, "#8f5530"); R(c, 0, 210, 480, 2, "#5e3a22");
    for (const x of [10, 170, 330]) { R(c, x, 220, 140, 42, INK); R(c, x + 1, 221, 138, 40, "#9e623a"); R(c, x + 1, 221, 138, 2, "#b0744a"); R(c, x + 6, 226, 128, 30, "#8f5530"); R(c, x + 64, 238, 12, 4, "#c9a24a"); }
    return bgCache;
  }

  function drawScene(c, t) {
    c.drawImage(background(), 0, 0);
    R(c, 224, 0, 2, 16, "#2b2018");
    const g = c.createRadialGradient(224, 26, 4, 224, 80, 150); g.addColorStop(0, "rgba(255,226,150,.30)"); g.addColorStop(1, "rgba(255,226,150,0)");
    c.fillStyle = g; c.fillRect(70, 16, 310, 220);
    R(c, 210, 15, 30, 13, INK); R(c, 212, 16, 26, 10, "#2f6b45"); R(c, 212, 16, 8, 10, "#3f8a5a"); R(c, 208, 26, 34, 3, INK); R(c, 214, 28, 22, 2, "#fff0b8");
    drawSemaver(c);
    drawSaucer(c);
    drawGlass(c);
    drawDemlik(c, t);
  }

  function drawSaucer(c) {
    const cy = 206;
    c.fillStyle = "rgba(20,10,5,.25)"; c.fillRect(GX - 36, cy + 5, 72, 4);
    for (let dy = -6; dy <= 6; dy++) { const w = Math.round(40 * Math.sqrt(1 - (dy / 6.6) ** 2)); R(c, GX - w - 1, cy + dy, 2 * w + 2, 1, INK); }
    for (let dy = -5; dy <= 5; dy++) {
      const w = Math.round(39 * Math.sqrt(1 - (dy / 5.8) ** 2));
      for (let x = -w; x < w; x++) {
        const rr = (x / 39) ** 2 + (dy / 5.8) ** 2;
        let col = rr > 0.55 ? "#fbf7ee" : "#efe8da";
        if (rr > 0.6 && rr < 0.95) { const ang = Math.atan2(dy * 6.7, x), seg = Math.floor((ang + Math.PI) / (Math.PI / 6)); if (seg % 2 === 0) col = "#d63a2e"; }
        if (dy === 5) col = sh(col, -0.15);
        R(c, GX + x, cy + dy, 1, 1, col);
      }
    }
    for (const [x, y] of [[GX + 22, 199], [GX + 28, 202]]) { R(c, x - 1, y - 1, 8, 8, INK); R(c, x, y, 6, 6, "#fffdf8"); R(c, x, y, 6, 1, "#ffffff"); R(c, x + 5, y + 1, 1, 5, "#e4dccb"); }
    R(c, GX - 40, 203, 26, 2, INK); R(c, GX - 39, 203, 24, 1, "#d6dde0"); R(c, GX - 46, 201, 8, 5, INK); R(c, GX - 45, 202, 6, 3, "#c9d2d6");
  }

  function drawGlass(c) {
    const total = S.dem + S.su, ratio = total > 0 ? S.dem / total : 0;
    const level = Math.min(total, 1.02), surf = GB - Math.round(level * GH);
    const col = MK.teaColor(ratio), dark = MK.teaColor(ratio, 0.28), light = MK.teaColor(Math.max(0, ratio * 0.7)), deep = MK.teaColor(ratio, 0.45);
    const top = GB - GH;
    for (let y = top; y <= GB; y++) {
      const h = hw((GB - y) / GH);
      R(c, GX - h - 3, y, 1, 1, "#5f7a80"); R(c, GX + h + 3, y, 1, 1, "#5f7a80");
      R(c, GX - h - 2, y, 2, 1, "#e9f3f4"); R(c, GX + h + 1, y, 2, 1, "#c9dadd");
      if (total > 0.005 && y >= surf) {
        R(c, GX - h, y, 2 * h + 1, 1, y > GB - 10 ? dark : col);
        R(c, GX + h - 3, y, 4, 1, dark); R(c, GX + h, y, 1, 1, deep);
        R(c, GX - h + 2, y, 2, 1, light);
        if (y <= surf + 1) R(c, GX - h, y, 2 * h + 1, 1, light);
      } else {
        c.fillStyle = "rgba(255,255,255,.28)"; c.fillRect(GX - h, y, 2 * h + 1, 1);
        c.fillStyle = "rgba(170,200,205,.18)"; c.fillRect(GX + h - 3, y, 3, 1);
      }
    }
    const tw = hw(1);
    R(c, GX - tw - 3, top - 2, 2 * tw + 7, 2, "#5f7a80"); R(c, GX - tw - 2, top - 1, 2 * tw + 5, 2, "#d4a73b"); R(c, GX - tw - 2, top - 1, 2 * tw + 5, 1, "#f0d070");
    for (let y = GB + 1; y <= GB + 5; y++) { R(c, GX - 13, y, 27, 1, y === GB + 5 ? "#b9ccd0" : "#d6e4e6"); R(c, GX - 14, y, 1, 1, "#5f7a80"); R(c, GX + 14, y, 1, 1, "#5f7a80"); }
    for (let y = top + 6; y < top + 26; y++) { c.fillStyle = "rgba(255,255,255,.7)"; c.fillRect(GX - hw((GB - y) / GH) + 1, y, 2, 1); }
    for (let y = GB - 34; y < GB - 14; y++) { c.fillStyle = "rgba(255,255,255,.45)"; c.fillRect(GX - hw((GB - y) / GH) + 1, y, 1, 1); }
    const fy = GB - Math.round(C.FILL * GH), fh = hw(C.FILL);
    for (let x = -fh; x <= fh; x += 3) R(c, GX + x, fy, 2, 1, "#d4a73b");
    R(c, GX + fh + 7, fy - 3, 2, 7, INK); R(c, GX + fh + 6, fy - 2, 1, 5, "#c9a24a"); R(c, GX + fh + 5, fy - 1, 1, 3, "#c9a24a"); R(c, GX + fh + 4, fy, 1, 1, "#c9a24a");
    if (S.spilled) {
      for (let y = top; y < GB + 6; y++) R(c, GX + hw((GB - y) / GH) + 3 + (y % 7 === 0 ? 1 : 0), y, 2, 1, col);
      R(c, GX + 10, 207, 26, 3, col); R(c, GX + 14, 206, 16, 1, light);
    }
  }

  function drawSemaver(c) {
    const cx = SCX, pal = ["#4e2410", "#7a3818", "#a8552a", "#d28648", "#f0b47a", "#fbd3a6", "#e39a5c", "#b8622f", "#7a3818", "#4e2410"];
    const body = (y0, y1, wf) => {
      for (let y = y0; y < y1; y++) {
        const w = wf(y);
        R(c, cx - w - 1, y, 2 * w + 2, 1, INK);
        for (let x = -w; x < w; x++) R(c, cx + x, y, 1, 1, pal[Math.min(9, Math.floor((x + w) / (2 * w) * 10))]);
      }
    };
    c.fillStyle = "rgba(20,10,5,.3)"; c.fillRect(cx - 34, 205, 68, 5);
    R(c, cx - 31, 186, 62, 20, INK); R(c, cx - 30, 187, 60, 18, "#4e2410"); R(c, cx - 30, 187, 60, 2, "#7a3818");
    for (let i = 0; i < 5; i++) R(c, cx - 22 + i * 10, 193, 4, 8, "#2a1208");
    body(64, 82, y => 16 + Math.round((y - 64) * 0.55));
    body(82, 186, y => 26 + Math.round(3 * Math.sin(Math.PI * (y - 82) / 104)));
    for (const by of [112, 150]) { R(c, cx - 28, by, 56, 3, "#6e3318"); R(c, cx - 28, by, 56, 1, "#b8622f"); for (let x = -24; x < 24; x += 6) R(c, cx + x, by + 4, 3, 2, "#8f4420"); }
    R(c, cx - 18, 56, 36, 8, INK); R(c, cx - 17, 57, 34, 6, "#7a3818"); R(c, cx - 17, 57, 34, 2, "#b8622f");
    for (const s of [-1, 1]) {
      const hx = cx + s * 30;
      R(c, hx - 4, 92, 8, 3, INK); R(c, hx + s * 4 - 2, 92, 4, 22, INK); R(c, hx - 4, 111, 8, 3, INK);
      R(c, hx - 3, 93, 6, 1, "#2a1208"); R(c, hx + s * 4 - 1, 93, 2, 20, "#3b1a0b"); R(c, hx - 3, 112, 6, 1, "#2a1208");
    }
    R(c, cx - 14, 96, 4, 80, "#fbd3a6"); R(c, cx - 15, 100, 1, 60, "#fff0dc");
    R(c, 232, 98, 76, 8, INK);
    for (let i = 0; i < 6; i++) R(c, 233, 99 + i, 74, 1, ["#f4f8f9", "#dfe6e8", "#b9c2c6", "#a3adb2", "#8d969b", "#6f787d"][i]);
    R(c, 224, 98, 14, 14, INK); R(c, 225, 99, 12, 12, "#b9c2c6"); R(c, 225, 99, 12, 2, "#eef3f4"); R(c, 227, 111, 8, 2, INK); R(c, 228, 111, 6, 1, "#8d969b");
    R(c, 304, 94, 12, 16, INK); R(c, 305, 95, 10, 14, "#b9c2c6"); R(c, 305, 95, 10, 2, "#eef3f4");
    if (S.flowSu > 0.3) { R(c, 252, 88, 22, 7, INK); R(c, 253, 89, 20, 5, "#3a2a20"); R(c, 253, 89, 20, 1, "#6a5040"); }
    else { R(c, 259, 78, 8, 21, INK); R(c, 260, 79, 6, 19, "#3a2a20"); R(c, 260, 79, 2, 19, "#6a5040"); }
    R(c, 260, 96, 6, 3, "#8d969b");
  }

  function drawDemlik(c, t) {
    const sp = demlikSprite(), e = S.pose * S.pose * (3 - 2 * S.pose);
    const x = REST.x + (POUR.x - REST.x) * e, y = REST.y + (POUR.y - REST.y) * e - 34 * Math.sin(Math.PI * e);
    const ang = ANG * e, total = S.dem + S.su, surf = GB - Math.round(Math.min(total, 1.02) * GH);
    if (S.flowDem > 0.05) {
      const off = rot(SPOUT, ang), tx = Math.round(x + off.x), ty = Math.round(y + off.y), wdt = S.flowDem > 0.6 ? 3 : 2;
      R(c, tx - 1, ty, wdt, Math.max(0, surf - ty + 1), "#4a1206"); R(c, tx - 1, ty, 1, Math.max(0, surf - ty), "#7a2a12");
      R(c, tx - 3, surf - 1, wdt + 4, 2, MK.teaColor(0.6));
    }
    if (S.flowSu > 0.05) {
      const wdt = S.flowSu > 0.6 ? 5 : 3;
      c.fillStyle = "rgba(210,236,244,.9)"; c.fillRect(NOZ.x - Math.floor(wdt / 2), NOZ.y + 2, wdt, Math.max(0, surf - NOZ.y - 1));
      R(c, NOZ.x - 1, NOZ.y + 2, 1, Math.max(0, surf - NOZ.y - 1), "#ffffff");
      c.fillStyle = "rgba(255,255,255,.7)"; c.fillRect(NOZ.x - 5, surf - 2, 10, 2);
    }
    c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(ang * Math.PI / 180);
    c.drawImage(sp, -24, -20); c.restore();
    if (S.pose < 0.05) for (let i = 0; i < 3; i++) {
      const k = (t * 0.6 + i / 3) % 1;
      c.fillStyle = `rgba(255,255,255,${0.65 * (1 - k)})`;
      c.fillRect(Math.round(x - 4 + i * 4 + Math.sin(t * 2.5 + i * 2) * 3), Math.round(y - 22 - k * 26), 2, 3);
    }
  }
})();
