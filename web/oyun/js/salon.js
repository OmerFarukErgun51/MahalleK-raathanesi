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
    // Çay ocağı (yeni çay mantığı). cayV2: false yapılırsa eski tek dokunuşlu çay döner.
    // kapasite: demlikteki dem (bardak başına ~0.3 → ~12 bardak), demleme: sn, taze/bayat: demlendikten sonra geçen sn eşikleri,
    // seker: sipariş olasılıkları [şekersiz, 1, 2], bayatKoyu: bayat demin rengi koyulaştırması
    cayV2: true,
    // demlik: ocaktaki açık demlik sayısı (ocakta 4 yuva var, kalanlar ileride açılır). kapasite: demlik başına dem (~0.3/bardak).
    // Kazan: su (0..1), suBardak: bardaktaki suyun kazandan eksilttiği pay; eklenen su soguk derecesindedir (karışınca kazan soğur), isinma derece/sn ile kaynar.
    // ilik: bu derecenin altında akan su "ılık" sayılır.
    cay: { demlik: 2, yuva: 4, kapasite: 2.4, demleme: 8, taze: 45, bayat: 80, seker: [0.4, 0.35, 0.25], dinlenmisKoyu: 0.02, bayatKoyu: 0.06, bos: 0.12,
      suBardak: 0.1, soguk: 20, isinma: 6, ilik: 90, suBos: 0.04 },
    parcelCost: [20, 1], // parsel (1x1 kare) fiyatı: 20 + başlangıçtaki 144 parselden sonraki her parsel için +1
    tableCost: 220, startMoney: 120,
    // Kir: saniyede artış (oturan sandalyesi, masası, yürüyen), yemekte dökülme [olasılık, miktar], görünme eşiği, sabır cezası
    // İtibar: ünvan eşikleri; kızan müşteri, 3 yıldızlı gün, gün sonu kirli parsel; ünvan başına müşteri sıklığı ve bahşiş artışı
    itibar: { levels: [[0, "Köşe kahvesi"], [50, "Mahalle kahvesi"], [150, "Semt kıraathanesi"], [350, "Meşhur kıraathane"], [700, "Efsane kıraathane"]],
      angry: -4, day3: 5, dirty: -1, spawn: 0.08, tip: 0.1 },
    // Keyif (dekorun müşteriye etkisi): halı masanın altında, saksı masaya en çok 2 parsel uzakta, duvar süsleri bütün salona.
    // Puan 0..1: sabır daha yavaş biter, bahşiş artar, yüksekse serviste +1 itibar.
    keyif: { duvar: { hat: 0.6, pencere: 0.8, manzara: 0.7, saat: 0.4, tabak: 0.6, ayna: 0.5, nazar: 0.3, cinipano: 1, oyma: 0.9, fotograf: 0.8 },
      saksiMesafe: 2, saksiTavan: 2, duvarBolen: 2.5, duvarTavan: 2, tam: 4.5, sabir: 0.35, bahsis: 0.5, itibarEsik: 0.6 },
    // Giriş: salonun genel keyfi müşteri sıklığını ve grup büyüklüğünü artırır; kasvetli ya da kirli salondan kapıda dönen olur
    giris: { sik: 0.25, kalabalik: 0.35, esik: 0.15, iyi: 0.55, kirliSayi: 5, donus: 0.25 },
    dirt: { sit: 0.012, table: 0.005, walk: 0.003, spill: [0.35, 0.4], show: 0.15, patience: 0.8 },
    freeMode: true, // DENEME: tüm dekor, masa ve genişletme bedava. Ekonomiyi açmak için false yap.
  };
  const TEA = MK.TEA_TYPES = [{ name: "Açık", r: 0.22 }, { name: "Tavşan kanı", r: 0.35 }, { name: "Demli", r: 0.5 }];
  const TOST = MK.TOST_TYPES = {
    "Kaşarlı": ["ekmek", "kasar", "ekmek"],
    "Karışık": ["ekmek", "kasar", "sucuk", "kasar", "ekmek"],
    "Domatesli": ["ekmek", "kasar", "domates", "ekmek"],
  };
  // Tezgâhlar 2x1 parsel; önlerindeki sıra (row+1) servis yeri, boş kalmalı. Yerleri kayıtta (dekorda taşınabilir).
  const DEFAULT_STATIONS = [
    { kind: "cay", name: "Çay ocağı", col: 1, row: 0 },
    { kind: "tost", name: "Tost tezgâhı", col: 5, row: 0 },
  ];
  MK.STATIONS = DEFAULT_STATIONS.map(o => ({ ...o }));
  function bindStations(s) { if (!s.stations) s.stations = DEFAULT_STATIONS.map(o => ({ ...o })); MK.STATIONS = s.stations; }
  MK.itemName = it => it.kind === "cay" ? it.variant + " çay" : it.variant + " tost";

  // --- Kalıcı durum (v3: masa, sandalye, halı ayrı ayrı) ---
  function defaultDeco() { const a = new Array(COLS / 2).fill(null); a[0] = "hat"; a[2] = "pencere"; a[4] = "hat"; a[5] = "pencere"; return a; }
  // Hazır takım: halı 4x3, ortada yatay masa, dört yanda sandalye
  function addSet(s, x, y, k = {}) {
    if (k.carpet !== "yok") s.carpets.push({ x, y, rot: 0, kind: k.carpet || "kirmizi" });
    s.tables.push({ x: x + 1, y: y + 1, rot: 0, kind: k.table || "ahsap" });
    for (const [dx, dy, dir] of [[0, 1, "r"], [3, 1, "l"], [1, 0, "d"], [2, 2, "u"]]) s.chairs.push({ x: x + dx, y: y + dy, dir, kind: k.chair || "ahsap" });
  }
  MK.addSet = (x, y, k) => { addSet(G.save, x, y, k); rebuildGrid(); };

  // --- Parseller: 1 parsel = 1 kare. Dükkân sahip olunan parsellerdir; her parselin kendi zemini var ---
  const pkey = MK.pkey = (c, r) => c + "," + r;
  MK.owns = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS && !!G.save.parcels[pkey(c, r)];
  MK.floorAt = (c, r) => G.save.parcels[pkey(c, r)] || G.save.floor;
  MK.parcelList = () => Object.keys(G.save.parcels).map(k => k.split(",").map(Number));
  // Sahip olunan alanın kapsayan dikdörtgeni (duvarlar, duvar süsü yuvaları buna göre)
  function syncRoom(s) {
    const ps = Object.keys(s.parcels).map(k => k.split(",").map(Number));
    s.roomW = Math.max(...ps.map(p => p[0])) + 1; s.roomH = Math.max(...ps.map(p => p[1])) + 1;
  }
  MK.buyable = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS && !MK.owns(c, r) &&
    [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => MK.owns(c + dc, r + dr));
  MK.buyableList = () => { const out = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (MK.buyable(c, r)) out.push([c, r]); return out; };
  MK.parcelCost = () => CFG.freeMode ? 0 : CFG.parcelCost[0] + CFG.parcelCost[1] * Math.max(0, MK.parcelList().length - 144);
  MK.buyParcel = function (c, r, quiet) {
    const s = G.save, cost = MK.parcelCost();
    if (!MK.buyable(c, r)) { if (!quiet) MK.toast("Sadece dükkâna bitişik parsel alınır"); return false; }
    if (s.money < cost) { if (!quiet) MK.toast("Paran yetmiyor"); return false; }
    s.money -= cost; s.parcels[pkey(c, r)] = s.floor; syncRoom(s); rebuildGrid(); MK.store(); return true;
  };
  // Sağdaki ilk eksik sütunu tamamla
  MK.buyColumn = function () {
    let c = 0; while (c < COLS && [...Array(ROWS).keys()].every(r => MK.owns(c, r))) c++;
    if (c >= COLS) return 0;
    let n = 0, prog = true;
    while (prog) { prog = false; for (let r = 0; r < ROWS; r++) if (MK.buyable(c, r) && MK.buyParcel(c, r, true)) { n++; prog = true; } }
    return n;
  };
  MK.ownAll = () => { const s = G.save; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!s.parcels[pkey(c, r)]) s.parcels[pkey(c, r)] = s.floor; syncRoom(s); rebuildGrid(); };
  MK.paintParcel = function (c, r) {
    const s = G.save, k = pkey(c, r);
    if (!MK.owns(c, r) || s.parcels[k] === s.floor) return false;
    s.parcels[k] = s.floor; G.version++; return true;
  };

  function freshSave() {
    const s = {
      v: 4, money: CFG.startMoney, day: 1, lastStars: 0, itibar: 0, floor: "parke", wall: "siva", parcels: {}, dirt: {},
      owned: { parke: 1, cini: 1, kirmizi: 1, yok: 1, ahsap: 1, "c-ahsap": 1, "w-hat": 1 },
      wallDeco: defaultDeco(), tables: [], chairs: [], carpets: [], plants: [],
    };
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < 12; c++) s.parcels[pkey(c, r)] = "parke"; // başlangıç: 12x12 parsel
    syncRoom(s);
    addSet(s, 1, 4); addSet(s, 6, 4); addSet(s, 1, 8);
    return s;
  }
  const G = MK.G = { save: null, version: 0 };
  MK.load = function () {
    let s = null;
    try { s = JSON.parse(localStorage.getItem("mk_save")); } catch (e) { }
    if (s && s.v === 2) { // eski takım kaydını tek tek eşyalara çevir
      const old = s.tables || []; Object.assign(s, { v: 3, tables: [], chairs: [], carpets: [], wallDeco: defaultDeco() });
      old.forEach(t => addSet(s, t.x, t.y, { carpet: t.carpet, table: t.table, chair: t.chair }));
    }
    if (s && s.v === 3) { // tek parça salon -> parseller (aynı zemin); tezgâhlar 2x1 oldu, varsayılan yerlerine
      s.v = 4; s.parcels = {}; s.dirt = {}; s.stations = null;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < Math.min(s.roomW || 12, COLS); c++) s.parcels[pkey(c, r)] = s.floor || "parke";
    }
    if (!s || s.v !== 4 || !Object.keys(s.parcels || {}).length) s = freshSave();
    if (!s.wallDeco) s.wallDeco = defaultDeco();
    if (!s.dirt) s.dirt = {};
    if (!s.plants) s.plants = [];
    if (typeof s.itibar !== "number") s.itibar = 0;
    syncRoom(s); G.save = s;
    // Sahip olunmayan alana taşan eşyaları at
    const inside = (type, o) => MK.footprint(type, o).every(([c, r]) => MK.owns(c, r) && r <= ROWS - 2);
    s.tables = s.tables.filter(o => inside("table", o)); s.chairs = s.chairs.filter(o => inside("chair", o)); s.carpets = s.carpets.filter(o => inside("carpet", o));
    s.plants = s.plants.filter(o => inside("plant", o));
    bindStations(s);
    if (!s.stations.every(st => [...stationTiles(st), ...serviceTiles(st)].every(([c, r]) => MK.owns(c, r)))) s.stations = null;
    bindStations(s); resetDay(); G.version++;
  };
  MK.store = function () { try { localStorage.setItem("mk_save", JSON.stringify(G.save)); } catch (e) { } };
  MK.resetSave = function () { G.save = freshSave(); bindStations(G.save); MK.store(); resetDay(); G.version++; };

  function resetDay() {
    Object.assign(G, { phase: "prep", time: 0, nextSpawn: 2, customers: [], served: 0, angry: 0, earned: 0, tips: 0, nextId: 1, drops: {}, cay: null, wasted: 0, cleaned: 0, itibarDay: 0, turned: 0 });
    G.worker = { x: FX + 5 * T + 16, y: FY + 3 * T + 22, dir: "down", walk: 0, hand: null, path: null, then: null };
    rebuildGrid();
  }
  MK.resetDay = resetDay;

  // --- Izgara: 0 boş, 1 kilitli, 2 tezgâh, 3 masa, 4 sandalye ---
  G.grid = [];
  const FACE = { r: [1, 0], l: [-1, 0], d: [0, 1], u: [0, -1] };
  const DIRNAME = MK.DIRNAME = { r: "right", l: "left", d: "down", u: "up" };
  const SITTING = ["sit", "wait", "eat"];
  const tableTiles = MK.tableTiles = t => t.rot ? [[t.x, t.y], [t.x, t.y + 1]] : [[t.x, t.y], [t.x + 1, t.y]];
  const carpetSize = k => k.rot ? [3, 4] : [4, 3];
  MK.carpetSize = carpetSize;
  MK.chairFacing = ch => [ch.x + FACE[ch.dir][0], ch.y + FACE[ch.dir][1]];
  const stationTiles = MK.stationTiles = st => [[st.col, st.row], [st.col + 1, st.row]];
  const serviceTiles = st => [[st.col, st.row + 1], [st.col + 1, st.row + 1]];
  MK.footprint = function (type, o) {
    if (type === "table") return tableTiles(o);
    if (type === "station") return stationTiles({ col: o.x, row: o.y });
    if (type === "chair" || type === "plant") return [[o.x, o.y]];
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
    for (const st of MK.STATIONS) for (const [c, r] of stationTiles(st)) g[r][c] = 2;
    for (const t of s.tables) for (const [c, r] of tableTiles(t)) if (g[r]) g[r][c] = 3;
    for (const ch of s.chairs) if (g[ch.y]) g[ch.y][ch.x] = 4;
    for (const p of s.plants) if (g[p.y]) g[p.y][p.x] = 5;
    G.grid = g; G.version++;
  }
  MK.rebuildGrid = rebuildGrid;
  // Kapı: en alt sıradaki en sağ parselin bir solu
  G.door = () => { let c = COLS - 1; while (c > 0 && !MK.owns(c, ROWS - 1)) c--; return { col: Math.max(0, c - 1), row: ROWS - 1 }; };

  // Yerleştirilebilir mi? Salonun içinde, son sıra (kapı yolu) boş; tezgâhların üstü ve önündeki servis sırası boş kalır.
  // Tezgâh için o = { x: col, y: row } (eşya gibi), ignore = taşınan tezgâhın kendisi.
  MK.canPlace = function (type, o, ignore) {
    const s = G.save, tiles = MK.footprint(type, o);
    const extra = type === "station" ? serviceTiles({ col: o.x, row: o.y }) : [];
    for (const [c, r] of [...tiles, ...extra]) if (!MK.owns(c, r) || r > ROWS - 2) return false;
    const hit = (list, mine = tiles) => mine.some(([c, r]) => list.some(([x, y]) => x === c && y === r));
    if (type === "carpet") return !s.carpets.some(k => k !== ignore && hit(MK.footprint("carpet", k)));
    const furn = [...s.tables.filter(t => t !== ignore).flatMap(tableTiles), ...s.chairs.filter(ch => ch !== ignore).map(ch => [ch.x, ch.y]),
      ...s.plants.filter(p => p !== ignore).map(p => [p.x, p.y])];
    const sts = MK.STATIONS.filter(st => st !== ignore);
    if (type === "station") return !hit(furn, [...tiles, ...extra]) && !hit(sts.flatMap(stationTiles)) && !hit(sts.flatMap(serviceTiles));
    return !hit(furn) && !hit(sts.flatMap(st => [...stationTiles(st), ...serviceTiles(st)]));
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
    if (Math.random() < CFG.teaChance) return { kind: "cay", variant: TEA[Math.floor(Math.random() * 3)].name, seker: MK.randomSeker() };
    const v = Object.keys(TOST); return { kind: "tost", variant: v[Math.floor(Math.random() * v.length)] };
  }
  function spawnGroup() {
    const s = G.save, busy = new Set(G.customers.map(c => c.table));
    const free = s.tables.map((t, i) => i).filter(i => !busy.has(i) && seatsOf(i).length);
    if (!free.length) return;
    const ti = free[Math.floor(Math.random() * free.length)];
    let size = Math.random() < 0.45 ? 1 : Math.random() < 0.7 ? 2 : 3;
    if (Math.random() < CFG.giris.kalabalik * MK.salonKeyif()) size++; // güzel mekâna kalabalık gelinir
    const seats = seatsOf(ti).sort(() => Math.random() - 0.5).slice(0, size);
    const d = G.door();
    seats.forEach((seat, k) => {
      const id = G.nextId++, [x, y] = center(d.col, ROWS);
      G.customers.push({ id, look: MK.customerLook(id * 7 + G.save.day * 131), table: ti, seat, x, y: y + 12 + k * 24,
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

  // --- İtibar ---
  MK.itibar = function (p = G.save.itibar) {
    const L = CFG.itibar.levels; let i = 0;
    while (i + 1 < L.length && p >= L[i + 1][0]) i++;
    const min = L[i][0], next = L[i + 1] ? L[i + 1][0] : null;
    return { puan: p, i, name: L[i][1], min, next, frac: next ? (p - min) / (next - min) : 1 };
  };
  function addItibar(n) {
    if (!n) return;
    const before = MK.itibar().i;
    G.save.itibar = Math.max(0, G.save.itibar + n); G.itibarDay += n;
    const now = MK.itibar();
    if (now.i > before) MK.toast("Yeni ünvan: " + now.name);
  }
  MK.addItibar = addItibar;

  // --- Keyif: dekorun masaya etkisi ---
  MK.tableKeyif = function (ti) {
    const s = G.save, t = s.tables[ti], K = CFG.keyif;
    if (!t) return { puan: 0, hali: 0, saksi: 0, duvar: 0 };
    const tt = tableTiles(t), b = MK.tableBox(ti);
    let hali = 0;
    for (const k of s.carpets) { const f = MK.footprint("carpet", k); if (tt.some(([x, y]) => f.some(([a, c]) => a === x && c === y))) hali = Math.max(hali, (MK.CARPETS[k.kind] || {}).keyif || 0); }
    let saksi = 0;
    for (const p of s.plants) {
      const dx = Math.max(b.x0 - p.x, 0, p.x - b.x1), dy = Math.max(b.y0 - p.y, 0, p.y - b.y1);
      if (Math.max(dx, dy) <= K.saksiMesafe) saksi += (MK.PLANTS[p.kind] || {}).keyif || 0;
    }
    saksi = Math.min(K.saksiTavan, saksi);
    let d = 0; (s.wallDeco || []).forEach((id, i) => { if (id && i < s.roomW / 2) d += K.duvar[id] || 0; });
    const duvar = Math.min(K.duvarTavan, d / K.duvarBolen);
    const puan = Math.max(0, Math.min(1, (hali + saksi + duvar) / K.tam - tableDirt(ti)));
    return { puan, hali, saksi, duvar };
  };

  // Salonun genel keyfi: masaların ortalaması (masa yoksa 0)
  MK.salonKeyif = function () {
    const n = G.save.tables.length; if (!n) return 0;
    let t = 0; for (let i = 0; i < n; i++) t += MK.tableKeyif(i).puan; return t / n;
  };
  // Müşteri kapıdan girerken mekâna bakar: iyi / normal / kasvetli / kirli; kötüyse dönüp gidebilir
  function girisTepki(c) {
    const Gc = CFG.giris, k = MK.salonKeyif(), kirli = MK.dirtyCount() >= Gc.kirliSayi;
    c.mood = kirli ? "kirli" : k >= Gc.iyi ? "iyi" : k < Gc.esik ? "kotu" : "normal";
    if ((c.mood === "kotu" || c.mood === "kirli") && Math.random() < Gc.donus) {
      c.mood = "don"; c.state = "out"; c.leaving = true; c.path = [[G.door().col, ROWS]]; G.turned++;
    }
  }
  MK.girisTepki = girisTepki;

  // --- Kir ---
  MK.dirtAt = (c, r) => G.save.dirt[pkey(c, r)] || 0;
  function soil(c, r, a) { if (!MK.owns(c, r)) return; const k = pkey(c, r); G.save.dirt[k] = Math.min(1, (G.save.dirt[k] || 0) + a); }
  MK.soil = soil;
  MK.clean = function (c, r) {
    const k = pkey(c, r); if (!G.save.dirt[k]) return false;
    delete G.save.dirt[k]; G.cleaned = (G.cleaned || 0) + 1;
    MK.float(FX + c * T + 16, FY + r * T, "✨", "#fff6c8"); return true;
  };
  MK.dirtyCount = () => Object.values(G.save.dirt).filter(v => v >= CFG.dirt.show).length;
  // Masa çevresinin ortalama kiri (sabrı etkiler)
  function tableDirt(ti) {
    const b = MK.tableBox(ti); let sum = 0, n = 0;
    for (let c = b.x0 - 1; c <= b.x1 + 1; c++) for (let r = b.y0 - 1; r <= b.y1 + 1; r++) { sum += MK.dirtAt(c, r); n++; }
    return n ? sum / n : 0;
  }
  function dirtTick(c, dt) {
    const D = CFG.dirt;
    if (SITTING.includes(c.state)) {
      const ch = G.save.chairs[c.seat]; if (ch) soil(ch.x, ch.y, D.sit * dt);
      const t = G.save.tables[c.table]; if (t) for (const [x, y] of tableTiles(t)) soil(x, y, D.table * dt);
    } else if (c.state === "in" || c.state === "out") { const [x, y] = tileOf(c.x, c.y); soil(x, y, D.walk * dt); }
  }
  function spill(c) {
    const t = G.save.tables[c.table]; if (!t || Math.random() >= CFG.dirt.spill[0]) return;
    const b = MK.tableBox(c.table), opts = [];
    for (let x = b.x0 - 1; x <= b.x1 + 1; x++) for (let y = b.y0 - 1; y <= b.y1 + 1; y++) if (MK.owns(x, y)) opts.push([x, y]);
    const [x, y] = opts[Math.floor(Math.random() * opts.length)]; soil(x, y, CFG.dirt.spill[1]);
  }

  function updateCustomers(dt) {
    for (const c of G.customers) {
      if (c.delay > 0) { c.delay -= dt; continue; }
      dirtTick(c, dt);
      if (c.state === "in" && !c.mood) girisTepki(c);
      if (c.state === "in") {
        if (!c.path) { const d = G.door(), [sc, sr] = seatTile(c); c.path = [[d.col, ROWS - 1], ...(MK.path(d.col, ROWS - 1, sc, sr, true) || [])]; }
        if (moveAlong(c, CFG.walkSpeed, dt)) { c.state = "sit"; c.t = 1.2; c.dir = DIRNAME[G.save.chairs[c.seat].dir]; }
      } else if (c.state === "sit") {
        c.t -= dt; if (c.t <= 0) { c.state = "wait"; c.patience = 1; }
      } else if (c.state === "wait") {
        c.patience -= dt / CFG.patience * (1 + CFG.dirt.patience * tableDirt(c.table)) * (1 - CFG.keyif.sabir * MK.tableKeyif(c.table).puan);
        if (c.patience <= 0) { c.state = "out"; c.angry = true; G.angry++; addItibar(CFG.itibar.angry); MK.float(c.x, c.y - 40, "😠", "#ffb3a6"); }
      } else if (c.state === "eat") {
        c.t -= dt;
        if (c.t <= 0) {
          const k = c.order.kind, tip = Math.round(c.stars * CFG.tipPerStar[k] * (1 + CFG.itibar.tip * MK.itibar().i) * (1 + CFG.keyif.bahsis * MK.tableKeyif(c.table).puan)), pay = CFG.price[k] + tip;
          G.save.money += pay; G.earned += pay; G.tips += tip;
          MK.float(c.x, c.y - 40, "+₺" + pay, "#ffe08a");
          spill(c); c.state = "out";
        }
      } else if (c.state === "out") {
        if (!c.leaving) {
          const [sc, sr] = seatTile(c), d = G.door();
          c.path = MK.path(sc, sr, d.col, ROWS - 1, true) || []; c.path.push([d.col, ROWS]); c.leaving = true;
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
    MK.STATIONS.forEach(st => out.push({ type: "station", st, key: "s" + st.kind, cx: FX + (st.col + 1) * T, cy: FY + (st.row + 1) * T + 12,
      tiles: serviceTiles(st).filter(([c, r]) => walkable(c, r)) }));
    G.save.tables.forEach((t, i) => {
      const b = MK.tableBox(i), tiles = [], tt = tableTiles(t);
      for (let c = b.x0 - 1; c <= b.x1 + 1; c++) for (let r = b.y0 - 1; r <= b.y1 + 1; r++) tiles.push([c, r]);
      const cx = FX + (tt.reduce((a, p) => a + p[0], 0) / tt.length + 0.5) * T, cy = FY + (tt.reduce((a, p) => a + p[1], 0) / tt.length + 0.5) * T;
      out.push({ type: "table", index: i, t, key: "t" + i, box: b, cx, cy, tiles: tiles.filter(([c, r]) => walkable(c, r)) });
    });
    // Kirli parseller: üstünde ya da yanında durup temizlenir
    for (const k in G.save.dirt) {
      if (G.save.dirt[k] < CFG.dirt.show) continue;
      const [c, r] = k.split(",").map(Number); if (!MK.owns(c, r)) continue;
      const tiles = walkable(c, r) ? [[c, r]] : [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]].filter(([a, b]) => walkable(a, b));
      out.push({ type: "kir", c, r, key: "k" + k, cx: FX + c * T + 16, cy: FY + r * T + 16, tiles });
    }
    return out;
  };
  MK.nearestTarget = function () {
    const w = G.worker, [wc, wr] = tileOf(w.x, w.y);
    let best = null, bd = 1e9, dirt = null, dd = 1e9;
    for (const tg of MK.targets()) {
      if (!tg.tiles.some(([c, r]) => c === wc && r === wr)) continue;
      const d = Math.hypot(tg.cx - w.x, tg.cy - w.y);
      if (tg.type === "kir") { if (d < dd) { dd = d; dirt = tg; } }
      else if (d < bd) { bd = d; best = tg; }
    }
    // Eli boşken ve alınacak bir şey yokken kir önce gelir
    if (dirt && !w.hand && !(best && G.drops[best.key] && G.drops[best.key].length)) return dirt;
    return best || dirt;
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
    if (tg.type === "kir") return w.hand ? "Elin dolu" : "Temizle";
    if (!w.hand && dl.length) return "Al: " + MK.itemName(dl[dl.length - 1]);
    if (tg.type === "station" && G.phase === "prep") return tg.st.kind === "cay" ? "Çay dene" : "Tost dene";
    if (tg.type === "station" && tg.st.kind === "cay" && CFG.cayV2 && !w.hand && G.phase !== "prep") { const d = MK.cayDurum(); if (d.bos) return d.brewing ? "Demleniyor " + Math.ceil(d.brewLeft) : "Çay demle"; }
    if (tg.type === "station") return w.hand ? "Elin dolu" : tg.st.kind === "cay" ? "Çay doldur" : "Tost yap";
    const waiting = G.customers.filter(c => c.table === tg.index && c.state === "wait");
    if (w.hand && waiting.some(c => matches(c, w.hand))) return "Servis et";
    return "Masa " + (tg.index + 1);
  };

  MK.use = function (tg) {
    const w = G.worker;
    if (tg.type === "kir") {
      if (w.hand) { MK.toast("Temizlemek için elin boş olmalı"); return; }
      MK.clean(tg.c, tg.r); return;
    }
    if (G.phase === "prep" && tg.type === "station") { // dükkân kapalıyken: deneme siparişi, sonuç sayılmaz
      const v = tg.st.kind === "cay" ? TEA[Math.floor(Math.random() * 3)].name : Object.keys(TOST)[Math.floor(Math.random() * 3)];
      (tg.st.kind === "cay" ? MK.Cay : MK.Tost).open({ table: "deneme", variant: v, practice: true, seker: MK.randomSeker() }, stars => {
        if (stars != null) MK.toast(`Deneme: ${v} ${tg.st.kind === "cay" ? "çay" : "tost"} · ${"★".repeat(stars) || "yıldız yok"}`);
      });
      return;
    }
    if (G.phase !== "open" && G.phase !== "closing") { MK.toast("Dükkân henüz açık değil"); return; }
    const dl = drops(tg.key);
    if (!w.hand && dl.length) { w.hand = dl.pop(); MK.toast(MK.itemName(w.hand) + " alındı"); return; }
    if (tg.type === "station") {
      if (w.hand) { MK.toast("Elin dolu · Q bırak, X çöpe at"); return; }
      if (tg.st.kind === "cay" && CFG.cayV2) {
        const d = MK.cayDurum();
        if (d.bos) { if (!MK.cayDemle()) MK.toast(`Çay demleniyor · ${Math.ceil(d.brewLeft)} sn kaldı`); return; }
      }
      const c = MK.waitingOrders().find(c => c.order.kind === tg.st.kind && !c.claimed);
      if (!c) { MK.toast(tg.st.kind === "cay" ? "Bekleyen çay siparişi yok" : "Bekleyen tost siparişi yok"); return; }
      c.claimed = true;
      const done = stars => { if (stars == null) { c.claimed = false; return; } w.hand = { kind: c.order.kind, variant: c.order.variant, seker: c.order.seker, stars, cid: c.id }; };
      (tg.st.kind === "cay" ? MK.Cay : MK.Tost).open({ table: c.table + 1, variant: c.order.variant, seker: c.order.seker }, done);
      return;
    }
    if (!w.hand) { MK.toast("Masa " + (tg.index + 1)); return; }
    const waiting = G.customers.filter(c => c.table === tg.index && c.state === "wait");
    const match = waiting.find(c => c.id === w.hand.cid && matches(c, w.hand)) || waiting.find(c => matches(c, w.hand));
    if (!match) { MK.toast("Bu masada " + MK.itemName(w.hand) + " bekleyen yok · Q ile bırakabilirsin"); return; }
    if (match.id !== w.hand.cid) release(w.hand);
    match.state = "eat"; match.t = CFG.eatTime; match.stars = w.hand.stars; match.item = w.hand; match.claimed = true;
    G.served++; w.hand = null; addItibar(match.stars + (MK.tableKeyif(match.table).puan >= CFG.keyif.itibarEsik ? 1 : 0));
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
  // --- Çay ocağı: kazan (su + ısı) ve üstünde demlikler (her birinin stoğu ve tazeliği ayrı) ---
  MK.randomSeker = () => { if (!CFG.cayV2) return 0; const p = CFG.cay.seker, r = Math.random(); return r < p[0] ? 0 : r < p[0] + p[1] ? 1 : 2; };
  const freshDemlik = () => ({ level: CFG.cay.kapasite, age: 0, brew: 0 });
  MK.freshCay = () => ({ d: Array.from({ length: CFG.cay.demlik }, freshDemlik), su: 1, isi: 100 });
  const ocak = () => G.cay || (G.cay = MK.freshCay());
  MK.demlikDurum = function (k, i) {
    const o = k.d[i], C = CFG.cay, stage = o.age < C.taze ? "taze" : o.age < C.bayat ? "dinlenmis" : "bayat";
    return { i, level: o.level, bardak: Math.floor(o.level / 0.3 + 0.01), brewing: o.brew > 0, brewLeft: o.brew, age: o.age, stage,
      bos: o.brew <= 0 && o.level < C.bos, hazir: o.brew <= 0 && o.level >= C.bos,
      koyu: stage === "bayat" ? C.bayatKoyu : stage === "dinlenmis" ? C.dinlenmisKoyu : 0, ad: { taze: "Taze", dinlenmis: "Dinlenmiş", bayat: "Bayat" }[stage] };
  };
  // Genel durum: hazır demlik var mı, demlenen var mı, kazan
  MK.cayDurum = function () {
    const k = ocak(), d = k.d.map((_, i) => MK.demlikDurum(k, i));
    const best = d.filter(x => x.hazir).sort((a, b) => (a.stage === "bayat") - (b.stage === "bayat") || a.age - b.age)[0] || null;
    return { demlik: d, best, hazir: d.filter(x => x.hazir).length, brewing: d.some(x => x.brewing), bos: !d.some(x => x.hazir),
      brewLeft: Math.min(...d.filter(x => x.brewing).map(x => x.brewLeft), 99), su: k.su, isi: k.isi, kaynar: k.isi >= CFG.cay.ilik };
  };
  // Demle: i verilirse o demlik (içindeki eski dem dökülür), verilmezse boş olan bütün demlikler
  MK.cayDemle = function (i, k = ocak(), quiet) {
    const list = i == null ? k.d.map((o, j) => j).filter(j => k.d[j].brew <= 0 && k.d[j].level < CFG.cay.bos) : [i];
    let n = 0;
    for (const j of list) { const o = k.d[j]; if (!o || o.brew > 0) continue; o.level = 0; o.age = 0; o.brew = CFG.cay.demleme; n++; }
    if (n && !quiet) MK.toast(n > 1 ? `${n} demlik demleniyor · ${CFG.cay.demleme} sn` : `Demlik ${list[0] + 1} demleniyor · ${CFG.cay.demleme} sn`);
    return n > 0;
  };
  MK.suEkle = function (k = ocak(), quiet) {
    if (k.su > 0.95) { if (!quiet) MK.toast("Kazan zaten dolu"); return false; }
    const add = 1 - k.su; k.isi = k.su * k.isi + add * CFG.cay.soguk; k.su = 1; // soğuk su karışınca kazan soğur
    if (!quiet) MK.toast("Kazana su eklendi · ısınıyor"); return true;
  };
  function updateCay(dt) {
    if (!CFG.cayV2) return;
    const k = ocak(), open = G.phase === "open" || G.phase === "closing";
    for (const o of k.d) {
      if (o.brew > 0) { o.brew -= dt; if (o.brew <= 0) { o.brew = 0; o.level = CFG.cay.kapasite; o.age = 0; MK.toast("Çay demlendi"); } }
      else if (open) o.age += dt;
    }
    if (k.isi < 100) k.isi = Math.min(100, k.isi + CFG.cay.isinma * dt);
  }
  // Ocak göstergesi (salonda, istasyonun üstünde): dem çubuğu, tazelik rengi, demlenirken buhar
  MK.drawCayDurum = function (c, X, Y, t) {
    if (!CFG.cayV2) return;
    const d = MK.cayDurum(), n = d.demlik.length, bw = 6, gap = 3, w = n * bw + (n - 1) * gap, x0 = Math.round(X - w / 2), y = Math.round(Y);
    d.demlik.forEach((o, i) => {
      const x = x0 + i * (bw + gap); R(c, x - 1, y - 11, bw + 2, 14, "#2a1a12"); R(c, x, y - 10, bw, 12, "#3a2a20");
      if (o.brewing) {
        const p = 1 - o.brewLeft / CFG.cay.demleme, h = Math.round(12 * p); R(c, x, y + 2 - h, bw, h, "#6fb6d8");
        const q = (t * 0.8 + i * 0.3) % 1; c.fillStyle = `rgba(255,255,255,${0.7 * (1 - q)})`; c.fillRect(x + 2, y - 14 - q * 12, 2, 3);
      } else {
        const h = Math.round(12 * o.level / CFG.cay.kapasite); R(c, x, y + 2 - h, bw, h, { taze: "#6fbf5a", dinlenmis: "#e0b040", bayat: "#9a5a2a" }[o.stage]);
      }
    });
    const warn = d.bos && !d.brewing || d.su < 0.2 || !d.kaynar;
    if (warn && Math.floor(t * 3) % 2) { const x = x0 + w + 4; R(c, x, y - 11, 5, 11, "#2a1a12"); R(c, x + 1, y - 10, 3, 6, d.bos ? "#e0503c" : "#6fb6d8"); R(c, x + 1, y - 3, 3, 2, d.bos ? "#e0503c" : "#6fb6d8"); }
  };
  MK.openShop = function () { if (G.phase !== "prep") return; G.phase = "open"; G.time = CFG.dayLength; G.nextSpawn = 1.5; };
  MK.update = function (dt) {
    if (G.phase === "open") {
      G.time -= dt; G.nextSpawn -= dt;
      if (G.nextSpawn <= 0) { spawnGroup(); G.nextSpawn = rand(...CFG.spawnEvery) * (3 / Math.max(3, G.save.tables.length)) ** 0.5 * (1 - CFG.itibar.spawn * MK.itibar().i) * (1 - CFG.giris.sik * MK.salonKeyif()); }
      if (G.time <= 0) { G.time = 0; G.phase = "closing"; }
    }
    if (G.phase === "closing" && !G.customers.length) endDay();
    updateCay(dt); updateCustomers(dt); updateWorker(dt);
  };
  function endDay() {
    const total = G.served + G.angry, ratio = total ? G.served / total : 0;
    const stars = !total ? 0 : ratio >= 0.95 ? 3 : ratio >= 0.8 ? 2 : ratio >= 0.6 ? 1 : 0;
    const lvl0 = MK.itibar(G.save.itibar - G.itibarDay).i;
    if (stars === 3) addItibar(CFG.itibar.day3);
    addItibar(CFG.itibar.dirty * MK.dirtyCount());
    const it = MK.itibar();
    G.summary = { day: G.save.day, served: G.served, angry: G.angry, earned: G.earned, tips: G.tips, stars, wasted: G.wasted, dirty: MK.dirtyCount(), cleaned: G.cleaned || 0,
      itibar: G.itibarDay, unvan: it.name, yeniUnvan: it.i > lvl0, turned: G.turned, keyif: Math.round(MK.salonKeyif() * 100) };
    G.save.lastStars = stars; G.save.day++; G.worker.hand = null; G.drops = {};
    MK.store(); G.phase = "summary"; MK.showSummary(G.summary);
  }
  MK.nextDay = () => resetDay();

  // --- Çizim ---
  let bg = null, bgVer = -1;
  // --- Duvarlar: perspektifli kutu görünümü ---
  // Arka duvar yukarı doğru genişleyen yamuk; yan duvarlar arka duvarın dokusuyla eğik yüzey; önde alçak kesik duvar.
  const WD = MK.WALL_DEPTH = 56, WH = MK.WALL_H, FRONT_H = 18;
  const CAPS = { siva: "#4a2c18", cini: "#e9dcc0", yesil: "#e4d8bc", tugla: "#d8c4a4" };
  const INK = "#2a1a12";
  function wallStrip(kind, L, wins) {
    const cv = MK.makeCanvas(L, WH), x = cv.getContext("2d");
    MK.drawWall(x, kind, 0, L, WH);
    wins.forEach(u => MK.drawWallItem(x, "pencere", u));
    return cv;
  }
  function sideWindows(L) { return [Math.round(L * 0.3), Math.round(L * 0.7)]; }
  function drawRoomWalls(c, s, roomPx) {
    const rx = FX + roomPx, by = FY + ROWS * T, L = by - FY, cap = CAPS[s.wall] || CAPS.cini;
    // Arka duvar (yamuk)
    c.save(); c.beginPath(); c.moveTo(FX - WD, 0); c.lineTo(rx + WD, 0); c.lineTo(rx, FY); c.lineTo(FX, FY); c.closePath(); c.clip();
    MK.drawWall(c, s.wall, FX - WD, roomPx + 2 * WD, WH); c.restore();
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
    const by = FY + ROWS * T, d = G.door(), dx = FX + d.col * T, rx = FX + roomPx;
    // Dışarısı: kaldırım taşları
    R(c, 0, by, MK.W, MK.H - by, "#4a423a");
    for (let y = by; y < MK.H; y += 10) for (let x = ((y - by) / 10 % 2) * 12; x < MK.W; x += 24) { R(c, x, y, 23, 9, "#5a5148"); R(c, x, y, 23, 1, "#6a6056"); }
    // Zeminde duvar dibi gölgesi
    c.fillStyle = "rgba(0,0,0,.2)"; c.fillRect(FX, FY, 8, ROWS * T); c.fillRect(rx - 8, FY, 8, ROWS * T); c.fillRect(FX, FY, roomPx, 6);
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
    const c = fg.getContext("2d"), by = FY + ROWS * T, rx = FX + roomPx, d = G.door(), dx = FX + d.col * T, cap = CAPS[s.wall] || CAPS.cini;
    c.clearRect(0, 0, MK.W, MK.H);
    const h = FRONT_H, ext = WD * h / WH, top = by - h;
    const tex = MK.makeCanvas(roomPx + 2 * WD, WH); MK.drawWall(tex.getContext("2d"), s.wall, 0, roomPx + 2 * WD, WH);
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
    MK.STATIONS.forEach(st => { if (st.row === 0) MK.drawSign(c, st.kind, FX + st.col * T + 8, FY - 36); });
    s.carpets.forEach(k => { const [w, h] = carpetSize(k); MK.drawCarpet(c, k.kind, FX + k.x * T, FY + k.y * T, w * T, h * T); });
    buildFront(s, roomPx);
    bgVer = G.version;
  }

  // Kirli parseller: zemin + halının üstüne lekeler (seviye 1-3)
  MK.drawDirt = function (c) {
    const d = G.save.dirt;
    for (const k in d) {
      const v = d[k]; if (v < CFG.dirt.show) continue;
      const [col, r] = k.split(",").map(Number); if (!MK.owns(col, r)) continue;
      c.drawImage(MK.dirtTile(v < 0.45 ? 1 : v < 0.75 ? 2 : 3, Math.floor(MK.hash(col, r, 5) * 4)), FX + col * T, FY + r * T);
    }
  };
  function personFrame(ent, moving) { return moving ? Math.floor(ent.walk * 8) % 4 : 0; }
  function shadow(c, x, y) { c.fillStyle = "rgba(20,10,5,.28)"; c.fillRect(Math.round(x - 14), Math.round(y - 2), 28, 4); c.fillRect(Math.round(x - 10), Math.round(y - 4), 20, 7); }
  function drawItem(c, it, x, y) { const ic = MK.icon(it.kind, it.variant); c.drawImage(ic, Math.round(x), Math.round(y)); }

  MK.drawSalon = function (c, now, overlay) {
    if (bgVer !== G.version) drawStatic();
    c.drawImage(bg, 0, 0);
    MK.drawDirt(c);
    const s = G.save, list = [];
    MK.STATIONS.forEach(st => list.push({ y: FY + (st.row + 1) * T, f: () => {
      const x = FX + st.col * T, y = FY + st.row * T;
      MK.drawStation(c, st.kind, x, y, now);
      if (st.kind === "cay") MK.drawCayDurum(c, x + 34, y - 30, now);
      drops("s" + st.kind).forEach((it, i) => drawItem(c, it, x + 2 + i * 30, y - 4));
    } }));
    const TOFF = [{ r: [1, -6], l: [11, -6], d: [4, -13], u: [4, 0] }, { r: [-2, 4], l: [12, 4], d: [5, -8], u: [5, 14] }];
    const SIT_POS = { r: [3, -7], l: [7, -7], d: [5, -9], u: [5, -11] };
    s.tables.forEach((t, i) => {
      const tx = FX + t.x * T, ty = FY + t.y * T, bottom = t.y + (t.rot ? 1 : 0);
      const seated = G.customers.filter(cu => cu.table === i && SITTING.includes(cu.state));
      list.push({ y: FY + bottom * T + 28, f: () => {
        if (t.rot) MK.drawTableV(c, t.kind, tx, ty); else MK.drawTable(c, t.kind, tx, ty);
        if (seated.length) { if (t.rot) MK.drawGame(c, tx + 4, ty + 16, 1); else MK.drawGame(c, tx + 20, ty + 4, i % 2); }
        for (const cu of seated) if (cu.state === "eat" && cu.item) {
          const ch = s.chairs[cu.seat], [fx, fy] = MK.chairFacing(ch), o = TOFF[t.rot ? 1 : 0][ch.dir];
          drawItem(c, cu.item, FX + fx * T + o[0], FY + fy * T + o[1]);
        }
        drops("t" + i).forEach((it, k) => t.rot ? drawItem(c, it, tx + 4, ty + k * 26) : drawItem(c, it, tx + 4 + k * 36, ty - 2));
      } });
    });
    s.chairs.forEach((ch, i) => {
      const x = FX + ch.x * T, y = FY + ch.y * T, cu = G.customers.find(cu => cu.seat === i && SITTING.includes(cu.state));
      const sit = () => { if (!cu) return; const p = SIT_POS[ch.dir]; MK.drawPerson(c, MK.person(cu.look, DIRNAME[ch.dir], 0, true), x + p[0], y + p[1], 9.5, 25); };
      list.push({ y: y + (ch.dir === "u" ? 30 : ch.dir === "d" ? 20 : 27), f: () => {
        if (ch.dir === "u") { MK.drawChair(c, ch.kind, x, y, "u", "seat"); sit(); MK.drawChair(c, ch.kind, x, y, "u", "front"); }
        else { MK.drawChair(c, ch.kind, x, y, ch.dir); sit(); }
      } });
    });
    for (const p of s.plants) list.push({ y: FY + p.y * T + 30, f: () => MK.drawPlant(c, p.kind, FX + p.x * T, FY + p.y * T) });
    for (const cu of G.customers) {
      if (cu.delay > 0 || ["sit", "wait", "eat"].includes(cu.state)) continue;
      list.push({ y: cu.y, f: () => {
        shadow(c, cu.x, cu.y);
        MK.drawPerson(c, MK.person(cu.look, cu.dir, personFrame(cu, true)), cu.x - 11, cu.y - 32, 9.5, 31);
      } });
    }
    const w = G.worker;
    list.push({ y: w.y, f: () => {
      const moving = !!(w.path || w.moving), spr = MK.person(MK.workerLook, w.dir, personFrame(w, moving));
      const tray = () => {
        if (!w.hand) return;
        const off = { down: [0, -12], up: [0, -16], right: [9, -13], left: [-9, -13] }[w.dir].map((v, i) => v * (i ? MK.PERSON_SCALE : MK.PERSON_SCALE_X));
        const ic = MK.icon(w.hand.kind, w.hand.variant), x = Math.round(w.x + off[0]), y = Math.round(w.y + off[1]);
        R(c, x - 12, y - 1, 24, 4, "#2a1a12"); R(c, x - 11, y, 22, 2, "#b9c2c6"); R(c, x - 11, y, 22, 1, "#e6eef0");
        c.drawImage(ic, x - Math.floor(ic.width / 2), y - ic.height + 2);
      };
      shadow(c, w.x, w.y);
      if (w.dir === "up") tray();
      MK.drawPerson(c, spr, w.x - 11, w.y - 32, 9.5, 31);
      if (w.dir !== "up") tray();
    } });
    list.sort((a, b) => a.y - b.y).forEach(e => e.f());
    c.drawImage(fg, 0, 0);
    for (const cu of G.customers) {
      if (cu.state !== "wait") continue;
      const [sc, sr] = seatTile(cu), top = { r: -7, l: -7, d: -9, u: -11 }[G.save.chairs[cu.seat].dir] - Math.round(26 * (MK.PERSON_SCALE - 1));
      const hot = w.hand && matches(cu, w.hand);
      MK.drawBubble(c, FX + sc * T + 16, FY + sr * T + top, cu.order.kind, cu.order.variant, cu.patience, hot, cu.order.seker);
    }
    if (overlay) overlay(c);
  };
})();
