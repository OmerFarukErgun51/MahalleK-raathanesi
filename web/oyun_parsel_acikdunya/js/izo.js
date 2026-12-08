// İkinci görünüm: Cafeland tarzı izometrik çizim + parsel parsel üretilen açık mahalle.
// Oyun mantığı ve kayıt ortak; burada sadece çizim, kamera ve tıklama dönüşümü var.
// Izgara (gx, gy) dükkân arsasının koordinatı (0..COLS, 0..ROWS); dünya parseli (wx, wy) = (gx + LX, gy + LY).
// (gx, gy) -> dünya resmi: X = ox + (gx - gy) * IW, Y = oy + (gx + gy) * IH ; ekrana kamera ile (kaydır + yakınlaştır) taşınır.
var MK = window.MK || (window.MK = {});
(function () {
  "use strict";
  const T = MK.TILE, FX = MK.FX, FY = MK.FY, R = MK.R, INK = "#2a1a12";
  const IW = 24, IH = 12, WALLH = 84;
  const G = MK.G, sh = MK.shade, hash = MK.hash;
  const Iso = MK.Iso = { on: false, cam: { x: 0, y: 0, z: 1, user: false } };
  try { Iso.on = localStorage.getItem("mk_view") === "iso"; } catch (e) { }
  Iso.toggle = function () { Iso.on = !Iso.on; try { localStorage.setItem("mk_view", Iso.on ? "iso" : "top"); } catch (e) { } cacheKey = ""; Iso.cam.user = false; };

  // ---------- Dünya: her şey 1x1 parsellerden üretilir ----------
  const WW = 60, WH = 42, LX = 18, LY = 14; // dünya ölçüsü ve dükkân arsasının dünyadaki yeri
  const ROAD_X = [1, 2, 15, 16, 43, 44, 57, 58], ROAD_Y = [0, 1, 11, 12, 27, 28, 40, 41];
  const W = MK.WORLD = { w: WW, h: WH, lx: LX, ly: LY, cells: [], objs: [] };
  const isRoad = (x, y) => ROAD_X.includes(x) || ROAD_Y.includes(y);
  function genWorld() {
    const cells = W.cells = [];
    for (let y = 0; y < WH; y++) { cells.push([]); for (let x = 0; x < WW; x++) {
      let t = "grass";
      if (isRoad(x, y)) t = "road";
      else if ([-1, 0, 1].some(dx => [-1, 0, 1].some(dy => isRoad(x + dx, y + dy)))) t = "walk";
      else if (x >= LX && x < LX + MK.COLS && y >= LY && y < LY + MK.ROWS) t = "lot";
      cells[y].push({ t });
    } }
    // Adalar (yollar arası bloklar) ve içerikleri
    const xs = [[4, 13], [18, 41], [46, 55]], ys = [[3, 9], [14, 25], [30, 38]];
    const plan = { "1,2": "park", "2,1": "evler", "0,1": "karisik", "1,0": "karisik", "0,0": "evler", "2,0": "apart", "0,2": "karisik", "2,2": "evler" };
    const objs = W.objs = [];
    ys.forEach(([y0, y1], by) => xs.forEach(([x0, x1], bx) => {
      const kind = plan[bx + "," + by]; if (!kind) return; // orta ada: bizim arsa
      const free = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i > x1 || j > y1 || cells[j][i].o) return false; return true; };
      const take = (o) => { for (let j = o.y; j < o.y + o.h; j++) for (let i = o.x; i < o.x + o.w; i++) cells[j][i].o = o; objs.push(o); };
      let seed = bx * 31 + by * 17;
      const rnd = () => hash(seed++, 77);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if (cells[y][x].o) continue;
        if (kind === "park") {
          cells[y][x].t = "park";
          const r = rnd();
          if (r < 0.22) take({ type: "tree", x, y, w: 1, h: 1, v: rnd() });
          else if (r < 0.27) take({ type: "bench", x, y, w: 1, h: 1 });
          continue;
        }
        if (rnd() < 0.12) { take({ type: "tree", x, y, w: 1, h: 1, v: rnd() }); continue; }
        let w = 2 + Math.floor(rnd() * 3), h = 2 + Math.floor(rnd() * 3);
        while (w > 1 && !free(x, y, w, 1)) w--;
        while (h > 1 && !free(x, y, w, h)) h--;
        if (w < 2 || h < 2) { if (rnd() < 0.5) take({ type: "tree", x, y, w: 1, h: 1, v: rnd() }); else cells[y][x].t = "garden"; continue; }
        const r = rnd();
        const type = kind === "apart" ? (r < 0.75 ? "apart" : "shop") : kind === "evler" ? (r < 0.85 ? "house" : "shop") : r < 0.4 ? "house" : r < 0.7 ? "apart" : "shop";
        take({ type, x, y, w, h, v: rnd(), floors: type === "apart" ? 3 + Math.floor(rnd() * 3) : type === "house" ? 1 + Math.floor(rnd() * 2) : 1 });
      }
    }));
    // Kaldırım lambaları
    for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) if (cells[y][x].t === "walk" && !cells[y][x].o && (x * 7 + y * 3) % 11 === 0 && !(x >= LX - 1 && x <= LX + MK.COLS && y === LY - 1)) objs.push({ type: "lamp", x, y, w: 1, h: 1 });
  }
  genWorld();

  // Dünya resmi koordinatları: bütün dünyayı kapsayacak şekilde
  const ox = (LX + WH - LY) * IW + 16, oy = (LX + LY) * IH + 150;
  const BW = ox + (WW - LX + LY) * IW + 16, BH = oy + (WW - LX + WH - LY) * IH + 16;
  const P = (gx, gy, z = 0) => [ox + (gx - gy) * IW, oy + (gx + gy) * IH - z];
  const PW = (wx, wy, z = 0) => P(wx - LX, wy - LY, z);
  const gridOf = (x, y) => [(x - FX) / T, (y - FY - 6) / T];

  // ---------- Kamera ----------
  const cam = Iso.cam;
  function fitCam() { // dükkân + önündeki sokak görünsün
    const s = G.save, x0 = -2, x1 = s.roomW + 2, y0 = -1, y1 = Math.max(s.roomH, MK.ROWS) + 3;
    const pts = [P(x0, y1), P(x1, y0, WALLH + 40), P(x0, y0, WALLH + 40), P(x1, y1)];
    const L = Math.min(...pts.map(p => p[0])), Rr = Math.max(...pts.map(p => p[0])), Tp = Math.min(...pts.map(p => p[1])), B = Math.max(...pts.map(p => p[1]));
    cam.z = Math.max(0.6, Math.min(1.6, MK.W / (Rr - L), MK.H / (B - Tp)));
    cam.x = (L + Rr) / 2 - MK.W / 2 / cam.z; cam.y = (Tp + B) / 2 - MK.H / 2 / cam.z;
  }
  function clampCam() {
    cam.z = Math.max(0.45, Math.min(2.5, cam.z));
    cam.x = Math.max(0, Math.min(BW - MK.W / cam.z, cam.x)); cam.y = Math.max(0, Math.min(BH - MK.H / cam.z, cam.y));
  }
  Iso.pan = (dx, dy) => { cam.x -= dx / cam.z; cam.y -= dy / cam.z; cam.user = true; clampCam(); };
  Iso.zoomAt = (X, Y, f) => { const wx = X / cam.z + cam.x, wy = Y / cam.z + cam.y; cam.z *= f; clampCam(); cam.x = wx - X / cam.z; cam.y = wy - Y / cam.z; cam.user = true; clampCam(); };
  Iso.resetCam = () => { cam.user = false; };
  // Ekran <-> üstten piksel
  Iso.toTop = function (X, Y) {
    const a = (X / cam.z + cam.x - ox) / IW, b = (Y / cam.z + cam.y - oy) / IH;
    return [FX + (a + b) / 2 * T, FY + (b - a) / 2 * T];
  };
  Iso.screen = (gx, gy, z = 0) => { const [x, y] = P(gx, gy, z); return [(x - cam.x) * cam.z, (y - cam.y) * cam.z]; };
  function isoMatrix(c) { const a = IW / T, b = IH / T; c.transform(a, b, -a, b, ox - a * FX + a * FY, oy - b * FX - b * FY); }

  function poly(c, pts, fill, stroke = INK) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke(); }
  }
  function box(c, gx, gy, w, h, z, ht, top, left, right, stroke = INK) {
    const p = (x, y, zz) => P(x, y, zz);
    poly(c, [p(gx, gy + h, z), p(gx + w, gy + h, z), p(gx + w, gy + h, z + ht), p(gx, gy + h, z + ht)], left, stroke);
    poly(c, [p(gx + w, gy, z), p(gx + w, gy + h, z), p(gx + w, gy + h, z + ht), p(gx + w, gy, z + ht)], right, stroke);
    poly(c, [p(gx, gy, z + ht), p(gx + w, gy, z + ht), p(gx + w, gy + h, z + ht), p(gx, gy + h, z + ht)], top, stroke);
  }
  const cellQuad = (wx, wy, i = 0) => [PW(wx + i, wy + i), PW(wx + 1 - i, wy + i), PW(wx + 1 - i, wy + 1 - i), PW(wx + i, wy + 1 - i)];

  // ---------- Dünya nesneleri ----------
  const WALLC = ["#e9d8b8", "#d9b99a", "#c9d6c2", "#e3c6a8", "#d8cfc0", "#e8c9c0"], ROOFC = ["#b2442f", "#8f3a2a", "#a65a3a", "#6c4a3a"];
  const APC = ["#d8d0c2", "#c8b8a0", "#b9c1c6", "#d6c0a8"], SHOPC = [["#2f6fa8", "#f4f0e6"], ["#c2733c", "#f6e2b8"], ["#2f7a4a", "#f4f0e6"], ["#b8322a", "#f4f0e6"]];
  function windowsOn(c, o, ht, floorH, south) { // ön (güney) ve yan (doğu) yüzlere pencere
    const gx = o.x - LX, gy = o.y - LY;
    for (let f = 0; f * floorH + 10 < ht - 4; f++) {
      const z0 = f * floorH + 10, z1 = z0 + Math.min(12, floorH - 8);
      for (let i = 0; i < o.w; i++) { if (south && f === 0 && i === Math.floor(o.w / 2)) continue; const a = gx + i + 0.3, b = gx + i + 0.7, y = gy + o.h; poly(c, [P(a, y, z0), P(b, y, z0), P(b, y, z1), P(a, y, z1)], (i + f) % 3 ? "#9ec8d8" : "#f2e2a8"); }
      for (let j = 0; j < o.h; j++) { const a = gy + j + 0.3, b = gy + j + 0.7, x = gx + o.w; poly(c, [P(x, a, z0), P(x, b, z0), P(x, b, z1), P(x, a, z1)], (j + f) % 3 ? "#86b0c0" : "#e0d098"); }
    }
  }
  function drawObj(c, o) {
    const gx = o.x - LX, gy = o.y - LY, v = Math.floor((o.v || 0) * 1000);
    if (o.type === "tree") {
      const [X, Y] = P(gx + 0.5, gy + 0.5);
      c.fillStyle = "rgba(20,30,10,.3)"; c.beginPath(); c.ellipse(X, Y, 12, 6, 0, 0, 7); c.fill();
      R(c, X - 3, Y - 18, 6, 18, INK); R(c, X - 2, Y - 18, 4, 17, "#6b4226");
      const g = ["#3f7a2e", "#4f8a36", "#356a28"][v % 3];
      for (const [dx, dy, r, col] of [[0, -30, 15, sh(g, -0.2)], [-6, -26, 10, g], [6, -34, 10, sh(g, 0.12)], [0, -38, 9, sh(g, 0.2)]]) {
        c.fillStyle = INK; c.beginPath(); c.arc(X + dx, Y + dy, r + 1, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(X + dx, Y + dy, r, 0, 7); c.fill();
      }
    } else if (o.type === "lamp") {
      const [X, Y] = P(gx + 0.5, gy + 0.5); R(c, X - 1, Y - 42, 3, 42, INK); R(c, X - 5, Y - 46, 11, 6, INK); R(c, X - 4, Y - 45, 9, 4, "#f2d77a");
    } else if (o.type === "bench") {
      box(c, gx + 0.15, gy + 0.35, 0.7, 0.3, 6, 3, "#a8743f", "#7a4a2a", "#5e3a22");
      box(c, gx + 0.15, gy + 0.3, 0.7, 0.06, 9, 9, "#a8743f", "#7a4a2a", "#5e3a22");
    } else if (o.type === "house") {
      const ht = o.floors * 26 + 8, wall = WALLC[v % WALLC.length], roof = ROOFC[v % ROOFC.length];
      box(c, gx + 0.1, gy + 0.1, o.w - 0.2, o.h - 0.2, 0, ht, wall, wall, sh(wall, -0.15));
      windowsOn(c, { ...o, x: o.x + 0.1, y: o.y + 0.1, w: o.w - 0.2, h: o.h - 0.2 }, ht, 26, true);
      const dx = gx + Math.floor(o.w / 2) + 0.3, y = gy + o.h - 0.1; poly(c, [P(dx, y, 0), P(dx + 0.4, y, 0), P(dx + 0.4, y, 18), P(dx, y, 18)], "#6b4226");
      // Kırma çatı (sırt doğu-batı)
      const a = gx, b = gx + o.w, n = gy, s2 = gy + o.h, m = gy + o.h / 2, rz = ht + 10 + o.h * 5;
      poly(c, [P(a, n, ht), P(b, n, ht), P(b - 0.3, m, rz), P(a + 0.3, m, rz)], sh(roof, -0.25));
      poly(c, [P(b, n, ht), P(b, s2, ht), P(b - 0.3, m, rz)], sh(roof, -0.12));
      poly(c, [P(a, s2, ht), P(b, s2, ht), P(b - 0.3, m, rz), P(a + 0.3, m, rz)], roof);
      for (let k = 1; k < 4; k++) { const t2 = k / 4; poly(c, [P(a + 0.3 * t2, s2 - (s2 - m) * t2, ht + (rz - ht) * t2), P(b - 0.3 * t2, s2 - (s2 - m) * t2, ht + (rz - ht) * t2)], null, sh(roof, -0.3)); }
    } else if (o.type === "apart") {
      const ht = o.floors * 24 + 10, wall = APC[v % APC.length];
      box(c, gx + 0.1, gy + 0.1, o.w - 0.2, o.h - 0.2, 0, ht, sh(wall, -0.3), wall, sh(wall, -0.15));
      windowsOn(c, { ...o, x: o.x + 0.1, y: o.y + 0.1, w: o.w - 0.2, h: o.h - 0.2 }, ht, 24, true);
      box(c, gx + 0.1, gy + 0.1, o.w - 0.2, o.h - 0.2, ht, 4, "#8a8278", "#a89f92", "#8a8278");
      const dx = gx + Math.floor(o.w / 2) + 0.25, y = gy + o.h - 0.1; poly(c, [P(dx, y, 0), P(dx + 0.5, y, 0), P(dx + 0.5, y, 20), P(dx, y, 20)], "#5a4a3a");
    } else if (o.type === "shop") {
      const ht = 44, wall = WALLC[(v + 2) % WALLC.length], [aw, aw2] = SHOPC[v % SHOPC.length];
      box(c, gx + 0.1, gy + 0.1, o.w - 0.2, o.h - 0.2, 0, ht, "#a89f92", wall, sh(wall, -0.15));
      const y = gy + o.h - 0.1;
      for (let i = 0; i < o.w; i++) poly(c, [P(gx + i + 0.2, y, 4), P(gx + i + 0.8, y, 4), P(gx + i + 0.8, y, 24), P(gx + i + 0.2, y, 24)], "#bfe0e8");
      for (let i = 0; i < (o.w - 0.2) * 4; i++) { const a = gx + 0.1 + i / 4; poly(c, [P(a, y, 30), P(a + 0.25, y, 30), P(a + 0.25, y + 0.35, 24), P(a, y + 0.35, 24)], i % 2 ? aw : aw2); }
      poly(c, [P(gx + 0.3, y, 34), P(gx + o.w - 0.3, y, 34), P(gx + o.w - 0.3, y, 42), P(gx + 0.3, y, 42)], aw);
      box(c, gx + 0.1, gy + 0.1, o.w - 0.2, o.h - 0.2, ht, 3, "#8a8278", "#a89f92", "#8a8278");
      const goods = [["#c2733c", "#e2b46c"], ["#d9452f", "#5fbf5a"], ["#e8c070", "#c88a3c"]][v % 3];
      for (let i = 0; i < o.w - 0.2; i += 0.5) box(c, gx + 0.15 + i, y + 0.05, 0.4, 0.3, 0, 8, goods[(i * 2) % 2], sh(goods[0], -0.2), sh(goods[0], -0.3));
    }
  }

  // ---------- Sabit katmanlar: zemin + arka nesneler + dükkân (bg), ön nesneler (fg) ----------
  let bg = null, fgW = null, cacheKey = "";
  const owns = (c, r) => MK.owns(c, r);
  const isFront = o => o.y >= LY + MK.ROWS || o.x >= LX + MK.COLS;
  function drawGround(c) {
    for (let wy = 0; wy < WH; wy++) for (let wx = 0; wx < WW; wx++) {
      const cell = W.cells[wy][wx], gx = wx - LX, gy = wy - LY;
      let col;
      if (cell.t === "road") col = "#4d4a47";
      else if (cell.t === "walk") col = (wx + wy) % 2 ? "#d2cabb" : "#c8c0b0";
      else if (cell.t === "park") col = (wx + wy) % 2 ? "#79a84a" : "#72a044";
      else if (cell.t === "garden") col = "#86b356";
      else if (cell.t === "lot") { if (owns(gx, gy)) continue; col = MK.buyable(gx, gy) ? ((wx + wy) % 2 ? "#a8a660" : "#a2a05a") : (wx + wy) % 2 ? "#8a9a52" : "#839449"; }
      else col = (wx + wy) % 2 ? "#6f9e45" : "#6a9842";
      poly(c, cellQuad(wx, wy), col, null);
      if (cell.t === "walk") poly(c, cellQuad(wx, wy), null, "rgba(120,110,95,.35)");
      if (cell.t === "lot" && hash(wx, wy) > 0.75) { const [X, Y] = PW(wx + 0.5, wy + 0.5); R(c, X - 3, Y, 5, 2, "#a08a5c"); }
    }
    // Şerit çizgileri: iki şeritli yolların ortasında
    for (let i = 0; i < ROAD_Y.length; i += 2) { const y = ROAD_Y[i] + 1; for (let x = 0; x < WW; x += 2) if (!ROAD_X.includes(x)) poly(c, [PW(x + 0.2, y - 0.04), PW(x + 0.8, y - 0.04), PW(x + 0.8, y + 0.04), PW(x + 0.2, y + 0.04)], "#e8e2c8", null); }
    for (let i = 0; i < ROAD_X.length; i += 2) { const x = ROAD_X[i] + 1; for (let y = 0; y < WH; y += 2) if (!ROAD_Y.includes(y)) poly(c, [PW(x - 0.04, y + 0.2), PW(x + 0.04, y + 0.2), PW(x + 0.04, y + 0.8), PW(x - 0.04, y + 0.8)], "#e8e2c8", null); }
    // Yaya geçitleri (bizim adanın önünde)
    for (let k = 0; k < 6; k++) poly(c, [PW(LX + MK.COLS - 3 + k * 0.33, 27), PW(LX + MK.COLS - 3 + k * 0.33 + 0.18, 27), PW(LX + MK.COLS - 3 + k * 0.33 + 0.18, 29), PW(LX + MK.COLS - 3 + k * 0.33, 29)], "#e8e2c8", null);
  }
  function drawStatic() {
    const s = G.save, ROWS = MK.ROWS, COLS = MK.COLS;
    if (!bg) { bg = MK.makeCanvas(BW, BH); fgW = MK.makeCanvas(BW, BH); }
    const c = bg.getContext("2d"), f = fgW.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; f.clearRect(0, 0, BW, BH);
    R(c, 0, 0, BW, BH, "#6f9e45");
    drawGround(c);
    // Dükkân zemini ve halılar
    c.save(); isoMatrix(c);
    for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) if (owns(col, r)) MK.drawFloorTile(c, MK.floorAt(col, r), FX + col * T, FY + r * T, col, r);
    s.carpets.forEach(k => { const [w, h] = MK.carpetSize(k); MK.drawCarpet(c, k.kind, FX + k.x * T, FY + k.y * T, w * T, h * T); });
    c.fillStyle = "rgba(0,0,0,.18)";
    for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) if (owns(col, r)) {
      if (!owns(col, r - 1)) c.fillRect(FX + col * T, FY + r * T, T, 8);
      if (!owns(col - 1, r)) c.fillRect(FX + col * T, FY + r * T, 8, T);
    }
    c.restore();
    for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) if (owns(col, r)) {
      if (!owns(col, r + 1)) poly(c, [P(col, r + 1), P(col + 1, r + 1), P(col + 1, r + 1, -8), P(col, r + 1, -8)], "#7a5232", null);
      if (!owns(col + 1, r)) poly(c, [P(col + 1, r), P(col + 1, r + 1), P(col + 1, r + 1, -8), P(col + 1, r, -8)], "#5e3b22", null);
    }
    const d = G.door(), dr = d.row + 1;
    poly(c, [P(d.col + 0.1, dr + 0.05), P(d.col + 0.9, dr + 0.05), P(d.col + 0.9, dr + 0.75), P(d.col + 0.1, dr + 0.75)], "#a8322a");
    poly(c, [P(d.col + 0.25, dr + 0.2), P(d.col + 0.75, dr + 0.2), P(d.col + 0.75, dr + 0.6), P(d.col + 0.25, dr + 0.6)], "#c9a24a", null);
    // Dünya nesneleri: arkadakiler zemine, öndekiler (güney/doğu) ön katmana
    const sorted = W.objs.slice().sort((a, b) => (a.x + a.w + a.y + a.h) - (b.x + b.w + b.y + b.h));
    sorted.filter(o => !isFront(o)).forEach(o => drawObj(c, o));
    sorted.filter(isFront).forEach(o => drawObj(f, o));
    // Duvarlar: sahip olunan her parselin kuzeyi/batısı dükkân değilse o kenara duvar
    const back = MK.makeCanvas(COLS * T, 112), bc = back.getContext("2d");
    MK.drawWall(bc, s.wall, 0, COLS * T);
    (s.wallDeco || []).forEach((id, i) => { if (id) MK.drawWallItem(bc, id, MK.WALL_SLOT * i + 32); });
    MK.drawWallDeco(bc, 0, COLS * T);
    MK.STATIONS.forEach(st => MK.drawSign(bc, st.kind, st.col * T + 8, 76));
    const plain = MK.makeCanvas(COLS * T, 112); MK.drawWall(plain.getContext("2d"), s.wall, 0, COLS * T);
    const side = MK.makeCanvas(ROWS * T, 112), scx = side.getContext("2d");
    MK.drawWall(scx, s.wall, 0, ROWS * T);
    for (let k = 0; k < 3; k++) MK.drawWallItem(scx, "pencere", k * 128 + 64);
    const capC = "#e9dcc0";
    for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
      if (!owns(col, r)) continue;
      if (!owns(col, r - 1)) {
        c.save(); c.setTransform(IW / T, IH / T, 0, WALLH / 112, ox - r * IW, oy + r * IH - WALLH);
        c.drawImage(r === 0 ? back : plain, col * T, 0, T, 112, col * T, 0, T, 112); c.restore();
        poly(c, [P(col, r, WALLH), P(col + 1, r, WALLH), P(col + 1.18, r - 0.18, WALLH), P(col - 0.18, r - 0.18, WALLH)], capC, null);
        if (!owns(col + 1, r) || owns(col + 1, r - 1)) poly(c, [P(col + 1, r, 0), P(col + 1, r, WALLH), P(col + 1.18, r - 0.18, WALLH), P(col + 1.18, r - 0.18, 0)], sh(capC, -0.25));
      }
      if (!owns(col - 1, r)) {
        c.save(); c.setTransform(-IW / T, IH / T, 0, WALLH / 112, ox + col * IW, oy + col * IH - WALLH);
        c.drawImage(side, r * T, 0, T, 112, r * T, 0, T, 112);
        c.fillStyle = "rgba(40,20,10,.16)"; c.fillRect(r * T, 0, T, 112); c.restore();
        poly(c, [P(col, r, WALLH), P(col, r + 1, WALLH), P(col - 0.18, r + 1.18, WALLH), P(col - 0.18, r - 0.18, WALLH)], sh(capC, -0.08), null);
        if (!owns(col, r + 1) || owns(col - 1, r + 1)) poly(c, [P(col, r + 1, 0), P(col, r + 1, WALLH), P(col - 0.18, r + 1.18, WALLH), P(col - 0.18, r + 1.18, 0)], sh(capC, -0.15));
      }
    }
    // Dükkân tabelası (kapının üstünde, sokağa bakan)
    const [SX, SY] = P(d.col + 0.5, d.row + 1, 30);
    R(c, SX - 40, SY - 14, 80, 16, INK); R(c, SX - 39, SY - 13, 78, 14, "#2f6b45"); R(c, SX - 39, SY - 13, 78, 2, "#c9a24a");
    c.fillStyle = "#f4ead0"; c.font = "bold 9px sans-serif"; c.textAlign = "center"; c.fillText("KIRAATHANE", SX, SY - 3);
    cacheKey = G.version + ":" + Object.keys(s.parcels).length;
  }

  // ---------- Hareketli dünya: yayalar ve arabalar ----------
  const peds = [], cars = [];
  const WALK_LINES = [ // [yatay?, sabit koordinat (dünya), başlangıç, bitiş]
    // (dükkânın ve arka binaların ARKASINDAKİ kaldırımlar yok: orada yürüyen duvarın üstüne çizilirdi)
    [true, LY + MK.ROWS + 0.5, LX - 6, LX + MK.COLS + 6], [true, 29.5, 3, 56], [true, 10.5, 3, 56],
    [false, LX + MK.COLS + 0.5, 3, 38], [false, 45.5, 3, 38], [false, 14.5, 3, 38], [true, 38.5, 3, 56],
  ];
  const LANES = [[true, 27.5, -1], [true, 28.5, 1], [false, 43.5, 1], [false, 44.5, -1], [true, 11.5, -1], [true, 12.5, 1], [false, 15.5, 1], [false, 16.5, -1]];
  let pedId = 0;
  function spawnPed(anywhere) {
    const L = WALK_LINES[Math.floor(Math.random() * WALK_LINES.length)], dir = Math.random() < 0.5 ? 1 : -1;
    const a = dir > 0 ? L[2] : L[3], b = dir > 0 ? L[3] : L[2], t = anywhere ? Math.random() : 0, along = a + (b - a) * t;
    const off = (Math.random() - 0.5) * 0.5;
    peds.push({ h: L[0], fix: L[1] + off, pos: along, end: b, dir, speed: 1.4 + Math.random() * 0.8, walk: Math.random(), look: MK.customerLook(5000 + pedId++ * 13) });
  }
  function spawnCar(anywhere) {
    const L = LANES[Math.floor(Math.random() * LANES.length)], len = L[0] ? WW : WH, start = L[2] > 0 ? -2 : len + 2;
    const pos = anywhere ? Math.random() * len : start;
    cars.push({ h: L[0], fix: L[1], pos, dir: L[2], speed: 4 + Math.random() * 3, end: L[2] > 0 ? len + 2 : -2, col: ["#c23b2c", "#2f5fa8", "#e8c040", "#f4f0e6", "#3a3a3e", "#2f7a4a"][Math.floor(Math.random() * 6)], taxi: Math.random() < 0.3 });
  }
  for (let i = 0; i < 22; i++) spawnPed(true);
  for (let i = 0; i < 6; i++) spawnCar(true);
  let lastT = null, pedT = 0, carT = 0;
  function updateLife(now) {
    const dt = lastT == null ? 0 : Math.min(0.1, now - lastT); lastT = now;
    pedT -= dt; carT -= dt;
    if (pedT <= 0 && peds.length < 30) { spawnPed(false); pedT = 0.8 + Math.random() * 1.6; }
    if (carT <= 0 && cars.length < 8) { spawnCar(false); carT = 2 + Math.random() * 4; }
    for (const p of peds) { p.pos += p.dir * p.speed * dt; p.walk += dt; if ((p.end - p.pos) * p.dir < 0) p.gone = true; }
    for (const k of cars) { k.pos += k.dir * k.speed * dt; if ((k.end - k.pos) * k.dir < 0) k.gone = true; }
    for (const arr of [peds, cars]) for (let i = arr.length - 1; i >= 0; i--) if (arr[i].gone) arr.splice(i, 1);
  }
  function drawCar(c, k) {
    const wx = k.h ? k.pos : k.fix, wy = k.h ? k.fix : k.pos, gx = wx - LX, gy = wy - LY;
    const L = k.h ? [1.7, 0.8] : [0.8, 1.7], x = gx - L[0] / 2, y = gy - L[1] / 2, col = k.taxi ? "#f2c43a" : k.col;
    c.fillStyle = "rgba(0,0,0,.3)"; poly(c, [P(x, y), P(x + L[0], y), P(x + L[0], y + L[1]), P(x, y + L[1])], "rgba(0,0,0,.25)", null);
    box(c, x, y, L[0], L[1], 3, 9, col, sh(col, -0.15), sh(col, -0.3));
    const cx = k.h ? x + 0.4 : x + 0.1, cy = k.h ? y + 0.1 : y + 0.4;
    box(c, cx, cy, k.h ? 0.9 : 0.6, k.h ? 0.6 : 0.9, 12, 7, sh(col, 0.15), "#9ec8d8", "#86b0c0");
  }

  // ---------- Eşyalar ----------
  function drawStation(c, st, t) {
    const x = st.col, y = st.row;
    if (st.kind === "cay") { // 2 parsel: iki semaver + bardaklar
      box(c, x + 0.05, y + 0.05, 1.9, 0.9, 0, 26, "#d6cfc2", "#7a4a2a", "#5e3a22");
      for (const [k, gx] of [[0, x + 0.4], [1, x + 0.95]]) {
        const [X, Y] = P(gx, y + 0.45, 26);
        R(c, X - 8, Y - 26, 16, 26, INK); const pal = ["#7a3818", "#b8622f", "#eaa46a", "#c2733c", "#8f4420"];
        for (let i = 0; i < 14; i++) R(c, X - 7 + i, Y - 25, 1, 24, pal[Math.min(4, Math.floor(i / 3))]);
        R(c, X - 5, Y - 34, 10, 8, INK); R(c, X - 4, Y - 33, 8, 6, "#fbf8f2"); R(c, X - 4, Y - 31, 8, 2, "#c23b2c");
        const q = (t * 0.7 + k * 0.5) % 1; c.fillStyle = `rgba(255,255,255,${0.6 * (1 - q)})`; c.fillRect(X - 1, Y - 40 - q * 12, 2, 3);
      }
      const g = MK.icon("cay", "Tavşan kanı"); for (const gx of [1.45, 1.75]) { const [X, Y] = P(x + gx, y + 0.7, 26); c.drawImage(g, X - 10, Y - 17); }
    } else {
      box(c, x + 0.05, y + 0.05, 1.9, 0.9, 0, 26, "#c9d2d6", "#6b4226", "#54331d");
      box(c, x + 0.15, y + 0.15, 1.0, 0.6, 26, 12, "#a9b3b8", "#7d878c", "#6a7378");
      R(c, ...P(x + 1.0, y + 0.75, 31), 3, 3, Math.floor(t * 2) % 2 ? "#e0503c" : "#7a2a20");
      const ic = MK.icon("tost", "Kaşarlı"); const [X, Y] = P(x + 1.55, y + 0.55, 26); c.drawImage(ic, X - 12, Y - 14); c.drawImage(ic, X - 12, Y - 19);
    }
  }
  function drawTable(c, t) {
    const k = MK.TABLES[t.kind] || MK.TABLES.ahsap, w = 1, h = 1, x = t.x + 0.06, y = t.y + 0.06, W = w - 0.12, H = h - 0.12;
    for (const [lx, ly] of [[x + 0.04, y + 0.04], [x + W - 0.16, y + 0.04], [x + 0.04, y + H - 0.16], [x + W - 0.16, y + H - 0.16]]) box(c, lx, ly, 0.12, 0.12, 0, 17, k.leg, sh(k.leg, -0.1), sh(k.leg, -0.25));
    box(c, x, y, W, H, 17, 5, k.top, k.face, sh(k.face, -0.2));
    if (k.felt) poly(c, [P(x + 0.15, y + 0.15, 22), P(x + W - 0.15, y + 0.15, 22), P(x + W - 0.15, y + H - 0.15, 22), P(x + 0.15, y + H - 0.15, 22)], k.felt, sh(k.felt, -0.3));
    if (k.marble) for (let i = 0; i < 5; i++) { const [X, Y] = P(x + 0.2 + i * W / 6, y + 0.3 + (i % 2) * 0.3, 22); R(c, X, Y, 4, 1, "#cfc8bb"); }
  }
  function drawChairBack(c, ch, k) {
    const x = ch.x, y = ch.y, z = 9, ht = 20;
    const b = { r: [x + 0.2, y + 0.22, 0.09, 0.56], l: [x + 0.71, y + 0.22, 0.09, 0.56], d: [x + 0.22, y + 0.2, 0.56, 0.09], u: [x + 0.22, y + 0.71, 0.56, 0.09] }[ch.dir];
    box(c, b[0], b[1], b[2], b[3], z, ht, k.a, k.b, sh(k.b, -0.15));
    if (k.seat !== "wood") { const [X, Y] = P(b[0] + b[2] / 2, b[1] + b[3] / 2, z + 12); R(c, X - 3, Y - 4, 6, 7, k.w); }
  }
  function drawChairSeat(c, ch, k) {
    const x = ch.x + 0.22, y = ch.y + 0.22;
    for (const [lx, ly] of [[x, y], [x + 0.48, y], [x, y + 0.48], [x + 0.48, y + 0.48]]) box(c, lx, ly, 0.08, 0.08, 0, 9, k.b, k.b, sh(k.b, -0.2), null);
    box(c, x, y, 0.56, 0.56, 9, 3, k.seat === "wood" ? k.a : k.w, k.b, sh(k.b, -0.2));
  }
  const SITTING = ["sit", "wait", "eat"];
  const matches = (c, it) => c.order.kind === it.kind && c.order.variant === it.variant;
  function personAt(c, look, dir, frame, seated, X, Y) {
    const spr = MK.person(look, dir, frame, seated);
    c.drawImage(spr, Math.round(X - 12), Math.round(Y - spr.height + 1));
  }
  function shadow(c, X, Y) { c.fillStyle = "rgba(20,10,5,.25)"; c.beginPath(); c.ellipse(X, Y, 9, 4, 0, 0, Math.PI * 2); c.fill(); }

  Iso.draw = function (c, now, overlay) {
    const s = G.save;
    if (cacheKey !== G.version + ":" + Object.keys(s.parcels).length) drawStatic();
    if (!cam.user) fitCam();
    clampCam(); updateLife(now);
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false;
    R(c, 0, 0, MK.W, MK.H, "#6f9e45");
    c.setTransform(cam.z, 0, 0, cam.z, -cam.x * cam.z, -cam.y * cam.z); c.imageSmoothingEnabled = false;
    c.drawImage(bg, 0, 0);
    const list = [];
    MK.STATIONS.forEach(st => list.push({ k: st.col + st.w / 2 + st.row + st.h / 2, f: () => {
      drawStation(c, st, now);
      MK.drops("s" + st.kind).forEach((it, i) => { const [X, Y] = P(st.col + 0.5 + i * 0.7, st.row + 0.7, 26); const ic = MK.icon(it.kind, it.variant); c.drawImage(ic, X - ic.width / 2, Y - ic.height); });
    } }));
    s.tables.forEach((t, i) => {
      list.push({ k: t.x + t.y + 1, f: () => {
        drawTable(c, t);
        const seated = G.customers.filter(cu => cu.table === i && SITTING.includes(cu.state));
        if (seated.length) { const [X, Y] = P(t.x + 0.5, t.y + 0.5, 22); MK.drawGame(c, X - 12, Y - 3, i % 2); }
        for (const cu of seated) if (cu.state === "eat" && cu.item) {
          const ch = s.chairs[cu.seat], [fx, fy] = MK.chairFacing(ch), ic = MK.icon(cu.item.kind, cu.item.variant);
          const [X, Y] = P(fx + 0.5 + (ch.x - fx) * 0.3, fy + 0.5 + (ch.y - fy) * 0.3, 22); c.drawImage(ic, X - ic.width / 2, Y - ic.height + 4);
        }
        MK.drops("t" + i).forEach((it, k) => { const ic = MK.icon(it.kind, it.variant), [X, Y] = P(t.x + 0.3 + k * 0.4, t.y + 0.5, 22); c.drawImage(ic, X - ic.width / 2, Y - ic.height + 4); });
      } });
    });
    s.chairs.forEach((ch, i) => {
      const k = MK.CHAIRS[ch.kind] || MK.CHAIRS.ahsap, cu = G.customers.find(cu => cu.seat === i && SITTING.includes(cu.state));
      const front = ch.dir === "l" || ch.dir === "u";
      list.push({ k: ch.x + ch.y + 1, f: () => {
        if (!front) drawChairBack(c, ch, k);
        drawChairSeat(c, ch, k);
        if (cu) { const [X, Y] = P(ch.x + 0.5, ch.y + 0.5, 12); personAt(c, cu.look, MK.DIRNAME[ch.dir], 0, true, X, Y + 6); }
        if (front) drawChairBack(c, ch, k);
      } });
    });
    const walkerAt = (gx, gy, look, dir, fr, extra) => list.push({ k: gx + gy + 0.3, f: () => {
      const [X, Y] = P(gx, gy); shadow(c, X, Y);
      if (extra && dir === "up") extra(X, Y);
      personAt(c, look, dir, fr, false, X, Y);
      if (extra && dir !== "up") extra(X, Y);
    } });
    const walker = (ent, look, moving, extra) => { const [gx, gy] = gridOf(ent.x, ent.y); walkerAt(gx, gy, look, ent.dir, moving ? Math.floor(ent.walk * 8) % 4 : 0, extra); };
    for (const cu of G.customers) if (!(cu.delay > 0) && !SITTING.includes(cu.state)) walker(cu, cu.look, true);
    for (const p of peds) {
      const wx = p.h ? p.pos : p.fix, wy = p.h ? p.fix : p.pos;
      walkerAt(wx - LX, wy - LY, p.look, p.h ? (p.dir > 0 ? "right" : "left") : (p.dir > 0 ? "down" : "up"), Math.floor(p.walk * 7) % 4);
    }
    for (const k of cars) { const wx = k.h ? k.pos : k.fix, wy = k.h ? k.fix : k.pos; list.push({ k: wx - LX + wy - LY, f: () => drawCar(c, k) }); }
    const w = G.worker;
    walker(w, MK.workerLook, !!(w.path || w.moving), (X, Y) => {
      if (!w.hand) return;
      const off = { down: [0, -14], up: [0, -18], right: [9, -15], left: [-9, -15] }[w.dir];
      const ic = MK.icon(w.hand.kind, w.hand.variant), x = Math.round(X + off[0]), y = Math.round(Y + off[1]);
      R(c, x - 12, y - 1, 24, 4, INK); R(c, x - 11, y, 22, 2, "#b9c2c6"); R(c, x - 11, y, 22, 1, "#e6eef0");
      c.drawImage(ic, x - Math.floor(ic.width / 2), y - ic.height + 2);
    });
    list.sort((a, b) => a.k - b.k).forEach(e => e.f());
    c.drawImage(fgW, 0, 0);
    for (const cu of G.customers) {
      if (cu.state !== "wait") continue;
      const ch = s.chairs[cu.seat], [X, Y] = P(ch.x + 0.5, ch.y + 0.5, 12);
      MK.drawBubble(c, X, Y - 30, cu.order.kind, cu.order.variant, cu.patience, !!(w.hand && matches(cu, w.hand)));
    }
    if (overlay) { c.save(); isoMatrix(c); overlay(c); c.restore(); }
    c.setTransform(1, 0, 0, 1, 0, 0);
  };

  // Klavye: ekrana göre yön (yukarı = ekranda yukarı)
  Iso.moveVec = (sx, sy) => [sx + sy, sy - sx];
})();
