// İkinci görünüm: Cafeland tarzı izometrik çizim. Oyun mantığı ve kayıt aynı; sadece çizim ve tıklama dönüşümü farklı.
// Izgara (gx, gy) -> ekran: X = ox + (gx - gy) * IW, Y = oy + (gx + gy) * IH
// (Parsel parsel açık dünya sürümü yedekte: web/oyun_parsel_acikdunya/)
var MK = window.MK || (window.MK = {});
(function () {
  "use strict";
  const T = MK.TILE, FX = MK.FX, FY = MK.FY, R = MK.R, INK = "#2a1a12";
  const IW = 24, IH = 12, WALLH = 84;
  const G = MK.G;
  const Iso = MK.Iso = { on: false };
  try { Iso.on = localStorage.getItem("mk_view") === "iso"; } catch (e) { }
  Iso.toggle = function () { Iso.on = !Iso.on; try { localStorage.setItem("mk_view", Iso.on ? "iso" : "top"); } catch (e) { } cacheKey = ""; };

  let ox = 480, oy = 100;
  function origin() {
    const s = G.save;
    ox = Math.round(480 - (s.roomW - MK.ROWS) * IW / 2);
    oy = Math.round(96 + (MK.COLS - s.roomW) * IH / 2);
  }
  const P = Iso.screen = (gx, gy, z = 0) => [ox + (gx - gy) * IW, oy + (gx + gy) * IH - z];
  // Üstten piksel <-> ızgara
  const gridOf = (x, y) => [(x - FX) / T, (y - FY - 6) / T];
  Iso.toTop = function (X, Y) {
    const a = (X - ox) / IW, b = (Y - oy) / IH;
    return [FX + (a + b) / 2 * T, FY + (b - a) / 2 * T];
  };
  // Üstten çizimi izometriye taşıyan afin dönüşüm (zemin, halı, dekor kılavuzu için)
  function isoMatrix(c) {
    const a = IW / T, b = IH / T;
    c.setTransform(a, b, -a, b, ox - a * FX + a * FY, oy - b * FX - b * FY);
  }
  Iso.screenOfTop = (x, y) => { const [gx, gy] = [(x - FX) / T, (y - FY) / T]; return P(gx, gy); };

  function poly(c, pts, fill, stroke = INK) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke(); }
  }
  // İzometrik kutu: taban (gx,gy) w x h, yükseklik z..z+ht. Görünen yüzler: üst, ön-sol, ön-sağ
  function box(c, gx, gy, w, h, z, ht, top, left, right, stroke = INK) {
    const p = (x, y, zz) => P(x, y, zz);
    poly(c, [p(gx, gy + h, z), p(gx + w, gy + h, z), p(gx + w, gy + h, z + ht), p(gx, gy + h, z + ht)], left, stroke);
    poly(c, [p(gx + w, gy, z), p(gx + w, gy + h, z), p(gx + w, gy + h, z + ht), p(gx + w, gy, z + ht)], right, stroke);
    poly(c, [p(gx, gy, z + ht), p(gx + w, gy, z + ht), p(gx + w, gy + h, z + ht), p(gx, gy + h, z + ht)], top, stroke);
  }
  const sh = MK.shade;

  // ---------- Sabit katman: dışarısı (Unity sahnesindeki gibi çim, yol, kaldırım), zemin, halılar, arka duvarlar ----------
  // Çerçeve: dört yanda ahşap çatkı. Arkada yüksek duvar + direkler + başlık kirişi, önde alçak lambri duvar ve ortada kapı.
  const WOOD = "#4a2c18", WOOD_L = "#6e4528", WOOD_D = "#2e1a0e", FRONTH = 22, TH = 0.22;
  let bg = null, cacheKey = "";
  // Üstten koordinatta (gx, gy) dikdörtgen doldur: isoMatrix açıkken
  const TR = (c, gx, gy, w, h, col) => { c.fillStyle = col; c.fillRect(FX + gx * T, FY + gy * T, w * T, h * T); };
  function drawGround(c, W, ROWS) {
    // Çim
    R(c, 0, 0, MK.W, MK.H, "#7aa84c");
    for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? "rgba(255,255,200,.05)" : "rgba(20,60,10,.06)"; c.beginPath(); c.ellipse(MK.hash(i, 1) * MK.W, MK.hash(i, 2) * MK.H, 40 + MK.hash(i, 3) * 70, 14 + MK.hash(i, 4) * 20, 0, 0, Math.PI * 2); c.fill(); }
    for (let i = 0; i < 700; i++) R(c, Math.floor(MK.hash(i, 3) * MK.W), Math.floor(MK.hash(i, 8) * MK.H), 2, 1, i % 3 ? "#86b358" : "#6c9a42");
    c.save(); isoMatrix(c);
    // Arkadaki iki yol (arka duvarların gerisinde) ve kaldırımları
    const roads = [[-40, -8.6, 100, 4.6, "h"], [-8.6, -40, 4.6, 100, "v"]];
    for (const [x, y, w, h] of roads) { TR(c, x - (w > 50 ? 0 : 2.2), y - (h > 50 ? 0 : 2.2), w + (w > 50 ? 0 : 4.4), h + (h > 50 ? 0 : 4.4), "#cfc9bc"); }
    for (const [x, y, w, h, o] of roads) {
      TR(c, x, y, w, h, "#3c3e44");
      for (let i = 0; i < 400; i++) { c.fillStyle = i % 2 ? "#44464c" : "#35373c"; c.fillRect(FX + (x + MK.hash(i, 5, o === "h" ? 1 : 2) * w) * T, FY + (y + MK.hash(i, 6, o === "h" ? 1 : 2) * h) * T, 3, 2); }
      for (let k = -40; k < 60; k += 2.2) o === "h" ? TR(c, k, y + h / 2 - 0.05, 1, 0.1, "#e8e4da") : TR(c, x + w / 2 - 0.05, k, 0.1, 1, "#e8e4da");
    }
    TR(c, -8.6, -8.6, 4.6, 4.6, "#3c3e44");
    // Kaldırım taşı derzleri
    c.fillStyle = "rgba(120,112,98,.45)";
    for (let k = -40; k < 60; k += 0.5) { c.fillRect(FX + k * T, FY - 4 * T, 1, 1.8 * T); c.fillRect(FX - 4 * T, FY + k * T, 1.8 * T, 1); }
    for (let k = -4; k < -2; k += 0.5) { c.fillRect(FX - 40 * T, FY + k * T, 100 * T, 1); c.fillRect(FX + k * T, FY - 40 * T, 1, 100 * T); }
    TR(c, -2.2, -2.2, W + 40, 2.2, "#7aa84c"); TR(c, -2.2, -2.2, 2.2, ROWS + 40, "#7aa84c");
    // Önde kaldırım ve kapıya giden taş yol
    TR(c, -2.2, ROWS + 2.6, W + 40, 1.8, "#cfc9bc");
    const d = G.door(); TR(c, d.col, ROWS, 1, 2.6, "#c2bcae");
    c.fillStyle = "rgba(120,112,98,.45)";
    for (let k = -2; k < W + 30; k += 0.5) c.fillRect(FX + k * T, FY + (ROWS + 2.6) * T, 1, 1.8 * T);
    for (let k = 0; k < 2.6; k += 0.5) c.fillRect(FX + d.col * T, FY + (ROWS + k) * T, T, 1);
    c.restore();
  }
  // İzometrik yüzeye (gx sabit ya da gy sabit) dikey ahşap çıta çizgisi
  const vline = (c, a, b, col) => poly(c, [a, b], null, col);
  function drawStatic() {
    const s = G.save, ROWS = MK.ROWS, W = s.roomW;
    if (!bg) bg = MK.makeCanvas(MK.W, MK.H);
    const c = bg.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false;
    drawGround(c, W, ROWS);
    // Kilitli genişleme alanı (sonraki 4 sütun)
    const nx = Math.min(MK.COLS, W + 4);
    if (W < MK.COLS) {
      poly(c, [P(W + TH, 0), P(nx, 0), P(nx, ROWS), P(W + TH, ROWS)], "rgba(40,30,20,.30)", null);
      for (let gx = W + 1; gx <= nx; gx++) poly(c, [P(gx, 0), P(gx, ROWS)], null, "rgba(255,240,200,.18)");
    }
    // Zemin kalınlığı (dükkân çimle aynı seviyede, ince kenar)
    poly(c, [P(0, ROWS + TH), P(W + TH, ROWS + TH), P(W + TH, ROWS + TH, -4), P(0, ROWS + TH, -4)], "#5e4a2e", null);
    // Zemin ve halılar
    c.save(); isoMatrix(c);
    c.beginPath(); c.rect(FX, FY, W * T, ROWS * T); c.clip();
    for (let r = 0; r < ROWS; r++) for (let col = 0; col < W; col++) {
      if (MK.owns(col, r)) MK.drawFloorTile(c, MK.floorAt(col, r), FX + col * T, FY + r * T, col, r);
      else R(c, FX + col * T, FY + r * T, T, T, "rgba(40,30,20,.55)");
    }
    s.carpets.forEach(k => { const [w, h] = MK.carpetSize(k); MK.drawCarpet(c, k.kind, FX + k.x * T, FY + k.y * T, w * T, h * T); });
    c.fillStyle = "rgba(0,0,0,.20)"; c.fillRect(FX, FY, W * T, 10); c.fillRect(FX, FY, 10, ROWS * T);
    c.fillStyle = "rgba(0,0,0,.12)"; c.fillRect(FX, FY + ROWS * T - 6, W * T, 6); c.fillRect(FX + W * T - 6, FY, 6, ROWS * T);
    // Pencere ve aplik ışıkları
    c.fillStyle = "rgba(255,236,180,.10)";
    (s.wallDeco || []).forEach((id, i) => { if (id === "pencere" && i < W / 2) for (let k = 0; k < 50; k++) c.fillRect(FX + i * 64 + 14 - k * 0.3, FY + k, 36 + k * 0.6, 1); });
    c.restore();
    // Arka duvarlar: duvar dokusu eğilerek (arka = satır 0 boyunca, sol = sütun 0 boyunca)
    const back = MK.makeCanvas(W * T, 112), bc = back.getContext("2d");
    MK.drawWall(bc, s.wall, 0, W * T);
    (s.wallDeco || []).forEach((id, i) => { if (id && i < W / 2) MK.drawWallItem(bc, id, MK.WALL_SLOT * i + 32); });
    MK.STATIONS.forEach(st => { if (st.row === 0) MK.drawSign(bc, st.kind, st.col * T + 8, 76); });
    const side = MK.makeCanvas(ROWS * T, 112), scx = side.getContext("2d");
    MK.drawWall(scx, s.wall, 0, ROWS * T);
    [Math.round(ROWS * T * 0.32), Math.round(ROWS * T * 0.7)].forEach(u => MK.drawWallItem(scx, "pencere", u));
    c.save(); c.setTransform(-IW / T, IH / T, 0, WALLH / 112, ox, oy - WALLH); c.drawImage(side, 0, 0);
    c.fillStyle = "rgba(40,20,10,.14)"; c.fillRect(0, 0, ROWS * T, 112); c.restore();
    c.save(); c.setTransform(IW / T, IH / T, 0, WALLH / 112, ox, oy - WALLH); c.drawImage(back, 0, 0); c.restore();
    // Duvar dibi süpürgelik gölgesi
    poly(c, [P(0, 0), P(W, 0)], null, "rgba(20,10,5,.5)"); poly(c, [P(0, 0), P(0, ROWS)], null, "rgba(20,10,5,.5)");
    // Ahşap çatkı direkleri (2 parselde bir) ve aplikler
    const post = (gx, gy, w, h, ht) => box(c, gx, gy, w, h, 0, ht, WOOD_L, WOOD, WOOD_D);
    for (let gy = ROWS; gy >= 2; gy -= 2) post(-0.02, gy - 0.09, 0.12, 0.18, WALLH);
    for (let gx = 2; gx <= W; gx += 2) post(gx - 0.09, -0.02, 0.18, 0.12, WALLH);
    post(-0.02, -0.02, 0.16, 0.16, WALLH);
    const sconce = (X, Y) => {
      const g = c.createRadialGradient(X, Y, 1, X, Y + 6, 34); g.addColorStop(0, "rgba(255,214,130,.55)"); g.addColorStop(1, "rgba(255,214,130,0)");
      c.fillStyle = g; c.fillRect(X - 36, Y - 30, 72, 72);
      R(c, X - 3, Y + 2, 6, 5, INK); R(c, X - 2, Y + 3, 4, 3, "#c99a3a"); R(c, X - 1, Y - 6, 3, 8, "#ffe7a0"); R(c, X, Y - 9, 1, 3, "#fff6d0");
    };
    for (let gy = 1; gy < ROWS; gy += 2) sconce(...P(0.05, gy, 54));
    for (let gx = 3; gx < W; gx += 4) sconce(...P(gx, 0.05, 54));
    // Başlık kirişleri (önce sol, sonra arka)
    box(c, -TH, -TH, TH + 0.1, ROWS + TH, WALLH, 6, "#5a361f", WOOD, WOOD_D);
    box(c, 0.1, -TH, W - 0.1 + TH, TH + 0.1, WALLH, 6, "#5a361f", WOOD, WOOD_D);
    // Arka duvarların dış uç yüzleri (öndeki alçak duvarların üstünde kalan kısım)
    poly(c, [P(W + TH, -TH, 0), P(W + TH, 0.1, 0), P(W + TH, 0.1, WALLH), P(W + TH, -TH, WALLH)], WOOD_D);
    poly(c, [P(-TH, ROWS + TH, 0), P(0.1, ROWS + TH, 0), P(0.1, ROWS + TH, WALLH), P(-TH, ROWS + TH, WALLH)], WOOD);
    cacheKey = G.version + ":" + W;
  }
  // Ön çerçeve: alçak lambri duvarlar, direkler ve kapı. Karakterlerden sonra çizilir (önde kalırlar).
  function lambriFace(c, pts, along, len, col) {
    poly(c, pts, col);
    // yatay pervaz + dikey çıtalar
    const [a, b, cc, d] = pts, lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    poly(c, [lerp(d, a, 0.25), lerp(cc, b, 0.25)], null, "rgba(255,220,170,.25)");
    for (let i = 1; i < len * 2; i++) { const t = i / (len * 2); vline(c, lerp(a, b, t), lerp(d, cc, t), i % 2 ? "rgba(20,10,5,.35)" : "rgba(20,10,5,.6)"); }
  }
  function drawFront(c) {
    const s = G.save, ROWS = MK.ROWS, W = s.roomW, d = G.door(), H = FRONTH;
    const cap = "#6e4528";
    // Sağ ön duvar (gx = W)
    {
      const x0 = W, x1 = W + TH, y0 = 0.1, y1 = ROWS;
      lambriFace(c, [P(x1, y0, 0), P(x1, y1, 0), P(x1, y1, H), P(x1, y0, H)], "y", y1 - y0, "#5a361f");
      poly(c, [P(x0, y0, H), P(x1, y0, H), P(x1, y1, H), P(x0, y1, H)], cap);
      for (let gy = 2; gy < ROWS; gy += 2) box(c, W - 0.02, gy - 0.1, TH + 0.08, 0.2, 0, H + 7, WOOD_L, WOOD, WOOD_D);
    }
    // Sol ön duvar (gy = ROWS), kapı boşluğu ile iki parça
    const segs = [[-TH, d.col - 0.06], [d.col + 1.06, W + TH]];
    for (const [a, b] of segs) {
      if (b - a <= 0.01) continue;
      const y0 = ROWS, y1 = ROWS + TH;
      lambriFace(c, [P(a, y1, 0), P(b, y1, 0), P(b, y1, H), P(a, y1, H)], "x", b - a, "#62402a");
      poly(c, [P(b, y0, 0), P(b, y1, 0), P(b, y1, H), P(b, y0, H)], "#4a2c18");
      poly(c, [P(a, y0, H), P(b, y0, H), P(b, y1, H), P(a, y1, H)], cap);
    }
    for (let gx = 2; gx < W; gx += 2) if (gx < d.col - 0.3 || gx > d.col + 1.3) box(c, gx - 0.1, ROWS - 0.02, 0.2, TH + 0.08, 0, H + 7, WOOD_L, WOOD, WOOD_D);
    // Köşe direkleri
    box(c, -TH - 0.04, ROWS - 0.04, TH + 0.12, TH + 0.12, 0, H + 9, WOOD_L, WOOD, WOOD_D);
    box(c, W - 0.04, ROWS - 0.04, TH + 0.12, TH + 0.12, 0, H + 9, WOOD_L, WOOD, WOOD_D);
    box(c, W - 0.04, -TH, TH + 0.12, TH + 0.14, 0, WALLH + 6, WOOD_L, WOOD, WOOD_D);
    // Kapı: kasa direkleri, üst kiriş, dışa açık iki kanat
    const DH = 50;
    box(c, d.col - 0.12, ROWS - 0.02, 0.14, TH + 0.06, 0, DH, WOOD_L, WOOD, WOOD_D);
    const leaf = gx => {
      box(c, gx, ROWS + TH, 0.07, 0.48, 0, DH - 10, "#7a4a2a", "#6b4024", "#8a5632");
      const [X, Y] = P(gx + 0.07, ROWS + TH + 0.24, DH - 22); R(c, X - 1, Y, 2, 2, "#d4a73b");
    };
    leaf(d.col - 0.02);
    box(c, d.col + 0.98, ROWS - 0.02, 0.14, TH + 0.06, 0, DH, WOOD_L, WOOD, WOOD_D);
    leaf(d.col + 0.93);
    box(c, d.col - 0.12, ROWS - 0.02, 1.24, TH + 0.06, DH, 6, "#5a361f", WOOD, WOOD_D);
    // Kapı üstü tabela
    const [X, Y] = P(d.col + 0.55, ROWS + TH + 0.04, DH + 4);
    R(c, X - 22, Y - 2, 44, 12, INK); R(c, X - 21, Y - 1, 42, 10, "#7a1f1a"); R(c, X - 20, Y, 40, 1, "#a8322a");
    c.fillStyle = "#f3d27a"; c.font = "bold 7px monospace"; c.textAlign = "center"; c.fillText("KIRAATHANE", X, Y + 7); c.textAlign = "left";
  }

  // ---------- Eşyalar ----------
  function drawStation(c, st, t) {
    const x = st.col, y = st.row;
    if (st.kind === "cay" && MK.CFG.cayV2) {
      // Çelik çay ocağı: kazan kutusu, üstünde demlikler, önünde termometre, yanda musluk
      box(c, x + 0.05, y + 0.05, 1.9, 0.9, 0, 26, "#d6cfc2", "#7a4a2a", "#5e3a22");
      box(c, x + 0.12, y + 0.12, 1.2, 0.66, 26, 22, "#eef2f4", "#c9d1d6", "#9aa4aa", "#4a545a");
      { const [X, Y] = P(x + 0.72, y + 0.78, 37); R(c, X - 3, Y - 3, 7, 7, INK); R(c, X - 2, Y - 2, 5, 5, "#fbfbf6"); R(c, X, Y - 1, 2, 1, "#c0282c"); }
      { const [X, Y] = P(x + 0.3, y + 0.78, 36); R(c, X - 1, Y - 6, 3, 10, INK); R(c, X, Y - 2, 1, 5, "#7fbcd6"); }
      box(c, x + 1.32, y + 0.4, 0.22, 0.08, 40, 3, "#c9d1d6", "#aab4ba", "#8d979d");
      const n = (MK.G.cay && MK.G.cay.d.length) || MK.CFG.cay.demlik;
      for (let i = 0; i < Math.min(n, 4); i++) {
        const gx = x + 0.28 + (i % 2) * 0.55, gy = y + 0.28 + Math.floor(i / 2) * 0.3;
        box(c, gx, gy, 0.3, 0.26, 48, 12, "#ffffff", "#d6dde1", "#aab4ba", "#4a545a");
        const [X, Y] = P(gx + 0.15, gy + 0.13, 62); R(c, X - 2, Y - 2, 4, 3, "#1e1e1e");
        const q = (t * 0.7 + i * 0.4) % 1; c.fillStyle = `rgba(255,255,255,${0.6 * (1 - q)})`; c.fillRect(X - 1, Y - 6 - q * 12, 2, 3);
      }
      const g = MK.icon("cay", "Tavşan kanı"); for (const gx of [1.55, 1.8]) { const [X, Y] = P(x + gx, y + 0.6, 26); c.drawImage(g, X - 10, Y - 17); }
    } else if (st.kind === "cay") {
      box(c, x + 0.05, y + 0.05, 1.9, 0.9, 0, 26, "#d6cfc2", "#7a4a2a", "#5e3a22");
      for (const [k, gx] of [[0, x + 0.5]]) {
        const [X, Y] = P(gx, y + 0.45, 26);
        R(c, X - 8, Y - 26, 16, 26, INK); const pal = ["#7a3818", "#b8622f", "#eaa46a", "#c2733c", "#8f4420"];
        for (let i = 0; i < 14; i++) R(c, X - 7 + i, Y - 25, 1, 24, pal[Math.min(4, Math.floor(i / 3))]);
        R(c, X - 5, Y - 34, 10, 8, INK); R(c, X - 4, Y - 33, 8, 6, "#fbf8f2"); R(c, X - 4, Y - 31, 8, 2, "#c23b2c");
        const q = (t * 0.7 + k * 0.5) % 1; c.fillStyle = `rgba(255,255,255,${0.6 * (1 - q)})`; c.fillRect(X - 1, Y - 40 - q * 12, 2, 3);
      }
      const g = MK.icon("cay", "Tavşan kanı"); for (const gx of [1.25, 1.6]) { const [X, Y] = P(x + gx, y + 0.55, 26); c.drawImage(g, X - 10, Y - 17); }
    } else {
      box(c, x + 0.05, y + 0.05, 1.9, 0.9, 0, 26, "#c9d2d6", "#6b4226", "#54331d");
      box(c, x + 0.15, y + 0.15, 1.0, 0.65, 26, 12, "#a9b3b8", "#7d878c", "#6a7378");
      R(c, ...P(x + 1.05, y + 0.8, 31), 3, 3, Math.floor(t * 2) % 2 ? "#e0503c" : "#7a2a20");
      const ic = MK.icon("tost", "Kaşarlı"); const [X, Y] = P(x + 1.6, y + 0.5, 26); c.drawImage(ic, X - 12, Y - 14); c.drawImage(ic, X - 12, Y - 19);
    }
  }
  function drawTable(c, t) {
    const k = MK.TABLES[t.kind] || MK.TABLES.ahsap, w = t.rot ? 1 : 2, h = t.rot ? 2 : 1, x = t.x + 0.06, y = t.y + 0.06, W = w - 0.12, H = h - 0.12;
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
    MK.drawPerson(c, spr, X - 12, Y - 32, 9.5, seated ? 25 : 31);
  }
  function shadow(c, X, Y) { c.fillStyle = "rgba(20,10,5,.25)"; c.beginPath(); c.ellipse(X, Y, 15, 6, 0, 0, Math.PI * 2); c.fill(); }

  Iso.draw = function (c, now, overlay) {
    const s = G.save;
    origin();
    if (cacheKey !== G.version + ":" + s.roomW) drawStatic();
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false;
    c.drawImage(bg, 0, 0);
    const list = [];
    c.save(); isoMatrix(c); MK.drawDirt(c); c.restore(); c.imageSmoothingEnabled = false;
    MK.STATIONS.forEach(st => list.push({ k: st.col + 1 + st.row + 0.5, f: () => {
      drawStation(c, st, now);
      if (st.kind === "cay") { const [X, Y] = P(st.col + 1, st.row + 0.5, 92); MK.drawCayDurum(c, X, Y, now); }
      MK.drops("s" + st.kind).forEach((it, i) => { const [X, Y] = P(st.col + 0.5 + i * 0.8, st.row + 0.8, 26); const ic = MK.icon(it.kind, it.variant); c.drawImage(ic, X - ic.width / 2, Y - ic.height); });
    } }));
    s.tables.forEach((t, i) => {
      const w = t.rot ? 1 : 2, h = t.rot ? 2 : 1;
      list.push({ k: t.x + w / 2 + t.y + h / 2, f: () => {
        drawTable(c, t);
        const seated = G.customers.filter(cu => cu.table === i && SITTING.includes(cu.state));
        if (seated.length) { const [X, Y] = P(t.x + w / 2, t.y + h / 2, 22); MK.drawGame(c, X - 12, Y - 3, i % 2); }
        for (const cu of seated) if (cu.state === "eat" && cu.item) {
          const ch = s.chairs[cu.seat], [fx, fy] = MK.chairFacing(ch), ic = MK.icon(cu.item.kind, cu.item.variant);
          const [X, Y] = P(fx + 0.5 + (ch.x - fx) * 0.25, fy + 0.5 + (ch.y - fy) * 0.25, 22); c.drawImage(ic, X - ic.width / 2, Y - ic.height + 4);
        }
        MK.drops("t" + i).forEach((it, k) => { const ic = MK.icon(it.kind, it.variant), [X, Y] = P(t.x + 0.5 + (t.rot ? 0 : k), t.y + 0.5 + (t.rot ? k : 0), 22); c.drawImage(ic, X - ic.width / 2, Y - ic.height + 4); });
      } });
    });
    s.chairs.forEach((ch, i) => {
      const k = MK.CHAIRS[ch.kind] || MK.CHAIRS.ahsap, cu = G.customers.find(cu => cu.seat === i && SITTING.includes(cu.state));
      const front = ch.dir === "l" || ch.dir === "u"; // arkalık kameraya yakın taraf
      list.push({ k: ch.x + ch.y + 1, f: () => {
        if (!front) drawChairBack(c, ch, k);
        drawChairSeat(c, ch, k);
        if (cu) { const [X, Y] = P(ch.x + 0.5, ch.y + 0.5, 12); personAt(c, cu.look, MK.DIRNAME[ch.dir], 0, true, X, Y + 6); }
        if (front) drawChairBack(c, ch, k);
      } });
    });
    for (const p of s.plants) list.push({ k: p.x + p.y + 1, f: () => {
      const [X, Y] = P(p.x + 0.5, p.y + 0.5), spr = MK.plantSprite(p.kind);
      c.fillStyle = "rgba(20,10,5,.25)"; c.beginPath(); c.ellipse(X, Y, 11, 5, 0, 0, Math.PI * 2); c.fill();
      c.drawImage(spr, Math.round(X - 16), Math.round(Y - spr.height + 4));
    } });
    const walker = (ent, look, moving, extra) => {
      const [gx, gy] = gridOf(ent.x, ent.y);
      list.push({ k: gx + gy + 0.3, f: () => {
        const [X, Y] = P(gx, gy); shadow(c, X, Y);
        const fr = moving ? Math.floor(ent.walk * 8) % 4 : 0;
        if (extra && ent.dir === "up") extra(X, Y);
        personAt(c, look, ent.dir, fr, false, X, Y);
        if (extra && ent.dir !== "up") extra(X, Y);
      } });
    };
    for (const cu of G.customers) if (!(cu.delay > 0) && !SITTING.includes(cu.state)) walker(cu, cu.look, true);
    const w = G.worker;
    walker(w, MK.workerLook, !!(w.path || w.moving), (X, Y) => {
      if (!w.hand) return;
      const off = { down: [0, -14], up: [0, -18], right: [9, -15], left: [-9, -15] }[w.dir].map((v, i) => v * (i ? MK.PERSON_SCALE : MK.PERSON_SCALE_X));
      const ic = MK.icon(w.hand.kind, w.hand.variant), x = Math.round(X + off[0]), y = Math.round(Y + off[1]);
      R(c, x - 12, y - 1, 24, 4, INK); R(c, x - 11, y, 22, 2, "#b9c2c6"); R(c, x - 11, y, 22, 1, "#e6eef0");
      c.drawImage(ic, x - Math.floor(ic.width / 2), y - ic.height + 2);
    });
    list.sort((a, b) => a.k - b.k).forEach(e => e.f());
    drawFront(c);
    // Sipariş balonları
    for (const cu of G.customers) {
      if (cu.state !== "wait") continue;
      const ch = s.chairs[cu.seat], [X, Y] = P(ch.x + 0.5, ch.y + 0.5, 12);
      MK.drawBubble(c, X, Y - 30 - Math.round(26 * (MK.PERSON_SCALE - 1)), cu.order.kind, cu.order.variant, cu.patience, !!(w.hand && matches(cu, w.hand)), cu.order.seker);
    }
    if (overlay) { c.save(); isoMatrix(c); overlay(c); c.restore(); }
  };

  // Klavye: ekrana göre yön (yukarı = ekranda yukarı)
  Iso.moveVec = (sx, sy) => [sx + sy, sy - sx];
})();
