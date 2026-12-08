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

  // ---------- Sabit katman: dışarısı, zemin, halılar, duvarlar ----------
  let bg = null, cacheKey = "";
  function drawStatic() {
    const s = G.save, ROWS = MK.ROWS, W = s.roomW;
    if (!bg) bg = MK.makeCanvas(MK.W, MK.H);
    const c = bg.getContext("2d");
    c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false;
    // Dışarısı: çim ve kaldırım
    R(c, 0, 0, MK.W, MK.H, "#6f9e45");
    for (let i = 0; i < 900; i++) R(c, Math.floor(MK.hash(i, 3) * MK.W), Math.floor(MK.hash(i, 8) * MK.H), 2, 1, i % 3 ? "#7fae52" : "#5f8e3a");
    const walk = [P(-1.2, ROWS + 0.2), P(W + 0.2, ROWS + 0.2), P(W + 0.2, ROWS + 1.6), P(-1.2, ROWS + 1.6)];
    poly(c, walk, "#cfc7b8", null);
    const walk2 = [P(W + 0.2, -1), P(W + 1.6, -1), P(W + 1.6, ROWS + 1.6), P(W + 0.2, ROWS + 1.6)];
    poly(c, walk2, "#cfc7b8", null);
    // Kilitli genişleme alanı (sonraki 4 sütun)
    const nx = Math.min(MK.COLS, W + 4);
    if (W < MK.COLS) {
      poly(c, [P(W, 0), P(nx, 0), P(nx, ROWS), P(W, ROWS)], "rgba(40,30,20,.45)", null);
      for (let gx = W; gx <= nx; gx++) poly(c, [P(gx, 0), P(gx, ROWS)], null, "rgba(255,240,200,.15)");
    }
    // Zemin kalınlığı (ön yüzler)
    poly(c, [P(0, ROWS), P(W, ROWS), P(W, ROWS, -10), P(0, ROWS, -10)], "#7a5232");
    poly(c, [P(W, 0), P(W, ROWS), P(W, ROWS, -10), P(W, 0, -10)], "#5e3b22");
    // Zemin ve halılar: üstten çizim izometriye dönüştürülerek
    c.save(); isoMatrix(c);
    c.beginPath(); c.rect(FX, FY, W * T, ROWS * T); c.clip();
    for (let r = 0; r < ROWS; r++) for (let col = 0; col < W; col++) {
      if (MK.owns(col, r)) MK.drawFloorTile(c, MK.floorAt(col, r), FX + col * T, FY + r * T, col, r);
      else R(c, FX + col * T, FY + r * T, T, T, "rgba(40,30,20,.55)");
    }
    s.carpets.forEach(k => { const [w, h] = MK.carpetSize(k); MK.drawCarpet(c, k.kind, FX + k.x * T, FY + k.y * T, w * T, h * T); });
    c.fillStyle = "rgba(0,0,0,.18)"; c.fillRect(FX, FY, W * T, 8); c.fillRect(FX, FY, 8, ROWS * T);
    // Pencere ışıkları
    c.fillStyle = "rgba(255,236,180,.10)";
    (s.wallDeco || []).forEach((id, i) => { if (id === "pencere" && i < W / 2) for (let k = 0; k < 50; k++) c.fillRect(FX + i * 64 + 14 - k * 0.3, FY + k, 36 + k * 0.6, 1); });
    c.restore();
    // Kapı paspası (dışarıda)
    const d = G.door();
    poly(c, [P(d.col + 0.1, ROWS + 0.05), P(d.col + 0.9, ROWS + 0.05), P(d.col + 0.9, ROWS + 0.75), P(d.col + 0.1, ROWS + 0.75)], "#a8322a");
    poly(c, [P(d.col + 0.25, ROWS + 0.2), P(d.col + 0.75, ROWS + 0.2), P(d.col + 0.75, ROWS + 0.6), P(d.col + 0.25, ROWS + 0.6)], "#c9a24a", null);
    // Duvarlar: üstten duvar dokusu eğilerek (arka = satır 0 boyunca, sol = sütun 0 boyunca)
    const back = MK.makeCanvas(W * T, 112), bc = back.getContext("2d");
    MK.drawWall(bc, s.wall, 0, W * T);
    (s.wallDeco || []).forEach((id, i) => { if (id && i < W / 2) MK.drawWallItem(bc, id, MK.WALL_SLOT * i + 32); });
    MK.drawWallDeco(bc, 0, W * T);
    MK.STATIONS.forEach(st => { if (st.row === 0) MK.drawSign(bc, st.kind, st.col * T + 8, 76); });
    const side = MK.makeCanvas(ROWS * T, 112), scx = side.getContext("2d");
    MK.drawWall(scx, s.wall, 0, ROWS * T);
    [Math.round(ROWS * T * 0.32), Math.round(ROWS * T * 0.7)].forEach(u => MK.drawWallItem(scx, "pencere", u));
    c.save(); c.setTransform(IW / T, IH / T, 0, WALLH / 112, ox, oy - WALLH); c.drawImage(back, 0, 0); c.restore();
    c.save(); c.setTransform(-IW / T, IH / T, 0, WALLH / 112, ox, oy - WALLH); c.drawImage(side, 0, 0);
    c.fillStyle = "rgba(40,20,10,.16)"; c.fillRect(0, 0, ROWS * T, 112); c.restore();
    // Duvar başlıkları ve köşe
    const capC = "#e9dcc0";
    poly(c, [P(0, 0, WALLH), P(W, 0, WALLH), P(W + 0.18, -0.18, WALLH), P(-0.18, -0.18, WALLH)], capC);
    poly(c, [P(0, 0, WALLH), P(0, ROWS, WALLH), P(-0.18, ROWS + 0.18, WALLH), P(-0.18, -0.18, WALLH)], sh(capC, -0.08));
    poly(c, [P(W, 0, 0), P(W, 0, WALLH), P(W + 0.18, -0.18, WALLH), P(W + 0.18, -0.18, 0)], sh(capC, -0.25));
    poly(c, [P(0, ROWS, 0), P(0, ROWS, WALLH), P(-0.18, ROWS + 0.18, WALLH), P(-0.18, ROWS + 0.18, 0)], sh(capC, -0.15));
    poly(c, [P(0, 0, 0), P(0, 0, WALLH)], null, "rgba(42,26,18,.6)");
    cacheKey = G.version + ":" + W;
  }

  // ---------- Eşyalar ----------
  function drawStation(c, st, t) {
    const x = st.col, y = st.row;
    if (st.kind === "cay") {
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
    // Sipariş balonları
    for (const cu of G.customers) {
      if (cu.state !== "wait") continue;
      const ch = s.chairs[cu.seat], [X, Y] = P(ch.x + 0.5, ch.y + 0.5, 12);
      MK.drawBubble(c, X, Y - 30 - Math.round(26 * (MK.PERSON_SCALE - 1)), cu.order.kind, cu.order.variant, cu.patience, !!(w.hand && matches(cu, w.hand)));
    }
    if (overlay) { c.save(); isoMatrix(c); overlay(c); c.restore(); }
  };

  // Klavye: ekrana göre yön (yukarı = ekranda yukarı)
  Iso.moveVec = (sx, sy) => [sx + sy, sy - sx];
})();
