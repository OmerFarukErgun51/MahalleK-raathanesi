// Ana döngü, girdi, arayüz (HUD), mini oyun yöneticisi, test/önizleme kancaları.
var MK = window.MK || (window.MK = {});
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const G = MK.G;
  const canvas = $("scr"), ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  let scale = 2;

  // --- Ölçek ---
  function fit() {
    const s = Math.min(innerWidth / MK.W, innerHeight / MK.H);
    scale = s >= 1 ? Math.floor(s * 4) / 4 : s;
    const wrap = $("game");
    wrap.style.width = MK.W * scale + "px"; wrap.style.height = MK.H * scale + "px";
    wrap.style.setProperty("--u", scale * 2 + "px");
  }
  addEventListener("resize", fit);

  // --- Mini oyun yöneticisi ---
  const mini = MK.mini = {
    small: (() => { const c = MK.makeCanvas(480, 270); c.getContext("2d").imageSmoothingEnabled = false; return c; })(), box: $("mini"), scene: null,
    open(scene) { this.scene = scene; this.box.classList.remove("hidden"); $("result").classList.add("hidden"); hud(); },
    close() { this.scene = null; this.box.classList.add("hidden"); this.box.innerHTML = ""; $("result").classList.add("hidden"); hud(); },
    result(title, stars, lines, swatches, btn, cb) {
      const r = $("result");
      r.innerHTML = `<div class="r-card"><div class="r-stars">${[0, 1, 2].map(i => `<i class="${i < stars ? "on" : ""}">★</i>`).join("")}</div>` +
        `<h2>${title}</h2>` + (swatches ? `<div class="r-sw">${swatches.map(([n, c]) => `<div><i style="background:${c}"></i>${n}</div>`).join("")}</div>` : "") +
        lines.map(l => `<p>${l}</p>`).join("") + `<button class="btn go">${btn}</button></div>`;
      r.classList.remove("hidden");
      r.querySelector("button").onclick = cb;
    },
  };

  // --- Bildirimler ---
  let toastT = 0;
  MK.toast = function (msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); toastT = 2.2; };
  MK.float = function (x, y, text, color) {
    const f = document.createElement("div"); f.className = "float"; f.textContent = text; f.style.color = color || "#fff";
    f.style.left = x * scale + "px"; f.style.top = y * scale + "px";
    $("floats").append(f); setTimeout(() => f.remove(), 1400);
  };
  MK.showSummary = function (s) {
    const el = $("summary");
    el.innerHTML = `<div class="r-card"><div class="r-head">GÜN ${s.day} BİTTİ</div>` +
      `<div class="r-stars">${[0, 1, 2].map(i => `<i class="${i < s.stars ? "on" : ""}">★</i>`).join("")}</div>` +
      `<p>Servis: <b>${s.served}</b> · Kızıp giden: <b>${s.angry}</b></p><p>Kazanç: <b>₺${s.earned}</b> (bahşiş ₺${s.tips})</p>` +
      `<p class="dim">Dekor ve genişletme için parayı harca, sonra yeni güne başla.</p>` +
      `<button class="btn go">Devam</button></div>`;
    el.classList.remove("hidden");
    el.querySelector("button").onclick = () => { el.classList.add("hidden"); MK.nextDay(); hud(); };
  };

  // --- HUD ---
  function hud() {
    const s = G.save;
    $("h-day").textContent = "GÜN " + s.day;
    $("h-money").textContent = "₺" + s.money;
    $("h-stars").innerHTML = [0, 1, 2].map(i => `<i class="${i < s.lastStars ? "on" : ""}">★</i>`).join("");
    const inMini = !!mini.scene, dek = MK.Dekor.active;
    $("b-open").classList.toggle("hidden", G.phase !== "prep" || dek || inMini);
    $("b-dekor").classList.toggle("hidden", G.phase !== "prep" || dek || inMini);
    $("b-act").classList.toggle("hidden", inMini || dek || G.phase === "summary" || (G.phase === "prep" && !(MK.nearestTarget() || {}).st));
    const hands = !inMini && !dek && !!G.worker.hand;
    $("b-drop").classList.toggle("hidden", !hands); $("b-trash").classList.toggle("hidden", !hands);
    $("hud").classList.toggle("dimmed", inMini); $("h-time").classList.toggle("dimmed", inMini);
    // Satılık parsel etiketi: dükkâna bitişik ilk parselin ortasında
    const lock = $("lock"), next = MK.buyableList().sort((a, b) => a[0] - b[0] || b[1] - a[1]).pop(), cost = MK.parcelCost();
    lock.classList.toggle("hidden", inMini || dek || !next);
    if (next) {
      const PS = MK.PARCEL, cx = next[0] * PS + PS / 2, cy = next[1] * PS + PS / 2;
      const [lx, ly] = MK.Iso.on ? MK.Iso.screen(cx, cy) : [MK.FX + cx * MK.TILE, MK.FY + cy * MK.TILE];
      lock.style.left = lx / MK.W * 100 + "%"; lock.style.top = ly / MK.H * 100 + "%";
      lock.innerHTML = `🔒 Satılık parsel<small>${cost ? "₺" + cost : "deneme: ücretsiz"}</small>`;
    }
  }
  MK.hud = hud;
  function hudTick() {
    const r = $("h-time");
    if (G.phase === "open") { const t = Math.ceil(G.time); r.textContent = "Kapanışa " + Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); }
    else if (G.phase === "closing") r.textContent = "Son müşteriler…";
    else if (G.phase === "prep") r.textContent = "Hazırlık";
    else r.textContent = "";
    const list = $("tickets"); list.innerHTML = "";
    MK.waitingOrders().slice(0, 6).forEach(c => {
      const d = document.createElement("div"); d.className = "tk" + (c.claimed ? " claimed" : "");
      const ic = MK.icon(c.order.kind, c.order.variant), cv = MK.makeCanvas(ic.width, ic.height);
      cv.getContext("2d").drawImage(ic, 0, 0); cv.className = "pix";
      d.append(cv);
      const tx = document.createElement("span"); tx.innerHTML = `M${c.table + 1} · ${c.order.variant}<em style="width:${Math.round(c.patience * 100)}%;background:${c.patience > 0.5 ? "#5fbf5a" : c.patience > 0.25 ? "#e8b33a" : "#d9452f"}"></em>`;
      d.append(tx); list.append(d);
    });
    $("h-money").textContent = "₺" + G.save.money;
    const tg = MK.nearestTarget();
    const lab = MK.actionLabel(tg);
    $("b-act").textContent = lab || "—";
    $("b-act").classList.toggle("ready", lab === "Servis et" || lab === "Çay doldur" || lab === "Tost yap" || lab.endsWith(" dene") || lab.startsWith("Al:"));
    $("b-act").classList.toggle("hidden", !!mini.scene || MK.Dekor.active || G.phase === "summary" || (G.phase === "prep" && !(tg && tg.st)));
    const hands = !mini.scene && !MK.Dekor.active && !!G.worker.hand;
    $("b-drop").classList.toggle("hidden", !hands); $("b-trash").classList.toggle("hidden", !hands);
  }

  // --- Girdi ---
  const keys = new Set();
  addEventListener("keydown", e => {
    if (mini.scene) { mini.scene.key(e.code, true); if (["Space", "Enter", "Backspace"].includes(e.code)) e.preventDefault(); return; }
    if (e.repeat) return;
    keys.add(e.code);
    if ((e.code === "KeyE" || e.code === "Space") && !MK.Dekor.active) { const tg = MK.nearestTarget(); if (tg) MK.use(tg); e.preventDefault(); }
    if (e.code === "KeyQ") MK.drop();
    if (e.code === "KeyX") MK.trash();
  });
  addEventListener("keyup", e => { keys.delete(e.code); if (mini.scene) mini.scene.key(e.code, false); });
  addEventListener("blur", () => keys.clear());
  function toPx(e) {
    const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * MK.W, y = (e.clientY - r.top) / r.height * MK.H;
    return MK.Iso.on && !mini.scene ? MK.Iso.toTop(x, y) : [x, y];
  }
  // İzometrik kamera: sağ/orta tuşla ya da boş yerde sol tuşla sürükle = kaydır, tekerlek = yakınlaştır, C = ortala
  let pan = null;
  const scr = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * MK.W, (e.clientY - r.top) / r.height * MK.H]; };
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  canvas.addEventListener("wheel", e => { if (!MK.Iso.on || mini.scene) return; e.preventDefault(); const [x, y] = scr(e); MK.Iso.zoomAt(x, y, e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  addEventListener("keydown", e => { if (e.code === "KeyC" && MK.Iso.on && !mini.scene) MK.Iso.resetCam(); });
  canvas.addEventListener("pointermove", e => {
    if (pan) { const [x, y] = scr(e); if (Math.hypot(x - pan.x0, y - pan.y0) > 4) pan.moved = true; if (pan.moved) MK.Iso.pan(x - pan.x, y - pan.y); pan.x = x; pan.y = y; return; }
    if (MK.Dekor.active) { const [x, y] = toPx(e); MK.Dekor.pointer(x, y, false); MK.Dekor.dragMove(); }
  });
  addEventListener("pointerup", () => { if (pan) { const p = pan; pan = null; if (!p.moved && p.click) p.click(); return; } if (MK.Dekor.active) MK.Dekor.release(); });
  canvas.addEventListener("pointerdown", e => {
    if (mini.scene) return;
    if (MK.Iso.on && e.button !== 0) { const [x, y] = scr(e); pan = { x, y, x0: x, y0: y, moved: false }; canvas.setPointerCapture(e.pointerId); return; }
    const [x, y] = toPx(e);
    if (MK.Dekor.active) { canvas.setPointerCapture(e.pointerId); MK.Dekor.pointer(x, y, true); return; }
    const T = MK.TILE, c = Math.floor((x - MK.FX) / T), r = Math.floor((y - MK.FY) / T);
    for (const tg of MK.targets()) {
      const hit = tg.type === "station" ? c >= tg.st.col && c < tg.st.col + tg.st.w && r >= -2 && r < tg.st.row + tg.st.h
        : c >= tg.box.x0 && c <= tg.box.x1 && r >= tg.box.y0 && r <= tg.box.y1;
      if (hit) { if (!MK.goAndUse(tg)) MK.toast("Oraya yol yok"); return; }
    }
    if (MK.Iso.on) { const [sx, sy] = scr(e); pan = { x: sx, y: sy, x0: sx, y0: sy, moved: false, click: () => walkClick(c, r) }; canvas.setPointerCapture(e.pointerId); return; }
    walkClick(c, r);
  });
  function walkClick(c, r) { MK.walkTo(c, r); }
  $("b-open").onclick = () => { MK.openShop(); hud(); };
  const viewLabel = () => { $("b-view").innerHTML = (MK.Iso.on ? "Üstten" : "İzometrik") + "<small>V</small>"; };
  $("b-view").onclick = () => { MK.Iso.toggle(); viewLabel(); hud(); };
  addEventListener("keydown", e => { if (e.code === "KeyV" && !mini.scene) { MK.Iso.toggle(); viewLabel(); hud(); } });
  $("b-dekor").onclick = () => { MK.Dekor.open(); hud(); };
  $("b-act").onclick = () => { const tg = MK.nearestTarget(); if (tg) MK.use(tg); };
  $("b-drop").onclick = () => MK.drop();
  $("b-trash").onclick = () => MK.trash();
  $("lock").onclick = () => { if (G.phase === "prep" && !mini.scene) { MK.Dekor.open(); MK.Dekor.tab = "genislet"; MK.Dekor.render(); hud(); } else MK.toast("Genişletme gün başlamadan önce yapılır"); };
  $("b-reset").onclick = () => { if (confirm("Kayıt silinsin mi?")) { MK.resetSave(); hud(); } };

  // --- Döngü ---
  let last = 0, paused = false;
  function frame(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (!paused) step(dt);
    draw(now);
    requestAnimationFrame(frame);
  }
  function step(dt) {
    if (!mini.scene && !MK.Dekor.active) {
      let vx = 0, vy = 0;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) vx--; if (keys.has("KeyD") || keys.has("ArrowRight")) vx++;
      if (keys.has("KeyW") || keys.has("ArrowUp")) vy--; if (keys.has("KeyS") || keys.has("ArrowDown")) vy++;
      if (MK.Iso.on) [vx, vy] = MK.Iso.moveVec(vx, vy);
      G.worker.moving = !!(vx || vy);
      MK.moveWorker(vx, vy, dt);
    }
    if (!MK.Dekor.active) MK.update(dt);
    if (mini.scene) mini.scene.update(dt);
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $("toast").classList.remove("show"); }
    hudTick();
  }
  let drawOverride = null;
  function draw(now) {
    if (drawOverride) return drawOverride();
    if (mini.scene) mini.scene.draw(ctx, now);
    else if (MK.Iso.on) MK.Iso.draw(ctx, now / 1000, MK.Dekor.active ? MK.Dekor.overlay : null);
    else { ctx.setTransform(1, 0, 0, 1, 0, 0); MK.drawSalon(ctx, now / 1000, MK.Dekor.active ? MK.Dekor.overlay : null); }
  }
  MK.step = step; MK.draw = draw;

  // --- Başlat ---
  fit();
  const hash = location.hash;
  if (/demo|test/.test(hash)) {
    // Önizleme ve test kaydı bozmasın
    let seed = 11; Math.random = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    MK.store = () => { };
    G.save = null; MK.resetSave(); MK.Iso.on = /iso/.test(hash);
  } else MK.load();
  viewLabel(); hud();

  const demo = (hash.match(/demo=(\w+)/) || [])[1];
  if (demo) {
    paused = true;
    const sim = s => { for (let i = 0; i < s * 20; i++) MK.update(0.05); };
    const fill = () => { MK.openShop(); sim(26); };
    if (demo === "salon") { fill(); G.worker.hand = { kind: "cay", variant: G.customers[0] ? G.customers[0].order.variant : "Demli", stars: 3 }; G.worker.x = 300; G.worker.y = 214; G.worker.dir = "right"; }
    if (demo === "buyuk") {
      const s = G.save; s.floor = "dama"; s.wall = "yesil"; s.money = 1840; MK.ownAll();
      for (const k in s.parcels) { const [x, y] = k.split(",").map(Number); s.parcels[k] = x >= 13 && y < 5 ? "parke" : x >= 18 && y >= 8 ? "parke" : "dama"; }
      MK.addSet(2, 7, { carpet: "yesil", table: "cuha", chair: "thonet" }); MK.addSet(7, 7, { carpet: "mavi", table: "koyu", chair: "hasir" });
      MK.addSet(13, 3, { carpet: "mavi", table: "koyu", chair: "hasir" }); MK.addSet(17, 3, { carpet: "yesil", table: "mermer", chair: "kirmizi" });
      MK.addSet(13, 7, { carpet: "kirmizi", table: "cuha", chair: "thonet" }); MK.addSet(19, 7, { table: "mermer", chair: "kirmizi" });
      s.wallDeco = ["hat", "saat", "pencere", "tabak", "manzara", "pencere", "nazar", "ayna", "pencere", "hat", "saat", "pencere"];
      MK.rebuildGrid(); fill(); sim(15);
    }
    const DK = MK.Dekor, px = (c, r) => [MK.FX + c * MK.TILE + 4, MK.FY + r * MK.TILE + 4];
    if (demo === "dekor") { G.save.money = 900; DK.open(); DK.tab = "masa"; DK.render(); DK.pointer(...px(3, 4), true); document.querySelectorAll("#dekor .d-item")[2].click(); DK.rotate(); }
    if (demo === "yeni") { G.save.money = 900; DK.open(); DK.tab = "sandalye"; DK.render(); document.querySelectorAll("#dekor .d-item")[3].click(); DK.rotate(); DK.pointer(...px(10, 6), false); }
    if (demo === "sus") { DK.open(); DK.tab = "sus"; DK.render(); document.querySelectorAll("#dekor .d-item")[1].click(); DK.pointer(MK.FX + 64 * 3 + 20, 30, false); }
    if (demo === "cay" || demo === "caydok") {
      MK.Cay.open({ table: 2, variant: "Tavşan kanı" }, () => { });
      const S = MK.Cay.state();
      if (demo === "caydok") Object.assign(S, { dem: 0.18, pose: 1, flowDem: 1, holdDem: true });
      else Object.assign(S, { dem: 0.3, su: 0.3, flowSu: 1, holdSu: true });
    }
    if (demo === "tost" || demo === "tostpis" || demo === "tostson") {
      MK.Tost.open({ table: 3, variant: "Karışık" }, () => { });
      ["ekmek", "kasar", "sucuk"].forEach(k => MK.Tost.add(k));
      if (demo !== "tost") { MK.Tost.add("kasar"); MK.Tost.add("ekmek"); MK.Tost.toMachine(); const S = MK.Tost.state(); S.lid = 1; S.p = 0.72; MK.Tost.update(0); }
      if (demo === "tostson") MK.Tost.takeOut();
    }
    if (demo === "sandalye") {
      MK.draw = null;
      const c2 = MK.makeCanvas(480, 270), x = c2.getContext("2d");
      x.fillStyle = "#c9a06a"; x.fillRect(0, 0, 480, 270);
      Object.keys(MK.CHAIRS).forEach((id, row) => ["r", "d", "u", "l"].forEach((d, k) => MK.drawChair(x, id, 40 + k * 100, 14 + row * 62, d)));
      drawOverride = () => { ctx.imageSmoothingEnabled = false; ctx.drawImage(c2, 0, 0, 960, 540); };
    }
    if (demo === "karakter") {
      MK.draw = null;
      const looks = [MK.workerLook, ...[3, 8, 15, 22, 41].map(i => MK.customerLook(i * 7 + 131))];
      const c2 = MK.makeCanvas(480, 270), x = c2.getContext("2d");
      x.fillStyle = "#e9dfc2"; x.fillRect(0, 0, 480, 270);
      looks.forEach((L, row) => ["down", "right", "up", "left"].forEach((d, k) => [0, 1, 2, 3].forEach(f => {
        const sp = MK.person(L, d, f), cx = 12 + (k * 4 + f) * 29, cy = 8 + row * 43;
        x.drawImage(sp, cx, cy);
      })));
      ["down", "right", "up", "left"].forEach((d, k) => { x.fillStyle = "#3b2b1f"; x.font = "8px sans-serif"; x.fillText(d, 12 + k * 116, 266); });
      drawOverride = () => { ctx.imageSmoothingEnabled = false; ctx.drawImage(c2, 0, 0, 960, 540); };
    }
    hud(); hudTick();
    if (demo === "karakter" || demo === "sandalye") { $("hud").classList.add("dimmed"); $("h-time").classList.add("dimmed"); $("lock").classList.add("hidden"); $("bar").classList.add("hidden"); }
  }

  if (hash === "#test") {
    MK.CFG.freeMode = false; // testler gerçek ekonomiyi ölçer
    paused = true;
    const out = [], ok = (name, cond) => out.push((cond ? "OK " : "HATA ") + name);
    const T = MK.TILE, tp = tg => { const [c, r] = tg.tiles[0]; [G.worker.x, G.worker.y] = MK.center(c, r); G.worker.path = null; };
    MK.openShop();
    let guard = 0, cayOk = 0, tostOk = 0;
    while (G.phase !== "summary" && guard++ < 6000) {
      MK.update(0.05); if (mini.scene) mini.scene.update(0.05);
      const w = G.worker;
      if (!w.hand && !mini.scene) {
        const c = MK.waitingOrders().find(c => !c.claimed);
        if (c) {
          const st = MK.targets().find(t => t.type === "station" && t.st.kind === c.order.kind);
          tp(st); MK.use(st);
          if (c.order.kind === "cay") {
            const S = MK.Cay.state(); S.dem = S.type.r * 0.86; S.su = 0.86 - S.dem;
            MK.Cay.key("Enter", true); MK.Cay.key("Enter", true); cayOk++;
          } else {
            const S = MK.Tost.state(); S.recipe.forEach(k => MK.Tost.add(k)); MK.Tost.toMachine(); S.p = 0.76; MK.Tost.takeOut();
            MK.Tost.key("Enter", true); tostOk++;
          }
        }
      }
      if (w.hand) {
        const c = G.customers.find(c => c.id === w.hand.cid && c.state === "wait");
        if (c) { const tt = MK.targets().find(t => t.type === "table" && t.index === c.table); tp(tt); MK.use(tt); }
        else w.hand = null;
      }
    }
    const sm = G.summary || {};
    ok("gün bitti", G.phase === "summary");
    ok(`servis ${sm.served} (çay ${cayOk}, tost ${tostOk})`, sm.served > 0 && cayOk > 0 && tostOk > 0);
    ok("kızan yok " + sm.angry, sm.angry === 0);
    ok("3 yıldız gün " + sm.stars, sm.stars === 3);
    ok("para " + G.save.money, G.save.money > MK.CFG.startMoney);
    $("summary").classList.add("hidden"); MK.nextDay();
    ok("gün 2", G.save.day === 2 && G.phase === "prep");
    // Dükkân kapalıyken istasyon denemesi
    const cayT = MK.targets().find(t => t.type === "station" && t.st.kind === "cay");
    MK.use(cayT); ok("kapalıyken çay dene", !!mini.scene && G.phase === "prep" && !G.customers.length);
    mini.scene.key("Escape", true); ok("deneme kapandı", !mini.scene && !G.worker.hand);
    // Dekor
    G.save.money = 20000;
    MK.Dekor.open(); MK.Dekor.tab = "zemin"; MK.Dekor.render();
    document.querySelectorAll("#dekor .d-item")[1].click();
    ok("zemin satın al", G.save.floor === "dama" && G.save.owned.dama);
    const DK = MK.Dekor, at = (c, r) => DK.pointer(MK.FX + c * T + 4, MK.FY + r * T + 4, true);
    at(5, 5); DK.release(); ok("zemini tek parsele döşe", G.save.parcels["5,5"] === "dama" && G.save.parcels["4,5"] === "parke");
    DK.tab = "genislet"; DK.render(); const np = MK.parcelList().length;
    at(14, 1); DK.release(); ok("bitişik olmayan parsel reddi", MK.parcelList().length === np);
    at(12, 1); DK.release(); ok("tek parsel al", MK.parcelList().length === np + 1 && MK.owns(12, 1) && !MK.owns(12, 2));
    const btn2 = t => [...document.querySelectorAll("#dekor .d-item")].find(b => b.textContent.startsWith(t));
    for (let i = 0; i < 4; i++) btn2("Sağa").click();
    ok("sağa 4 sütun", G.save.roomW === 16 && MK.owns(15, 7) && G.grid[9][5] === 1);
    for (let i = 0; i < 4; i++) btn2("Aşağı").click();
    ok("aşağı 4 sıra", G.save.roomH === 12 && MK.owns(5, 9) && G.grid[9][5] === 0 && G.door().col === 14);
    const items = () => [...document.querySelectorAll("#dekor .d-item")], byText = t => items().find(b => b.textContent.startsWith(t));
    DK.tab = "masa"; DK.render(); items()[0].click();
    const before = G.save.tables.length; at(13, 5);
    ok("masa ekle", G.save.tables.length === before + 1);
    const ti = G.save.tables.length - 1, bad = G.save.tables.length; at(3, 4);
    ok("çakışan masa reddi", G.save.tables.length === bad);
    DK.tab = "sandalye"; DK.pick = null; DK.render(); items()[0].click(); DK.rot = 0; at(12, 5); DK.rot = 2; at(14, 5);
    ok("sandalye ekle (masaya dönük)", MK.seatsOf(ti).length === 2);
    DK.tab = "masa"; DK.pick = null; DK.render(); at(13, 5);
    ok("masa seç", DK.sel === G.save.tables[ti]);
    DK.rotate(); ok("masa döndür", G.save.tables[ti].rot === 1 && MK.seatsOf(ti).length === 2);
    DK.rotate(); ok("geri döndür", G.save.tables[ti].rot === 0 && MK.seatsOf(ti).length === 2);
    items()[3].click(); ok("seçili masaya model", G.save.tables[ti].kind === "mermer" && G.save.tables[0].kind === "ahsap");
    byText("Hepsine").click(); ok("hepsine bu model", G.save.tables.every(t => t.kind === "mermer"));
    byText("Taşı").click(); at(13, 9); ok("masa taşı", G.save.tables[ti].x === 13 && G.save.tables[ti].y === 9);
    DK.pick = "ahsap"; at(13, 9); DK.pointer(MK.FX + 14 * T + 4, MK.FY + 10 * T + 4, false); DK.dragMove(); DK.release();
    ok("masayı sürükle (model seçiliyken)", G.save.tables[ti].x === 14 && G.save.tables[ti].y === 10 && DK.pick === null);
    at(14, 10); DK.pointer(MK.FX + 13 * T + 4, MK.FY + 5 * T + 4, false); DK.dragMove(); DK.release();
    DK.tab = "sandalye"; DK.sel = null; DK.render(); at(14, 5); byText("Kaldır").click();
    ok("sandalye kaldır", MK.seatsOf(ti).length === 1);
    DK.tab = "hali"; DK.render(); items()[0].click(); const nc = G.save.carpets.length; at(12, 4);
    ok("halı ekle", G.save.carpets.length === nc + 1);
    DK.tab = "sus"; DK.render(); byText("Duvar saati").click(); DK.pointer(MK.FX + 64 + 10, 30, true);
    ok("duvar süsü as", G.save.wallDeco[1] === "saat");
    MK.Dekor.close();
    MK.openShop(); for (let i = 0; i < 600; i++) MK.update(0.05);
    ok("yeni masaya müşteri", G.customers.length > 0 && G.customers.every(c => c.path !== null || c.delay > 0));
    // Bırak / al / çöpe at
    const tt = MK.targets().find(t => t.type === "table"); tp(tt);
    G.worker.hand = { kind: "cay", variant: "Demli", stars: 2, cid: -1 };
    MK.drop(); ok("masaya bırak", !G.worker.hand && MK.drops(tt.key).length === 1);
    MK.use(tt); ok("masadan geri al", G.worker.hand && G.worker.hand.variant === "Demli" && MK.drops(tt.key).length === 0);
    MK.trash(); ok("çöpe at", !G.worker.hand && G.wasted === 1);
    const wc = G.customers.find(c => c.state === "wait");
    if (wc) {
      wc.claimed = true; G.worker.hand = { kind: wc.order.kind, variant: wc.order.variant, stars: 1, cid: wc.id };
      MK.trash(); ok("çöpe atınca sipariş yeniden açılır", wc.claimed === false);
    }
    document.title = "TEST " + out.join(" | ");
  }
  requestAnimationFrame(frame);
})();
