// Piksel çizim yardımcıları, karakterler (4 yön) ve salon parçaları.
// İç çözünürlük 960x540, karo 32 px. Godot'a geçerken bu çizimler gerçek sprite'larla değişecek.
var MK = window.MK || (window.MK = {});
(function () {
  "use strict";
  const T = MK.TILE = 32;
  MK.W = 960; MK.H = 540;
  MK.WALL_H = 96; // üstten görünümde duvar yüksekliği (arka duvar 0..FY)
  MK.FX = 96; MK.FY = MK.WALL_H;
  MK.COLS = 24; MK.ROWS = 12;
  const INK = "#2a1a12";

  function makeCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  MK.makeCanvas = makeCanvas;
  function R(c, x, y, w, h, col) { if (w <= 0 || h <= 0) return; c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  MK.R = R;
  function hash(i, j, k = 0) { let h = (i * 374761393 + j * 668265263 + k * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  MK.hash = hash;
  const hx = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
  function mix(a, b, t) { const A = hx(a), B = hx(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); }
  const shade = (c, f) => f >= 0 ? mix(c, "#fff6e6", f) : mix(c, "#1a0e08", -f);
  MK.mix = mix; MK.shade = shade;

  // Boya + otomatik kontur
  const cache = new Map();
  function paint(key, w, h, fn, outline = INK) {
    if (key && cache.has(key)) return cache.get(key);
    const cv = makeCanvas(w, h), c = cv.getContext("2d");
    fn(c, (x, y, ww, hh, col) => R(c, x, y, ww, hh, col));
    if (outline) {
      const img = c.getImageData(0, 0, w, h), d = img.data, a = i => d[i * 4 + 3] > 0;
      const [or, og, ob] = hx(outline), mark = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (a(i)) continue;
        if ((x > 0 && a(i - 1)) || (x < w - 1 && a(i + 1)) || (y > 0 && a(i - w)) || (y < h - 1 && a(i + w))) mark.push(i);
      }
      for (const i of mark) { d[i * 4] = or; d[i * 4 + 1] = og; d[i * 4 + 2] = ob; d[i * 4 + 3] = 255; }
      c.putImageData(img, 0, 0);
    }
    if (key) cache.set(key, cv);
    return cv;
  }
  MK.paint = paint;
  function mirror(cv) { const m = makeCanvas(cv.width, cv.height), c = m.getContext("2d"); c.translate(cv.width, 0); c.scale(-1, 1); c.drawImage(cv, 0, 0); return m; }

  // ---------------- Karakterler ----------------
  // look: skin, hair, hairStyle(full|short|bald), mustache, cap, glasses, vest, shirt, pants, apron
  // dir: down | up | right | left ; frame 0..3 ; seated
  // Çizim 24x35'lik ızgarada tanımlı (şapka için üstte 2 satır pay); PERSON_SCALE ile büyütülerek boyanır.
  // Yatayda biraz daha fazla büyütülür: tombul, yuvarlak karakterler.
  const PS = MK.PERSON_SCALE = 1.5, PSX = MK.PERSON_SCALE_X = 1.75, POX = 2, POY = 3;
  MK.PERSON_W = Math.round(24 * PSX); MK.PERSON_H = Math.round(35 * PS);
  MK.person = function (look, dir = "down", frame = 0, seated = false) {
    const key = "p" + JSON.stringify(look) + dir + frame + seated;
    if (cache.has(key)) return cache.get(key);
    let cv;
    if (dir === "left") cv = mirror(MK.person(look, "right", frame, seated));
    else cv = paint(null, MK.PERSON_W, MK.PERSON_H, (c, raw) => drawPerson((x, y, w, h, col) => {
      const X = x + POX, Y = y + POY, x0 = Math.round(X * PSX), y0 = Math.round(Y * PS);
      raw(x0, y0, Math.round((X + w) * PSX) - x0, Math.round((Y + h) * PS) - y0, col);
    }, look, dir, frame, seated));
    cache.set(key, cv); return cv;
  };
  // Eski 24x33 karakterin (ox,oy)'ye çizildiği düzende, çizim noktası (bx,by) aynı yere gelecek şekilde çizer.
  // Ayaklar için (9.5, 31), oturanlarda kalça için (9.5, 25) kullanılır.
  MK.drawPerson = function (c, spr, ox, oy, bx, by) {
    c.drawImage(spr, Math.round(ox + bx + 2 - (bx + POX) * PSX), Math.round(oy + by + 1 - (by + POY) * PS));
  };

  function drawPerson(r, L, dir, f, seated) {
    const sk = L.skin, sS = shade(sk, -0.18), sL = shade(sk, 0.2), blush = mix(sk, "#e0645a", 0.35);
    const hair = L.hair, hL = shade(hair, 0.25), hD = shade(hair, -0.25);
    const shirt = L.shirt, shS = shade(shirt, -0.16);
    const vest = L.vest, vS = vest && shade(vest, -0.3), vL = vest && shade(vest, 0.18);
    const pants = L.pants, pS = shade(pants, -0.3), shoe = "#2b1d16", shoeL = "#5a4234";
    const apron = L.apron, aS = apron && shade(apron, -0.25), aL = apron && shade(apron, 0.15);
    const mus = L.mustache, GL = "#3a3a3a";
    const swing = f === 1 ? 1 : f === 3 ? -1 : 0, bob = seated ? 0 : (f === 1 || f === 3 ? 1 : 0);
    const style = L.fotr ? "fotr" : L.cap ? "cap" : L.hairStyle;
    const R2 = (x, y, w, h, c) => r(x, y + bob, w, h, c); // üst gövde yürürken hafif iner

    if (dir === "down" || dir === "up") {
      const back = dir === "up";
      // Kısa, tombul bacaklar
      if (!seated) {
        const lL = swing === 1 ? 1 : 0, rL = swing === -1 ? 1 : 0;
        r(4, 24, 5, 6 - lL, pants); r(10, 24, 5, 6 - rL, pants); r(4, 24, 11, 2, pants);
        r(8, 26, 1, 4 - lL, pS); r(14, 26, 1, 4 - rL, pS);
        r(3, 29 - lL, 6, 2, shoe); r(10, 29 - rL, 6, 2, shoe); r(4, 29 - lL, 3, 1, shoeL); r(11, 29 - rL, 3, 1, shoeL);
      } else if (!back) { r(3, 24, 13, 3, pants); r(3, 26, 13, 1, pS); r(9, 24, 1, 3, pS); }
      // Kollar (gövdenin iki yanında, kalın)
      const la = seated ? 0 : swing, ra = seated ? 0 : -swing;
      R2(-1, 15 + la, 3, 7, shirt); R2(-1, 15 + la, 1, 7, shS); R2(-1, 22 + la, 3, 2, sk);
      R2(17, 15 + ra, 3, 7, shS); R2(19, 15 + ra, 1, 7, shade(shS, -0.1)); R2(17, 22 + ra, 3, 2, sS);
      // Göbekli gövde
      R2(3, 13, 13, 1, shirt); R2(2, 14, 15, 2, shirt); R2(1, 16, 17, 7, shirt); R2(2, 23, 15, 2, shirt);
      R2(15, 15, 2, 9, shS); R2(17, 16, 1, 6, shS); R2(3, 24, 13, 1, shS);
      if (!back) R2(8, 14, 3, 1, shS);
      if (vest) {
        if (back) { R2(2, 14, 15, 10, vest); R2(1, 16, 1, 7, vest); R2(17, 16, 1, 7, vS); R2(2, 14, 2, 10, vL); R2(14, 14, 3, 10, vS); R2(9, 15, 1, 9, vS); }
        else {
          R2(2, 14, 6, 10, vest); R2(11, 14, 6, 10, vest); R2(1, 16, 1, 7, vest); R2(17, 16, 1, 7, vS);
          R2(2, 14, 1, 7, vL); R2(15, 14, 2, 10, vS); R2(8, 14, 1, 10, vS); R2(10, 14, 1, 10, vS);
          R2(9, 17, 1, 1, "#b8ae9c"); R2(9, 20, 1, 1, "#b8ae9c"); R2(4, 19, 2, 1, vS); R2(13, 19, 2, 1, vS);
        }
      }
      if (L.stripe) { for (let sx = 3; sx < 17; sx += 3) R2(sx, 14, 1, 10, L.stripe); if (!back) R2(7, 13, 5, 1, L.stripe); }
      if (L.tie && !back) { R2(8, 13, 3, 1, "#f4f0e6"); R2(9, 14, 1, 1, L.tie); R2(8, 15, 3, 5, L.tie); R2(9, 20, 1, 1, L.tie); R2(10, 15, 1, 5, shade(L.tie, -0.25)); }
      if (apron) {
        if (back) { R2(5, 13, 1, 7, apron); R2(13, 13, 1, 7, apron); R2(7, 20, 5, 2, apron); R2(8, 20, 3, 1, aL); R2(1, 20, 3, 7, aS); R2(15, 20, 3, 7, aS); }
        else { R2(5, 13, 1, 3, apron); R2(13, 13, 1, 3, apron); R2(5, 15, 9, 5, apron); R2(2, 20, 15, 8, apron); R2(15, 20, 2, 8, aS); R2(5, 15, 1, 4, aL); R2(7, 22, 5, 2, aS); R2(2, 20, 15, 1, aS); }
      }
      // Yuvarlak, iri kafa
      R2(7, 12, 5, 2, sS);
      R2(6, 1, 7, 1, sk); R2(4, 2, 11, 1, sk); R2(3, 3, 13, 8, sk); R2(4, 11, 11, 1, sk); R2(5, 12, 9, 1, sS);
      R2(14, 3, 2, 8, sS); R2(4, 11, 11, 1, sS);
      R2(2, 6, 1, 3, sk); R2(16, 6, 1, 3, sS);
      if (back) {
        if (style === "bald") { R2(3, 5, 13, 6, hair); R2(4, 10, 11, 1, hD); R2(6, 2, 4, 1, sL); }
        else { R2(6, 0, 7, 1, hair); R2(4, 1, 11, 1, hair); R2(3, 2, 13, 8, hair); R2(2, 4, 1, 4, hair); R2(16, 4, 1, 4, hD); R2(6, 1, 4, 1, hL); R2(4, 10, 11, 1, hD); }
      } else {
        if (style === "bald") { R2(2, 4, 2, 5, hair); R2(15, 4, 2, 5, hD); R2(6, 2, 3, 1, sL); R2(5, 3, 2, 1, sL); }
        else if (style === "short") { R2(6, 0, 7, 1, hair); R2(4, 1, 11, 1, hair); R2(3, 2, 13, 2, hair); R2(2, 3, 1, 4, hair); R2(16, 3, 1, 4, hD); R2(6, 1, 4, 1, hL); }
        else { R2(6, 0, 7, 1, hair); R2(4, 1, 11, 1, hair); R2(3, 2, 13, 2, hair); R2(2, 3, 2, 5, hair); R2(15, 3, 2, 5, hD); R2(4, 4, 3, 1, hair); R2(12, 4, 3, 1, hair); R2(6, 1, 4, 1, hL); }
        // Yüz
        R2(5, 5, 3, 1, hD); R2(11, 5, 3, 1, hD);
        R2(6, 6, 1, 2, INK); R2(12, 6, 1, 2, INK); R2(6, 6, 1, 1, "#5a4a40"); R2(12, 6, 1, 1, "#5a4a40");
        R2(4, 8, 2, 1, blush); R2(13, 8, 2, 1, blush);
        R2(9, 7, 1, 2, sS); R2(8, 8, 3, 1, sS);
        if (mus) { R2(6, 9, 7, 1, mus); R2(5, 10, 3, 1, mus); R2(11, 10, 3, 1, mus); R2(8, 10, 3, 1, "#9a4a40"); }
        else R2(8, 10, 3, 1, "#9a4a40");
        if (L.glasses) { R2(5, 5, 3, 1, GL); R2(11, 5, 3, 1, GL); R2(5, 8, 3, 1, GL); R2(11, 8, 3, 1, GL); R2(4, 6, 1, 2, GL); R2(14, 6, 1, 2, GL); R2(8, 6, 3, 1, GL); }
      }
      if (style === "cap") { const cC = L.cap, cD = shade(cC, -0.3); R2(6, 0, 7, 1, cC); R2(4, 1, 11, 1, cC); R2(3, 2, 13, 2, cC); R2(6, 1, 4, 1, shade(cC, 0.2)); R2(back ? 3 : 2, 4, back ? 13 : 15, 1, cD); }
      if (style === "fotr") { const fC = L.fotr, fD = shade(fC, -0.3), fL = shade(fC, 0.18); R2(6, -2, 7, 1, fC); R2(5, -1, 9, 2, fC); R2(9, -2, 1, 2, fD); R2(6, -1, 2, 1, fL); R2(5, 1, 9, 1, "#2a1d18"); R2(1, 2, 17, 1, fC); R2(2, 3, 15, 1, fD); }
      if (L.tespih && !back) { const b1 = L.tespih, b2 = shade(L.tespih, -0.3), hy = 24 + (seated ? 0 : ra) + bob; r(18, hy, 1, 1, b1); r(19, hy + 1, 1, 1, b2); r(18, hy + 2, 1, 1, b1); r(19, hy + 3, 1, 1, b2); r(18, hy + 4, 2, 1, "#c23b2e"); }
      return;
    }
    // ---- Yan (sağa bakan) ----
    if (!seated) {
      if (swing === 0) { r(6, 24, 6, 6, pants); r(11, 25, 1, 5, pS); r(6, 29, 8, 2, shoe); r(7, 29, 5, 1, shoeL); }
      else {
        const fc = swing > 0 ? pants : pS, bc = swing > 0 ? pS : pants;
        r(5, 24, 4, 3, bc); r(4, 27, 4, 2, bc); r(3, 29, 6, 2, shoe);
        r(9, 24, 4, 3, fc); r(10, 27, 4, 2, fc); r(10, 29, 6, 2, shoe); r(11, 29, 3, 1, shoeL);
        r(5, 24, 8, 1, pants);
      }
    } else { r(5, 22, 11, 3, pants); r(5, 24, 11, 1, pS); r(13, 25, 3, 4, pants); r(13, 29, 5, 2, shoe); }
    // Göbekli gövde (öne doğru)
    R2(5, 13, 8, 1, shirt); R2(4, 14, 10, 2, shirt); R2(3, 16, 13, 6, shirt); R2(4, 22, 11, 2, shirt); R2(15, 17, 1, 4, shirt);
    R2(14, 16, 2, 6, shS); R2(4, 23, 10, 1, shS);
    if (vest) { R2(3, 14, 9, 10, vest); R2(4, 14, 1, 1, shirt); R2(3, 14, 2, 10, vS); R2(11, 14, 1, 10, vL); }
    if (L.stripe) for (let sx = 5; sx < 15; sx += 3) R2(sx, 14, 1, 9, L.stripe);
    if (L.tie) { R2(14, 14, 1, 1, "#f4f0e6"); R2(15, 15, 1, 5, L.tie); }
    if (apron) { R2(12, 15, 3, 13, apron); R2(15, 17, 1, 10, apron); R2(14, 19, 2, 8, aS); R2(5, 20, 7, 1, apron); R2(6, 13, 1, 7, apron); }
    // Kol
    if (seated) { R2(8, 15, 4, 5, shirt); R2(8, 15, 1, 5, shS); R2(10, 19, 6, 3, shirt); R2(16, 19, 2, 3, sk); }
    else { const ax = 7 + swing; R2(ax, 15, 4, 7, shirt); R2(ax, 15, 1, 7, shS); R2(ax + 3, 15, 1, 7, shS); R2(ax, 22, 4, 2, sk); }
    // Kafa
    R2(8, 12, 4, 2, sS);
    R2(7, 1, 7, 1, sk); R2(5, 2, 10, 1, sk); R2(4, 3, 12, 8, sk); R2(5, 11, 10, 1, sS); R2(6, 12, 8, 1, sS);
    R2(16, 6, 1, 3, sk); R2(16, 8, 1, 1, sS);
    R2(13, 8, 2, 1, blush);
    if (style === "bald") { R2(4, 4, 4, 6, hair); R2(4, 9, 3, 1, hD); R2(9, 2, 3, 1, sL); }
    else if (style === "short") { R2(7, 0, 7, 1, hair); R2(5, 1, 10, 1, hair); R2(4, 2, 11, 2, hair); R2(4, 4, 4, 5, hair); R2(4, 8, 3, 1, hD); R2(8, 1, 4, 1, hL); }
    else { R2(7, 0, 7, 1, hair); R2(5, 1, 10, 1, hair); R2(4, 2, 11, 2, hair); R2(3, 3, 5, 7, hair); R2(13, 4, 2, 1, hair); R2(4, 9, 3, 1, hD); R2(8, 1, 4, 1, hL); }
    R2(9, 6, 2, 3, sS); R2(10, 7, 1, 1, sk);
    R2(12, 5, 3, 1, hD); R2(13, 6, 1, 2, INK);
    if (mus) { R2(12, 9, 5, 1, mus); R2(12, 10, 2, 1, mus); R2(15, 10, 1, 1, "#9a4a40"); } else R2(14, 10, 2, 1, "#9a4a40");
    if (L.glasses) { R2(12, 5, 4, 1, GL); R2(12, 8, 4, 1, GL); R2(8, 6, 4, 1, GL); }
    if (style === "cap") { const cC = L.cap; R2(7, 0, 7, 1, cC); R2(5, 1, 10, 1, cC); R2(4, 2, 11, 2, cC); R2(3, 3, 3, 4, cC); R2(8, 1, 3, 1, shade(cC, 0.2)); R2(14, 4, 4, 1, shade(cC, -0.3)); }
    if (style === "fotr") { const fC = L.fotr, fD = shade(fC, -0.3); R2(7, -2, 7, 1, fC); R2(6, -1, 9, 2, fC); R2(7, -1, 2, 1, shade(fC, 0.18)); R2(6, 1, 9, 1, "#2a1d18"); R2(2, 2, 17, 1, fC); R2(3, 3, 15, 1, fD); }
    if (L.tespih) {
      const b1 = L.tespih, b2 = shade(L.tespih, -0.3);
      if (seated) { r(16, 22, 1, 1, b1); r(17, 23, 1, 1, b2); r(16, 24, 1, 1, b1); r(16, 25, 2, 1, "#c23b2e"); }
      else { const hx2 = 8 + swing, hy = 24 + bob; r(hx2, hy, 1, 1, b1); r(hx2 + 1, hy + 1, 1, 1, b2); r(hx2, hy + 2, 1, 1, b1); r(hx2 + 1, hy + 3, 1, 1, b2); r(hx2, hy + 4, 2, 1, "#c23b2e"); }
    }
  }

  // Kıraathane tiplemeleri. Her müşteri bir tipten türetilir; renkler tip içinde rastgele seçilir.
  const SKINS = ["#e8b48a", "#d9a077", "#c98e66"];
  const GRAY = ["#9b9b9b", "#bdbdbd", "#d8d8d8", "#7d7d7d"], DARK = ["#3a2c24", "#2a201b", "#4a3a30"];
  const TIPLER = [
    { tip: "emekli", w: 4, hair: GRAY, hairStyle: ["full", "short", "bald"], mustache: 0.95, cap: [0.6, ["#4a4a52", "#5b4a3a", "#3e3a34"]], glasses: 0.3,
      shirt: ["#f4f0e6", "#d9e2ea", "#e6dcc8"], vest: ["#5b4a3a", "#4a3a2a", "#6b5236", "#3e4a32"], pants: ["#463b33", "#33302e", "#4a4a44"], tespih: 0.7 },
    { tip: "dede", w: 2, hair: ["#e0e0e0", "#f0f0f0"], hairStyle: ["bald", "short"], mustache: 0.9, fotr: [0.7, ["#4a3c30", "#3a3a40", "#2e2a26"]], glasses: 0.85,
      shirt: ["#f4f0e6"], vest: ["#2e2a26", "#3a3a40", "#4a3c30"], pants: ["#2e2a26", "#3a3a40"], tespih: 0.8 },
    { tip: "esnaf", w: 3, hair: DARK, hairStyle: ["short", "full"], mustache: 0.9, cap: [0.15, ["#4a4a52"]], glasses: 0.15,
      shirt: ["#c8b89a", "#9aa4ae", "#b0a088"], vest: [null, "#3b2a22", "#5a2a2a"], pants: ["#33302e", "#3a3a40"], tespih: 0.35 },
    { tip: "memur", w: 2, hair: DARK, hairStyle: ["short"], mustache: 0.5, glasses: 0.6,
      shirt: ["#f4f0e6", "#d9e2ea"], vest: ["#2d3a4a", "#3a3a40", "#4a4038"], pants: ["#2d3a4a", "#3a3a40"], tie: ["#7a1f1a", "#2d3a5a", "#5a4a2a"], tespih: 0.1 },
    { tip: "genc", w: 2, hair: DARK, hairStyle: ["full", "short"], mustache: 0.15, glasses: 0.05,
      shirt: ["#3a3a3a", "#6a2a2a", "#2f4a6a"], vest: ["#1e1e22", null], pants: ["#3a5a8a", "#2f4a74"], tespih: 0.15 },
    { tip: "muhtar", w: 1, hair: ["#bdbdbd", "#9b9b9b"], hairStyle: ["short", "full"], mustache: 1, glasses: 0.3, fotr: [0.4, ["#2e2a26"]],
      shirt: ["#f4f0e6"], vest: ["#2b2b2b", "#2d2f3a"], pants: ["#2b2b2b", "#2d2f3a"], tie: ["#2b2b2b", "#7a1f1a"], tespih: 0.5 },
    { tip: "taraftar", w: 2, hair: DARK.concat(["#7d7d7d"]), hairStyle: ["short", "full", "bald"], mustache: 0.7, glasses: 0.1, cap: [0.2, ["#2f3a46"]],
      shirt: ["#d9a62a", "#b02a2a", "#2a5aa8", "#2f7a45"], stripe: ["#1f2a5a", "#e8c43a", "#f4f0e6", "#1e1e1e"], vest: [null], pants: ["#33302e", "#3a5a8a"], tespih: 0.3 },
  ];
  const TESPIH = ["#c8852a", "#7a1f1a", "#2b2b2b", "#d9b25a"];
  MK.TIPLER = TIPLER;
  MK.customerLook = function (seed) {
    const r = k => hash(seed, k), one = (a, k) => a[Math.floor(r(k) * a.length)];
    const tot = TIPLER.reduce((a, t) => a + t.w, 0);
    let u = r(0) * tot, T0 = TIPLER[0];
    for (const t of TIPLER) { if (u < t.w) { T0 = t; break; } u -= t.w; }
    const hair = one(T0.hair, 2), dark = DARK.includes(hair);
    const cap = T0.cap && r(6) < T0.cap[0] ? one(T0.cap[1], 7) : null;
    const fotr = !cap && T0.fotr && r(12) < T0.fotr[0] ? one(T0.fotr[1], 7) : null;
    return {
      tip: T0.tip, skin: one(SKINS, 1), hair, hairStyle: one(T0.hairStyle, 3),
      mustache: r(4) < T0.mustache ? (dark ? "#2e2420" : "#6e6e6e") : null,
      shirt: one(T0.shirt, 8), vest: one(T0.vest, 5), pants: one(T0.pants, 13), cap, fotr, glasses: r(9) < T0.glasses,
      tie: T0.tie ? one(T0.tie, 14) : null, stripe: T0.stripe ? one(T0.stripe, 15) : null,
      tespih: r(10) < T0.tespih ? one(TESPIH, 11) : null,
    };
  };
  MK.workerLook = { skin: "#e8b48a", hair: "#4a2e1e", hairStyle: "short", mustache: "#3a2418", shirt: "#f4f0e6", vest: null,
    pants: "#2b2b33", apron: "#2f6b45" };

  // ---------------- Simgeler ----------------
  MK.teaColor = (function () {
    const C = [[0, "#f1e6c8"], [0.08, "#e8b060"], [0.2, "#d27a2c"], [0.35, "#a8320f"], [0.5, "#6e1c08"], [0.7, "#4a1206"], [1, "#330a03"]];
    return function (r, sh = 0) {
      let i = 1; while (i < C.length - 1 && r > C[i][0]) i++;
      const [a, ca] = C[i - 1], [b, cb] = C[i], t = Math.min(1, Math.max(0, (r - a) / (b - a)));
      const A = hx(ca), B = hx(cb);
      return "rgb(" + A.map((v, k) => Math.round((v + (B[k] - v) * t) * (1 - sh))).join(",") + ")";
    };
  })();
  const TEA_R = { "Açık": 0.22, "Tavşan kanı": 0.35, "Demli": 0.5 };
  MK.icon = function (kind, variant) {
    if (kind === "cay") {
      const tea = MK.teaColor(TEA_R[variant] ?? 0.35), dark = MK.teaColor(TEA_R[variant] ?? 0.35, 0.3);
      return paint("ic" + variant, 20, 19, (c, r) => {
        const hw = [5, 5, 4, 3, 3, 4, 5, 5, 5, 4];
        for (let i = 0; i < 10; i++) { const y = 2 + i, w = hw[i]; r(10 - w, y, 2 * w, 1, i === 0 ? "#e6f0f2" : i > 7 ? dark : tea); r(10 - w, y, 1, 1, "#e6f0f2"); r(10 + w - 1, y, 1, 1, "#c9d8db"); }
        r(5, 1, 10, 1, "#d4a73b"); r(7, 4, 1, 3, "#f0b48a");
        r(6, 12, 8, 1, "#d6e4e6");
        r(2, 13, 16, 3, "#fbf7ee"); r(3, 16, 14, 1, "#e4dccb");
        for (let x = 2; x < 18; x += 4) r(x, 13, 2, 1, "#d63a2e");
        r(4, 15, 12, 1, "#d63a2e");
      });
    }
    if (kind === "tost") {
      const extra = variant === "Karışık" ? "#a8322a" : variant === "Domatesli" ? "#e0503c" : "#f2cf4a";
      return paint("it" + variant, 24, 16, (c, r) => {
        r(1, 11, 22, 3, "#fbf7ee"); r(2, 14, 20, 1, "#e4dccb"); r(1, 11, 22, 1, "#d63a2e");
        r(3, 2, 18, 9, "#c88a3c"); r(4, 3, 16, 3, "#e2b46c"); r(4, 8, 16, 2, "#e2b46c");
        for (let i = 0; i < 4; i++) { r(5 + i * 4, 3, 2, 1, "#8a5420"); r(4 + i * 4, 8, 2, 1, "#8a5420"); }
        r(3, 6, 18, 2, "#f2cf4a"); r(6, 6, 3, 2, extra); r(14, 6, 3, 2, extra); r(5, 7, 1, 2, "#e0b83a"); r(17, 7, 1, 2, "#e0b83a");
        r(11, 2, 1, 9, "#8a5420");
      });
    }
    return null;
  };

  // ---------------- Zeminler (32x32) ----------------
  MK.FLOORS = {
    parke: { name: "Ceviz parke", price: 0 },
    dama: { name: "Yeşil dama", price: 150 },
    karo: { name: "Kiremit karo", price: 220 },
    mermer: { name: "Mermer", price: 350 },
  };
  function bevel(c, x, y, w, h, base, hi = 0.12, lo = -0.18) {
    R(c, x, y, w, h, base); R(c, x, y, w, 1, shade(base, hi)); R(c, x, y, 1, h, shade(base, hi * 0.6));
    R(c, x, y + h - 1, w, 1, shade(base, lo)); R(c, x + w - 1, y, 1, h, shade(base, lo * 0.7));
  }
  MK.drawFloorTile = function (c, kind, x, y, i, j) {
    if (kind === "dama") {
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        const g = (i * 2 + a + j * 2 + b) % 2;
        bevel(c, x + a * 16, y + b * 16, 16, 16, g ? "#e9dfc2" : "#3f7a52", 0.1, -0.12);
        if (hash(i * 2 + a, j * 2 + b) < 0.3) R(c, x + a * 16 + 4 + Math.floor(hash(i, j, a) * 8), y + b * 16 + 5, 2, 1, g ? "#ddd1b0" : "#376c48");
      }
    } else if (kind === "karo") {
      R(c, x, y, 32, 32, "#d8b994");
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        const v = hash(i * 2 + a, j * 2 + b);
        bevel(c, x + a * 16 + 1, y + b * 16 + 1, 14, 14, v < 0.33 ? "#b5653d" : v < 0.66 ? "#ab5c37" : "#bd6d44", 0.15, -0.2);
      }
      for (const [px, py] of [[0, 0], [16, 0], [0, 16], [16, 16]]) { R(c, x + px - 1, y + py, 3, 1, "#efe3c8"); R(c, x + px, y + py - 1, 1, 3, "#efe3c8"); }
    } else if (kind === "mermer") {
      bevel(c, x, y, 32, 32, "#e6e2da", 0.15, -0.1);
      let vx = Math.floor(hash(i, j) * 32), vy = 0;
      for (let k = 0; k < 40; k++) { R(c, x + ((vx % 32) + 32) % 32, y + vy, 1, 1, "#cbc4b6"); vy += hash(i, j, k) < 0.7 ? 1 : 0; vx += hash(j, i, k) < 0.5 ? 1 : -1; if (vy > 31) break; }
      for (let k = 0; k < 6; k++) R(c, x + Math.floor(hash(i, j, k + 9) * 30), y + Math.floor(hash(j, i, k + 9) * 30), 2, 1, "#d9d3c7");
    } else {
      const sh = ["#8b5a36", "#93603a", "#7f5232", "#875834", "#9a6640"];
      for (let r = 0; r < 4; r++) {
        const row = j * 4 + r, py = y + r * 8;
        const seg = Math.floor((i * 32 + row * 23) / 64), col = sh[Math.floor(hash(row, seg) * sh.length)];
        R(c, x, py, 32, 8, col); R(c, x, py, 32, 1, shade(col, 0.12)); R(c, x, py + 7, 32, 1, "#5e3a22");
        for (let k = 0; k < 3; k++) { const gx = Math.floor(hash(row, i, k) * 28); R(c, x + gx, py + 2 + k * 2, 3 + Math.floor(hash(i, row, k) * 4), 1, shade(col, -0.1)); }
        const joint = ((row * 23 * 7) % 64) - (i * 32) % 64;
        for (const jx of [joint, joint + 64, joint - 64]) if (jx >= 0 && jx < 32) { R(c, x + jx, py, 1, 7, "#5e3a22"); R(c, x + jx + 1, py + 1, 1, 6, shade(col, 0.1)); }
      }
    }
  };

  // ---------------- Duvarlar (yükseklik 112) ----------------
  MK.WALLS = {
    siva: { name: "Sıva ve ceviz lambri", price: 0 },
    cini: { name: "Mavi çini", price: 0 },
    yesil: { name: "Yeşil lambri", price: 180 },
    tugla: { name: "Tuğla", price: 250 },
  };
  function cini(c, x, y) {
    R(c, x, y, 16, 16, "#2a58a0");
    R(c, x + 1, y + 1, 14, 14, "#3567b2");
    R(c, x + 7, y + 2, 2, 12, "#eef2f8"); R(c, x + 2, y + 7, 12, 2, "#eef2f8");
    R(c, x + 5, y + 5, 6, 6, "#eef2f8"); R(c, x + 6, y + 6, 4, 4, "#3aa0a8"); R(c, x + 7, y + 7, 2, 2, "#c23b2c");
    R(c, x, y, 2, 2, "#eef2f8"); R(c, x + 14, y, 2, 2, "#eef2f8"); R(c, x, y + 14, 2, 2, "#eef2f8"); R(c, x + 14, y + 14, 2, 2, "#eef2f8");
    R(c, x + 3, y + 3, 1, 1, "#c23b2c"); R(c, x + 12, y + 3, 1, 1, "#c23b2c"); R(c, x + 3, y + 12, 1, 1, "#c23b2c"); R(c, x + 12, y + 12, 1, 1, "#c23b2c");
  }
  // h: duvar yüksekliği. Sıva bandı (10..66) sabit, süsler oraya asılır; alt bant ve süpürgelik h'ye göre kısalır.
  MK.drawWall = function (c, kind, x0, w, h = 112) {
    const B = h - 12;
    R(c, x0, 0, w, 10, "#3a2618"); R(c, x0, 8, w, 2, "#5e3b22");
    if (kind === "tugla") {
      for (let y = 10; y < B; y += 9) for (let x = x0 - ((y - 10) / 9 % 2) * 12; x < x0 + w; x += 24) {
        const xs = Math.max(x, x0), xe = Math.min(x + 23, x0 + w);
        if (xe > xs) { const col = hash(x, y) < 0.5 ? "#a4533a" : hash(x, y) < 0.8 ? "#99492f" : "#ad5d40"; R(c, xs, y, xe - xs, Math.min(8, B - y), col); R(c, xs, y, xe - xs, 1, shade(col, 0.15)); R(c, xs, y + 7, xe - xs, 1, shade(col, -0.15)); }
      }
      for (let y = 18; y < B; y += 9) R(c, x0, y, w, 1, "#d8c1a6");
    } else {
      R(c, x0, 10, w, 58, "#efe3c8");
      for (let k = 0; k < w / 3; k++) R(c, x0 + Math.floor(hash(k, 1) * w), 12 + Math.floor(hash(k, 2) * 54), 2, 1, "#e5d6b6");
      R(c, x0, 10, w, 3, "#dccdaf");
      if (kind === "siva") {
        // Unity'deki duvar: krem sıva, altında çerçeveli ceviz lambri, üstünde pervaz
        R(c, x0, 58, w, B - 58, "#5a361f");
        for (let x = x0; x < x0 + w; x += 32) {
          R(c, x, 58, 1, B - 58, "#3a2214"); R(c, x + 1, 58, 1, B - 58, "#6e4528");
          R(c, x + 5, 66, 22, B - 72, "#4a2c18"); R(c, x + 6, 67, 20, B - 74, "#623c22");
          R(c, x + 6, 67, 20, 1, "#7a4c2c"); R(c, x + 6, 67, 1, B - 74, "#74482a"); R(c, x + 6, B - 8, 20, 1, "#3e2414");
          for (let k = 0; k < 4; k++) R(c, x + 9 + Math.floor(hash(x, k) * 14), 70 + Math.floor(hash(k, x) * (B - 80)), 1, 6, "#57341d");
        }
        R(c, x0, 56, w, 4, "#3a2214"); R(c, x0, 56, w, 1, "#7a4c2c"); R(c, x0, 60, w, 1, "#2a180e");
      } else if (kind === "yesil") {
        const ph = B - 76;
        R(c, x0, 66, w, B - 66, "#2f6b45");
        for (let x = x0; x < x0 + w; x += 16) { R(c, x, 66, 1, B - 66, "#1f4f33"); R(c, x + 1, 68, 1, B - 68, "#3f7f57"); R(c, x + 4, 72, 9, ph, "#2a6140"); R(c, x + 4, 72, 9, 1, "#1f4f33"); R(c, x + 4, 71 + ph, 9, 1, "#3f7f57"); }
        R(c, x0, 66, w, 3, "#c9a24a"); R(c, x0, 69, w, 1, "#8c6c26");
      } else {
        for (let x = x0; x < x0 + w; x += 16) for (let y = 68; y < B; y += 16) cini(c, x, y);
        R(c, x0, 66, w, 2, "#1f3f75"); R(c, x0, 66, w, 1, "#c9a24a");
      }
    }
    R(c, x0, B, w, 12, "#5e3b22"); R(c, x0, B, w, 2, "#7a5232"); R(c, x0, B + 10, w, 2, "#3a2618");
  };
  // Arka duvar: sadece lambalar (slot aralarında). Süsler MK.drawWallItem ile slotlara asılır.
  MK.drawWallDeco = function (c, x0, w) {
    for (let x = x0 + 64; x < x0 + w - 8; x += 128) {
      R(c, x, 0, 1, 18, "#2b2018");
      const g = c.createRadialGradient(x, 26, 2, x, 60, 90);
      g.addColorStop(0, "rgba(255,226,150,.32)"); g.addColorStop(1, "rgba(255,226,150,0)");
      c.fillStyle = g; c.fillRect(x - 90, 16, 180, 150);
      R(c, x - 6, 17, 13, 3, INK); R(c, x - 9, 19, 19, 7, INK);
      R(c, x - 5, 18, 11, 2, "#b8862e"); R(c, x - 8, 20, 17, 5, "#c99a3a"); R(c, x - 8, 20, 4, 5, "#e3b850"); R(c, x - 6, 26, 13, 2, "#fff0b8");
    }
  };
  MK.WALL_SLOT = 64;
  MK.WALL_DECOS = {
    hat: { name: "Hat levhası", price: 0 },
    pencere: { name: "Pencere", price: 100 },
    manzara: { name: "Boğaz tablosu", price: 80 },
    saat: { name: "Duvar saati", price: 60 },
    tabak: { name: "Tabak rafı", price: 70 },
    ayna: { name: "Ayna", price: 90 },
    nazar: { name: "Nazarlık", price: 30 },
    cinipano: { name: "Çini pano", price: 140 },
    oyma: { name: "Oyma ahşap panel", price: 120 },
    fotograf: { name: "Eski fotoğraflar", price: 70 },
  };
  function disc(c, cx, cy, r, col) { for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); R(c, cx - w, cy + dy, 2 * w + 1, 1, col); } }
  MK.drawWallItem = function (c, id, cx) {
    const x = cx - 22;
    if (id === "hat") {
      const hx = cx - 20;
      R(c, hx - 1, 21, 42, 32, INK); R(c, hx, 22, 40, 30, "#6b4226"); R(c, hx + 1, 23, 38, 1, "#8a5a36");
      R(c, hx + 3, 25, 34, 24, "#c9a24a"); R(c, hx + 4, 26, 32, 22, "#efe6cf");
      for (let k = 0; k < 9; k++) R(c, hx + 7 + k * 3, 31 + Math.floor(hash(cx, k) * 6), 2, 2 + Math.floor(hash(k, cx) * 4), "#2b2018");
      R(c, hx + 8, 41, 24, 1, "#2b2018"); R(c, hx + 18, 28, 1, 3, "#2b2018"); R(c, hx + 6, 44, 3, 1, "#a8322a");
    } else if (id === "pencere") {
      for (const s of [-1, 1]) { const px = s < 0 ? x - 5 : x + 41; R(c, px - 1, 10, 10, 49, INK); R(c, px, 11, 8, 47, "#a8322a"); R(c, px + (s < 0 ? 5 : 1), 11, 2, 47, "#7e211b"); R(c, px + 2, 11, 1, 47, "#c8483c"); R(c, px - 1, 38, 10, 3, "#c9a24a"); }
      R(c, x - 1, 11, 46, 49, INK); R(c, x, 12, 44, 47, "#7a4a2a"); R(c, x, 12, 44, 2, "#9a6a3a");
      for (let y = 16; y < 55; y++) R(c, x + 4, y, 36, 1, mix("#7fbfe6", "#dff0f4", (y - 16) / 39));
      R(c, x + 30, 20, 5, 4, "#fff6c8"); R(c, x + 31, 19, 3, 6, "#fff6c8");
      for (let i = 0; i < 6; i++) { const bh = 5 + Math.floor(hash(i, cx) * 9); R(c, x + 4 + i * 6, 55 - bh, 6, bh, i % 2 ? "#9fb4c0" : "#b3c6cf"); R(c, x + 6 + i * 6, 57 - bh, 1, 1, "#fff2b0"); }
      disc(c, x + 15, 45, 5, "#8fa4b0"); R(c, x + 8, 34, 2, 21, "#8fa4b0"); R(c, x + 8, 32, 2, 2, "#8fa4b0"); R(c, x + 22, 36, 2, 19, "#8fa4b0");
      R(c, x + 21, 14, 2, 41, "#7a4a2a"); R(c, x + 4, 33, 36, 2, "#7a4a2a"); R(c, x + 21, 14, 1, 41, "#9a6a3a");
      for (let i = 0; i < 6; i++) R(c, x + 7 + i, 23 - i, 1, 1, "rgba(255,255,255,.8)"), R(c, x + 26 + i, 50 - i, 1, 1, "rgba(255,255,255,.6)");
      R(c, x - 4, 55, 52, 6, INK); R(c, x - 3, 56, 50, 4, "#e9dcc0"); R(c, x - 3, 56, 50, 1, "#fff8e8"); R(c, x - 3, 59, 50, 1, "#c9b896");
      R(c, x + 30, 48, 8, 8, INK); R(c, x + 31, 50, 6, 6, "#b8622f"); R(c, x + 31, 50, 6, 1, "#d28648"); disc(c, x + 34, 46, 3, "#3f8a5a"); R(c, x + 33, 44, 2, 2, "#e0503c");
    } else if (id === "manzara") {
      R(c, x - 1, 19, 46, 36, INK); R(c, x, 20, 44, 34, "#c9a24a"); R(c, x, 20, 44, 1, "#f0d070"); R(c, x + 1, 52, 43, 1, "#8c6c26");
      R(c, x + 3, 23, 38, 28, INK);
      for (let y = 24; y < 40; y++) R(c, x + 4, y, 36, 1, mix("#f0b878", "#f7e2b0", (y - 24) / 16));
      disc(c, x + 31, 34, 4, "#fff0c0");
      for (let y = 40; y < 50; y++) R(c, x + 4, y, 36, 1, mix("#3a6ea8", "#24497a", (y - 40) / 10));
      R(c, x + 8, 42, 10, 1, "#8fb8e0"); R(c, x + 24, 46, 8, 1, "#8fb8e0");
      disc(c, x + 16, 35, 4, "#4a3a4a"); R(c, x + 10, 35, 13, 5, "#4a3a4a"); R(c, x + 9, 27, 1, 13, "#4a3a4a"); R(c, x + 23, 28, 1, 12, "#4a3a4a"); R(c, x + 16, 29, 1, 2, "#4a3a4a");
      R(c, x + 4, 39, 6, 1, "#4a3a4a"); R(c, x + 26, 38, 14, 2, "#5a4a5a");
    } else if (id === "saat") {
      R(c, cx, 10, 1, 8, "#2b2018");
      disc(c, cx, 34, 16, INK); disc(c, cx, 34, 15, "#7a4a2a"); disc(c, cx, 34, 13, "#c9a24a"); disc(c, cx, 34, 12, "#fbf7ee");
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; R(c, Math.round(cx + Math.sin(a) * 10), Math.round(34 - Math.cos(a) * 10), 1, 1, i % 3 ? "#8a7a6a" : INK); }
      for (let i = 0; i < 7; i++) R(c, cx, 34 - i, 1, 1, INK);
      for (let i = 0; i < 6; i++) R(c, cx + i, 34 + Math.round(i * 0.4), 1, 1, INK);
      R(c, cx - 1, 33, 3, 3, "#a8322a"); R(c, cx - 7, 27, 3, 1, "#ffffff");
    } else if (id === "tabak") {
      R(c, x - 2, 52, 48, 5, INK); R(c, x - 1, 53, 46, 3, "#7a4a2a"); R(c, x - 1, 53, 46, 1, "#9a6a3a");
      for (const bx of [x + 3, x + 39]) { R(c, bx, 56, 3, 6, INK); R(c, bx + 1, 56, 1, 5, "#5a341c"); }
      const plates = [["#2f5fa8", "#d63a2e"], ["#d63a2e", "#2f8a6a"], ["#2f8a6a", "#2f5fa8"]];
      plates.forEach(([rim, mid], i) => {
        const px = x + 8 + i * 14, py = 42, r = i === 1 ? 9 : 7, py2 = i === 1 ? py - 2 : py;
        disc(c, px, py2, r + 1, INK); disc(c, px, py2, r, "#fbf7ee"); disc(c, px, py2, r - 1, rim); disc(c, px, py2, r - 2, "#fbf7ee");
        disc(c, px, py2, r - 4, mid); R(c, px - r + 2, py2 - r + 3, 2, 1, "#ffffff");
      });
    } else if (id === "ayna") {
      for (let dy = -21; dy <= 21; dy++) { const w = Math.round(14 * Math.sqrt(1 - (dy / 21.5) ** 2)); R(c, cx - w - 1, 36 + dy, 2 * w + 2, 1, INK); }
      for (let dy = -20; dy <= 20; dy++) { const w = Math.round(13 * Math.sqrt(1 - (dy / 20.5) ** 2)); R(c, cx - w, 36 + dy, 2 * w, 1, "#c9a24a"); }
      for (let dy = -17; dy <= 17; dy++) { const w = Math.round(10 * Math.sqrt(1 - (dy / 17.5) ** 2)); R(c, cx - w, 36 + dy, 2 * w, 1, mix("#cfe0e4", "#8fa8b0", (dy + 17) / 34)); }
      for (let i = 0; i < 8; i++) R(c, cx - 6 + i, 30 - i, 1, 1, "#ffffff"), R(c, cx - 3 + i, 40 - i, 1, 1, "rgba(255,255,255,.6)");
      R(c, cx - 2, 14, 4, 2, "#f0d070"); R(c, cx - 1, 56, 2, 2, "#f0d070");
    } else if (id === "cinipano") { // 3x3 çini, altın çerçeve
      R(c, x - 1, 13, 46, 46, INK); R(c, x, 14, 44, 44, "#c9a24a"); R(c, x, 14, 44, 1, "#f0d070");
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
        const tx = x + 3 + i * 13, ty = 17 + j * 13;
        R(c, tx, ty, 12, 12, "#2a58a0"); R(c, tx + 1, ty + 1, 10, 10, "#eef2f8");
        R(c, tx + 5, ty + 2, 2, 8, "#2f6fb8"); R(c, tx + 2, ty + 5, 8, 2, "#2f6fb8"); R(c, tx + 5, ty + 5, 2, 2, (i + j) % 2 ? "#c23b2c" : "#3aa0a8");
        R(c, tx + 2, ty + 2, 1, 1, "#3aa0a8"); R(c, tx + 9, ty + 9, 1, 1, "#3aa0a8");
      }
    } else if (id === "oyma") { // oyma ahşap panel, ortada rozet
      R(c, x - 1, 11, 46, 50, INK); R(c, x, 12, 44, 48, "#7a4a2a"); R(c, x, 12, 44, 2, "#a8743f"); R(c, x, 58, 44, 2, "#4e2f1a");
      R(c, x + 4, 16, 36, 40, "#6b4226"); R(c, x + 4, 16, 36, 1, "#4e2f1a"); R(c, x + 4, 55, 36, 1, "#9a6238");
      for (let k = 0; k < 4; k++) { R(c, x + 6 + k * 9, 18, 6, 2, "#9a6238"); R(c, x + 6 + k * 9, 52, 6, 2, "#9a6238"); }
      disc(c, cx, 36, 10, "#4e2f1a"); disc(c, cx, 36, 9, "#9a6238"); disc(c, cx, 36, 6, "#7a4a2a"); disc(c, cx, 36, 3, "#c9a24a");
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; R(c, Math.round(cx + Math.cos(a) * 8), Math.round(36 + Math.sin(a) * 8), 1, 1, "#c9a24a"); }
    } else if (id === "fotograf") { // eski siyah-beyaz çerçeveli fotoğraflar
      const fr = (fx, fy, w, h, k) => {
        R(c, fx - 1, fy - 1, w + 2, h + 2, INK); R(c, fx, fy, w, h, "#3a2618"); R(c, fx + 2, fy + 2, w - 4, h - 4, "#d9cfb8");
        R(c, fx + 3, fy + 3, w - 6, h - 6, "#b8ab90");
        disc(c, fx + Math.floor(w / 2), fy + Math.floor(h / 2) - 2, 3, "#6e6250"); R(c, fx + Math.floor(w / 2) - 4, fy + Math.floor(h / 2) + 2, 8, h - Math.floor(h / 2) - 5, "#6e6250");
        if (k) R(c, fx + Math.floor(w / 2) - 3, fy + Math.floor(h / 2) - 5, 6, 2, "#4a4036");
      };
      R(c, cx, 9, 1, 6, "#2b2018");
      fr(x + 2, 15, 18, 22, 1); fr(x + 24, 15, 18, 22, 0); fr(x + 12, 40, 20, 18, 1);
    } else if (id === "nazar") {
      R(c, cx, 10, 1, 14, "#a8322a");
      disc(c, cx, 36, 12, INK); disc(c, cx, 36, 11, "#1f3f9a"); disc(c, cx, 36, 8, "#fbf7ee"); disc(c, cx, 36, 6, "#5fa8e0"); disc(c, cx, 36, 3, "#141414");
      R(c, cx - 6, 29, 3, 2, "#6a8ae0"); R(c, cx - 2, 33, 1, 1, "#ffffff");
      R(c, cx - 1, 48, 3, 6, "#a8322a"); R(c, cx - 3, 53, 7, 2, "#c9a24a");
    }
  };

  // ---------------- Saksılar (1 parsel, 32x48 sprite) ----------------
  MK.PLANTS = {
    sardunya: { name: "Teneke sardunya", price: 0, keyif: 1 },
    feslegen: { name: "Fesleğen", price: 40, keyif: 1 },
    begonya: { name: "Begonya", price: 60, keyif: 1.2 },
    kaucuk: { name: "Kauçuk", price: 90, keyif: 1.5 },
  };
  function leafBlob(r, cx, cy, rad, col, hi) { for (let dy = -rad; dy <= rad; dy++) { const w = Math.round(Math.sqrt(rad * rad - dy * dy)); r(cx - w, cy + dy, 2 * w + 1, 1, col); } if (hi) r(cx - 1, cy - rad + 1, 2, 1, hi); }
  MK.plantSprite = function (kind) {
    return paint("saksi:" + kind, 32, 48, (c, r) => {
      if (kind === "sardunya") { // zeytinyağı tenekesinde sardunya
        r(8, 34, 16, 12, "#9aa4aa"); r(8, 34, 16, 2, "#c8d0d4"); r(9, 38, 14, 5, "#c23b2c"); r(10, 39, 12, 3, "#e8c43a"); r(22, 35, 1, 10, "#6f787e");
        for (const [x, y, rd] of [[11, 30, 4], [20, 29, 4], [16, 25, 5], [9, 24, 3], [23, 23, 3]]) leafBlob(r, x, y, rd, "#3d7a3a", "#5e9e4f");
        for (const [x, y] of [[13, 19], [20, 17], [8, 20], [24, 20], [17, 14]]) { leafBlob(r, x, y, 3, "#d8302a"); r(x - 1, y - 1, 2, 1, "#f06a5a"); }
      } else if (kind === "feslegen") { // toprak saksıda fesleğen
        r(10, 36, 12, 10, "#b8622f"); r(9, 34, 14, 3, "#c97a42"); r(9, 34, 14, 1, "#e0965a"); r(19, 37, 2, 9, "#96501f");
        for (const [x, y, rd] of [[12, 30, 4], [20, 30, 4], [16, 26, 5], [11, 23, 3], [21, 22, 3], [16, 19, 3]]) leafBlob(r, x, y, rd, "#5fa84a", "#8fd06a");
      } else if (kind === "begonya") { // mavi çini saksıda begonya
        r(9, 35, 14, 11, "#2f5fa8"); r(8, 33, 16, 3, "#3f74c0"); r(10, 39, 12, 2, "#eef2f8"); r(13, 39, 2, 2, "#c23b2c"); r(18, 39, 2, 2, "#c23b2c");
        for (const [x, y, rd] of [[11, 29, 4], [21, 29, 4], [16, 26, 4]]) leafBlob(r, x, y, rd, "#2e6a3a", "#4f8e4f");
        for (const [x, y] of [[10, 23], [16, 20], [22, 23], [13, 26], [20, 26]]) { leafBlob(r, x, y, 2, "#e86a9a"); r(x, y, 1, 1, "#fff0b0"); }
      } else { // kauçuk: uzun, iri koyu yapraklı
        r(9, 36, 14, 10, "#a8522a"); r(8, 34, 16, 3, "#c06a3a"); r(8, 34, 16, 1, "#d88a52");
        r(15, 6, 2, 29, "#5a3a1e");
        for (const [x, y, s] of [[10, 28, -1], [22, 24, 1], [9, 18, -1], [22, 13, 1], [12, 8, -1], [19, 4, 1]]) {
          for (let k = 0; k < 7; k++) { const w = 4 - Math.abs(k - 3); r(x - w + s, y + k - 3, 2 * w + 2, 1, "#1f4a2a"); }
          r(x + s, y - 2, 1, 4, "#3f7a4a");
        }
      }
    });
  };
  MK.drawPlant = function (c, kind, x, y) {
    c.fillStyle = "rgba(20,10,5,.28)"; c.fillRect(x + 6, y + 26, 20, 4);
    c.drawImage(MK.plantSprite(kind), x, y - 18);
  };

  // ---------------- Halılar (128x96) ----------------
  MK.CARPETS = {
    kirmizi: { name: "Kırmızı kilim", price: 0, keyif: 1, A: "#5e1a1a", B: "#e0b45a", C: "#a8322a", M: "#2b3d6b", N: "#f0e2c0" },
    mavi: { name: "Mavi kilim", price: 80, keyif: 1.2, A: "#1c2a52", B: "#d9c58a", C: "#2f4c8a", M: "#a8322a", N: "#f0e2c0" },
    yesil: { name: "Yeşil kilim", price: 80, keyif: 1.2, A: "#1b4029", B: "#e0c98a", C: "#3d7a52", M: "#a8322a", N: "#f0e2c0" },
    yok: { name: "Halısız", price: 0 },
  };
  function stepDiamond(c, cx, cy, rad, col, stepH = 2) {
    for (let d = 0; d <= rad; d += stepH) { const wdt = (rad - d) * 2; R(c, cx - wdt / 2, cy - d - stepH, wdt, stepH, col); R(c, cx - wdt / 2, cy + d, wdt, stepH, col); }
  }
  MK.drawCarpet = function (c, kind, x, y, w, h) {
    const k = MK.CARPETS[kind]; if (!k || !k.A) return;
    for (let i = x + 4; i < x + w - 4; i += 3) { R(c, i, y, 1, 4, k.N); R(c, i, y + h - 4, 1, 4, k.N); }
    R(c, x + 2, y + 3, w - 4, h - 6, k.A);
    R(c, x + 5, y + 6, w - 10, h - 12, k.B);
    for (let i = x + 6; i < x + w - 6; i += 6) { stepDiamond(c, i + 3, y + 8, 3, k.A, 1); stepDiamond(c, i + 3, y + h - 8, 3, k.A, 1); }
    R(c, x + 10, y + 12, w - 20, h - 24, k.C);
    for (let n = 0; n < 60; n++) R(c, x + 10 + Math.floor(hash(x, n) * (w - 20)), y + 12 + Math.floor(hash(n, y) * (h - 24)), 1, 1, shade(k.C, hash(n, n) < 0.5 ? 0.08 : -0.1));
    const cx = x + w / 2, cy = y + h / 2;
    stepDiamond(c, cx, cy, 22, k.A, 2); stepDiamond(c, cx, cy, 18, k.B, 2); stepDiamond(c, cx, cy, 13, k.M, 2); stepDiamond(c, cx, cy, 7, k.N, 2); R(c, cx - 2, cy - 2, 4, 4, k.A);
    const side = h > w ? [[cx, y + 24], [cx, y + h - 24]] : [[x + 24, cy], [x + w - 24, cy]];
    for (const [sx, sy] of side) { stepDiamond(c, sx, sy, 9, k.M, 2); stepDiamond(c, sx, sy, 4, k.B, 2); }
    R(c, x + 2, y + 3, w - 4, 1, shade(k.A, 0.15));
  };

  // ---------------- Masa ve sandalye ----------------
  MK.TABLES = {
    ahsap: { name: "Ceviz masa", price: 0, top: "#9a6238", face: "#6b4226", leg: "#4e2f1a" },
    koyu: { name: "Koyu meşe", price: 120, top: "#5e3a24", face: "#3e2616", leg: "#2a1a10" },
    cuha: { name: "Yeşil çuha (okey)", price: 150, top: "#7a4a2a", face: "#5a3420", leg: "#3e2616", felt: "#2f7a4a" },
    mermer: { name: "Mermer masa", price: 200, top: "#ece8e0", face: "#3a3a3e", leg: "#2a2a2e", marble: true },
  };
  // x,y: masanın kapladığı 2x1 karonun sol üstü. Üst tabla y-8..y+13, etek y+14..y+21, ayaklar y+32'ye kadar.
  MK.drawTable = function (c, kind, x, y) {
    const k = MK.TABLES[kind] || MK.TABLES.ahsap, top = k.top, tL = shade(top, 0.22), tD = shade(top, -0.22);
    const face = k.face, fD = shade(face, -0.28), fL = shade(face, 0.15), leg = k.leg;
    c.fillStyle = "rgba(20,10,5,.28)"; c.fillRect(x - 2, y + 28, 68, 5); c.fillRect(x + 2, y + 27, 60, 7);
    // Tornalı ayaklar
    for (const lx of [x + 3, x + 55]) {
      R(c, lx - 1, y + 20, 8, 12, INK); R(c, lx, y + 20, 6, 11, leg); R(c, lx + 1, y + 20, 1, 11, shade(leg, 0.25));
      R(c, lx - 1, y + 24, 8, 2, INK); R(c, lx, y + 24, 6, 1, shade(leg, 0.15));
      R(c, lx - 2, y + 30, 10, 3, INK); R(c, lx - 1, y + 30, 8, 2, shade(leg, -0.2));
    }
    // Tabla (yuvarlatılmış köşe, kalın kenar)
    R(c, x - 1, y - 9, 66, 1, INK); R(c, x - 3, y - 8, 70, 30, INK); R(c, x - 2, y + 22, 68, 1, INK);
    R(c, x - 2, y - 8, 68, 22, top); R(c, x - 2, y - 8, 1, 1, INK); R(c, x + 65, y - 8, 1, 1, INK);
    R(c, x - 1, y - 7, 66, 1, tL); R(c, x - 2, y - 7, 1, 20, shade(top, 0.1)); R(c, x + 65, y - 7, 1, 20, tD);
    if (k.felt) {
      R(c, x + 3, y - 4, 58, 14, shade(top, -0.35)); R(c, x + 4, y - 3, 56, 12, k.felt); R(c, x + 4, y - 3, 56, 1, shade(k.felt, 0.2));
      for (let i = 0; i < 14; i++) R(c, x + 6 + Math.floor(hash(i, x) * 52), y - 1 + Math.floor(hash(x, i) * 9), 1, 1, shade(k.felt, -0.12));
    } else if (k.marble) {
      for (let i = 0; i < 26; i++) R(c, x + Math.floor(hash(i, 7) * 62), y - 6 + Math.floor(hash(7, i) * 18), 1 + (i % 3), 1, i % 4 ? "#d8d2c6" : "#c4bdb0");
      for (let i = 0; i < 12; i++) R(c, x + 8 + i * 4, y - 5 + Math.round(Math.sin(i * 0.9) * 3) + 6, 3, 1, "#cfc8bb");
      R(c, x + 2, y - 5, 10, 1, "#ffffff");
    } else {
      for (let i = 0; i < 5; i++) {
        const gy = y - 5 + i * 4, col = shade(top, i % 2 ? -0.08 : 0.06);
        for (let gx = x; gx < x + 62; gx += 10 + Math.floor(hash(i, gx) * 8)) R(c, gx, gy, 6 + Math.floor(hash(gx, i) * 8), 1, col);
      }
      R(c, x + 40, y + 2, 3, 2, tD); R(c, x + 39, y + 2, 1, 1, shade(top, -0.1));
    }
    R(c, x - 2, y + 12, 68, 2, tD); R(c, x - 2, y + 13, 68, 1, shade(tD, -0.15));
    // Etek
    R(c, x - 2, y + 14, 68, 8, face); R(c, x - 2, y + 14, 68, 1, fD);
    R(c, x + 6, y + 16, 22, 4, fD); R(c, x + 36, y + 16, 22, 4, fD); R(c, x + 6, y + 19, 22, 1, fL); R(c, x + 36, y + 19, 22, 1, fL);
    R(c, x + 30, y + 17, 4, 2, k.marble ? "#c9a24a" : shade(face, -0.4)); R(c, x + 31, y + 17, 1, 1, k.marble ? "#f0d070" : fL);
    R(c, x - 2, y + 21, 68, 1, fD);
  };
  // Kare masa: 1 parsel (32x32). x,y karonun sol üstü; tabla y-8..y+13, etek y+14..y+21.
  MK.drawTableS = function (c, kind, x, y) {
    const k = MK.TABLES[kind] || MK.TABLES.ahsap, top = k.top, tL = shade(top, 0.22), tD = shade(top, -0.22);
    const face = k.face, fD = shade(face, -0.28), fL = shade(face, 0.15), leg = k.leg;
    c.fillStyle = "rgba(20,10,5,.28)"; c.fillRect(x - 2, y + 28, 36, 5); c.fillRect(x + 1, y + 27, 30, 7);
    for (const lx of [x + 1, x + 25]) {
      R(c, lx - 1, y + 20, 8, 12, INK); R(c, lx, y + 20, 6, 11, leg); R(c, lx + 1, y + 20, 1, 11, shade(leg, 0.25));
      R(c, lx - 2, y + 30, 10, 3, INK); R(c, lx - 1, y + 30, 8, 2, shade(leg, -0.2));
    }
    R(c, x - 2, y - 9, 36, 1, INK); R(c, x - 4, y - 8, 40, 30, INK); R(c, x - 3, y + 22, 38, 1, INK);
    R(c, x - 3, y - 8, 38, 22, top); R(c, x - 2, y - 7, 36, 1, tL); R(c, x - 3, y - 7, 1, 20, shade(top, 0.1)); R(c, x + 34, y - 7, 1, 20, tD);
    if (k.felt) {
      R(c, x + 1, y - 4, 30, 14, shade(top, -0.35)); R(c, x + 2, y - 3, 28, 12, k.felt); R(c, x + 2, y - 3, 28, 1, shade(k.felt, 0.2));
      for (let i = 0; i < 8; i++) R(c, x + 4 + Math.floor(hash(i, x) * 24), y - 1 + Math.floor(hash(x, i) * 9), 1, 1, shade(k.felt, -0.12));
    } else if (k.marble) {
      for (let i = 0; i < 14; i++) R(c, x - 1 + Math.floor(hash(i, 7) * 32), y - 6 + Math.floor(hash(7, i) * 18), 1 + (i % 3), 1, i % 4 ? "#d8d2c6" : "#c4bdb0");
      for (let i = 0; i < 6; i++) R(c, x + 4 + i * 4, y - 5 + Math.round(Math.sin(i * 0.9) * 3) + 6, 3, 1, "#cfc8bb");
      R(c, x, y - 5, 8, 1, "#ffffff");
    } else {
      for (let i = 0; i < 5; i++) {
        const gy = y - 5 + i * 4, col = shade(top, i % 2 ? -0.08 : 0.06);
        for (let gx = x - 2; gx < x + 32; gx += 9 + Math.floor(hash(i, gx) * 7)) R(c, gx, gy, 5 + Math.floor(hash(gx, i) * 7), 1, col);
      }
    }
    R(c, x - 3, y + 12, 38, 2, tD); R(c, x - 3, y + 13, 38, 1, shade(tD, -0.15));
    R(c, x - 3, y + 14, 38, 8, face); R(c, x - 3, y + 14, 38, 1, fD);
    R(c, x + 3, y + 16, 26, 4, fD); R(c, x + 3, y + 19, 26, 1, fL);
    R(c, x + 14, y + 17, 4, 2, k.marble ? "#c9a24a" : shade(face, -0.4));
    R(c, x - 3, y + 21, 38, 1, fD);
  };
  MK.CHAIRS = {
    ahsap: { name: "Ahşap sandalye", price: 0, a: "#8a5a32", b: "#5a341c", seat: "wood" },
    hasir: { name: "Hasır sandalye", price: 60, a: "#9a6a3a", b: "#5e3a1c", seat: "weave", w: "#dcb86a" },
    kirmizi: { name: "Kırmızı sandalye", price: 90, a: "#c23a30", b: "#7e211b", seat: "cushion", w: "#8e2a24" },
    thonet: { name: "Viyana sandalye", price: 140, a: "#4a3226", b: "#2a1a12", seat: "weave", w: "#cfa65a", bent: true },
  };
  // Dikey masa: 1x2 karo, x,y üst karonun sol üstü. Tabla y-8..y+45, etek y+46..y+53.
  MK.drawTableV = function (c, kind, x, y) {
    const k = MK.TABLES[kind] || MK.TABLES.ahsap, top = k.top, tL = shade(top, 0.22), tD = shade(top, -0.22);
    const face = k.face, fD = shade(face, -0.28), fL = shade(face, 0.15), leg = k.leg;
    c.fillStyle = "rgba(20,10,5,.28)"; c.fillRect(x - 4, y + 58, 40, 5); c.fillRect(x - 1, y + 57, 34, 7);
    for (const lx of [x, x + 26]) {
      R(c, lx - 1, y + 52, 8, 10, INK); R(c, lx, y + 52, 6, 9, leg); R(c, lx + 1, y + 52, 1, 9, shade(leg, 0.25));
      R(c, lx - 2, y + 60, 10, 3, INK); R(c, lx - 1, y + 60, 8, 2, shade(leg, -0.2));
    }
    R(c, x - 2, y - 9, 36, 1, INK); R(c, x - 4, y - 8, 40, 62, INK); R(c, x - 3, y + 54, 38, 1, INK);
    R(c, x - 3, y - 8, 38, 54, top); R(c, x - 3, y - 8, 1, 1, INK); R(c, x + 34, y - 8, 1, 1, INK);
    R(c, x - 2, y - 7, 36, 1, tL); R(c, x - 3, y - 7, 1, 51, shade(top, 0.1)); R(c, x + 34, y - 7, 1, 51, tD);
    if (k.felt) {
      R(c, x + 1, y - 4, 30, 46, shade(top, -0.35)); R(c, x + 2, y - 3, 28, 44, k.felt); R(c, x + 2, y - 3, 28, 1, shade(k.felt, 0.2));
      for (let i = 0; i < 14; i++) R(c, x + 4 + Math.floor(hash(i, x) * 24), y + Math.floor(hash(x, i) * 38), 1, 1, shade(k.felt, -0.12));
    } else if (k.marble) {
      for (let i = 0; i < 26; i++) R(c, x - 1 + Math.floor(hash(i, 9) * 32), y - 6 + Math.floor(hash(9, i) * 48), 1 + (i % 3), 1, i % 4 ? "#d8d2c6" : "#c4bdb0");
      for (let i = 0; i < 12; i++) R(c, x + 10 + Math.round(Math.sin(i * 0.9) * 6), y - 4 + i * 4, 1, 3, "#cfc8bb");
      R(c, x, y - 5, 8, 1, "#ffffff");
    } else {
      for (let i = 0; i < 5; i++) {
        const gx = x + 1 + i * 6, col = shade(top, i % 2 ? -0.08 : 0.06);
        for (let gy = y - 6; gy < y + 42; gy += 10 + Math.floor(hash(i, gy) * 8)) R(c, gx, gy, 1, 6 + Math.floor(hash(gy, i) * 8), col);
      }
      R(c, x + 18, y + 20, 2, 3, tD);
    }
    R(c, x - 3, y + 44, 38, 2, tD); R(c, x - 3, y + 45, 38, 1, shade(tD, -0.15));
    R(c, x - 3, y + 46, 38, 8, face); R(c, x - 3, y + 46, 38, 1, fD);
    R(c, x + 3, y + 48, 26, 4, fD); R(c, x + 3, y + 51, 26, 1, fL);
    R(c, x + 14, y + 49, 4, 2, k.marble ? "#c9a24a" : shade(face, -0.4));
    R(c, x - 3, y + 53, 38, 1, fD);
  };
  // dir: kişinin baktığı yön. "r" sol sandalye, "l" sağ, "d" üst, "u" alt. part: all | seat | front
  MK.drawChair = function (c, kind, x, y, dir, part = "all") {
    const k = MK.CHAIRS[kind] || MK.CHAIRS.ahsap, a = k.a, b = k.b, aL = shade(a, 0.22), aD = shade(a, -0.15), bL = shade(b, 0.18);
    const box = (bx, by, w, h, fill) => { R(c, bx - 1, by, w + 2, h, INK); R(c, bx, by - 1, w, h + 2, INK); R(c, bx, by, w, h, fill); };
    const leg = (lx, ly, h, col) => { R(c, lx - 1, ly, 4, h + 1, INK); R(c, lx, ly, 2, h, col); R(c, lx, ly, 1, h, shade(col, 0.15)); };
    const weave = (wx, wy, w, h) => {
      R(c, wx, wy, w, h, k.w);
      for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (((xx >> 1) + (yy >> 1)) % 2) R(c, wx + xx, wy + yy, 1, 1, shade(k.w, -0.2));
      R(c, wx, wy, w, 1, shade(k.w, 0.2));
    };
    const panel = (px, py, w, h) => {
      if (k.seat === "weave") weave(px, py, w, h);
      else if (k.seat === "cushion") { R(c, px, py, w, h, k.w); R(c, px, py, w, 1, shade(k.w, 0.25)); R(c, px, py + h - 1, w, 1, shade(k.w, -0.25)); }
      else { R(c, px, py, w, h, a); for (let yy = 1; yy < h; yy += 2) R(c, px + ((yy * 3) % 4), py + yy, w - 4, 1, aD); }
    };
    // Oturak: üst yüzey + 2 px ön kalınlık
    const seat = (sx, sy, w, h) => {
      box(sx, sy, w, h, a);
      R(c, sx, sy, w, 1, aL);
      if (k.seat === "wood") { for (let yy = sy + 2; yy < sy + h - 3; yy += 2) R(c, sx + 1 + ((yy * 3) % 5), yy, w - 7, 1, aD); R(c, sx + 2, sy + 1, 3, 1, shade(a, 0.35)); }
      else if (k.seat === "weave") weave(sx + 2, sy + 1, w - 4, h - 4);
      else { R(c, sx + 1, sy + 1, w - 2, h - 4, k.w); R(c, sx + 1, sy + 1, w - 2, 1, shade(k.w, 0.25)); R(c, sx + 2, sy + 2, 3, 1, shade(k.w, 0.4)); R(c, sx + (w >> 1) - 1, sy + ((h - 4) >> 1), 2, 1, shade(k.w, -0.35)); }
      R(c, sx, sy + h - 2, w, 2, b); R(c, sx, sy + h - 2, w, 1, bL);
    };
    // Arkalık (önden/arkadan görünüş): iki dikme, kavisli üst kayıt, ortada çubuklar ya da panel
    const backFront = (bx, by, h, fromBehind) => {
      box(bx, by, 3, h, b); box(bx + 19, by, 3, h, b);
      R(c, bx + 1, by + 1, 1, h - 2, bL); R(c, bx + 20, by + 1, 1, h - 2, bL);
      if (k.bent) { R(c, bx + 2, by - 2, 18, 1, INK); R(c, bx + 2, by - 1, 18, 1, a); }
      box(bx, by, 22, 4, a); R(c, bx, by, 22, 1, aL); R(c, bx, by + 3, 22, 1, aD);
      if (fromBehind) R(c, bx + 2, by + 1, 18, 1, shade(a, 0.1));
      const iy = by + 5, ih = Math.min(6, h - 6);
      if (k.seat === "wood") for (const sx of [bx + 6, bx + 10, bx + 14]) { R(c, sx - 1, iy, 4, ih, INK); R(c, sx, iy, 2, ih, a); R(c, sx, iy, 1, ih, aL); }
      else if (k.bent) { R(c, bx + 6, iy, 10, ih, INK); R(c, bx + 7, iy + 1, 8, ih - 2, k.w); R(c, bx + 9, iy + 2, 4, Math.max(1, ih - 4), INK); }
      else { R(c, bx + 3, iy - 1, 16, ih + 1, INK); panel(bx + 4, iy, 14, ih - 1); }
      R(c, bx, by + h - 3, 22, 1, b);
    };
    if (dir === "r" || dir === "l") {
      const right = dir === "r", bx = right ? x + 4 : x + 24;
      if (part !== "front") {
        c.fillStyle = "rgba(20,10,5,.22)"; c.fillRect(x + 6, y + 27, 22, 3);
        leg(x + 11, y + 21, 6, shade(b, -0.2)); leg(x + 20, y + 21, 6, shade(b, -0.2));
        leg(x + 8, y + 21, 7, b); leg(x + 23, y + 21, 7, b);
        R(c, x + 9, y + 25, 15, 1, b);
        seat(x + 7, y + 16, 18, 7);
      }
      if (part !== "seat") {
        box(bx, y + 4, 4, 22, b); R(c, bx + 1, y + 5, 1, 20, bL); R(c, bx + 2, y + 5, 1, 20, a);
        box(bx - 1, y + 1, 6, 4, a); R(c, bx - 1, y + 1, 6, 1, aL);
        if (k.bent) { const tx = right ? bx + 5 : bx - 3; R(c, tx - 1, y + 1, 4, 3, INK); R(c, tx, y + 2, 2, 1, a); }
        for (const yy of [y + 8, y + 12]) R(c, bx + 1, yy, 2, 1, aL);
        if (k.seat !== "wood") { R(c, bx, y + 7, 4, 8, INK); R(c, bx + 1, y + 8, 2, 6, k.w); }
      }
    } else if (dir === "d") {
      c.fillStyle = "rgba(20,10,5,.22)"; c.fillRect(x + 5, y + 27, 22, 3);
      leg(x + 7, y + 21, 7, b); leg(x + 23, y + 21, 7, b);
      backFront(x + 5, y + 2, 11, false);
      seat(x + 6, y + 11, 20, 11);
    } else {
      if (part !== "front") {
        c.fillStyle = "rgba(20,10,5,.22)"; c.fillRect(x + 5, y + 26, 22, 3);
        leg(x + 8, y + 17, 6, shade(b, -0.2)); leg(x + 22, y + 17, 6, shade(b, -0.2));
        seat(x + 6, y + 6, 20, 12);
      }
      if (part !== "seat") backFront(x + 5, y + 17, 11, true);
    }
  };

  // Masa süsü: okey ıstakası / iskambil
  MK.drawGame = function (c, x, y, kind) {
    if (kind === 0) {
      R(c, x - 1, y - 1, 26, 8, INK); R(c, x, y, 24, 6, "#2f6b45"); R(c, x, y, 24, 1, "#4a9a6a");
      const cols = ["#c23b2c", "#2f5fa8", "#24170f", "#d4a73b"];
      for (let i = 0; i < 7; i++) { R(c, x + 1 + i * 3, y - 5, 3, 6, INK); R(c, x + 1 + i * 3, y - 4, 2, 5, "#f4f0e6"); R(c, x + 1 + i * 3, y - 2, 2, 2, cols[(i * 3) % 4]); }
    } else {
      for (let i = 0; i < 4; i++) { const ox = x + i * 6, oy = y - (i % 2) * 2; R(c, ox - 1, oy - 1, 8, 11, INK); R(c, ox, oy, 6, 9, "#f4f0e6"); R(c, ox + 2, oy + 3, 2, 3, i % 2 ? "#c23b2c" : INK); }
    }
  };

  // ---------------- İstasyonlar (3x2 karo tezgâh, 96x64) ----------------
  // Tezgâh gövdesi: 2x1 parsel (64x32). Tabla yukarı taşar (y-12), ön yüzde iki çekmece.
  function counterBase(c, x, y, top) {
    c.fillStyle = "rgba(20,10,5,.3)"; c.fillRect(x, y + 30, 64, 4);
    R(c, x - 2, y - 14, 68, 46, INK);
    R(c, x, y - 12, 64, 28, top); R(c, x, y - 12, 64, 2, shade(top, 0.25)); R(c, x, y + 14, 64, 2, shade(top, -0.15));
    R(c, x, y + 16, 64, 14, "#6b4226"); R(c, x, y + 16, 64, 1, "#3e2616");
    for (let i = 0; i < 2; i++) { R(c, x + 4 + i * 30, y + 18, 26, 10, "#5a361e"); R(c, x + 5 + i * 30, y + 19, 24, 1, "#7a4e30"); R(c, x + 15 + i * 30, y + 22, 4, 2, "#c9a24a"); }
  }
  // Çelik çay ocağı (üstten): kazan + üstünde iki demlik + yanda musluk
  function celikOcak(c, x, y, t) {
    const st = ["#9aa4aa", "#c9d1d6", "#eef2f4", "#ffffff", "#d6dde1", "#b5bfc5", "#8d979d"];
    R(c, x - 1, y + 9, 34, 25, INK);
    for (let xx = 0; xx < 32; xx++) R(c, x + xx, y + 10, 1, 23, st[Math.min(6, Math.floor(xx / 32 * 7))]);
    R(c, x, y + 13, 32, 1, "#8d979d"); R(c, x, y + 29, 32, 1, "#8d979d");
    R(c, x + 2, y + 15, 2, 12, INK); R(c, x + 2, y + 21, 2, 6, "#7fbcd6");
    R(c, x + 13, y + 17, 7, 7, INK); R(c, x + 14, y + 18, 5, 5, "#fbfbf6"); R(c, x + 16, y + 19, 2, 1, "#c0282c");
    R(c, x + 24, y + 17, 4, 4, "#c0282c");
    R(c, x - 5, y + 12, 6, 3, INK); R(c, x - 5, y + 12, 3, 7, INK); R(c, x - 4, y + 13, 4, 1, "#c9d1d6");
    for (let i = 0; i < 2; i++) {
      const dx = x + 3 + i * 15;
      R(c, dx - 1, y, 12, 10, INK); R(c, dx, y + 1, 10, 9, "#d6dde1"); R(c, dx, y + 1, 3, 9, "#ffffff"); R(c, dx + 7, y + 1, 3, 9, "#aab4ba");
      R(c, dx + 3, y - 2, 4, 3, "#1e1e1e"); R(c, dx + 10, y + 2, 2, 6, "#1e1e1e"); R(c, dx - 3, y + 3, 3, 2, "#c9d1d6");
      const k = (t * 0.7 + i * 0.5) % 1; c.fillStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; c.fillRect(dx + 4 + Math.round(Math.sin(t * 3 + i)), y - 5 - Math.round(k * 12), 2, 3);
    }
  }
  function semaver(c, x, y, t) {
    const pal = ["#5e2a12", "#8f4420", "#c2733c", "#eaa46a", "#f6c08c", "#c2733c", "#7a3818"];
    R(c, x + 2, y + 30, 18, 4, INK); R(c, x + 3, y + 30, 16, 3, "#4e2410");
    for (let yy = 0; yy < 24; yy++) {
      const w = 8 + Math.round(Math.sin(Math.PI * yy / 24) * 1.5);
      R(c, x + 11 - w - 1, y + 6 + yy, 2 * w + 2, 1, INK);
      for (let xx = -w; xx < w; xx++) R(c, x + 11 + xx, y + 6 + yy, 1, 1, pal[Math.min(6, Math.floor((xx + w) / (2 * w) * 7))]);
    }
    R(c, x + 3, y + 14, 16, 1, "#6e3318"); R(c, x + 3, y + 23, 16, 1, "#6e3318");
    R(c, x + 6, y + 3, 10, 4, INK); R(c, x + 7, y + 4, 8, 2, "#8f4420");
    R(c, x + 19, y + 20, 5, 2, INK); R(c, x + 19, y + 20, 4, 1, "#b9c2c6"); R(c, x + 22, y + 21, 2, 3, "#b9c2c6");
    // Demlik
    R(c, x + 4, y - 7, 14, 11, INK); R(c, x + 5, y - 6, 12, 9, "#fbf8f2"); R(c, x + 5, y - 2, 12, 2, "#c23b2c"); R(c, x + 14, y - 6, 3, 9, "#e4ddd0");
    R(c, x + 9, y - 9, 4, 3, INK); R(c, x + 10, y - 9, 2, 2, "#c23b2c");
    R(c, x + 1, y - 5, 4, 2, INK); R(c, x + 2, y - 5, 3, 1, "#fbf8f2");
    for (let i = 0; i < 2; i++) { const k = (t * 0.7 + i * 0.5) % 1; c.fillStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; c.fillRect(x + 9 + i * 3 + Math.round(Math.sin(t * 3 + i)), y - 12 - Math.round(k * 12), 2, 3); }
  }
  MK.drawStation = function (c, kind, x, y, t) {
    if (kind === "cay") {
      counterBase(c, x, y, "#c9c2b5");
      if (MK.CFG && MK.CFG.cayV2) celikOcak(c, x + 2, y - 26, t); else semaver(c, x + 4, y - 26, t);
      R(c, x + 32, y - 4, 28, 16, INK); R(c, x + 33, y - 3, 26, 14, "#b9c2c6"); R(c, x + 33, y - 3, 26, 2, "#e6eef0");
      const g = MK.icon("cay", "Tavşan kanı");
      c.drawImage(g, x + 30, y - 12, 18, 17); c.drawImage(g, x + 44, y - 12, 18, 17); c.drawImage(g, x + 37, y - 4, 18, 17);
    } else if (kind === "tost") {
      counterBase(c, x, y, "#b9c2c6");
      R(c, x + 3, y - 10, 36, 24, INK); R(c, x + 4, y - 9, 34, 22, "#a9b3b8"); R(c, x + 4, y - 9, 34, 3, "#e6eef0");
      R(c, x + 7, y - 4, 28, 12, "#2e2e2e");
      for (let i = 0; i < 6; i++) R(c, x + 8 + i * 5, y - 3, 2, 10, "#4a4a4a");
      R(c, x + 8, y - 2, 12, 8, "#c88a3c"); R(c, x + 9, y - 1, 10, 3, "#e2b46c"); R(c, x + 22, y - 2, 12, 8, "#c88a3c"); R(c, x + 23, y - 1, 10, 3, "#e2b46c");
      R(c, x + 32, y + 9, 3, 3, Math.floor(t * 2) % 2 ? "#e0503c" : "#7a2a20");
      for (let i = 0; i < 3; i++) { R(c, x + 42, y + 6 - i * 6, 20, 7, INK); R(c, x + 43, y + 7 - i * 6, 18, 5, "#e2b46c"); R(c, x + 43, y + 7 - i * 6, 18, 1, "#f0cd8e"); R(c, x + 43, y + 11 - i * 6, 18, 1, "#a8692f"); }
      R(c, x + 44, y - 14, 16, 6, INK); R(c, x + 45, y - 13, 14, 4, "#f2cf4a");
    }
  };
  // Kir lekesi: 1 parsel (32x32), seviye 1-3, parsel başına sabit desen (v: 0-3)
  MK.dirtTile = function (level, v) {
    const key = "kir" + level + ":" + v;
    if (cache.has(key)) return cache.get(key);
    const cv = makeCanvas(32, 32), c = cv.getContext("2d");
    const cols = ["rgba(60,36,18,.72)", "rgba(88,60,30,.62)", "rgba(45,30,16,.78)"];
    for (let k = 0; k < level * 6; k++) {
      const x = 3 + Math.floor(hash(v, k, 1) * 24), y = 3 + Math.floor(hash(v, k, 2) * 24), sz = 1 + Math.floor(hash(v, k, 3) * 3);
      c.fillStyle = cols[k % 3]; c.fillRect(x, y, sz * 2, sz); c.fillRect(x + 1, y + sz, sz, 1);
    }
    if (level >= 2) for (let k = 0; k < 5; k++) { c.fillStyle = "#d8b878"; c.fillRect(4 + Math.floor(hash(v, k, 7) * 24), 4 + Math.floor(hash(v, k, 8) * 24), 1, 1); }
    if (level >= 3) { // çay halkası
      const cx = 10 + Math.floor(hash(v, 9) * 12), cy = 10 + Math.floor(hash(v, 10) * 12);
      c.fillStyle = "rgba(140,60,20,.55)";
      for (let a = 0; a < 24; a++) { const t = a / 24 * Math.PI * 2; c.fillRect(Math.round(cx + Math.cos(t) * 5), Math.round(cy + Math.sin(t) * 4), 1, 1); }
      c.fillStyle = "rgba(140,60,20,.3)"; c.fillRect(cx + 4, cy + 3, 3, 2);
    }
    cache.set(key, cv); return cv;
  };
  MK.drawSign = function (c, kind, x, y) {
    R(c, x - 2, y - 2, 52, 26, INK); R(c, x, y, 48, 22, "#2f6b45"); R(c, x, y, 48, 2, "#c9a24a"); R(c, x, y + 20, 48, 2, "#1f4f33");
    R(c, x + 23, y - 10, 2, 8, "#2b2018");
    const i = MK.icon(kind, kind === "cay" ? "Tavşan kanı" : "Kaşarlı");
    c.drawImage(i, x + 24 - Math.floor(i.width / 2), y + 3);
  };

  // Konuşma balonu + sabır çubuğu
  MK.drawBubble = function (c, x, y, kind, variant, patience, hot, seker) {
    const ic = MK.icon(kind, variant), w = ic.width + 10, h = ic.height + 8;
    const bx = Math.round(x - w / 2), by = Math.round(y - h - 8), fill = hot ? "#fff1b8" : "#fbf8f2";
    R(c, bx, by - 2, w, h + 4, INK); R(c, bx - 2, by, w + 4, h, INK);
    R(c, bx, by, w, h, fill); R(c, bx + 1, by - 1, w - 2, 1, fill); R(c, bx + 1, by + h, w - 2, 1, fill);
    R(c, bx + 1, by + h - 2, w - 2, 2, hot ? "#f0d98a" : "#e4dccb");
    R(c, x - 3, by + h + 1, 7, 2, INK); R(c, x - 2, by + h + 1, 5, 1, fill); R(c, x - 1, by + h + 3, 3, 2, INK); R(c, x, by + h + 2, 1, 1, fill);
    c.drawImage(ic, bx + 5, by + 3);
    for (let i = 0; i < (seker || 0); i++) { const sx = bx + w - 8 - i * 6, sy = by + h - 8; R(c, sx - 1, sy - 1, 6, 6, INK); R(c, sx, sy, 4, 4, "#ffffff"); R(c, sx + 3, sy + 1, 1, 3, "#d8d0c2"); }
    if (patience != null) {
      R(c, bx, by - 9, w, 5, INK);
      const col = patience > 0.5 ? "#5fbf5a" : patience > 0.25 ? "#e8b33a" : "#d9452f";
      R(c, bx + 1, by - 8, Math.max(1, Math.round((w - 2) * patience)), 3, col);
      R(c, bx + 1, by - 8, Math.max(1, Math.round((w - 2) * patience)), 1, shade(col, 0.3));
    }
  };
})();
