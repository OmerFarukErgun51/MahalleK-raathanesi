// Dekor modu (Cafeland tarzı): zemin, duvar, duvar süsü; masa, sandalye, halı tek tek ekle / taşı / döndür / kaldır; genişlet.
var MK = window.MK || (window.MK = {});
(function () {
  "use strict";
  const T = MK.TILE, FX = MK.FX, FY = MK.FY, R = MK.R;
  const G = MK.G;
  const D = MK.Dekor = { active: false, tab: "zemin", pick: null, rot: 0, sel: null, moving: null, hover: null, hoverPx: null, drag: null, small: false };

  const TABS = [
    ["zemin", "Zemin"], ["duvar", "Duvar"], ["sus", "Duvar süsü"], ["masa", "Masa"], ["sandalye", "Sandalye"], ["hali", "Halı"], ["genislet", "Genişlet"],
  ];
  // Eşya sekmeleri: tür, katalog, kayıt listesi, sahiplik öneki, yerleştirme taban fiyatı
  const OBJ = {
    masa: { type: "table", cat: () => MK.TABLES, list: () => G.save.tables, pre: "", base: 80, name: "Masa" },
    sandalye: { type: "chair", cat: () => MK.CHAIRS, list: () => G.save.chairs, pre: "c-", base: 30, name: "Sandalye" },
    hali: { type: "carpet", cat: () => Object.fromEntries(Object.entries(MK.CARPETS).filter(([id]) => id !== "yok")), list: () => G.save.carpets, pre: "", base: 40, name: "Halı" },
  };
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
  const changed = () => { MK.rebuildGrid(); MK.store(); MK.hud(); };

  // --- Önizleme kanvasları ---
  function floorBg(c) { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) MK.drawFloorTile(c, G.save.floor, i * 32, j * 32, i, j); }
  function preview(tab, id) {
    const cv = MK.makeCanvas(128, 96), c = cv.getContext("2d");
    if (tab === "zemin") { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) MK.drawFloorTile(c, id, i * 32, j * 32, i, j); }
    else if (tab === "duvar") { c.save(); c.translate(0, -16); MK.drawWall(c, id, 0, 128); c.restore(); }
    else if (tab === "sus") { c.save(); c.translate(0, -4); MK.drawWall(c, G.save.wall, 0, 128); MK.drawWallItem(c, id, 64); c.restore(); }
    else if (tab === "hali") { floorBg(c); MK.drawCarpet(c, id, 0, 0, 128, 96); }
    else if (tab === "masa") { floorBg(c); MK.drawTableS(c, id, 48, 42); if (MK.TABLES[id].felt) MK.drawGame(c, 52, 40, 0); }
    else if (tab === "sandalye") { floorBg(c); MK.drawChair(c, id, 8, 30, "r"); MK.drawChair(c, id, 48, 30, "d"); MK.drawChair(c, id, 88, 30, "l"); }
    cv.className = "pix"; return cv;
  }

  D.open = function () {
    if (G.phase !== "prep") return;
    D.active = true; D.pick = null; D.moving = null; D.sel = null; D.rot = 0; render();
    document.getElementById("dekor").classList.remove("hidden");
  };
  D.close = function () {
    D.active = false; D.pick = null; D.moving = null; D.sel = null;
    document.getElementById("dekor").classList.add("hidden");
    MK.store(); MK.hud();
  };

  // --- Döndür ---
  function rotated(type, o) {
    if (type === "chair") return { ...o, dir: CHAIR_DIRS[(CHAIR_DIRS.indexOf(o.dir) + 1) % 4] };
    return { ...o, rot: o.rot ? 0 : 1 };
  }
  D.rotate = function () {
    const o = OBJ[D.tab]; if (!o) return;
    if (D.sel) {
      const n = rotated(o.type, D.sel);
      if (!MK.canPlace(o.type, n, D.sel)) { MK.toast("Döndürmek için yer yok"); return; }
      Object.assign(D.sel, n); G.version++; changed();
    } else D.rot = (D.rot + 1) % (o.type === "chair" ? 4 : 2);
    render();
  };
  function newObj(o, c, r) {
    const kind = D.pick;
    if (o.type === "chair") return { x: c, y: r, dir: CHAIR_DIRS[D.rot % 4], kind };
    return { x: c, y: r, rot: D.rot % 2, kind };
  }

  function render() {
    const box = document.getElementById("dekor"); box.innerHTML = "";
    const tabs = el("div", "d-tabs");
    TABS.forEach(([id, name]) => {
      const b = el("button", "d-tab" + (D.tab === id ? " on" : ""), name);
      b.onclick = () => { D.tab = id; D.pick = null; D.moving = null; D.sel = null; D.rot = 0; render(); };
      tabs.append(b);
    });
    const mini = el("button", "d-tab small", D.small ? "▲ Paneli aç" : "▼ Küçült"); mini.onclick = () => { D.small = !D.small; render(); };
    const close = el("button", "d-tab close", "Bitti ✓"); close.onclick = D.close; tabs.append(mini, close);
    const items = el("div", "d-items"), hint = el("div", "d-hint");
    const s = G.save, btn = (html, fn, cls = "") => { const b = el("button", "d-item wide " + cls, html); b.onclick = fn; items.append(b); return b; };

    if (D.tab === "genislet") {
      const list = MK.buyableList(), cost = MK.parcelCost();
      hint.textContent = list.length ? `Dükkâna bitişik parsellere dokun ya da sürükle (sarı) · 1 parsel = 1 kare · ${priceTag(cost)} · sende ${MK.parcelList().length} parsel (${s.roomW}x${s.roomH})` : "Arsadaki bütün parseller senin";
      const line = (dir, name) => { const b = btn(`<span>${name}</span><b>${priceTag(cost)} / parsel</b>`, () => { const n = MK.buyLine(dir); MK.toast(n ? n + " parsel alındı" : "Alınacak parsel yok"); MK.hud(); render(); }); b.disabled = !list.length || s.money < cost; };
      line("r", "Sağa 1 sütun"); line("d", "Aşağı 1 sıra");
    } else if (D.tab === "zemin") {
      hint.textContent = D.pick ? "Bir parsele dokun, o parselin zemini döşenir · sürükleyerek birden çok parsel" : "Bir zemin seç, sonra salonda parsel parsel döşe";
      Object.entries(MK.FLOORS).forEach(([id, it]) => {
        const b = el("button", "d-item" + (D.pick === id ? " on" : ""));
        b.append(preview("zemin", id), el("span", null, it.name), el("b", null, own(id, it.price) ? "sende var" : "₺" + it.price));
        b.onclick = () => { if (!buy(id, it.price, it.name)) return; D.pick = D.pick === id ? null : id; if (D.pick) s.floor = id; render(); };
        items.append(b);
      });
      if (D.pick) btn("<span>Tüm parsellere döşe</span>", () => { for (const k in s.parcels) s.parcels[k] = D.pick; G.version++; MK.store(); render(); });
    } else if (D.tab === "sus") {
      hint.textContent = D.pick === "kaldir" ? "Kaldırmak için duvardaki süse dokun" : D.pick ? "Duvarda bir yere dokun, oraya asılır" : "Bir süs seç, sonra duvarda yerine dokun";
      Object.entries(MK.WALL_DECOS).forEach(([id, it]) => {
        const b = el("button", "d-item" + (D.pick === id ? " on" : ""));
        b.append(preview("sus", id), el("span", null, it.name), el("b", null, own("w-" + id, it.price) ? "sende var" : "₺" + it.price));
        b.onclick = () => { if (!buy("w-" + id, it.price, it.name)) return; D.pick = D.pick === id ? null : id; render(); };
        items.append(b);
      });
      btn("<span>Kaldır</span>", () => { D.pick = D.pick === "kaldir" ? null : "kaldir"; render(); }, D.pick === "kaldir" ? "on" : "");
    } else if (OBJ[D.tab]) {
      const o = OBJ[D.tab];
      if (D.sel && !o.list().includes(D.sel)) D.sel = null;
      if (D.moving) hint.textContent = "Koymak istediğin yere dokun";
      else if (D.sel) hint.textContent = "Seçili " + o.name.toLocaleLowerCase("tr") + ": modele dokun değişsin · Taşı / Döndür (R) / Kaldır";
      else if (D.pick) hint.textContent = `Salonda boş yere dokun, ${o.name.toLocaleLowerCase("tr")} eklenir · ${priceTag(placeCost(o, D.pick))} · R döndür`;
      else hint.textContent = "Model seç ve salona tek tek ekle · ya da salondaki bir eşyaya dokunup düzenle";
      Object.entries(o.cat()).forEach(([id, it]) => {
        const on = D.sel ? D.sel.kind === id : D.pick === id;
        const b = el("button", "d-item" + (on ? " on" : ""));
        b.append(preview(D.tab, id), el("span", null, it.name), el("b", null, own(o.pre + id, it.price) ? "sende var" : "₺" + it.price));
        b.onclick = () => {
          if (!buy(o.pre + id, it.price, it.name)) return;
          if (D.sel) { D.sel.kind = id; G.version++; changed(); }
          else D.pick = D.pick === id ? null : id;
          render();
        };
        items.append(b);
      });
      if (D.sel) {
        btn("<span>Taşı</span>", () => { D.moving = D.sel; render(); }, D.moving ? "on" : "");
        btn("<span>Döndür</span><b>R</b>", D.rotate);
        btn("<span>Kaldır</span>", () => {
          o.list().splice(o.list().indexOf(D.sel), 1); D.sel = null; D.moving = null; G.version++; changed(); render();
        });
        btn("<span>Hepsine bu model</span>", () => { const k = D.sel.kind; o.list().forEach(x => x.kind = k); G.version++; changed(); render(); });
        btn("<span>Seçimi bırak</span>", () => { D.sel = null; D.moving = null; render(); });
      } else if (D.pick) btn("<span>Döndür</span><b>R</b>", D.rotate);
    } else {
      const map = { duvar: [MK.WALLS, "wall"] }, [cat, field] = map[D.tab];
      hint.textContent = "Seçince bütün salona uygulanır";
      Object.entries(cat).forEach(([id, it]) => {
        const cur = s[field] === id, b = el("button", "d-item" + (cur ? " on" : ""));
        b.append(preview(D.tab, id), el("span", null, it.name), el("b", null, own(id, it.price) ? (cur ? "kullanılıyor" : "sende var") : "₺" + it.price));
        b.onclick = () => { if (!buy(id, it.price, it.name)) return; s[field] = id; G.version++; MK.store(); render(); };
        items.append(b);
      });
    }
    if (OBJ[D.tab] && !D.pick && !D.sel) hint.textContent += " · eşyayı sürükleyerek taşı";
    box.classList.toggle("small", D.small);
    box.append(tabs, hint, items);
  }
  D.render = render;

  function objectAt(type, c, r) {
    const list = { table: G.save.tables, chair: G.save.chairs, carpet: G.save.carpets }[type];
    for (let i = list.length - 1; i >= 0; i--) if (MK.footprint(type, list[i]).some(([x, y]) => x === c && y === r)) return list[i];
    return null;
  }
  function buyParcel(px, py) {
    if (!MK.buyParcel(px, py)) return;
    MK.toast("Parsel alındı · " + MK.parcelList().length + " parsel"); MK.hud(); render();
  }
  const paintParcel = (c, r) => {
    if (!MK.owns(c, r)) return;
    const k = MK.pkey(Math.floor(c / MK.PARCEL), Math.floor(r / MK.PARCEL));
    if (G.save.parcels[k] !== D.pick) { G.save.parcels[k] = D.pick; G.version++; MK.store(); }
  };
  D.pointer = function (px, py, down) {
    const c = Math.floor((px - FX) / T), r = Math.floor((py - FY) / T), s = G.save;
    D.hover = [c, r]; D.hoverPx = [px, py];
    if (D.tab === "zemin" && D.pick && D.painting) paintParcel(c, r);
    if (D.tab === "genislet" && D.buying && MK.buyable(c, r)) buyParcel(c, r);
    if (!down) return;
    if (D.tab === "zemin") { if (D.pick) { D.painting = true; paintParcel(c, r); } return; }
    if (D.tab === "genislet") { D.buying = true; buyParcel(c, r); return; }
    if (D.tab === "sus") {
      const i = Math.floor((px - FX) / MK.WALL_SLOT);
      if (!D.pick || py >= FY || i < 0 || i >= s.roomW / 2) return;
      s.wallDeco[i] = D.pick === "kaldir" ? null : D.pick; G.version++; MK.store();
      return;
    }
    const o = OBJ[D.tab]; if (!o) return;
    const under = objectAt(o.type, c, r);
    // Var olan eşyaya basınca: seç ve sürüklemeye başla (model seçiliyken de)
    if (under && !D.moving) { D.pick = null; D.sel = under; D.drag = { obj: under, c, r, moved: false }; render(); return; }
    if (D.moving) {
      const n = { ...D.moving, x: c, y: r };
      if (!MK.canPlace(o.type, n, D.moving)) { MK.toast("Buraya sığmıyor"); return; }
      Object.assign(D.moving, n); D.moving = null; G.version++; changed(); render();
      return;
    }
    if (D.pick) {
      const n = newObj(o, c, r), cost = placeCost(o, D.pick);
      if (!MK.canPlace(o.type, n)) { MK.toast("Buraya sığmıyor"); return; }
      if (s.money < cost) { MK.toast("Paran yetmiyor"); return; }
      s.money -= cost; o.list().push(n); G.version++; changed();
      return;
    }
    D.sel = null; render();
  };
  // Sürükleme: basılı tutup gezdirince hayalet görünür, bırakınca yeni yere konur
  D.dragMove = function () {
    const d = D.drag; if (!d || !D.hover) return;
    if (!d.moved && (D.hover[0] !== d.c || D.hover[1] !== d.r)) { d.moved = true; D.moving = d.obj; }
  };
  D.release = function () {
    D.painting = false; D.buying = false;
    const d = D.drag; D.drag = null;
    if (!d || !d.moved) return;
    const o = OBJ[D.tab], [c, r] = D.hover, n = { ...d.obj, x: c + (d.obj.x - d.c), y: r + (d.obj.y - d.r) };
    D.moving = null;
    if (!MK.canPlace(o.type, n, d.obj)) { MK.toast("Buraya sığmıyor"); render(); return; }
    Object.assign(d.obj, { x: n.x, y: n.y }); G.version++; changed(); render();
  };

  addEventListener("keydown", e => {
    if (!D.active) return;
    if (e.code === "KeyR") D.rotate();
    if (e.code === "Escape") { D.pick = null; D.moving = null; D.sel = null; render(); }
  });

  // --- Izgara, hayalet önizleme, seçim çerçeveleri ---
  const fpRect = (type, o) => {
    const t = MK.footprint(type, o), xs = t.map(p => p[0]), ys = t.map(p => p[1]);
    return [FX + Math.min(...xs) * T, FY + Math.min(...ys) * T, (Math.max(...xs) - Math.min(...xs) + 1) * T, (Math.max(...ys) - Math.min(...ys) + 1) * T];
  };
  function drawObj(c, type, o) {
    const x = FX + o.x * T, y = FY + o.y * T;
    if (type === "table") MK.drawTableS(c, o.kind, x, y);
    else if (type === "chair") MK.drawChair(c, o.kind, x, y, o.dir);
    else { const [w, h] = MK.carpetSize(o); MK.drawCarpet(c, o.kind, x, y, w * T, h * T); }
  }
  D.overlay = function (c) {
    const s = G.save, P = MK.PARCEL * T;
    c.fillStyle = "rgba(255,255,255,.06)";
    for (const [px, py] of MK.parcelList()) {
      for (let k = 1; k < MK.PARCEL; k++) { c.fillRect(FX + px * P + k * T, FY + py * P, 1, P); c.fillRect(FX + px * P, FY + py * P + k * T, P, 1); }
      c.strokeStyle = "rgba(255,240,200,.35)"; c.lineWidth = 1; c.strokeRect(FX + px * P + 0.5, FY + py * P + 0.5, P - 1, P - 1);
    }
    const hp = D.hover ? [Math.floor(D.hover[0] / MK.PARCEL), Math.floor(D.hover[1] / MK.PARCEL)] : [-1, -1];
    const frame = (rect, col, lw = 1) => { c.lineWidth = lw; c.strokeStyle = col; c.strokeRect(rect[0] + lw / 2, rect[1] + lw / 2, rect[2] - lw, rect[3] - lw); c.lineWidth = 1; };
    if (D.tab === "sus") {
      for (let i = 0; i < s.roomW / 2; i++) {
        const x = FX + i * MK.WALL_SLOT, hov = D.hoverPx && D.hoverPx[1] < FY && Math.floor((D.hoverPx[0] - FX) / MK.WALL_SLOT) === i;
        frame([x + 4, 8, MK.WALL_SLOT - 8, 58], hov && D.pick ? "#f2c66d" : "rgba(255,255,255,.25)", hov ? 2 : 1);
      }
      return;
    }
    const o = OBJ[D.tab];
    if (!o) {
      if (D.tab === "genislet") for (const [px, py] of MK.buyableList()) {
        const hov = hp[0] === px && hp[1] === py;
        c.fillStyle = hov ? "rgba(242,198,109,.38)" : "rgba(242,198,109,.16)"; c.fillRect(FX + px * P, FY + py * P, P, P);
        frame([FX + px * P, FY + py * P, P, P], "#f2c66d", hov ? 3 : 1);
      }
      if (D.tab === "zemin" && MK.ownsP(...hp)) {
        if (D.pick) { c.globalAlpha = 0.85; for (let i = 0; i < MK.PARCEL; i++) for (let j = 0; j < MK.PARCEL; j++) MK.drawFloorTile(c, D.pick, FX + (hp[0] * MK.PARCEL + i) * T, FY + (hp[1] * MK.PARCEL + j) * T, i, j); c.globalAlpha = 1; }
        frame([FX + hp[0] * P, FY + hp[1] * P, P, P], "#f2c66d", 3);
      }
      return;
    }
    o.list().forEach(x => frame(fpRect(o.type, x), "rgba(255,255,255,.18)"));
    if (D.sel) frame(fpRect(o.type, D.sel), "#f2c66d", 3);
    if (!D.hover) return;
    const [hc, hr] = D.hover;
    let ghost = null, ignore = null;
    if (D.drag && D.drag.moved) { const d = D.drag; ghost = { ...d.obj, x: hc + (d.obj.x - d.c), y: hr + (d.obj.y - d.r) }; ignore = d.obj; }
    else if (D.moving) { ghost = { ...D.moving, x: hc, y: hr }; ignore = D.moving; }
    else if (D.pick) ghost = newObj(o, hc, hr);
    if (ghost) {
      const ok = MK.canPlace(o.type, ghost, ignore), rect = fpRect(o.type, ghost);
      c.globalAlpha = 0.7; drawObj(c, o.type, ghost); c.globalAlpha = 1;
      c.fillStyle = ok ? "rgba(95,191,90,.25)" : "rgba(217,69,47,.35)"; c.fillRect(...rect);
      frame(rect, ok ? "#5fbf5a" : "#d9452f", 2);
      if (o.type === "chair") { // baktığı yön işareti
        const [fx, fy] = MK.chairFacing(ghost); c.fillStyle = ok ? "#5fbf5a" : "#d9452f";
        c.fillRect(FX + fx * T + 13, FY + fy * T + 13, 6, 6);
      }
    } else {
      const h = objectAt(o.type, hc, hr);
      if (h && h !== D.sel) frame(fpRect(o.type, h), "rgba(242,198,109,.7)", 2);
    }
  };
})();
