// Çay ocağı yakın plan: demlikten dem, semaverden su. 480x270 piksel sahne, x2 büyütülür.
var MK = window.MK || (window.MK = {});
(function () {
  "use strict";
  const R = MK.R, sh = MK.shade, INK = "#2a1a12";
  const C = MK.CAY_CFG = { FILL: 0.86, DEM_RATE: 0.2, SU_RATE: 0.3, tolGood: [0.04, 0.05], tolOk: [0.08, 0.10] };
  let GX = 224; const GB = 200, GH = 80;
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
      const v2 = MK.CFG.cayV2, d = v2 ? MK.cayDurum() : null;
      GX = v2 ? 150 : 224;
      S = { phase: "pour", dem: 0, su: 0, pose: 0, flowDem: 0, flowSu: 0, holdDem: false, holdSu: false, spilled: false, spillT: 0, type, table: order.table,
        v2, practice: !!order.practice, want: v2 ? (order.seker || 0) : 0, seker: 0 };
      if (v2) {
        // Deneme: kopya ocak (dolu, taze, kaynar); gerçek: canlı ocak (demlenme sürer, döktükçe azalır)
        Object.assign(S, { k: order.practice ? MK.freshCay() : MK.G.cay, sel: d.best ? d.best.i : 0, demDed: 0, suDed: 0, koyuSum: 0, bayatDem: 0, ilikSu: 0 });
        setSel(S.sel);
      }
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
      if (S.v2) pourV2(dt); else { S.dem += S.flowDem * C.DEM_RATE * dt; S.su += S.flowSu * C.SU_RATE * dt; }
      if (!S.spilled && S.dem + S.su > 1) { S.spilled = true; S.holdDem = S.holdSu = false; }
      if (S.spilled) { S.spillT += dt; if (S.spillT > 0.8) finish(); }
      ui.serve.disabled = S.dem + S.su < 0.05; demlikText(); if (S.v2) syncChips();
      ui.dem.classList.toggle("on", S.holdDem); ui.su.classList.toggle("on", S.holdSu);
    },
    key(code, down) {
      if (!S) return;
      if (code === "KeyD") S.holdDem = down && S.phase === "pour";
      if (code === "KeyS") S.holdSu = down && S.phase === "pour";
      if (down && code === "KeyA") addSeker();
      if (down && S.v2 && S.phase === "pour") {
        const n = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[code]; if (n != null) setSel(n);
        if (code === "KeyR") demle(); if (code === "KeyW") MK.suEkle(S.k, S.practice);
      }
      if (down && (code === "Enter" || code === "Space")) S.phase === "pour" ? finish() : take();
      if (down && code === "Escape" && S.phase === "pour") cancel();
    },
    draw(c, now) {
      const sc = MK.mini.small, x = sc.getContext("2d");
      S.v2 ? drawSceneV2(x, now / 1000) : drawScene(x, now / 1000);
      c.imageSmoothingEnabled = false; c.drawImage(sc, 0, 0, MK.W, MK.H);
    },
    score, addSeker: () => addSeker(),
  };
  // Şeker: tıkla +1 (en çok 3; 3'ten sonra tabaktaki şekerler geri alınır)
  function addSeker() {
    if (!S || !S.v2 || S.phase !== "pour") return;
    S.seker = S.seker >= 3 ? 0 : S.seker + 1;
    if (ui && ui.seker) ui.seker.innerHTML = `ŞEKER · ${S.seker}<small>tıkla · A</small>`;
  }
  // --- V2: çoklu demlik, kazan suyu, ısı ---
  const dd = i => MK.demlikDurum(S.k, i);
  function setSel(i) {
    if (!S || !S.k || i >= S.k.d.length) { if (S && i < MK.CFG.cay.yuva) MK.toast("Bu yuva kilitli · ileride açılır"); return; }
    S.sel = i; S.pose = Math.min(S.pose, 0.3); S.holdDem = false; const o = dd(i); S.koyu = o.koyu; S.stage = o.stage; S.stageAd = o.ad;
  }
  function demle() { if (S.holdDem) return; if (MK.cayDemle(S.sel, S.k, S.practice) && S.practice) MK.toast("Deneme: demlik demleniyor"); }
  function pourV2(dt) {
    const K = MK.CFG.cay, o = S.k.d[S.sel];
    if (S.flowDem > 0) {
      if (o.brew > 0 || o.level <= 0) { S.holdDem = false; S.flowDem = 0; if (!S.warned) { S.warned = true; MK.toast(o.brew > 0 ? "Bu demlik demleniyor · başka demlik seç" : "Demlik boş · R ile demle ya da başka demlik seç"); } }
      else {
        const a = Math.min(o.level, S.flowDem * C.DEM_RATE * dt), st = dd(S.sel);
        o.level -= a; S.dem += a; S.demDed += a; S.koyuSum += a * st.koyu; if (st.stage === "bayat") S.bayatDem += a;
      }
    } else S.warned = false;
    if (S.flowSu > 0) {
      if (S.k.su <= K.suBos) { S.holdSu = false; S.flowSu = 0; if (!S.warnedSu) { S.warnedSu = true; MK.toast("Kazanda su kalmadı · W ile su ekle"); } }
      else { const a = S.flowSu * C.SU_RATE * dt; S.k.su = Math.max(0, S.k.su - a * K.suBardak); S.su += a; S.suDed += a; if (S.k.isi < K.ilik) S.ilikSu += a; }
    } else S.warnedSu = false;
  }
  // Doğrudan atanan (test) miktarları seçili demlikten/kazandan say
  const restDem = () => Math.max(0, S.dem - S.demDed);
  const koyuNow = () => S.dem > 0 ? (S.koyuSum + restDem() * (S.koyu || 0)) / S.dem : 0;
  const bayatNow = () => S.dem > 0 && (S.bayatDem + (S.stage === "bayat" ? restDem() : 0)) / S.dem > 0.5;
  // Bardaktaki görünen renk: dinlenmiş/bayat dem koyulaştırır
  const shown = () => { const t = S.dem + S.su; return t > 0 ? Math.min(1, S.dem / t + (S.v2 ? koyuNow() : 0)) : 0; };

  function score() {
    const total = S.dem + S.su, ratio = S.v2 ? shown() : total > 0 ? S.dem / total : 0, d = ratio - S.type.r, f = total - C.FILL;
    let stars;
    if (S.spilled || total < 0.5) stars = 0;
    else if (Math.abs(d) <= C.tolGood[0] && Math.abs(f) <= C.tolGood[1]) stars = 3;
    else if (Math.abs(d) <= C.tolOk[0] && Math.abs(f) <= C.tolOk[1]) stars = 2;
    else stars = 1;
    const color = Math.abs(d) <= 0.04 ? "Renk tam istediği gibi" : d > 0 ? (d > 0.1 ? "Çok demli olmuş" : "Biraz koyu olmuş") : (d < -0.1 ? "Çok açık olmuş" : "Biraz açık olmuş");
    const fill = S.spilled ? "Bardak taştı" : Math.abs(f) <= 0.05 ? "Doluluk tam çizgide" : f < 0 ? "Bardak eksik kalmış" : "Ağzına kadar dolmuş";
    const extra = [];
    if (S.v2 && stars > 0) {
      if (S.seker !== S.want) { stars = Math.max(1, stars - 1); extra.push(S.want ? `${S.want} şeker istemişti, ${S.seker || "hiç"} koydun` : "Şekersiz istemişti"); }
      else extra.push(S.want ? `${S.want} şeker, doğru` : "Şekersiz, doğru");
      if (bayatNow()) { stars = Math.max(1, stars - 1); extra.push("Dem bayatmış, tadı kaçmış"); }
      else if (S.dem > 0 && koyuNow() === 0) extra.push("Dem taze");
      if (S.su > 0 && S.ilikSu / S.su > 0.4) { stars = Math.max(1, stars - 1); extra.push("Su kaynamamıştı, çay ılık"); }
    }
    const title = stars === 3 ? "Tam kıvamında!" : stars === 2 ? "Fena değil" : stars === 1 ? "İdare eder" : S.spilled ? "Çay taştı!" : "Bu çay olmamış";
    return { stars, color, fill, title, ratio, extra };
  }
  function finish() {
    if (S.phase !== "pour" || (S.dem + S.su <= 0.05 && !S.spilled)) return;
    S.phase = "result"; S.holdDem = S.holdSu = false; S.result = score();
    if (S.v2) { const o = S.k.d[S.sel]; o.level = Math.max(0, o.level - restDem()); S.k.su = Math.max(0, S.k.su - (S.su - S.suDed) * MK.CFG.cay.suBardak); }
    MK.mini.result(S.result.title, S.result.stars, [S.result.color, S.result.fill, ...(S.result.extra || [])],
      [["İstenen", MK.teaColor(S.type.r)], ["Senin", MK.teaColor(S.result.ratio)]], S.result.stars ? "Tepsiye al" : "Yine de götür", take);
  }
  function take() { const st = S.result.stars, cb = done; close(); cb(st); }
  function cancel() { const cb = done; close(); cb(null); }
  function close() { S = null; done = null; chips = null; MK.mini.close(); }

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
    if (S.v2) ticket.append(el("div", "t-seker", S.want ? `🧊 ${S.want} şeker` : "Şekersiz"));
    const demlik = S.v2 ? el("div", "t-demlik " + S.stage, "") : null;
    ticket.append(sw, ...(demlik ? [demlik] : []), el("div", "t-note", S.v2 ? "Altın çerçeve: istenen renk" : "Rengi tuttur,<br>altın çizgiye kadar doldur"));
    const side = el("div", "side");
    const dem = el("button", "btn hold dem", "DEM<small>basılı tut · D</small>");
    const su = el("button", "btn hold su", "SU<small>basılı tut · S</small>");
    const serve = el("button", "btn go", "SERVİS ET");
    const back = el("button", "btn back", "Vazgeç");
    const seker = S.v2 ? el("button", "btn seker", "ŞEKER · 0<small>tıkla · A</small>") : null;
    if (seker) seker.onclick = addSeker;
    side.append(dem, su, ...(seker ? [seker] : []), serve, back);
    box.append(ticket, side);
    const hold = (b, k) => {
      b.addEventListener("pointerdown", e => { if (S && S.phase === "pour") { S[k] = true; b.setPointerCapture(e.pointerId); } e.preventDefault(); });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(n => b.addEventListener(n, () => { if (S) S[k] = false; }));
    };
    hold(dem, "holdDem"); hold(su, "holdSu");
    serve.onclick = finish; back.onclick = cancel;
    ui = { dem, su, serve, seker, demlik }; demlikText();
    if (S.v2) buildChips(box);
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
    if (S.v2) drawGauges(c, t);
  }
  // Canlı göstergeler: renk şeridi (hedef bant + ibre) ve demlik durumu
  function drawGauges(c, t) {
    const x0 = 26, y0 = 104, w = 96, lo = 0.1, hi = 0.62;
    const px = r => x0 + Math.round((Math.max(lo, Math.min(hi, r)) - lo) / (hi - lo) * w);
    R(c, x0 - 5, y0 - 6, w + 10, 21, "rgba(42,26,18,.85)"); R(c, x0 - 5, y0 - 6, w + 10, 1, "#7a5232");
    // Renk şeridi: altın çerçeve = istenen renk, beyaz ibre = bardaktaki renk
    for (let i = 0; i < w; i++) R(c, x0 + i, y0, 1, 8, MK.teaColor(lo + (hi - lo) * i / w));
    const a = px(S.type.r - C.tolGood[0]), b = px(S.type.r + C.tolGood[0]);
    R(c, a - 1, y0 - 2, b - a + 2, 1, "#ffe08a"); R(c, a - 1, y0 + 9, b - a + 2, 1, "#ffe08a"); R(c, a - 1, y0 - 2, 1, 12, "#ffe08a"); R(c, b, y0 - 2, 1, 12, "#ffe08a");
    if (S.dem + S.su > 0.01) { const nx = px(shown()); R(c, nx - 1, y0 - 4, 3, 16, "#2a1a12"); R(c, nx, y0 - 3, 1, 14, "#ffffff"); }
  }
  function demlikText() {
    if (!S.v2 || !ui || !ui.demlik) return;
    const o = dd(S.sel), k = S.k, isi = Math.round(k.isi);
    const dl = o.brewing ? `Demlik ${S.sel + 1}: demleniyor ${Math.ceil(o.brewLeft)} sn` : o.level < MK.CFG.cay.bos ? `Demlik ${S.sel + 1}: boş (R)` : `Demlik ${S.sel + 1}: ${o.ad} · ~${o.bardak} bardak`;
    const su = k.su <= MK.CFG.cay.suBos ? "Kazan boş (W)" : isi >= MK.CFG.cay.ilik ? `Su kaynıyor · ${isi}°` : `Su ısınıyor · ${isi}°`;
    const txt = dl + "\n" + su + (S.practice ? "\n(deneme ocağı)" : "");
    if (ui.demlik.textContent !== txt) { ui.demlik.textContent = txt; ui.demlik.className = "t-demlik " + (o.brewing || o.level < MK.CFG.cay.bos ? "bayat" : o.stage); }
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
    const cubes = S.v2 ? [[GX + 22, 199], [GX + 28, 202], [GX + 16, 202]].slice(0, S.seker) : [[GX + 22, 199], [GX + 28, 202]];
    for (const [x, y] of cubes) { R(c, x - 1, y - 1, 8, 8, INK); R(c, x, y, 6, 6, "#fffdf8"); R(c, x, y, 6, 1, "#ffffff"); R(c, x + 5, y + 1, 1, 5, "#e4dccb"); }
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

  // ================= V2 sahnesi: çelik çay ocağı (kazan + üstte demlikler + termometre + seviye borusu + musluk) =================
  const OC = { x: 196, y: 110, w: 198, h: 78 }, SLOT_Y = 92, slotX = i => OC.x + 28 + i * 47;
  const TAP = { x: 158, y: 117 }, TIP2 = { x: 150 - 8, y: 78 }, SPOUT2 = { x: -17, y: -11 };
  const o2 = rot(SPOUT2, ANG), POUR2 = { x: TIP2.x - o2.x, y: TIP2.y - o2.y };
  const STEEL = ["#8d979d", "#b5bfc5", "#d6dde1", "#eef2f4", "#ffffff", "#e3e8eb", "#c9d1d6", "#aab4ba", "#929ca2", "#7c868c"];
  function steelDemlik() {
    return MK.paint("demlik_celik", 40, 36, (c, r) => {
      for (let y = 12; y < 33; y++) for (let x = 10; x < 31; x++) r(x, y, 1, 1, STEEL[Math.min(9, Math.floor((x - 10) / 21 * 10))]);
      r(9, 12, 1, 21, "#5c666c"); r(31, 12, 1, 21, "#5c666c"); r(10, 33, 21, 1, "#5c666c"); r(10, 31, 21, 1, "#9aa4aa");
      r(10, 15, 21, 1, "#9aa4aa"); r(10, 16, 21, 1, "#f6f8f9");
      for (let y = 7; y < 12; y++) { const w = 6 + (y - 7) * 2; for (let x = -w; x < w; x++) r(20 + x, y, 1, 1, STEEL[Math.min(9, Math.floor((x + w) / (2 * w) * 10))]); }
      r(18, 3, 5, 4, "#1e1e1e"); r(19, 3, 2, 1, "#555555"); r(19, 7, 3, 1, "#1e1e1e");
      r(31, 14, 6, 3, "#1e1e1e"); r(35, 14, 3, 15, "#1e1e1e"); r(31, 27, 6, 3, "#1e1e1e"); r(36, 15, 1, 12, "#4a4a4a");
      const sp = [[9, 28], [7, 26], [6, 24], [5, 22], [4, 20], [3, 18], [2, 16], [2, 14], [3, 11]];
      sp.forEach(([x, y], i) => { r(x, y - 1, 4, 3, "#c9d1d6"); r(x, y + 1, 4, 1, "#8d979d"); if (i > 4) r(x, y - 1, 1, 1, "#ffffff"); });
    });
  }
  let chips = null;
  function buildChips(box) {
    const mk = (cls, html, x, y, fn) => { const b = el("button", "chip " + cls, html); b.style.left = x / 480 * 100 + "%"; b.style.top = y / 270 * 100 + "%"; b.onclick = fn; box.append(b); return b; };
    chips = { slots: [] };
    for (let i = 0; i < MK.CFG.cay.yuva; i++) { const b = mk("slot", "", slotX(i) - 17, SLOT_Y - 30, () => setSel(i)); b.title = "Demlik " + (i + 1) + " · " + (i + 1); chips.slots.push(b); }
    chips.demle = mk("act", "DEMLE<small>seçili demlik · R</small>", OC.x + 40, 222, demle);
    chips.su = mk("act su", "SU EKLE<small>kazan · W</small>", OC.x + 128, 222, () => MK.suEkle(S.k, S.practice));
  }
  function syncChips() {
    if (!chips) return;
    chips.slots.forEach((b, i) => b.classList.toggle("on", i === S.sel));
    const o = dd(S.sel); chips.demle.classList.toggle("hot", !o.brewing && (o.level < MK.CFG.cay.bos || o.stage === "bayat"));
    chips.su.classList.toggle("hot", S.k.su < 0.25);
  }
  function drawSceneV2(c, t) {
    c.drawImage(background(), 0, 0);
    R(c, 300, 0, 2, 16, "#2b2018");
    const g = c.createRadialGradient(300, 26, 4, 300, 80, 170); g.addColorStop(0, "rgba(255,226,150,.30)"); g.addColorStop(1, "rgba(255,226,150,0)");
    c.fillStyle = g; c.fillRect(110, 16, 370, 220);
    R(c, 286, 15, 30, 13, INK); R(c, 288, 16, 26, 10, "#2f6b45"); R(c, 288, 16, 8, 10, "#3f8a5a"); R(c, 284, 26, 34, 3, INK); R(c, 290, 28, 22, 2, "#fff0b8");
    drawOcak(c, t);
    drawSaucer(c); drawGlass(c);
    drawTapStream(c);
    drawDemlikler(c, t);
    drawGauges(c, t);
  }
  function drawOcak(c, t) {
    const { x, y, w, h } = OC, k = S.k, K = MK.CFG.cay;
    // Ocak altlığı: çelik gövde, kırmızı düğmeler
    c.fillStyle = "rgba(20,10,5,.3)"; c.fillRect(x - 14, 206, w + 30, 5);
    R(c, x - 12, 186, w + 26, 21, INK);
    for (let yy = 187; yy < 206; yy++) R(c, x - 11, yy, w + 24, 1, yy < 190 ? "#eef2f4" : yy < 200 ? "#c9d1d6" : "#9aa4aa");
    for (let i = 0; i < 4; i++) { const kx = x + 16 + i * 52; R(c, kx - 6, 190, 12, 12, INK); R(c, kx - 5, 191, 10, 10, "#c0282c"); R(c, kx - 4, 192, 4, 3, "#e6585a"); R(c, kx - 1, 192, 2, 8, "#2a1a12"); }
    R(c, x + 136, 194, 4, 4, Math.floor(t * 2) % 2 ? "#ff4030" : "#7a1a14");
    for (let i = 0; i < 3; i++) R(c, x + w - 4 + i * 3, 192, 1, 8, "#5c666c");
    // Alevler (kazanın altında)
    for (let i = 0; i < 4; i++) { const fx = x + 18 + i * 50, f = Math.sin(t * 9 + i) > 0 ? 1 : 0; R(c, fx, 184 - f, 10, 2 + f, "#3a7ad8"); R(c, fx + 3, 183 - f, 4, 1, "#9ac8ff"); }
    // Kazan gövdesi
    R(c, x - 1, y - 1, w + 2, h + 2, INK);
    for (let xx = 0; xx < w; xx++) { const u = xx / w; R(c, x + xx, y, 1, h, STEEL[Math.min(9, Math.floor((0.15 + u * 0.75) * 10))]); }
    R(c, x + 18, y, 3, h, "#ffffff"); R(c, x + 24, y, 1, h, "#f6f8f9"); R(c, x + w - 30, y, 2, h, "#f6f8f9");
    for (const yy of [y + 8, y + 11, y + h - 10]) R(c, x, yy, w, 1, "#8d979d");
    R(c, x - 3, y - 6, w + 6, 7, INK); R(c, x - 2, y - 5, w + 4, 5, "#d6dde1"); R(c, x - 2, y - 5, w + 4, 1, "#ffffff");
    // Yuvalar
    for (let i = 0; i < K.yuva; i++) {
      const sx = slotX(i); R(c, sx - 15, y - 8, 30, 3, "#6c767c"); R(c, sx - 14, y - 8, 28, 1, "#aab4ba");
      if (i >= k.d.length) { // kilitli yuva: kapak + kilit
        R(c, sx - 12, y - 15, 24, 7, INK); R(c, sx - 11, y - 14, 22, 5, "#aab4ba");
        R(c, sx - 3, y - 26, 7, 6, INK); R(c, sx - 2, y - 25, 5, 4, "#d4a73b"); R(c, sx - 2, y - 29, 1, 4, INK); R(c, sx + 2, y - 29, 1, 4, INK); R(c, sx - 2, y - 30, 5, 1, INK);
      }
    }
    // Amblem (yazısız kalkan) ve uyarı üçgeni
    R(c, x + 40, y + 20, 13, 14, INK); R(c, x + 41, y + 21, 11, 10, "#c0282c"); R(c, x + 43, y + 31, 7, 2, "#c0282c"); R(c, x + 44, y + 33, 5, 1, INK); R(c, x + 42, y + 24, 9, 2, "#ffffff");
    R(c, x + 160, y + 22, 11, 11, INK); R(c, x + 161, y + 23, 9, 9, "#d8302c"); R(c, x + 164, y + 25, 3, 1, INK); R(c, x + 163, y + 27, 5, 1, INK); R(c, x + 162, y + 29, 7, 1, INK);
    // Termometre (ısı): yeşil bölge = kaynıyor
    const tx = x + 100, ty = y + 44, rr = 13;
    for (let dy = -rr - 2; dy <= rr + 2; dy++) { const ww = Math.round(Math.sqrt(Math.max(0, (rr + 2) ** 2 - dy * dy))); R(c, tx - ww, ty + dy, 2 * ww, 1, dy < 0 ? "#6c767c" : "#5c666c"); }
    for (let dy = -rr; dy <= rr; dy++) { const ww = Math.round(Math.sqrt(rr * rr - dy * dy)); R(c, tx - ww, ty + dy, 2 * ww, 1, "#fbfbf6"); }
    const angOf = v => Math.PI * (0.75 + 1.5 * (Math.max(20, Math.min(110, v)) - 20) / 90);
    for (let v = 20; v <= 110; v += 10) { const a = angOf(v); R(c, Math.round(tx + Math.cos(a) * (rr - 2)), Math.round(ty + Math.sin(a) * (rr - 2)), 1, 1, "#5c666c"); }
    { const a0 = angOf(K.ilik), a1 = angOf(110); for (let a = a0; a <= a1; a += 0.04) R(c, Math.round(tx + Math.cos(a) * (rr - 1)), Math.round(ty + Math.sin(a) * (rr - 1)), 2, 2, "#3faf4a"); }
    const na = angOf(k.isi); c.strokeStyle = "#c0282c"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(tx + 0.5, ty + 0.5); c.lineTo(tx + 0.5 + Math.cos(na) * (rr - 3), ty + 0.5 + Math.sin(na) * (rr - 3)); c.stroke();
    R(c, tx - 1, ty - 1, 3, 3, INK);
    // Su seviye borusu
    const lx = x + 8, ly0 = y + 14, lh = h - 22;
    R(c, lx - 2, ly0 - 3, 8, 3, "#6c767c"); R(c, lx - 2, ly0 + lh, 8, 3, "#6c767c");
    R(c, lx - 1, ly0, 6, lh, INK); R(c, lx, ly0, 4, lh, "#e9f3f4");
    const wl = Math.round(lh * Math.max(0, Math.min(1, k.su))); R(c, lx, ly0 + lh - wl, 4, wl, "#7fbcd6"); R(c, lx, ly0 + lh - wl, 4, 1, "#ffffff");
    if (k.su < 0.25 && Math.floor(t * 3) % 2) R(c, lx - 1, ly0 + lh - 2, 6, 2, "#e0503c");
    // Musluk: kazandan sola, bardağın üstüne
    R(c, TAP.x - 2, y + 3, x - TAP.x + 3, 6, INK); for (let i = 0; i < 4; i++) R(c, TAP.x - 1, y + 4 + i, x - TAP.x + 1, 1, ["#eef2f4", "#c9d1d6", "#aab4ba", "#8d979d"][i]);
    R(c, TAP.x - 4, y + 2, 9, TAP.y - y, INK); R(c, TAP.x - 3, y + 3, 7, TAP.y - y - 2, "#c9d1d6"); R(c, TAP.x - 3, y + 3, 2, TAP.y - y - 2, "#eef2f4");
    const open = S.flowSu > 0.3;
    R(c, TAP.x + 1, y - 6, 3, 9, INK);
    if (open) R(c, TAP.x - 10, y - 9, 16, 4, "#1e1e1e"); else R(c, TAP.x, y - 16, 5, 12, "#1e1e1e");
    // Kaynama buharı
    if (k.isi >= K.ilik) for (let i = 0; i < 3; i++) { const q = (t * 0.5 + i / 3) % 1; c.fillStyle = `rgba(255,255,255,${0.45 * (1 - q)})`; c.fillRect(x + w - 16 + Math.sin(t * 2 + i) * 3, y - 8 - q * 30, 3, 3); }
  }
  function drawTapStream(c) {
    if (S.flowSu <= 0.05) return;
    const total = S.dem + S.su, surf = GB - Math.round(Math.min(total, 1.02) * GH), wdt = S.flowSu > 0.6 ? 4 : 2;
    c.fillStyle = "rgba(210,236,244,.9)"; c.fillRect(TAP.x - Math.floor(wdt / 2), TAP.y, wdt, Math.max(0, surf - TAP.y));
    R(c, TAP.x - 1, TAP.y, 1, Math.max(0, surf - TAP.y), "#ffffff");
    c.fillStyle = "rgba(255,255,255,.7)"; c.fillRect(TAP.x - 5, surf - 2, 10, 2);
  }
  function drawDemlikler(c, t) {
    const sp = steelDemlik(), K = MK.CFG.cay;
    S.k.d.forEach((o, i) => {
      const st = dd(i), sel = i === S.sel, e = sel ? S.pose * S.pose * (3 - 2 * S.pose) : 0;
      const rx = slotX(i), ry = SLOT_Y;
      const x = rx + (POUR2.x - rx) * e, y = ry + (POUR2.y - ry) * e - 30 * Math.sin(Math.PI * e), ang = ANG * e;
      if (sel) R(c, rx - 16, OC.y - 4, 32, 2, "#ffe08a");
      // durum çubuğu (kazanın üst kenarında): dem miktarı, renk = tazelik; demlenirken mavi
      const bw = 26, bx = rx - 13, by = OC.y + 1;
      R(c, bx - 1, by - 1, bw + 2, 5, INK); R(c, bx, by, bw, 3, "#3a2a20");
      if (st.brewing) R(c, bx, by, Math.round(bw * (1 - st.brewLeft / K.demleme)), 3, "#6fb6d8");
      else R(c, bx, by, Math.round(bw * o.level / K.kapasite), 3, st.level < K.bos ? "#e0503c" : { taze: "#6fbf5a", dinlenmis: "#e0b040", bayat: "#9a5a2a" }[st.stage]);
      // numara plakası (1-4 nokta)
      R(c, rx - 6, by + 5, 13, 6, sel ? "#ffe08a" : "#5c666c"); for (let k = 0; k <= i; k++) R(c, rx - 4 + k * 3, by + 7, 2, 2, INK);
      if (sel && S.flowDem > 0.05) {
        const off = rot(SPOUT2, ang), tx = Math.round(x + off.x), ty = Math.round(y + off.y), total = S.dem + S.su, surf = GB - Math.round(Math.min(total, 1.02) * GH), wdt = S.flowDem > 0.6 ? 3 : 2;
        R(c, tx - 1, ty, wdt, Math.max(0, surf - ty + 1), "#4a1206"); R(c, tx - 1, ty, 1, Math.max(0, surf - ty), "#7a2a12");
        R(c, tx - 3, surf - 1, wdt + 4, 2, MK.teaColor(0.6));
      }
      c.save(); c.translate(Math.round(x), Math.round(y)); c.rotate(ang * Math.PI / 180); c.drawImage(sp, -20, -18); c.restore();
      if (st.brewing || (e < 0.05 && st.level >= K.bos)) for (let k = 0; k < (st.brewing ? 4 : 2); k++) {
        const q = (t * (st.brewing ? 0.9 : 0.5) + k / 3 + i * 0.2) % 1; c.fillStyle = `rgba(255,255,255,${(st.brewing ? 0.8 : 0.45) * (1 - q)})`;
        c.fillRect(Math.round(x - 3 + k * 3 + Math.sin(t * 2.5 + k * 2) * 2), Math.round(y - 20 - q * 22), 2, 3);
      }
    });
  }
})();
