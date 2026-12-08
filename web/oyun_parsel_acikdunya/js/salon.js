// Salon: kalıcı durum (kayıt), ızgara, yol bulma, müşteriler, garson, bırak/iptal, gün döngüsü, çizim.
var MK = window.MK || (window.MK = {});
(function () {
  "use strict";
  const T = MK.TILE, FX = MK.FX, FY = MK.FY, COLS = MK.COLS, ROWS = MK.ROWS, R = MK.R;

  // --- Ayarlar (Godot'a taşınacak sayılar) ---
  const CFG = MK.CFG = {
    dayLength: 120, spawnEvery: [7, 12], patience: 55, eatTime: 9,
    walkSpeed: 80, workerSpeed: 150,
    price: { cay: 10, tost: 35 }, tipPerStar: { cay: 3, tost: 7 },
    teaChance: 0.62, dropSlots: 2,
    parcelCost: [20, 1], // parsel (1 kare) fiyatı: 20 + başlangıçtan sonraki her parsel için +1
    tableCost: 220, startMoney: 120,
    freeMode: true, // DENEME: tüm dekor, masa ve genişletme bedava. Ekonomiyi açmak için false yap.
  };
  const TEA = MK.TEA_TYPES = [{ name: "Açık", r: 0.22 }, { name: "Tavşan kanı", r: 0.35 }, { name: "Demli", r: 0.5 }];
  const TOST = MK.TOST_TYPES = {
    "Kaşarlı": ["ekmek", "kasar", "ekmek"],
    "Karışık": ["ekmek", "kasar", "sucuk", "kasar", "ekmek"],
    "Domatesli": ["ekmek", "kasar", "domates", "ekmek"],
  };
  MK.STATIONS = [
    { kind: "cay", name: "Çay ocağı", col: 1, row: 0, w: 2, h: 1 },  // 2 parsel
    { kind: "tost", name: "Tost tezgâhı", col: 5, row: 0, w: 2, h: 1 }, // 2 parsel
  ];
  MK.itemName = it => it.kind === "cay" ? it.variant + " çay" : it.variant + " tost";

  // --- Kalıcı durum (v3: masa, sandalye, halı ayrı ayrı) ---
  function defaultDeco() { const a = new Array(COLS / 2).fill(null); a[0] = "hat"; a[2] = "pencere"; a[4] = "hat"; a[5] = "pencere"; return a; }
  // Hazır takım (3x3 parsel): halı, ortada 1 parsellik masa, dört yanda sandalye
  function addSet(s, x, y, k = {}) {
    if (k.carpet !== "yok") s.carpets.push({ x, y, rot: 0, kind: k.carpet || "kirmizi" });
    s.tables.push({ x: x + 1, y: y + 1, rot: 0, kind: k.table || "ahsap" });
    for (const [dx, dy, dir] of [[0, 1, "r"], [2, 1, "l"], [1, 0, "d"], [1, 2, "u"]]) s.chairs.push({ x: x + dx, y: y + dy, dir, kind: k.chair || "ahsap" });
  }
  MK.addSet = (x, y, k) => { addSet(G.save, x, y, k); rebuildGrid(); };
  // --- Parseller: dünya 1x1 karelik parsellerden oluşur; dükkân sahip olunan parsellerdir ---
  const PS = MK.PARCEL = 1, PC = MK.PCOLS = COLS / PS, PR = MK.PROWS = ROWS / PS;
  const pkey = MK.pkey = (px, py) => px + "," + py;
  MK.ownsP = (px, py) => !!G.save.parcels[pkey(px, py)];
  MK.owns = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS && MK.ownsP(Math.floor(c / PS), Math.floor(r / PS));
  MK.floorAt = (c, r) => G.save.parcels[pkey(Math.floor(c / PS), Math.floor(r / PS))] || G.save.floor;
  MK.parcelList = () => Object.keys(G.save.parcels).map(k => k.split(",").map(Number));
  // Sahip olunan alanın kapsayan dikdörtgeni (üstten görünüm duvarları, duvar süsü yuvaları buna göre)
  function syncRoom(s) {
    const ps = Object.keys(s.parcels).map(k => k.split(",").map(Number));
    s.roomW = (Math.max(...ps.map(p => p[0])) + 1) * PS; s.roomH = (Math.max(...ps.map(p => p[1])) + 1) * PS;
  }
  MK.syncRoom = () => syncRoom(G.save);
  MK.buyable = (px, py) => px >= 0 && py >= 0 && px < PC && py < PR && !MK.ownsP(px, py) &&
    [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => MK.ownsP(px + dx, py + dy));
  MK.buyableList = () => { const out = []; for (let py = 0; py < PR; py++) for (let px = 0; px < PC; px++) if (MK.buyable(px, py)) out.push([px, py]); return out; };
  MK.parcelCost = () => CFG.freeMode ? 0 : CFG.parcelCost[0] + CFG.parcelCost[1] * Math.max(0, MK.parcelList().length - 96);
  MK.buyParcel = function (px, py) {
    const s = G.save, cost = MK.parcelCost();
    if (!MK.buyable(px, py)) { MK.toast("Sadece dükkâna bitişik parsel alınabilir"); return false; }
    if (s.money < cost) { MK.toast("Paran yetmiyor"); return false; }
    s.money -= cost; s.parcels[pkey(px, py)] = s.floor; syncRoom(s); rebuildGrid(); MK.store(); return true;
  };
  // Bir sütun sağa / bir sıra aşağı: kapsayan dikdörtgen içinde eksik ilk sütunu/sırayı doldur
  MK.buyLine = function (dir) {
    const s = G.save, full = i => dir === "r" ? [...Array(s.roomH).keys()].every(r => MK.owns(i, r)) : [...Array(s.roomW).keys()].every(c => MK.owns(c, i));
    let i = 0; while (i < (dir === "r" ? COLS : ROWS) && full(i)) i++;
    if (i >= (dir === "r" ? COLS : ROWS)) return 0;
    const n = dir === "r" ? s.roomH : s.roomW, cells = [...Array(n).keys()].map(k => dir === "r" ? [i, k] : [k, i]);
    let bought = 0, prog = true;
    while (prog) { prog = false; for (const [c, r] of cells) if (MK.buyable(c, r) && s.money >= MK.parcelCost()) { MK.buyParcel(c, r); bought++; prog = true; } }
    return bought;
  };
  MK.ownAll = () => { const s = G.save; for (let py = 0; py < PR; py++) for (let px = 0; px < PC; px++) if (!s.parcels[pkey(px, py)]) s.parcels[pkey(px, py)] = s.floor; syncRoom(s); rebuildGrid(); };
  function freshSave() {
    const s = {
      v: 5, money: CFG.startMoney, day: 1, lastStars: 0, floor: "parke", wall: "cini", parcels: {},
      owned: { parke: 1, cini: 1, kirmizi: 1, yok: 1, ahsap: 1, "c-ahsap": 1, "w-hat": 1 },
      wallDeco: defaultDeco(), tables: [], chairs: [], carpets: [],
    };
    for (let py = 0; py < 8; py++) for (let px = 0; px < 12; px++) s.parcels[pkey(px, py)] = "parke"; // başlangıç: 12x8 parsel
    syncRoom(s);
    addSet(s, 2, 3); addSet(s, 7, 3);
    return s;
  }
  const G = MK.G = { save: null, version: 0 };
  MK.load = function () {
    let s = null;
    try { s = JSON.parse(localStorage.getItem("mk_save")); } catch (e) { }
    // Eski kayıtlar (4x4 parsel, 2 karelik masa) yeni ölçülere uymuyor: yeni dükkânla başla
    if (!s || s.v !== 5 || !Object.keys(s.parcels || {}).length) s = freshSave();
    if (!s.wallDeco) s.wallDeco = defaultDeco();
    syncRoom(s); G.save = s;
    // Sahip olunmayan alana taşan eşyaları at
    const inside = (type, o) => MK.footprint(type, o).every(([c, r]) => MK.owns(c, r) && r <= s.roomH - 2);
    s.tables = s.tables.filter(o => inside("table", o)); s.chairs = s.chairs.filter(o => inside("chair", o)); s.carpets = s.carpets.filter(o => inside("carpet", o));
    G.save = s; resetDay(); G.version++;
  };
  MK.store = function () { try { localStorage.setItem("mk_save", JSON.stringify(G.save)); } catch (e) { } };
  MK.resetSave = function () { G.save = freshSave(); MK.store(); resetDay(); G.version++; };

  function resetDay() {
    Object.assign(G, { phase: "prep", time: 0, nextSpawn: 2, customers: [], served: 0, angry: 0, earned: 0, tips: 0, nextId: 1, drops: {}, wasted: 0 });
    G.worker = { x: FX + 5 * T + 16, y: FY + 3 * T + 22, dir: "down", walk: 0, hand: null, path: null, then: null };
    rebuildGrid();
  }
  MK.resetDay = resetDay;

  // --- Izgara: 0 boş, 1 kilitli, 2 tezgâh, 3 masa, 4 sandalye ---
  G.grid = [];
  const FACE = { r: [1, 0], l: [-1, 0], d: [0, 1], u: [0, -1] };
  const DIRNAME = MK.DIRNAME = { r: "right", l: "left", d: "down", u: "up" };
  const SITTING = ["sit", "wait", "eat"];
  const tableTiles = MK.tableTiles = t => [[t.x, t.y]]; // masa 1 parsel
  const carpetSize = k => [3, 3];
  MK.carpetSize = carpetSize;
  MK.chairFacing = ch => [ch.x + FACE[ch.dir][0], ch.y + FACE[ch.dir][1]];
  MK.footprint = function (type, o) {
    if (type === "table") return tableTiles(o);
    if (type === "chair") return [[o.x, o.y]];
    const [w, h] = carpetSize(o), out = [];
    for (let c = 0; c < w; c++) for (let r = 0; r < h; r++) out.push([o.x + c, o.y + r]);
    return out;
  };
  // Bir masaya dönük sandalyeler (müşterinin oturabileceği yerler)
  const seatsOf = MK.seatsOf = function (ti) {
    const tt = tableTiles(G.save.tables[ti]), out = [];
    G.save.chairs.forEach((ch, i) => { const [fx, fy] = MK.chairFacing(ch); if (tt.some(([x, y]) => x === fx && y === fy)) out.push(i); });
    return out;
  };
  MK.tableBox = function (ti) {
    const pts = [...tableTiles(G.save.tables[ti]), ...seatsOf(ti).map(i => [G.save.chairs[i].x, G.save.chairs[i].y])];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  };
  function rebuildGrid() {
    const s = G.save, g = [];
    for (let r = 0; r < ROWS; r++) { g.push([]); for (let c = 0; c < COLS; c++) g[r].push(MK.owns(c, r) ? 0 : 1); }
    for (const st of MK.STATIONS) for (let r = 0; r < st.h; r++) for (let c = 0; c < st.w; c++) g[st.row + r][st.col + c] = 2;
    for (const t of s.tables) for (const [c, r] of tableTiles(t)) if (g[r]) g[r][c] = 3;
    for (const ch of s.chairs) if (g[ch.y]) g[ch.y][ch.x] = 4;
    G.grid = g; G.version++;
  }
  MK.rebuildGrid = rebuildGrid;
  // Kapı: en alttaki parsel sırasının en sağdaki parselinde, ortada
  G.door = function () {
    const s = G.save, row = s.roomH - 1;
    let x = -1; for (let c = 0; c < COLS; c++) if (MK.owns(c, row)) x = c;
    return { col: MK.owns(x - 1, row) ? x - 1 : x, row };
  };

  // Yerleştirilebilir mi? (dördüncü satırdan itibaren, son sıra ve kapı boş kalır)
  MK.canPlace = function (type, o, ignore) {
    const s = G.save, tiles = MK.footprint(type, o);
    for (const [c, r] of tiles) if (!MK.owns(c, r) || r < 2 || r > s.roomH - 2) return false;
    const hit = (list) => tiles.some(([c, r]) => list.some(([x, y]) => x === c && y === r));
    if (type === "carpet") return !s.carpets.some(k => k !== ignore && hit(MK.footprint("carpet", k)));
    const occ = [...s.tables.filter(t => t !== ignore).flatMap(tableTiles), ...s.chairs.filter(ch => ch !== ignore).map(ch => [ch.x, ch.y])];
    return !hit(occ);
  };
  // --- Yol bulma (BFS) ---
  function walkable(c, r) { return r >= 0 && c >= 0 && r < ROWS && c < COLS && G.grid[r][c] === 0; }
  MK.path = function (fc, fr, tc, tr, targetOk) {
    if (fc === tc && fr === tr) return [];
    const key = (c, r) => r * COLS + c, prev = new Map([[key(fc, fr), -1]]), q = [[fc, fr]];
    while (q.length) {
      const [c, r] = q.shift();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = c + dc, nr = r + dr, k = key(nc, nr);
        if (prev.has(k)) continue;
        const isTarget = nc === tc && nr === tr;
        if (!(walkable(nc, nr) || (isTarget && targetOk))) continue;
        prev.set(k, key(c, r));
        if (isTarget) {
          const out = []; let cur = k;
          while (cur !== key(fc, fr)) { out.unshift([cur % COLS, Math.floor(cur / COLS)]); cur = prev.get(cur); }
          return out;
        }
        q.push([nc, nr]);
      }
    }
    return null;
  };
  const tileOf = MK.tileOf = (x, y) => [Math.floor((x - FX) / T), Math.floor((y - 1 - FY) / T)];
  const center = MK.center = (c, r) => [FX + c * T + 16, FY + r * T + 22];

  // --- Müşteriler ---
  const rand = (a, b) => a + Math.random() * (b - a);
  function newOrder() {
    if (Math.random() < CFG.teaChance) return { kind: "cay", variant: TEA[Math.floor(Math.random() * 3)].name };
    const v = Object.keys(TOST); return { kind: "tost", variant: v[Math.floor(Math.random() * v.length)] };
  }
  function spawnGroup() {
    const s = G.save, busy = new Set(G.customers.map(c => c.table));
    const free = s.tables.map((t, i) => i).filter(i => !busy.has(i) && seatsOf(i).length);
    if (!free.length) return;
    const ti = free[Math.floor(Math.random() * free.length)];
    const size = Math.random() < 0.45 ? 1 : Math.random() < 0.7 ? 2 : 3;
    const seats = seatsOf(ti).sort(() => Math.random() - 0.5).slice(0, size);
    // Müşteriler sokaktan gelir: arsanın önündeki kaldırımın bir ucundan yürüyüp kapıya varır
    const from = Math.random() < 0.5 ? -2 : COLS + 1;
    seats.forEach((seat, k) => {
      const id = G.nextId++, [x, y] = center(from, ROWS);
      G.customers.push({ id, look: MK.customerLook(id * 7 + G.save.day * 131), table: ti, seat, x, y,
        state: "in", path: null, t: 0, delay: k * 0.7, order: newOrder(), patience: 1, claimed: false, walk: 0, dir: "up" });
    });
  }
  const seatTile = MK.seatTile = c => { const ch = G.save.chairs[c.seat]; return [ch.x, ch.y]; };

  function faceTo(ent, dx, dy) { ent.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy < 0 ? "up" : "down"); }
  function moveAlong(ent, speed, dt) {
    if (!ent.path || !ent.path.length) return true;
    const [c, r] = ent.path[0], [tx, ty] = center(c, r);
    const dx = tx - ent.x, dy = ty - ent.y, d = Math.hypot(dx, dy), stepLen = speed * dt;
    ent.walk += dt; if (d > 0.5) faceTo(ent, dx, dy);
    if (d <= stepLen) { ent.x = tx; ent.y = ty; ent.path.shift(); return !ent.path.length; }
    ent.x += dx / d * stepLen; ent.y += dy / d * stepLen; return false;
  }

  function updateCustomers(dt) {
    for (const c of G.customers) {
      if (c.delay > 0) { c.delay -= dt; continue; }
      if (c.state === "in") {
        if (!c.path) { const d = G.door(), [sc, sr] = seatTile(c); c.path = [[d.col, ROWS], [d.col, d.row + 1], [d.col, d.row], ...(MK.path(d.col, d.row, sc, sr, true) || [])]; }
        if (moveAlong(c, CFG.walkSpeed, dt)) { c.state = "sit"; c.t = 1.2; c.dir = DIRNAME[G.save.chairs[c.seat].dir]; }
      } else if (c.state === "sit") {
        c.t -= dt; if (c.t <= 0) { c.state = "wait"; c.patience = 1; }
      } else if (c.state === "wait") {
        c.patience -= dt / CFG.patience;
        if (c.patience <= 0) { c.state = "out"; c.angry = true; G.angry++; MK.float(c.x, c.y - 40, "😠", "#ffb3a6"); }
      } else if (c.state === "eat") {
        c.t -= dt;
        if (c.t <= 0) {
          const k = c.order.kind, pay = CFG.price[k] + c.stars * CFG.tipPerStar[k];
          G.save.money += pay; G.earned += pay; G.tips += c.stars * CFG.tipPerStar[k];
          MK.float(c.x, c.y - 40, "+₺" + pay, "#ffe08a");
          c.state = "out";
        }
      } else if (c.state === "out") {
        if (!c.leaving) {
          const [sc, sr] = seatTile(c), d = G.door();
          c.path = MK.path(sc, sr, d.col, d.row, true) || []; c.path.push([d.col, d.row + 1], [d.col, ROWS], [Math.random() < 0.5 ? -3 : COLS + 2, ROWS]); c.leaving = true;
        }
        if (moveAlong(c, CFG.walkSpeed * 1.1, dt)) c.gone = true;
      }
    }
    G.customers = G.customers.filter(c => !c.gone);
  }
  MK.waitingOrders = () => G.customers.filter(c => c.state === "wait").sort((a, b) => a.patience - b.patience);

  // --- Garson ---
  function blockedAt(x, y) {
    for (const [ox, oy] of [[-9, -6], [9, -6], [-9, 0], [9, 0]]) {
      const c = Math.floor((x + ox - FX) / T), r = Math.floor((y + oy - FY) / T);
      if (r < 0 || c < 0 || c >= COLS || r >= ROWS || G.grid[r][c] !== 0) return true;
    }
    return false;
  }
  MK.moveWorker = function (vx, vy, dt) {
    const w = G.worker;
    if (!vx && !vy) return;
    w.path = null; w.then = null;
    const len = Math.hypot(vx, vy); vx /= len; vy /= len;
    const sp = CFG.workerSpeed * dt;
    if (!blockedAt(w.x + vx * sp, w.y)) w.x += vx * sp;
    if (!blockedAt(w.x, w.y + vy * sp)) w.y += vy * sp;
    faceTo(w, vx, vy); w.walk += dt;
  };
  MK.walkTo = function (c, r, then) {
    const w = G.worker, [fc, fr] = tileOf(w.x, w.y), p = MK.path(fc, fr, c, r, false);
    if (!p) return false;
    w.path = p; w.then = then || null; return true;
  };
  function updateWorker(dt) {
    const w = G.worker;
    if (w.path && moveAlong(w, CFG.workerSpeed, dt)) { w.path = null; const f = w.then; w.then = null; if (f) f(); }
  }

  // --- Hedefler ---
  MK.targets = function () {
    const out = [];
    MK.STATIONS.forEach(st => out.push({ type: "station", st, key: "s" + st.kind, cx: FX + (st.col + st.w / 2) * T, cy: FY + (st.row + st.h) * T + 12,
      tiles: [...Array(st.w).keys()].map(i => [st.col + i, st.row + st.h]).filter(([c, r]) => walkable(c, r)) }));
    G.save.tables.forEach((t, i) => {
      const b = MK.tableBox(i), tiles = [], tt = tableTiles(t);
      for (let c = b.x0 - 1; c <= b.x1 + 1; c++) for (let r = b.y0 - 1; r <= b.y1 + 1; r++) tiles.push([c, r]);
      const cx = FX + (tt.reduce((a, p) => a + p[0], 0) / tt.length + 0.5) * T, cy = FY + (tt.reduce((a, p) => a + p[1], 0) / tt.length + 0.5) * T;
      out.push({ type: "table", index: i, t, key: "t" + i, box: b, cx, cy, tiles: tiles.filter(([c, r]) => walkable(c, r)) });
    });
    return out;
  };
  MK.nearestTarget = function () {
    const w = G.worker, [wc, wr] = tileOf(w.x, w.y);
    let best = null, bd = 1e9;
    for (const tg of MK.targets()) {
      if (!tg.tiles.some(([c, r]) => c === wc && r === wr)) continue;
      const d = Math.hypot(tg.cx - w.x, tg.cy - w.y);
      if (d < bd) { bd = d; best = tg; }
    }
    return best;
  };
  MK.goAndUse = function (tg, fn) {
    const w = G.worker, [wc, wr] = tileOf(w.x, w.y);
    let best = null, bl = 1e9;
    for (const [c, r] of tg.tiles) {
      const p = c === wc && r === wr ? [] : MK.path(wc, wr, c, r, false);
      if (p && p.length < bl) { bl = p.length; best = [c, r]; }
    }
    if (!best) return false;
    const act = fn || (() => MK.use(tg));
    if (bl === 0) { act(); return true; }
    return MK.walkTo(best[0], best[1], act);
  };

  const drops = key => G.drops[key] || (G.drops[key] = []);
  MK.drops = drops;
  const matches = (c, it) => c.order.kind === it.kind && c.order.variant === it.variant;

  MK.actionLabel = function (tg) {
    if (!tg) return "";
    const w = G.worker, dl = drops(tg.key);
    if (!w.hand && dl.length) return "Al: " + MK.itemName(dl[dl.length - 1]);
    if (tg.type === "station" && G.phase === "prep") return tg.st.kind === "cay" ? "Çay dene" : "Tost dene";
    if (tg.type === "station") return w.hand ? "Elin dolu" : tg.st.kind === "cay" ? "Çay doldur" : "Tost yap";
    const waiting = G.customers.filter(c => c.table === tg.index && c.state === "wait");
    if (w.hand && waiting.some(c => matches(c, w.hand))) return "Servis et";
    return "Masa " + (tg.index + 1);
  };

  MK.use = function (tg) {
    const w = G.worker;
    if (G.phase === "prep" && tg.type === "station") { // dükkân kapalıyken: deneme siparişi, sonuç sayılmaz
      const v = tg.st.kind === "cay" ? TEA[Math.floor(Math.random() * 3)].name : Object.keys(TOST)[Math.floor(Math.random() * 3)];
      (tg.st.kind === "cay" ? MK.Cay : MK.Tost).open({ table: "deneme", variant: v, practice: true }, stars => {
        if (stars != null) MK.toast(`Deneme: ${v} ${tg.st.kind === "cay" ? "çay" : "tost"} · ${"★".repeat(stars) || "yıldız yok"}`);
      });
      return;
    }
    if (G.phase !== "open" && G.phase !== "closing") { MK.toast("Dükkân henüz açık değil"); return; }
    const dl = drops(tg.key);
    if (!w.hand && dl.length) { w.hand = dl.pop(); MK.toast(MK.itemName(w.hand) + " alındı"); return; }
    if (tg.type === "station") {
      if (w.hand) { MK.toast("Elin dolu · Q bırak, X çöpe at"); return; }
      const c = MK.waitingOrders().find(c => c.order.kind === tg.st.kind && !c.claimed);
      if (!c) { MK.toast(tg.st.kind === "cay" ? "Bekleyen çay siparişi yok" : "Bekleyen tost siparişi yok"); return; }
      c.claimed = true;
      const done = stars => { if (stars == null) { c.claimed = false; return; } w.hand = { kind: c.order.kind, variant: c.order.variant, stars, cid: c.id }; };
      (tg.st.kind === "cay" ? MK.Cay : MK.Tost).open({ table: c.table + 1, variant: c.order.variant }, done);
      return;
    }
    if (!w.hand) { MK.toast("Masa " + (tg.index + 1)); return; }
    const waiting = G.customers.filter(c => c.table === tg.index && c.state === "wait");
    const match = waiting.find(c => c.id === w.hand.cid && matches(c, w.hand)) || waiting.find(c => matches(c, w.hand));
    if (!match) { MK.toast("Bu masada " + MK.itemName(w.hand) + " bekleyen yok · Q ile bırakabilirsin"); return; }
    if (match.id !== w.hand.cid) release(w.hand);
    match.state = "eat"; match.t = CFG.eatTime; match.stars = w.hand.stars; match.item = w.hand; match.claimed = true;
    G.served++; w.hand = null;
    MK.float(match.x, match.y - 40, "★".repeat(match.stars) || "·", "#ffe08a");
  };
  // Asıl siparişin sahibini serbest bırak (yeniden hazırlanabilsin)
  function release(item) { const c = G.customers.find(c => c.id === item.cid && c.state === "wait"); if (c) c.claimed = false; }

  // Bırak: yakındaki masa ya da tezgâh
  MK.drop = function () {
    const w = G.worker;
    if (!w.hand) return;
    const tg = MK.nearestTarget();
    if (!tg) { MK.toast("Bırakmak için bir masaya ya da tezgâha yaklaş"); return; }
    const dl = drops(tg.key);
    if (dl.length >= CFG.dropSlots) { MK.toast("Orada yer yok"); return; }
    dl.push(w.hand); MK.toast(MK.itemName(w.hand) + " bırakıldı"); w.hand = null;
  };
  MK.trash = function () {
    const w = G.worker;
    if (!w.hand) return;
    release(w.hand); G.wasted++;
    MK.toast(MK.itemName(w.hand) + " çöpe atıldı"); w.hand = null;
  };

  // --- Gün ---
  MK.openShop = function () { if (G.phase !== "prep") return; G.phase = "open"; G.time = CFG.dayLength; G.nextSpawn = 1.5; };
  MK.update = function (dt) {
    if (G.phase === "open") {
      G.time -= dt; G.nextSpawn -= dt;
      if (G.nextSpawn <= 0) { spawnGroup(); G.nextSpawn = rand(...CFG.spawnEvery) * (3 / Math.max(3, G.save.tables.length)) ** 0.5; }
      if (G.time <= 0) { G.time = 0; G.phase = "closing"; }
    }
    if (G.phase === "closing" && !G.customers.length) endDay();
    updateCustomers(dt); updateWorker(dt);
  };
  function endDay() {
    const total = G.served + G.angry, ratio = total ? G.served / total : 0;
    const stars = !total ? 0 : ratio >= 0.95 ? 3 : ratio >= 0.8 ? 2 : ratio >= 0.6 ? 1 : 0;
    G.summary = { day: G.save.day, served: G.served, angry: G.angry, earned: G.earned, tips: G.tips, stars, wasted: G.wasted };
    G.save.lastStars = stars; G.save.day++; G.worker.hand = null; G.drops = {};
    MK.store(); G.phase = "summary"; MK.showSummary(G.summary);
  }
  MK.nextDay = () => resetDay();

  // --- Çizim ---
  let bg = null, bgVer = -1;
  // --- Duvarlar: perspektifli kutu görünümü ---
  // Arka duvar yukarı doğru genişleyen yamuk; yan duvarlar arka duvarın dokusuyla eğik yüzey; önde alçak kesik duvar.
  const WD = MK.WALL_DEPTH = 80, WH = 112, FRONT_H = 18;
  const CAPS = { cini: "#e9dcc0", yesil: "#e4d8bc", tugla: "#d8c4a4" };
  const INK = "#2a1a12";
  function wallStrip(kind, L, wins) {
    const cv = MK.makeCanvas(L, WH), x = cv.getContext("2d");
    MK.drawWall(x, kind, 0, L);
    wins.forEach(u => MK.drawWallItem(x, "pencere", u));
    return cv;
  }
  function sideWindows(L) { return [Math.round(L * 0.3), Math.round(L * 0.7)]; }
  function drawRoomWalls(c, s, roomPx) {
    const rx = FX + roomPx, by = FY + s.roomH * T, L = by - FY, cap = CAPS[s.wall] || CAPS.cini;
    // Arka duvar (yamuk)
    c.save(); c.beginPath(); c.moveTo(FX - WD, 0); c.lineTo(rx + WD, 0); c.lineTo(rx, FY); c.lineTo(FX, FY); c.closePath(); c.clip();
    MK.drawWall(c, s.wall, FX - WD, roomPx + 2 * WD); c.restore();
    // Yan duvarlar: doku şeridi eğilerek çizilir (u = derinlik, v = yükseklik)
    const strip = wallStrip(s.wall, L, sideWindows(L));
    for (const left of [true, false]) {
      c.save();
      if (left) c.setTransform(0, 1, WD / WH, 1, FX - WD, FY - WH); else c.setTransform(0, 1, -WD / WH, 1, rx + WD, FY - WH);
      c.imageSmoothingEnabled = false; c.drawImage(strip, 0, 0);
      c.fillStyle = left ? "rgba(40,20,10,.10)" : "rgba(40,20,10,.22)"; c.fillRect(0, 0, L, WH);
      c.restore();
      // Köşe çizgisi (arka duvarla birleşim) ve duvar başlıkları
      const ex = left ? FX - WD : rx + WD, sx = left ? -1 : 1;
      for (let y = 0; y < FY; y++) { const x = Math.round(left ? FX - WD * (FY - y) / FY : rx + WD * (FY - y) / FY); R(c, x - (left ? 1 : 0), y, 1, 1, "rgba(42,26,18,.55)"); }
      R(c, left ? ex - 7 : ex, 0, 7, by - WH, INK); R(c, left ? ex - 6 : ex + 1, 0, 5, by - WH, cap); R(c, left ? ex - 6 : ex + 4, 0, 2, by - WH, MK.shade(cap, -0.12));
      // Önde kesik uç (duvarın kesit yüzü)
      for (let y = by - WH; y <= by; y++) {
        const k = (y - (by - WH)) / WH, x = Math.round(left ? FX - WD + WD * k : rx + WD - WD * k);
        R(c, left ? x - 7 : x, y, 7, 1, INK); R(c, left ? x - 6 : x + 1, y, 5, 1, cap);
      }
    }
  }
  function drawOutside(c, s, roomPx) {
    const by = FY + s.roomH * T, d = G.door(), dx = FX + d.col * T, rx = FX + roomPx;
    // Dışarısı: kaldırım taşları
    R(c, 0, by, MK.W, MK.H - by, "#4a423a");
    for (let y = by; y < MK.H; y += 10) for (let x = ((y - by) / 10 % 2) * 12; x < MK.W; x += 24) { R(c, x, y, 23, 9, "#5a5148"); R(c, x, y, 23, 1, "#6a6056"); }
    // Zeminde duvar dibi gölgesi
    c.fillStyle = "rgba(0,0,0,.2)"; c.fillRect(FX, FY, 8, s.roomH * T); c.fillRect(rx - 8, FY, 8, s.roomH * T); c.fillRect(FX, FY, roomPx, 6);
    // Kapı içi: açık kanatlar ve paspas
    const leaf = (lx, flip) => {
      R(c, lx, by - 24, 5, 16, INK); R(c, lx + 1, by - 23, 3, 14, "#8f5530"); R(c, lx + 1, by - 21, 3, 6, "#bfe0e8");
      R(c, lx + 1, by - 21, 1, 6, "#ffffff"); R(c, flip ? lx : lx + 4, by - 15, 1, 2, "#d4a73b");
    };
    leaf(dx + 1, false); leaf(dx + T - 6, true);
    const mx = dx + 5, my = by - 30;
    R(c, mx - 1, my - 1, T - 8, 13, INK); R(c, mx, my, T - 10, 11, "#a8322a"); R(c, mx + 1, my + 1, T - 12, 9, "#c9a24a"); R(c, mx + 2, my + 2, T - 14, 7, "#a8322a");
    // Pencere ışıkları: arka duvar
    c.fillStyle = "rgba(255,236,180,.10)";
    (s.wallDeco || []).forEach((id, i) => {
      if (id !== "pencere" || i >= s.roomW / 2) return;
      const cx = FX + MK.WALL_SLOT * i + 32;
      for (let k = 0; k < 56; k++) c.fillRect(cx - 18 - k * 0.4, FY + 4 + k, 36 + k * 0.8, 1);
    });
    // Pencere ışıkları: yan duvarlar
    for (const u of sideWindows(by - FY)) for (let k = 0; k < 60; k++) {
      const y = FY + u - 22 + k + 18, w = 20 + k * 0.6;
      c.fillRect(FX, y, w, 1); c.fillRect(rx - w, y, w, 1);
    }
  }
  // Ön duvar: karakterlerin önünde çizilir (alçak, kesik)
  let fg = null;
  function buildFront(s, roomPx) {
    if (!fg) fg = MK.makeCanvas(MK.W, MK.H);
    const c = fg.getContext("2d"), by = FY + s.roomH * T, rx = FX + roomPx, d = G.door(), dx = FX + d.col * T, cap = CAPS[s.wall] || CAPS.cini;
    c.clearRect(0, 0, MK.W, MK.H);
    const h = FRONT_H, ext = WD * h / WH, top = by - h;
    const tex = MK.makeCanvas(roomPx + 2 * WD, WH); MK.drawWall(tex.getContext("2d"), s.wall, 0, roomPx + 2 * WD);
    c.save(); c.beginPath(); c.moveTo(FX - ext, top); c.lineTo(rx + ext, top); c.lineTo(rx, by); c.lineTo(FX, by); c.closePath(); c.clip();
    c.imageSmoothingEnabled = false; c.drawImage(tex, 0, WH - 12 - h, roomPx + 2 * WD, h, FX - WD, top, roomPx + 2 * WD, h);
    c.fillStyle = "rgba(20,10,5,.18)"; c.fillRect(0, top, MK.W, h);
    c.restore();
    R(c, FX - ext - 1, top - 5, rx - FX + 2 * ext + 2, 6, INK); R(c, FX - ext, top - 4, rx - FX + 2 * ext, 4, cap); R(c, FX - ext, top - 4, rx - FX + 2 * ext, 1, MK.shade(cap, 0.2));
    R(c, FX - ext, by - 1, rx - FX + 2 * ext, 2, INK);
    // Kapı boşluğu + kasa + eşik
    c.clearRect(dx, top - 6, T, h + 8);
    R(c, dx, by - 3, T, 5, "#8a8378"); R(c, dx, by - 3, T, 1, "#b9b2a5");
    for (const px of [dx - 4, dx + T - 2]) { R(c, px, top - 18, 6, h + 20, INK); R(c, px + 1, top - 17, 4, h + 18, "#7a4a2a"); R(c, px + 1, top - 17, 1, h + 18, "#a8743f"); }
  }
  function drawStatic() {
    if (!bg) bg = MK.makeCanvas(MK.W, MK.H);
    const c = bg.getContext("2d"), s = G.save, roomPx = s.roomW * T;
    R(c, 0, 0, MK.W, MK.H, "#1b1410");
    for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
      if (MK.owns(col, r)) MK.drawFloorTile(c, MK.floorAt(col, r), FX + col * T, FY + r * T, col, r);
      else R(c, FX + col * T, FY + r * T, T, T, (col + r) % 2 ? "#241b15" : "#211812");
    }
    drawOutside(c, s, roomPx);
    drawRoomWalls(c, s, roomPx);
    (s.wallDeco || []).forEach((id, i) => { if (id && i < s.roomW / 2) MK.drawWallItem(c, id, FX + MK.WALL_SLOT * i + 32); });
    MK.drawWallDeco(c, FX, roomPx);
    MK.STATIONS.forEach(st => MK.drawSign(c, st.kind, FX + st.col * T + 8, 76));
    s.carpets.forEach(k => { const [w, h] = carpetSize(k); MK.drawCarpet(c, k.kind, FX + k.x * T, FY + k.y * T, w * T, h * T); });
    buildFront(s, roomPx);
    bgVer = G.version;
  }

  function personFrame(ent, moving) { return moving ? Math.floor(ent.walk * 8) % 4 : 0; }
  function shadow(c, x, y) { c.fillStyle = "rgba(20,10,5,.28)"; c.fillRect(Math.round(x - 8), Math.round(y - 2), 16, 4); c.fillRect(Math.round(x - 6), Math.round(y - 3), 12, 6); }
  function drawItem(c, it, x, y) { const ic = MK.icon(it.kind, it.variant); c.drawImage(ic, Math.round(x), Math.round(y)); }

  const stTmp = MK.makeCanvas(100, 72);
  MK.drawSalon = function (c, now, overlay) {
    if (bgVer !== G.version) drawStatic();
    c.drawImage(bg, 0, 0);
    const s = G.save, list = [];
    MK.STATIONS.forEach(st => list.push({ y: FY + (st.row + st.h) * T, f: () => {
      const x = FX + st.col * T, y = FY + st.row * T;
      // 3x2'lik tezgâh çizimi 2 parsele küçültülür
      const tc = stTmp.getContext("2d"); tc.clearRect(0, 0, 100, 72); MK.drawStation(tc, st.kind, 2, 2, now);
      c.drawImage(stTmp, 0, 0, 100, 72, x - 1, y + st.h * T - 46, 67, 48);
      drops("s" + st.kind).forEach((it, i) => drawItem(c, it, x + 2 + i * 22, y + 4));
    } }));
    const TOFF = { r: [-2, -6], l: [12, -6], d: [5, -12], u: [5, 0] };
    const SIT_POS = { r: [3, -7], l: [7, -7], d: [5, -9], u: [5, -11] };
    s.tables.forEach((t, i) => {
      const tx = FX + t.x * T, ty = FY + t.y * T, bottom = t.y;
      const seated = G.customers.filter(cu => cu.table === i && SITTING.includes(cu.state));
      list.push({ y: FY + bottom * T + 28, f: () => {
        MK.drawTableS(c, t.kind, tx, ty);
        if (seated.length) MK.drawGame(c, tx + 4, ty - 2, i % 2);
        for (const cu of seated) if (cu.state === "eat" && cu.item) {
          const ch = s.chairs[cu.seat], [fx, fy] = MK.chairFacing(ch), o = TOFF[ch.dir];
          drawItem(c, cu.item, FX + fx * T + o[0], FY + fy * T + o[1]);
        }
        drops("t" + i).forEach((it, k) => drawItem(c, it, tx - 2 + k * 14, ty - 4));
      } });
    });
    s.chairs.forEach((ch, i) => {
      const x = FX + ch.x * T, y = FY + ch.y * T, cu = G.customers.find(cu => cu.seat === i && SITTING.includes(cu.state));
      const sit = () => { if (!cu) return; const p = SIT_POS[ch.dir]; c.drawImage(MK.person(cu.look, DIRNAME[ch.dir], 0, true), x + p[0], y + p[1]); };
      list.push({ y: y + (ch.dir === "u" ? 30 : ch.dir === "d" ? 20 : 27), f: () => {
        if (ch.dir === "u") { MK.drawChair(c, ch.kind, x, y, "u", "seat"); sit(); MK.drawChair(c, ch.kind, x, y, "u", "front"); }
        else { MK.drawChair(c, ch.kind, x, y, ch.dir); sit(); }
      } });
    });
    for (const cu of G.customers) {
      if (cu.delay > 0 || ["sit", "wait", "eat"].includes(cu.state)) continue;
      list.push({ y: cu.y, f: () => {
        shadow(c, cu.x, cu.y);
        c.drawImage(MK.person(cu.look, cu.dir, personFrame(cu, true)), Math.round(cu.x - 11), Math.round(cu.y - 32));
      } });
    }
    const w = G.worker;
    list.push({ y: w.y, f: () => {
      const moving = !!(w.path || w.moving), spr = MK.person(MK.workerLook, w.dir, personFrame(w, moving));
      const tray = () => {
        if (!w.hand) return;
        const off = { down: [0, -12], up: [0, -16], right: [9, -13], left: [-9, -13] }[w.dir];
        const ic = MK.icon(w.hand.kind, w.hand.variant), x = Math.round(w.x + off[0]), y = Math.round(w.y + off[1]);
        R(c, x - 12, y - 1, 24, 4, "#2a1a12"); R(c, x - 11, y, 22, 2, "#b9c2c6"); R(c, x - 11, y, 22, 1, "#e6eef0");
        c.drawImage(ic, x - Math.floor(ic.width / 2), y - ic.height + 2);
      };
      shadow(c, w.x, w.y);
      if (w.dir === "up") tray();
      c.drawImage(spr, Math.round(w.x - 11), Math.round(w.y - 32));
      if (w.dir !== "up") tray();
    } });
    list.sort((a, b) => a.y - b.y).forEach(e => e.f());
    c.drawImage(fg, 0, 0);
    for (const cu of G.customers) {
      if (cu.state !== "wait") continue;
      const [sc, sr] = seatTile(cu), top = { r: -7, l: -7, d: -9, u: -11 }[G.save.chairs[cu.seat].dir];
      const hot = w.hand && matches(cu, w.hand);
      MK.drawBubble(c, FX + sc * T + 16, FY + sr * T + top, cu.order.kind, cu.order.variant, cu.patience, hot);
    }
    if (overlay) overlay(c);
  };
})();
