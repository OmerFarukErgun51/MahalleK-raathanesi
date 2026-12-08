// Dekor modu (Cafeland tarzı): zemin, duvar, duvar süsü; masa, sandalye, halı ekle; genişlet.
// Salondaki eşyalarla doğrudan etkileşim (panelde değil, eşyanın üstünde):
//   tek tık = seç (Döndür / Kaldır / Hepsine bu model panelde), sol çift tık = kaldırıp taşı (tıkladığın yere konur),
//   basılı tutup sürükle = taşı, tekerlek = döndür (sandalye 4 yön, masa/halı 2 yön), R = döndür, Del = kaldır, Esc = vazgeç.
//   Çay ocağı ve tost tezgâhı da taşınabilir (kaldırılamaz, döndürülemez).
var MK = window.MK || (window.MK = {});
(function () {
  "use strict";
  const T = MK.TILE, FX = MK.FX, FY = MK.FY, R = MK.R;
  const G = MK.G;
  const D = MK.Dekor = { active: false, tab: "zemin", pick: null, rot: 0, sel: null, selType: null, moving: null, movingType: null, grabOff: [0, 0], carryOrig: null, hover: null, hoverPx: null, drag: null, small: false, lastClick: null, DBL_MS: 400 };

  const TABS = [
    ["zemin", "Zemin"], ["duvar", "Duvar"], ["sus", "Duvar süsü"], ["masa", "Masa"], ["sandalye", "Sandalye"], ["hali", "Halı"], ["saksi", "Saksı"], ["genislet", "Genişlet"],
  ];
  // Eşya sekmeleri: tür, katalog, kayıt listesi, sahiplik öneki, yerleştirme taban fiyatı
  const OBJ = {
    masa: { type: "table", cat: () => MK.TABLES, list: () => G.save.tables, pre: "", base: 80, name: "Masa" },
    sandalye: { type: "chair", cat: () => MK.CHAIRS, list: () => G.save.chairs, pre: "c-", base: 30, name: "Sandalye" },
    saksi: { type: "plant", cat: () => MK.PLANTS, list: () => G.save.plants, pre: "p-", base: 20, name: "Saksı" },
    hali: { type: "carpet", cat: () => Object.fromEntries(Object.entries(MK.CARPETS).filter(([id]) => id !== "yok")), list: () => G.save.carpets, pre: "", base: 40, name: "Halı" },
  };
  const TYPE_TAB = { table: "masa", chair: "sandalye", carpet: "hali", plant: "saksi" };
  const TYPE_NAME = { table: "Masa", chair: "Sandalye", carpet: "Halı", plant: "Saksı" };
  const CHAIR_DIRS = ["r", "d", "l", "u"];
  const free = () => MK.CFG.freeMode;
  const priceTag = n => n ? "₺" + n : "ücretsiz";
  const placeCost = (o, id) => free() ? 0 : Math.max(o.base, Math.round((o.cat()[id] || {}).price / 2) || 0);
  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function own(key, price) { return free() || price === 0 || !!G.save.owned[key]; }
  function buy(key, price, name) {
    const s = G.save;
    if (own(key, price)) return true;
    if (s.money < price) { MK.toast("Paran yetmiyor"); return false; }
    s.money -= price; s.owned[key] = 1; MK.toast(name + " alındı"); MK.hud(); MK.store(); return true;
  }
  const changed = () => { G.version++; MK.rebuildGrid(); MK.store(); MK.hud(); };

  // --- Türden bağımsız konum yardımcıları (tezgâhlar col/row, eşyalar x/y tutar) ---
  const listOf = type => ({ table: G.save.tables, chair: G.save.chairs, carpet: G.save.carpets, plant: G.save.plants, station: MK.STATIONS })[type];
  const posOf = (type, o) => type === "station" ? [o.col, o.row] : [o.x, o.y];
  const setPos = (type, o, x, y) => { if (type === "station") { o.col = x; o.row = y; } else { o.x = x; o.y = y; } };
  const cand = (type, o, x, y) => type === "station" ? { x, y } : { ...o, x, y }; // canPlace'e verilecek aday
  const nameOf = (type, o) => type === "station" ? o.name : TYPE_NAME[type];
  const fp = (type, o) => MK.footprint(type, type === "station" ? { x: o.col, y: o.row } : o);

  // --- Önizleme kanvasları ---
  function floorBg(c) { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) MK.drawFloorTile(c, G.save.floor, i * 32, j * 32, i, j); }
  function preview(tab, id) {
    const cv = MK.makeCanvas(128, 96), c = cv.getContext("2d");
    if (tab === "zemin") { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) MK.drawFloorTile(c, id, i * 32, j * 32, i, j); }
    else if (tab === "duvar") { c.save(); c.translate(0, -16); MK.drawWall(c, id, 0, 128); c.restore(); }
    else if (tab === "sus") { c.save(); c.translate(0, -4); MK.drawWall(c, G.save.wall, 0, 128); MK.drawWallItem(c, id, 64); c.restore(); }
    else if (tab === "hali") { floorBg(c); MK.drawCarpet(c, id, 0, 0, 128, 96); }
    else if (tab === "masa") { floorBg(c); MK.drawTable(c, id, 32, 42); if (MK.TABLES[id].felt) MK.drawGame(c, 52, 46, 0); }
    else if (tab === "saksi") { floorBg(c); MK.drawPlant(c, id, 48, 50); }
    else if (tab === "sandalye") { floorBg(c); MK.drawChair(c, id, 8, 30, "r"); MK.drawChair(c, id, 48, 30, "d"); MK.drawChair(c, id, 88, 30, "l"); }
    cv.className = "pix"; return cv;
  }

  D.open = function () {
    if (G.phase !== "prep") return;
    D.active = true; D.quick = false; D.pick = null; D.moving = null; D.sel = null; D.selType = null; D.rot = 0; render();
    document.getElementById("dekor").classList.remove("hidden");
  };
  D.close = function () {
    D.quick = false;
    if (D.moving) D.cancelMove();
    D.active = false; D.pick = null; D.moving = null; D.sel = null; D.selType = null;
    document.getElementById("dekor").classList.add("hidden");
    bar().classList.add("hidden");
    MK.store(); MK.hud();
  };

  // --- Seç / taşı / döndür / kaldır ---
  D.select = function (type, obj) {
    D.sel = obj; D.selType = obj ? type : null; D.pick = null;
    if (obj && TYPE_TAB[type]) D.tab = TYPE_TAB[type];
    render();
  };
  D.startMove = function (grabOff) {
    if (!D.sel) return;
    D.moving = D.sel; D.movingType = D.selType; D.carryOrig = { ...D.sel }; D.grabOff = grabOff || [0, 0];
    render();
  };
  D.cancelMove = function () {
    if (!D.moving) return;
    Object.assign(D.moving, D.carryOrig); D.moving = null; changed(); render();
    if (D.quick) D.close();
  };
  // Dekor kapalıyken eşyaya çift tık: hızlı düzenleme (dekoru aç, eşyayı imlece tak; koyunca kapanır)
  D.quickCarry = function (type, obj, c, r) {
    if (G.phase !== "prep") { MK.toast("Eşyalar dükkân kapalıyken taşınır"); return false; }
    D.open(); D.quick = true; D.small = true;
    const [x, y] = posOf(type, obj); D.select(type, obj); D.startMove([c - x, r - y]);
    return true;
  };
  D.remove = function () {
    if (!D.sel) return;
    if (D.selType === "station") { MK.toast("Tezgâh kaldırılamaz · taşıyabilirsin"); return; }
    const list = listOf(D.selType); list.splice(list.indexOf(D.sel), 1);
    D.sel = null; D.selType = null; D.moving = null; changed(); render();
  };
  function rotated(type, o, dir) {
    if (type === "chair") return { ...o, dir: CHAIR_DIRS[(CHAIR_DIRS.indexOf(o.dir) + (dir < 0 ? 3 : 1)) % 4] };
    if (type === "plant") return { ...o };
    return { ...o, rot: o.rot ? 0 : 1 };
  }
  // dir: +1 saat yönü, -1 ters (tekerlek yönüne göre)
  D.rotate = function (dir = 1) {
    if (D.moving) { // taşınırken: yerleştirmede kontrol edilir
      if (D.movingType === "station") return;
      Object.assign(D.moving, rotated(D.movingType, D.moving, dir)); changed(); return;
    }
    if (D.sel) {
      if (D.selType === "station") { MK.toast("Tezgâh döndürülemez"); return; }
      const n = rotated(D.selType, D.sel, dir);
      if (!MK.canPlace(D.selType, n, D.sel)) { MK.toast("Döndürmek için yer yok"); return; }
      Object.assign(D.sel, n); changed(); render(); return;
    }
    const o = OBJ[D.tab]; if (!o || !D.pick) return;
    const n = o.type === "chair" ? 4 : 2; D.rot = (D.rot + (dir < 0 ? n - 1 : 1)) % n;
  };
  function newObj(o, c, r) {
    const kind = D.pick;
    if (o.type === "chair") return { x: c, y: r, dir: CHAIR_DIRS[D.rot % 4], kind };
    if (o.type === "plant") return { x: c, y: r, kind };
    return { x: c, y: r, rot: D.rot % 2, kind };
  }

  // --- Eşyanın üstündeki çubuk (HTML, panelde değil) ---
  const bar = () => document.getElementById("objbar");
  // (Eşya üstü çubuk kullanıcı isteğiyle kapalı: düğmeler alttaki panelde)
  const USE_BAR = false;
  function renderBar() {
    const b = bar(); b.innerHTML = "";
    if (!USE_BAR || !D.active || !D.sel || D.moving) { b.classList.add("hidden"); return; }
    b.classList.remove("hidden");
    const add = (html, fn, cls = "") => { const x = el("button", cls, html); x.onpointerdown = e => e.stopPropagation(); x.onclick = e => { e.stopPropagation(); fn(); }; b.append(x); };
    b.append(el("span", "ob-name", nameOf(D.selType, D.sel)));
    if (D.selType !== "station") { add("⟳ Döndür", () => D.rotate(1)); add("🗑 Kaldır", D.remove, "del"); }
    add("✕", () => D.select(null, null), "x");
  }
  function placeBar() {
    const b = bar(); if (!D.sel || D.moving || b.classList.contains("hidden")) return;
    const t = fp(D.selType, D.sel), xs = t.map(p => p[0]), ys = t.map(p => p[1]);
    let x = FX + (Math.min(...xs) + Math.max(...xs) + 1) / 2 * T, y = FY + Math.min(...ys) * T - (D.selType === "station" ? 20 : 12);
    if (MK.Iso.on) { const p = MK.Iso.screenOfTop(x, FY + (Math.min(...ys) + Math.max(...ys) + 1) / 2 * T); x = p[0]; y = p[1] - 46; }
    b.style.left = x / MK.W * 100 + "%"; b.style.top = Math.max(4, y) / MK.H * 100 + "%";
  }

  function render() {
    const box = document.getElementById("dekor"); box.innerHTML = "";
    const tabs = el("div", "d-tabs");
    TABS.forEach(([id, name]) => {
      const b = el("button", "d-tab" + (D.tab === id ? " on" : ""), name);
      b.onclick = () => { if (D.moving) D.cancelMove(); D.tab = id; D.pick = null; D.sel = null; D.selType = null; D.rot = 0; render(); };
      tabs.append(b);
    });
    const mini = el("button", "d-tab small", D.small ? "▲ Paneli aç" : "▼ Küçült"); mini.onclick = () => { D.small = !D.small; render(); };
    const close = el("button", "d-tab close", "Bitti ✓"); close.onclick = D.close; tabs.append(mini, close);
    const items = el("div", "d-items"), hint = el("div", "d-hint");
    const s = G.save, btn = (html, fn, cls = "") => { const b = el("button", "d-item wide " + cls, html); b.onclick = fn; items.append(b); return b; };
    const howTo = "Salondaki eşyaya dokun: seç · çift tıkla: taşı · tekerlek: döndür";

    if (D.tab === "genislet") {
      const cost = MK.parcelCost(), left = MK.buyableList().length;
      hint.textContent = left ? `Parsel ${priceTag(cost)} · ${MK.parcelList().length} parsel` : "Dükkân en büyük hâlinde";
      if (left) {
        const b = btn(`<span>Sağa 1 sütun</span><b>${priceTag(cost)} / parsel</b>`, () => { if (MK.buyColumn()) { changed(); render(); } else MK.toast("Paran yetmiyor"); });
        b.disabled = s.money < cost;
      }
    } else if (D.tab === "zemin") {
      hint.textContent = D.selType === "station" ? `${D.sel.name} seçili` : "";
      Object.entries(MK.FLOORS).forEach(([id, it]) => {
        const cur = D.pick === id, b = el("button", "d-item" + (cur ? " on" : ""));
        b.append(preview("zemin", id), el("span", null, it.name), el("b", null, own(id, it.price) ? "sende var" : "₺" + it.price));
        b.onclick = () => { if (!buy(id, it.price, it.name)) return; s.floor = id; D.sel = null; D.selType = null; D.pick = D.pick === id ? null : id; MK.store(); render(); };
        items.append(b);
      });
      btn("<span>Hepsine döşe</span>", () => { MK.parcelList().forEach(([c, r]) => MK.paintParcel(c, r)); MK.store(); render(); });
      if (D.selType === "station") btn("<span>Seçimi bırak</span>", () => D.select(null, null));
    } else if (D.tab === "sus") {
      hint.textContent = D.pick === "kaldir" ? "Kaldırmak için duvardaki süse dokun" : D.pick ? "Duvarda bir yere dokun, oraya asılır" : "Bir süs seç, sonra duvarda yerine dokun";
      Object.entries(MK.WALL_DECOS).forEach(([id, it]) => {
        const b = el("button", "d-item" + (D.pick === id ? " on" : ""));
        b.append(preview("sus", id), el("span", null, it.name), el("b", null, own("w-" + id, it.price) ? "sende var" : "₺" + it.price));
        b.onclick = () => { if (!buy("w-" + id, it.price, it.name)) return; D.pick = D.pick === id ? null : id; render(); };
        items.append(b);
      });
      btn("<span>Süsü kaldır</span>", () => { D.pick = D.pick === "kaldir" ? null : "kaldir"; render(); }, D.pick === "kaldir" ? "on" : "");
    } else if (OBJ[D.tab]) {
      const o = OBJ[D.tab], selHere = D.sel && D.selType === o.type;
      if (D.moving) hint.textContent = `${nameOf(D.movingType, D.moving)} taşınıyor: yerine dokun · tekerlek/R döndür · Esc vazgeç`;
      else if (selHere) hint.textContent = `Seçili ${o.name.toLocaleLowerCase("tr")}: modele dokun, değişsin · ${howTo}`;
      else if (D.pick) hint.textContent = `Salonda boş yere dokun, ${o.name.toLocaleLowerCase("tr")} eklenir · ${priceTag(placeCost(o, D.pick))} · tekerlek/R döndür`;
      else hint.textContent = `Model seç ve salona ekle · ${howTo}`;
      Object.entries(o.cat()).forEach(([id, it]) => {
        const on = selHere ? D.sel.kind === id : D.pick === id;
        const b = el("button", "d-item" + (on ? " on" : ""));
        b.append(preview(D.tab, id), el("span", null, it.name), el("b", null, own(o.pre + id, it.price) ? "sende var" : "₺" + it.price));
        b.onclick = () => {
          if (!buy(o.pre + id, it.price, it.name)) return;
          if (selHere) { D.sel.kind = id; changed(); }
          else { D.sel = null; D.selType = null; D.pick = D.pick === id ? null : id; }
          render();
        };
        items.append(b);
      });
      if (selHere) {
        btn("<span>Döndür</span><b>R · tekerlek</b>", () => D.rotate(1));
        btn("<span>Kaldır</span>", D.remove);
        btn("<span>Hepsine bu model</span>", () => { const k = D.sel.kind; o.list().forEach(x => x.kind = k); changed(); render(); });
        btn("<span>Seçimi bırak</span>", () => D.select(null, null));
      }
    } else {
      const map = { duvar: [MK.WALLS, "wall"] }, [cat, field] = map[D.tab];
      hint.textContent = D.selType === "station" ? `${D.sel.name} seçili · basılı tutup sürükle ya da çift tıkla, yerini değiştir` : "Seçince bütün salona uygulanır · " + howTo;
      Object.entries(cat).forEach(([id, it]) => {
        const cur = s[field] === id, b = el("button", "d-item" + (cur ? " on" : ""));
        b.append(preview(D.tab, id), el("span", null, it.name), el("b", null, own(id, it.price) ? (cur ? "kullanılıyor" : "sende var") : "₺" + it.price));
        b.onclick = () => { if (!buy(id, it.price, it.name)) return; s[field] = id; G.version++; MK.store(); render(); };
        items.append(b);
      });
      if (D.selType === "station") btn("<span>Seçimi bırak</span>", () => D.select(null, null));
    }
    box.classList.toggle("small", D.small);
    box.append(tabs, hint, items);
    renderBar();
  }
  D.render = render;

  // Tıklanan karodaki eşya: önce sandalye, sonra masa, tezgâh, en son halı
  function objectAt(c, r) {
    for (const type of ["chair", "plant", "table", "station", "carpet"]) {
      const list = listOf(type);
      for (let i = list.length - 1; i >= 0; i--) if (fp(type, list[i]).some(([x, y]) => x === c && y === r)) return { type, obj: list[i] };
    }
    return null;
  }
  D.objectAt = objectAt;
  // Ekranda görünen eşyaya göre seçim (eşyalar yerden yüksek çizilir; zemindeki kareye bakmak üstüne tıklamayı kaçırır).
  // sx, sy: kanvas koordinatı (görünüme göre). Önde duran eşya kazanır; halı ancak üstünde başka eşya yoksa seçilir.
  const HEIGHT = { chair: 30, plant: 40, table: 24, station: 44, carpet: 0 }, TOP_LIFT = { chair: 22, plant: 18, table: 10, station: 28, carpet: 0 };
  const PRIO = { chair: 3, plant: 3, table: 2, station: 1, carpet: 0 };
  const INSET = { chair: 0.18, plant: 0.2, table: 0.06, station: 0.05, carpet: 0 };
  function hull(p) { // dışbükey zarf (monotone chain)
    p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
    for (const q of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (const q of p.reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  function inHull(h, x, y) {
    for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) return false; }
    return h.length > 2;
  }
  function pickAt(sx, sy) {
    let best = null, bestScore = -1e9;
    for (const type of ["chair", "plant", "table", "station", "carpet"]) for (const obj of listOf(type)) {
      const t = fp(type, obj), xs = t.map(p => p[0]), ys = t.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
      let hit;
      if (MK.Iso.on) {
        const i = INSET[type], pts = [];
        for (const [gx, gy] of [[x0 + i, y0 + i], [x1 - i, y0 + i], [x0 + i, y1 - i], [x1 - i, y1 - i]]) for (const z of [0, HEIGHT[type]]) pts.push(MK.Iso.screen(gx, gy, z));
        hit = inHull(hull(pts), sx, sy);
        if (hit && type === "carpet") { const [a, b] = MK.Iso.toTop(sx, sy), c = Math.floor((a - FX) / T), r = Math.floor((b - FY) / T); hit = c >= x0 && c < x1 && r >= y0 && r < y1; }
      } else hit = sx >= FX + x0 * T && sx < FX + x1 * T && sy >= FY + y0 * T - TOP_LIFT[type] && sy < FY + y1 * T;
      if (!hit) continue;
      const score = (type === "carpet" ? -1000 : 0) + (MK.Iso.on ? x1 + y1 : y1) * 10 + PRIO[type];
      if (score > bestScore) { bestScore = score; best = { type, obj }; }
    }
    return best;
  }
  D.pickAt = pickAt;
  function placeMoving(c, r) {
    const type = D.movingType, x = c - D.grabOff[0], y = r - D.grabOff[1];
    if (!MK.canPlace(type, cand(type, D.moving, x, y), D.moving)) { MK.toast("Buraya sığmıyor"); return; }
    setPos(type, D.moving, x, y); D.moving = null; changed(); render();
    if (D.quick) D.close();
  }
  D.pointer = function (px, py, down, sx, sy) {
    const c = Math.floor((px - FX) / T), r = Math.floor((py - FY) / T), s = G.save;
    if (sx == null) { sx = px; sy = py; } // üstten görünümde kanvas = üstten piksel
    D.hover = [c, r]; D.hoverPx = [px, py]; D.hoverScr = [sx, sy];
    if (!down) { // basılı sürükleme: parsel parsel döşe / satın al
      if (D.painting && D.tab === "zemin" && D.pick) MK.paintParcel(c, r);
      if (D.painting && D.tab === "genislet" && MK.buyable(c, r) && MK.buyParcel(c, r, true)) { changed(); render(); }
      return;
    }
    if (D.tab === "sus" && py < FY) {
      const i = Math.floor((px - FX) / MK.WALL_SLOT);
      if (!D.pick || i < 0 || i >= s.roomW / 2) return;
      s.wallDeco[i] = D.pick === "kaldir" ? null : D.pick; G.version++; MK.store();
      return;
    }
    if (D.moving) { placeMoving(c, r); return; }
    if (D.tab === "genislet") { D.painting = true; if (MK.buyable(c, r) && MK.buyParcel(c, r)) { changed(); render(); } return; }
    if (D.tab === "zemin" && D.pick && MK.owns(c, r)) { D.painting = true; MK.paintParcel(c, r); return; }
    const under = pickAt(sx, sy);
    if (under) {
      const now = performance.now(), lc = D.lastClick;
      if (lc && lc.obj === under.obj && now - lc.t < D.DBL_MS) { // çift tık: kaldır ve taşı
        D.lastClick = null; D.drag = null;
        const [x, y] = posOf(under.type, under.obj);
        D.select(under.type, under.obj); D.startMove([c - x, r - y]);
        return;
      }
      D.lastClick = { obj: under.obj, t: now };
      if (D.sel !== under.obj || D.pick) D.select(under.type, under.obj);
      D.drag = { obj: under.obj, type: under.type, c, r, moved: false };
      return;
    }
    const o = OBJ[D.tab];
    if (o && D.pick) {
      const n = newObj(o, c, r), cost = placeCost(o, D.pick);
      if (!MK.canPlace(o.type, n)) { MK.toast("Buraya sığmıyor"); return; }
      if (s.money < cost) { MK.toast("Paran yetmiyor"); return; }
      s.money -= cost; o.list().push(n); changed();
      return;
    }
    if (D.sel) D.select(null, null);
  };
  // Basılı tutup sürükleme: hayalet görünür, bırakınca yeni yere konur
  D.dragMove = function () {
    const d = D.drag; if (!d || !D.hover) return;
    if (!d.moved && (D.hover[0] !== d.c || D.hover[1] !== d.r)) {
      d.moved = true; const [x, y] = posOf(d.type, d.obj);
      D.moving = d.obj; D.movingType = d.type; D.carryOrig = { ...d.obj }; D.grabOff = [d.c - x, d.r - y]; renderBar();
    }
  };
  D.release = function () {
    if (D.painting) { D.painting = false; MK.store(); }
    const d = D.drag; D.drag = null;
    if (!d || !d.moved) return;
    placeMoving(...D.hover);
    if (D.moving) D.cancelMove();
  };
  // Tekerlek: taşınan / imlecin altındaki / seçili eşyayı ya da eklenecek modeli döndür
  D.wheel = function (px, py, deltaY, sx, sy) {
    const dir = deltaY > 0 ? 1 : -1;
    if (D.moving) { D.rotate(dir); return; }
    const under = sx == null ? pickAt(px, py) : pickAt(sx, sy);
    if (under && under.type !== "station") { if (D.sel !== under.obj) D.select(under.type, under.obj); D.rotate(dir); return; }
    D.rotate(dir);
  };

  addEventListener("keydown", e => {
    if (!D.active) return;
    if (e.code === "KeyR") D.rotate(1);
    if (e.code === "Delete" || e.code === "Backspace") D.remove();
    if (e.code === "Escape") { if (D.moving) D.cancelMove(); else { D.pick = null; D.select(null, null); } }
  });

  // --- Izgara, hayalet önizleme, seçim çerçeveleri ---
  const fpRect = (type, o) => {
    const t = MK.footprint(type, o), xs = t.map(p => p[0]), ys = t.map(p => p[1]);
    return [FX + Math.min(...xs) * T, FY + Math.min(...ys) * T, (Math.max(...xs) - Math.min(...xs) + 1) * T, (Math.max(...ys) - Math.min(...ys) + 1) * T];
  };
  const fpRectOf = (type, o) => fpRect(type, type === "station" ? { x: o.col, y: o.row } : o);
  function drawGhost(c, type, o, x, y) {
    const px = FX + x * T, py = FY + y * T;
    if (type === "station") MK.drawStation(c, o.kind, px, py, 0);
    else if (type === "table") o.rot ? MK.drawTableV(c, o.kind, px, py) : MK.drawTable(c, o.kind, px, py);
    else if (type === "chair") MK.drawChair(c, o.kind, px, py, o.dir);
    else if (type === "plant") MK.drawPlant(c, o.kind, px, py);
    else { const [w, h] = MK.carpetSize(o); MK.drawCarpet(c, o.kind, px, py, w * T, h * T); }
  }
  // Dekor modunda her masanın keyfi: 5 nokta (ekran koordinatında, iki görünümde)
  D.drawKeyif = function (c) {
    if (!D.active) return;
    G.save.tables.forEach((t, i) => {
      const k = MK.tableKeyif(i).puan, n = Math.round(k * 5), w = t.rot ? 1 : 2, h = t.rot ? 2 : 1;
      const [x, y] = MK.Iso.on ? MK.Iso.screen(t.x + w / 2, t.y + h / 2, 46) : [FX + (t.x + w / 2) * T, FY + t.y * T - 14];
      const x0 = Math.round(x - 27), y0 = Math.round(y - 6);
      R(c, x0, y0, 54, 11, "rgba(23,28,40,.9)");
      for (let j = 0; j < 5; j++) { R(c, x0 + 4 + j * 10, y0 + 3, 6, 5, j < n ? (k >= 0.6 ? "#7fd06a" : "#f2c66d") : "#3a4058"); }
    });
  };
  D.overlay = function (c) {
    const s = G.save;
    placeBar();
    // Parsel ızgarası (sadece dekor modunda): sahip olunan her parselin kenarı
    c.fillStyle = "rgba(255,255,255,.07)";
    for (const [pc, pr] of MK.parcelList()) { c.fillRect(FX + pc * T, FY + pr * T, T, 1); c.fillRect(FX + pc * T, FY + pr * T, 1, T); }
    const frame = (rect, col, lw = 1) => { c.lineWidth = lw; c.strokeStyle = col; c.strokeRect(rect[0] + lw / 2, rect[1] + lw / 2, rect[2] - lw, rect[3] - lw); c.lineWidth = 1; };
    if (D.tab === "sus") {
      for (let i = 0; i < s.roomW / 2; i++) {
        const x = FX + i * MK.WALL_SLOT, hov = D.hoverPx && D.hoverPx[1] < FY && Math.floor((D.hoverPx[0] - FX) / MK.WALL_SLOT) === i;
        frame([x + 4, 8, MK.WALL_SLOT - 8, 58], hov && D.pick ? "#f2c66d" : "rgba(255,255,255,.25)", hov ? 2 : 1);
      }
    }
    if (D.tab === "genislet") for (const [pc, pr] of MK.buyableList()) {
      const hov = D.hover && D.hover[0] === pc && D.hover[1] === pr;
      c.fillStyle = hov ? "rgba(242,198,109,.4)" : "rgba(242,198,109,.16)"; c.fillRect(FX + pc * T + 1, FY + pr * T + 1, T - 2, T - 2);
    }
    if (D.tab === "zemin" && D.pick && D.hover && MK.owns(...D.hover)) frame([FX + D.hover[0] * T, FY + D.hover[1] * T, T, T], "#f2c66d", 2);
    // Bütün taşınabilir eşyaların ince çerçevesi; seçili olan kalın
    const o = OBJ[D.tab];
    if (o) o.list().forEach(x => frame(fpRect(o.type, x), "rgba(255,255,255,.18)"));
    MK.STATIONS.forEach(st => frame(fpRectOf("station", st), "rgba(255,255,255,.18)"));
    if (D.sel && !D.moving) frame(fpRectOf(D.selType, D.sel), "#f2c66d", 3);
    if (!D.hover) return;
    const [hc, hr] = D.hover;
    let ghost = null;
    if (D.moving) {
      const type = D.movingType, x = hc - D.grabOff[0], y = hr - D.grabOff[1], cd = cand(type, D.moving, x, y);
      const ok = MK.canPlace(type, cd, D.moving), rect = fpRect(type, type === "station" ? cd : cd);
      c.globalAlpha = 0.7; drawGhost(c, type, D.moving, x, y); c.globalAlpha = 1;
      c.fillStyle = ok ? "rgba(95,191,90,.25)" : "rgba(217,69,47,.35)"; c.fillRect(...rect); frame(rect, ok ? "#5fbf5a" : "#d9452f", 2);
      if (type === "station") { c.fillStyle = ok ? "rgba(95,191,90,.15)" : "rgba(217,69,47,.2)"; c.fillRect(FX + x * T, FY + (y + 1) * T, 2 * T, T); } // servis sırası
      if (type === "chair") { const [fx, fy] = MK.chairFacing(cd); c.fillStyle = ok ? "#5fbf5a" : "#d9452f"; c.fillRect(FX + fx * T + 13, FY + fy * T + 13, 6, 6); }
      return;
    }
    if (o && D.pick) ghost = newObj(o, hc, hr);
    if (ghost) {
      const ok = MK.canPlace(o.type, ghost), rect = fpRect(o.type, ghost);
      c.globalAlpha = 0.7; drawGhost(c, o.type, ghost, hc, hr); c.globalAlpha = 1;
      c.fillStyle = ok ? "rgba(95,191,90,.25)" : "rgba(217,69,47,.35)"; c.fillRect(...rect);
      frame(rect, ok ? "#5fbf5a" : "#d9452f", 2);
      if (o.type === "chair") { const [fx, fy] = MK.chairFacing(ghost); c.fillStyle = ok ? "#5fbf5a" : "#d9452f"; c.fillRect(FX + fx * T + 13, FY + fy * T + 13, 6, 6); }
    }
    const h = D.hoverScr && !D.pick ? pickAt(...D.hoverScr) : null;
    if (h && h.obj !== D.sel) frame(fpRectOf(h.type, h.obj), "rgba(242,198,109,.7)", 2);
  };
})();
