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
      `<p>Temizlenen parsel: <b>${s.cleaned}</b> · Kirli kalan: <b>${s.dirty}</b></p>` +
      `<p>Mekân keyfi: <b>%${s.keyif}</b> · Kapıdan dönen: <b>${s.turned}</b></p>` +
      `<p>İtibar: <b>${s.itibar >= 0 ? "+" : ""}${s.itibar}</b> · ${s.unvan}</p>` + (s.yeniUnvan ? `<p class="r-up">Yeni ünvan: ${s.unvan}</p>` : "") +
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
    $("b-act").classList.toggle("hidden", inMini || dek || G.phase === "summary" || (G.phase === "prep" && !((MK.nearestTarget() || {}).st || (MK.nearestTarget() || {}).type === "kir")));
    const hands = !inMini && !dek && !!G.worker.hand;
    $("b-drop").classList.toggle("hidden", !hands); $("b-trash").classList.toggle("hidden", !hands);
    $("hud").classList.toggle("dimmed", inMini); $("h-time").classList.toggle("dimmed", inMini);
    const lock = $("lock"), cost = MK.parcelCost(), more = s.roomW < MK.COLS && MK.buyableList().length > 0;
    lock.classList.toggle("hidden", inMini || !more);
    if (more) {
      const [lx, ly] = MK.Iso.on ? MK.Iso.screen(s.roomW + 2, MK.ROWS / 2) : [MK.FX + s.roomW * MK.TILE + (MK.COLS - s.roomW) * MK.TILE / 2, MK.FY + MK.ROWS * MK.TILE / 2];
      lock.style.left = lx / MK.W * 100 + "%"; lock.style.top = ly / MK.H * 100 + "%";
      lock.innerHTML = `🔒 Genişletilebilir alan<small>${MK.CFG.freeMode ? "deneme: ücretsiz" : "parsel ₺" + cost}</small>`;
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
      const tx = document.createElement("span"); tx.innerHTML = `M${c.table + 1} · ${c.order.variant}${c.order.seker ? " · " + "▪".repeat(c.order.seker) : ""}<em style="width:${Math.round(c.patience * 100)}%;background:${c.patience > 0.5 ? "#5fbf5a" : c.patience > 0.25 ? "#e8b33a" : "#d9452f"}"></em>`;
      d.append(tx); list.append(d);
    });
    $("h-money").textContent = "₺" + G.save.money;
    const it = MK.itibar();
    $("h-unvan").textContent = it.name; $("h-ibar").style.width = Math.round(it.frac * 100) + "%";
    $("h-itibar").title = it.next ? `${it.puan} / ${it.next}` : String(it.puan);
    const tg = MK.nearestTarget();
    const lab = MK.actionLabel(tg);
    $("b-act").textContent = lab || "—";
    $("b-act").classList.toggle("ready", lab === "Servis et" || lab === "Çay doldur" || lab === "Tost yap" || lab.endsWith(" dene") || lab.startsWith("Al:") || lab === "Temizle");
    $("b-act").classList.toggle("hidden", !!mini.scene || MK.Dekor.active || G.phase === "summary" || (G.phase === "prep" && !(tg && (tg.st || tg.type === "kir"))));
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
  let objClick = null;
  const rawPx = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * MK.W, (e.clientY - r.top) / r.height * MK.H]; };
  function toPx(e) {
    const [x, y] = rawPx(e);
    return MK.Iso.on && !mini.scene ? MK.Iso.toTop(x, y) : [x, y];
  }
  // Dekorda tekerlek: eşyayı döndür
  canvas.addEventListener("wheel", e => { if (!MK.Dekor.active || mini.scene) return; e.preventDefault(); const [x, y] = toPx(e); MK.Dekor.wheel(x, y, e.deltaY, ...rawPx(e)); }, { passive: false });
  canvas.addEventListener("pointermove", e => { if (MK.Dekor.active) { const [x, y] = toPx(e); MK.Dekor.pointer(x, y, false, ...rawPx(e)); MK.Dekor.dragMove(); } });
  addEventListener("pointerup", () => { if (MK.Dekor.active) MK.Dekor.release(); });
  canvas.addEventListener("pointerdown", e => {
    if (mini.scene) return;
    const [x, y] = toPx(e);
    if (MK.Dekor.active) { canvas.setPointerCapture(e.pointerId); MK.Dekor.pointer(x, y, true, ...rawPx(e)); return; }
    const T = MK.TILE, c = Math.floor((x - MK.FX) / T), r = Math.floor((y - MK.FY) / T);
    // Eşyaya çift tık (dekor kapalıyken de): taşımaya başla
    const under = MK.Dekor.pickAt(...rawPx(e)), now = performance.now();
    if (under) {
      if (objClick && objClick.obj === under.obj && now - objClick.t < MK.Dekor.DBL_MS) {
        objClick = null; G.worker.path = null; G.worker.then = null;
        if (MK.Dekor.quickCarry(under.type, under.obj, c, r)) { canvas.setPointerCapture(e.pointerId); hud(); }
        return;
      }
      objClick = { obj: under.obj, t: now };
    } else objClick = null;
    for (const tg of MK.targets()) {
      const hit = tg.type === "station" ? c >= tg.st.col && c < tg.st.col + 2 && r >= tg.st.row - 1 && r <= tg.st.row
        : tg.type === "kir" ? c === tg.c && r === tg.r
        : c >= tg.box.x0 && c <= tg.box.x1 && r >= tg.box.y0 && r <= tg.box.y1;
      if (hit) { if (!MK.goAndUse(tg)) MK.toast("Oraya yol yok"); return; }
    }
    MK.walkTo(c, r);
  });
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
    if (!MK.Dekor.active) { MK.update(dt); MK.Sohbet.update(dt); }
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
    if (!mini.scene) { ctx.setTransform(1, 0, 0, 1, 0, 0); MK.Sohbet.draw(ctx); MK.Dekor.drawKeyif(ctx); }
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
    if (demo === "keyif") {
      const s = G.save; s.wallDeco = ["cinipano", "hat", "pencere", "oyma", "fotograf", "pencere"];
      [[0, 3, "sardunya"], [5, 3, "feslegen"], [0, 7, "kaucuk"], [5, 7, "begonya"], [10, 3, "sardunya"], [11, 7, "kaucuk"]].forEach(([x, y, kind]) => s.plants.push({ x, y, kind }));
      MK.rebuildGrid(); G.version++; MK.Dekor.open(); MK.Dekor.tab = "saksi"; MK.Dekor.render();
    }
    if (demo === "kir") { fill(); [[3, 3, 0.3], [4, 3, 0.6], [5, 7, 0.9], [9, 2, 0.5], [2, 7, 0.95], [10, 9, 0.35], [6, 10, 0.8]].forEach(([c, r, v]) => MK.soil(c, r, v)); }
    if (demo === "sohbet") { fill(); G.customers.forEach((cu, i) => { cu.delay = 0; cu.say = { text: MK.LAF.masa[i * 5 % MK.LAF.masa.length], t: 99 }; }); }
    if (demo === "salon") { fill(); G.worker.hand = { kind: "cay", variant: G.customers[0] ? G.customers[0].order.variant : "Demli", stars: 3 }; G.worker.x = 300; G.worker.y = 214; G.worker.dir = "right"; }
    if (demo === "buyuk") {
      const s = G.save; s.floor = "dama"; s.wall = "yesil"; s.money = 1840; MK.ownAll();
      for (const k in s.parcels) { const [c, r] = k.split(",").map(Number); s.parcels[k] = (c + r) % 7 === 0 ? "parke" : "dama"; }
      MK.addSet(13, 4, { carpet: "mavi", table: "koyu", chair: "hasir" }); MK.addSet(17, 4, { carpet: "yesil", table: "mermer", chair: "kirmizi" });
      MK.addSet(13, 8, { carpet: "mavi", table: "koyu", chair: "hasir" }); MK.addSet(6, 8, { carpet: "yesil", table: "cuha", chair: "thonet" });
      s.carpets.push({ x: 18, y: 7, rot: 1, kind: "kirmizi" }); s.tables.push({ x: 19, y: 8, rot: 1, kind: "cuha" });
      s.chairs.push({ x: 18, y: 8, dir: "r", kind: "thonet" }, { x: 20, y: 9, dir: "l", kind: "thonet" }, { x: 19, y: 7, dir: "d", kind: "thonet" }, { x: 19, y: 10, dir: "u", kind: "thonet" });
      s.wallDeco = ["hat", "saat", "pencere", "tabak", "manzara", "pencere", "nazar", "ayna", "pencere", "hat", "saat", "pencere"];
      MK.rebuildGrid(); fill(); sim(15);
    }
    const DK = MK.Dekor, px = (c, r) => [MK.FX + c * MK.TILE + 4, MK.FY + r * MK.TILE + 4];
    if (demo === "dekor") { G.save.money = 900; DK.open(); DK.tab = "masa"; DK.render(); DK.pointer(...px(2, 5), true); document.querySelectorAll("#dekor .d-item")[2].click(); DK.rotate(); }
    if (demo === "yeni") { G.save.money = 900; DK.open(); DK.tab = "sandalye"; DK.render(); document.querySelectorAll("#dekor .d-item")[3].click(); DK.rotate(); DK.pointer(...px(7, 9), false); }
    if (demo === "sec") { DK.open(); DK.pointer(...px(2, 5), true); DK.release(); }
    if (demo === "tasi") { DK.open(); const p = px(7, 1); DK.pointer(...p, true); DK.release(); DK.pointer(...p, true); DK.release(); DK.pointer(...px(9, 7), false); }
    if (demo === "sus") { DK.open(); DK.tab = "sus"; DK.render(); document.querySelectorAll("#dekor .d-item")[1].click(); DK.pointer(MK.FX + 64 * 3 + 20, 30, false); }
    if (demo === "cay" || demo === "caydok") {
      G.cay = MK.freshCay(); G.cay.d[0].age = 60; G.cay.d[0].level = 1.4; G.cay.d[1].brew = 4; G.cay.su = 0.55; G.cay.isi = 97; MK.Cay.open({ table: 2, variant: "Tavşan kanı", seker: 2 }, () => { });
      const S = MK.Cay.state();
      if (demo === "caydok") Object.assign(S, { dem: 0.18, pose: 1, flowDem: 1, holdDem: true });
      if (demo === "caydok") { MK.Cay.addSeker(); }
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
      const looks = [MK.workerLook, ...MK.TIPLER.map(t => { for (let i = 1; ; i++) { const L = MK.customerLook(i * 7 + 131); if (L.tip === t.tip) return L; } })];
      const PW = MK.PERSON_W + 2, PH = MK.PERSON_H + 1, c2 = MK.makeCanvas(768, 432), x = c2.getContext("2d");
      x.fillStyle = "#e9dfc2"; x.fillRect(0, 0, 768, 432);
      looks.forEach((L, row) => ["down", "right", "up", "left"].forEach((d, k) => [0, 1, 2, 3].forEach(f => {
        const sp = MK.person(L, d, f), cx = 6 + (k * 4 + f) * PW + k * 6, cy = 4 + row * PH;
        x.drawImage(sp, cx, cy);
      })));
      ["down", "right", "up", "left"].forEach((d, k) => { x.fillStyle = "#3b2b1f"; x.font = "8px sans-serif"; x.fillText(d, 6 + k * (4 * PW + 6), 430); });
      looks.forEach((L, row) => { x.fillStyle = "#3b2b1f"; x.font = "8px sans-serif"; x.fillText(L.tip || "garson", 728, 4 + row * PH + 30); });
      drawOverride = () => { ctx.imageSmoothingEnabled = false; ctx.drawImage(c2, 0, 0, 960, 540); };
    }
    hud(); hudTick();
    if (demo === "karakter" || demo === "sandalye") { $("hud").classList.add("dimmed"); $("h-time").classList.add("dimmed"); $("lock").classList.add("hidden"); $("bar").classList.add("hidden"); }
  }

  if (hash === "#test") {
    MK.CFG.freeMode = false; // testler gerçek ekonomiyi ölçer
    paused = true;
    const out = [], ok = (name, cond, info) => out.push((cond ? "OK " : "HATA ") + name + (cond || !info ? "" : " " + info));
    const T = MK.TILE, tp = tg => { const [c, r] = tg.tiles[0]; [G.worker.x, G.worker.y] = MK.center(c, r); G.worker.path = null; };
    MK.openShop();
    let guard = 0, cayOk = 0, tostOk = 0, cayDemle = 0;
    while (G.phase !== "summary" && guard++ < 6000) {
      MK.update(0.05); if (mini.scene) mini.scene.update(0.05);
      const w = G.worker;
      if (!w.hand && !mini.scene) {
        const c = MK.waitingOrders().find(c => !c.claimed);
        if (c) {
          const st = MK.targets().find(t => t.type === "station" && t.st.kind === c.order.kind);
          if (c.order.kind === "cay") {
            const d = MK.cayDurum();
            if (d.su < 0.2) MK.suEkle();
            if (d.best && d.best.stage === "bayat" && !d.brewing) { MK.cayDemle(d.best.i); cayDemle++; continue; }
            if (d.bos) { if (MK.cayDemle()) cayDemle++; continue; }
          }
          tp(st); MK.use(st);
          if (c.order.kind === "cay") {
            const S = MK.Cay.state(); S.dem = S.type.r * 0.86; S.su = 0.86 - S.dem; while (S.seker !== S.want) MK.Cay.addSeker();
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
    ok("çay yeniden demlendi " + cayDemle, cayDemle > 0);
    ok("3 yıldız gün " + sm.stars, sm.stars === 3);
    ok("para " + G.save.money, G.save.money > MK.CFG.startMoney);
    ok("itibar " + G.save.itibar + " (" + MK.itibar().name + ")", G.save.itibar > 0 && sm.itibar === G.save.itibar);
    { const p0 = G.save.itibar; MK.addItibar(-1000); ok("itibar sıfırın altına inmez", G.save.itibar === 0); G.save.itibar = p0; }
    $("summary").classList.add("hidden"); MK.nextDay();
    ok("gün 2", G.save.day === 2 && G.phase === "prep");
    // Çay ocağı: şeker, bayat dem, boş demlik
    {
      const P = MK.CFG.cay, sc = (want, put, age) => {
        G.cay = MK.freshCay(); G.cay.d.forEach(o => o.age = age); MK.Cay.open({ table: 1, variant: "Tavşan kanı", seker: want }, () => { });
        const S = MK.Cay.state(); for (let i = 0; i < put; i++) MK.Cay.addSeker();
        S.dem = (S.type.r - S.koyu) * 0.86; S.su = 0.86 - S.dem; const r = MK.Cay.score(); mini.scene.key("Escape", true); return r.stars;
      };
      ok("doğru şeker 3 yıldız", sc(2, 2, 0) === 3);
      ok("yanlış şeker yıldız düşer", sc(2, 0, 0) === 2);
      ok("bayat dem yıldız düşer", sc(0, 0, P.bayat + 1) === 2);
      // Ilık su: kazana su eklenince soğur, kaynamadan dökülen su yıldız düşürür
      G.cay = MK.freshCay(); G.cay.su = 0.3; MK.suEkle(); ok("su eklenince kazan soğur", G.cay.su === 1 && G.cay.isi < P.ilik);
      MK.Cay.open({ table: 1, variant: "Açık", seker: 0 }, () => { });
      { const S = MK.Cay.state(); S.dem = S.type.r * 0.86; S.holdSu = true; for (let i = 0; i < 60 && S.dem + S.su < 0.86; i++) MK.Cay.update(0.05); S.holdSu = false;
        S.su = 0.86 - S.dem; ok("ılık su yıldız düşer", MK.Cay.score().stars <= 2 && S.ilikSu > 0, "ilik=" + S.ilikSu.toFixed(2)); mini.scene.key("Escape", true); }
      for (let i = 0; i < 400; i++) MK.update(0.05); ok("kazan kaynar", MK.cayDurum().kaynar);
      // Çoklu demlik: seç, kilitli yuva seçilmez
      G.cay = MK.freshCay(); G.cay.d[0].level = 0; MK.Cay.open({ table: 1, variant: "Açık", seker: 0 }, () => { });
      ok("dolu demlik seçili açılır", MK.Cay.state().sel === 1); mini.scene.key("Digit4", true); ok("kilitli yuva seçilmez", MK.Cay.state().sel === 1);
      mini.scene.key("Digit1", true); mini.scene.key("KeyR", true); ok("seçili demliği demle", MK.cayDurum().demlik[0].brewing); mini.scene.key("Escape", true);
      G.cay = MK.freshCay(); G.cay.d.forEach(o => o.level = 0.05); G.phase = "open";
      const cayT0 = MK.targets().find(t => t.type === "station" && t.st.kind === "cay");
      G.customers.push({ id: 999, table: 0, seat: 0, state: "wait", order: { kind: "cay", variant: "Açık", seker: 0 }, patience: 50, x: 0, y: 0, look: MK.customerLook(1) });
      MK.use(cayT0); ok("boş demlik: demlemeye başlar", MK.cayDurum().brewing && !mini.scene);
      MK.use(cayT0); ok("demlenirken açılmaz", !mini.scene);
      for (let i = 0; i < 200; i++) MK.update(0.05);
      ok("demlenince dolu ve taze", MK.cayDurum().demlik.every(o => o.level === P.kapasite && o.stage === "taze"));
      G.customers = []; G.phase = "prep"; G.cay = null;
    }
    // Dükkân kapalıyken istasyon denemesi
    const cayT = MK.targets().find(t => t.type === "station" && t.st.kind === "cay");
    MK.use(cayT); ok("kapalıyken çay dene", !!mini.scene && G.phase === "prep" && !G.customers.length);
    mini.scene.key("Escape", true); ok("deneme kapandı", !mini.scene && !G.worker.hand);
    // Dekor
    G.save.money = 5000;
    MK.Dekor.open(); MK.Dekor.tab = "zemin"; MK.Dekor.render();
    document.querySelectorAll("#dekor .d-item")[1].click();
    ok("zemin satın al", G.save.floor === "dama" && G.save.owned.dama);
    MK.Dekor.tab = "zemin"; MK.Dekor.render(); document.querySelectorAll("#dekor .d-item")[1].click();
    const DKp = MK.Dekor, paint = (c, r) => { DKp.pointer(MK.FX + c * T + 4, MK.FY + r * T + 4, true); DKp.release(); };
    G.save.floor = "parke"; G.save.parcels["3,3"] = "parke"; G.save.floor = "dama"; DKp.pick = "dama"; paint(3, 3);
    ok("parsele zemin döşe", G.save.parcels["3,3"] === "dama" && G.save.parcels["3,4"] !== undefined);
    const m0 = G.save.money; MK.Dekor.tab = "genislet"; MK.Dekor.render();
    DKp.pointer(MK.FX + 20 * T + 4, MK.FY + 3 * T + 4, true); DKp.release();
    ok("bitişik olmayan parsel alınmaz", !MK.owns(20, 3) && G.save.money === m0);
    DKp.pointer(MK.FX + 12 * T + 4, MK.FY + 3 * T + 4, true); DKp.release();
    ok("bitişik parsel al", MK.owns(12, 3) && G.save.money === m0 - MK.CFG.parcelCost[0], G.save.money);
    for (let i = 0; i < 4; i++) { MK.Dekor.render(); document.querySelector("#dekor .d-item").click(); }
    ok("genişlet (sütun sütun)", G.save.roomW === 16 && [...Array(12).keys()].every(r => MK.owns(15, r)), G.save.roomW);
    const DK = MK.Dekor, at = (c, r) => { DK.lastClick = null; DK.pointer(MK.FX + c * T + 4, MK.FY + r * T + 4, true); DK.release(); };
    const dbl = (c, r) => { DK.lastClick = null; const p = [MK.FX + c * T + 4, MK.FY + r * T + 4]; DK.pointer(...p, true); DK.release(); DK.pointer(...p, true); DK.release(); };
    const items = () => [...document.querySelectorAll("#dekor .d-item")], byText = t => items().find(b => b.textContent.startsWith(t));
    const barBtn = t => [...document.querySelectorAll("#objbar button")].find(b => b.textContent.includes(t));
    DK.tab = "masa"; DK.render(); items()[0].click();
    const before = G.save.tables.length; at(13, 5);
    ok("masa ekle", G.save.tables.length === before + 1);
    const ti = G.save.tables.length - 1, bad = G.save.tables.length; at(2, 5);
    ok("çakışan masa reddi", G.save.tables.length === bad);
    DK.tab = "sandalye"; DK.pick = null; DK.render(); items()[0].click(); DK.rot = 0; at(12, 5); DK.rot = 2; at(15, 5);
    ok("sandalye ekle (masaya dönük)", MK.seatsOf(ti).length === 2);
    DK.tab = "masa"; DK.pick = null; DK.render(); at(13, 5);
    ok("masa seç", DK.sel === G.save.tables[ti]);
    DK.rotate(); ok("masa döndür", G.save.tables[ti].rot === 1 && MK.seatsOf(ti).length === 1);
    DK.rotate(); ok("geri döndür", G.save.tables[ti].rot === 0 && MK.seatsOf(ti).length === 2);
    items()[3].click(); ok("seçili masaya model", G.save.tables[ti].kind === "mermer" && G.save.tables[0].kind === "ahsap");
    byText("Hepsine").click(); ok("hepsine bu model", G.save.tables.every(t => t.kind === "mermer"));
    ok("eşya üstü çubuk yok, Döndür/Kaldır panelde", document.getElementById("objbar").classList.contains("hidden") && !!byText("Döndür") && !!byText("Kaldır"));
    dbl(13, 5); at(13, 9); ok("masa taşı (çift tık)", G.save.tables[ti].x === 13 && G.save.tables[ti].y === 9);
    const press = (c, r) => { DK.lastClick = null; DK.pointer(MK.FX + c * T + 4, MK.FY + r * T + 4, true); };
    DK.pick = "ahsap"; press(13, 9); DK.pointer(MK.FX + 14 * T + 4, MK.FY + 10 * T + 4, false); DK.dragMove(); DK.release();
    ok("masayı sürükle (model seçiliyken)", G.save.tables[ti].x === 14 && G.save.tables[ti].y === 10 && DK.pick === null);
    press(14, 10); DK.pointer(MK.FX + 13 * T + 4, MK.FY + 5 * T + 4, false); DK.dragMove(); DK.release();
    DK.tab = "sandalye"; DK.sel = null; DK.render(); at(15, 5); byText("Kaldır").click();
    ok("sandalye kaldır", MK.seatsOf(ti).length === 1);
    dbl(13, 5); ok("çift tık: masayı kaldır", DK.moving === G.save.tables[ti]);
    at(13, 9); ok("çift tık: tıklanan yere koy", G.save.tables[ti].x === 13 && G.save.tables[ti].y === 9 && !DK.moving);
    dbl(13, 9); DK.wheel(MK.FX + 13 * T + 4, MK.FY + 9 * T + 4, 1); at(13, 5); ok("taşırken tekerlekle döndür", G.save.tables[ti].rot === 1 && G.save.tables[ti].y === 5);
    const ch12 = G.save.chairs.find(ch => ch.x === 12 && ch.y === 5);
    DK.wheel(MK.FX + 12 * T + 4, MK.FY + 5 * T + 4, 1); const d1 = ch12.dir; DK.wheel(MK.FX + 12 * T + 4, MK.FY + 5 * T + 4, -1);
    ok("tekerlek: sandalye 4 yön", d1 === "d" && ch12.dir === "r");
    DK.rotate(); DK.select(null, null);
    dbl(1, 0); ok("çay ocağını kaldır", DK.moving === MK.STATIONS[0] && DK.movingType === "station");
    at(12, 0); ok("çay ocağını taşı", MK.STATIONS[0].col === 12 && G.grid[0][12] === 2 && G.grid[0][13] === 2 && G.grid[0][1] === 0 && MK.targets().find(t => t.key === "scay").tiles.length === 2);
    dbl(12, 0); at(2, 8); ok("tezgâh eşyaya çakışmaz (taşıma sürer)", !!DK.moving && MK.STATIONS[0].col === 12);
    if (DK.moving) DK.cancelMove();
    ok("kayıtta tezgâh yeri", G.save.stations[0].col === MK.STATIONS[0].col);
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
    // Gerçek PointerEvent ile: görünen masanın tablasına tıkla (iki görünüm)
    MK.resetDay(); MK.Dekor.open(); MK.Dekor.tab = "masa"; MK.Dekor.render();
    const rect = canvas.getBoundingClientRect(), fire = (type, X, Y) => canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, clientX: rect.left + X / MK.W * rect.width, clientY: rect.top + Y / MK.H * rect.height }));
    const up = (X, Y) => dispatchEvent(new PointerEvent("pointerup", { pointerId: 1, clientX: rect.left + X / MK.W * rect.width, clientY: rect.top + Y / MK.H * rect.height }));
    const tb = G.save.tables[0];
    for (const iso of [false, true]) {
      MK.Iso.on = iso; MK.draw(performance.now()); MK.Dekor.select(null, null); MK.Dekor.lastClick = null;
      const [X, Y] = iso ? MK.Iso.screen(tb.x + 1, tb.y + 0.5, 22) : [MK.FX + tb.x * T + 30, MK.FY + tb.y * T - 4];
      fire("pointerdown", X, Y); up(X, Y);
      ok((iso ? "izometrik" : "üstten") + ": masa tablasına tıkla = seç", MK.Dekor.sel === tb, JSON.stringify([X, Y, MK.Dekor.pickAt(X, Y) && MK.Dekor.pickAt(X, Y).type, MK.Dekor.hoverScr, MK.Dekor.sel && MK.Dekor.selType]));
      fire("pointerdown", X, Y); up(X, Y);
      ok((iso ? "izometrik" : "üstten") + ": çift tık = taşı", MK.Dekor.moving === tb);
      MK.Dekor.cancelMove();
    }
    MK.Iso.on = false; MK.Dekor.close(); MK.draw(performance.now());
    // Dekor keyfi: saksı ekle, masanın keyfi artar; saksı yolu kapatır
    { MK.Dekor.open(); const k0 = MK.tableKeyif(0).puan, b = MK.tableBox(0), px = b.x0 - 1, py = b.y0;
      MK.Dekor.tab = "saksi"; MK.Dekor.render(); document.querySelector("#dekor .d-item").click();
      const n0 = G.save.plants.length; at(px, py);
      ok("saksı ekle", G.save.plants.length === n0 + 1 && G.grid[py][px] === 5, JSON.stringify([px, py, MK.canPlace("plant", { x: px, y: py })]));
      ok("saksı keyfi artırır", MK.tableKeyif(0).puan > k0, k0 + " -> " + MK.tableKeyif(0).puan);
      const k1 = MK.tableKeyif(0).puan; G.save.wallDeco[1] = "cinipano"; ok("duvar paneli keyfi artırır", MK.tableKeyif(0).puan > k1);
      MK.Dekor.close(); }
    // Girişte mekân etkisi: kasvetli salondan dönen olur, güzel salonda "iyi" tepki
    { const s = G.save, keep = { deco: s.wallDeco.slice(), carpets: s.carpets.slice(), plants: s.plants.slice(), donus: MK.CFG.giris.donus };
      s.wallDeco = s.wallDeco.map(() => null); s.carpets = []; s.plants = []; MK.rebuildGrid(); MK.CFG.giris.donus = 1;
      const cu = { state: "in", x: 0, y: 0 }; MK.girisTepki(cu);
      ok("kasvetli salondan kapıda dönülür", cu.mood === "don" && cu.state === "out", MK.salonKeyif());
      Object.assign(s, { wallDeco: keep.deco, carpets: keep.carpets }); MK.CFG.giris.donus = keep.donus;
      s.wallDeco = s.wallDeco.map(() => "cinipano"); s.tables.forEach((t, i) => { const b = MK.tableBox(i); s.plants.push({ x: b.x0 - 1, y: b.y0, kind: "kaucuk" }); });
      const cu2 = { state: "in", x: 0, y: 0 }; const d0 = { ...s.dirt }; s.dirt = {}; MK.girisTepki(cu2);
      ok("güzel salonda iyi tepki", cu2.mood === "iyi", MK.salonKeyif());
      s.plants = keep.plants; s.dirt = d0; s.wallDeco = keep.deco; MK.rebuildGrid(); }
    // Kir: parsel kirlenir, garson temizler
    { G.worker.hand = null; const [kc, kr] = MK.tileOf(G.worker.x, G.worker.y); MK.soil(kc, kr, 0.6);
      const kt = MK.nearestTarget(); ok("kirli parsel hedef", kt && kt.type === "kir" && MK.actionLabel(kt) === "Temizle");
      MK.use(kt); ok("temizle", MK.dirtAt(kc, kr) === 0); }
    // Dekor kapalıyken çift tık: hızlı taşıma, koyunca dekor kapanır
    { const ch = G.save.chairs.find(k => MK.canPlace("chair", { ...k, x: 10, y: 9 }, k)), X = MK.FX + ch.x * T + 16, Y = MK.FY + ch.y * T + 20;
      fire("pointerdown", X, Y); up(X, Y); fire("pointerdown", X, Y); up(X, Y);
      ok("dekor kapalıyken çift tık = taşı", MK.Dekor.active && MK.Dekor.moving === ch);
      fire("pointermove", MK.FX + 10 * T + 16, MK.FY + 9 * T + 20); fire("pointerdown", MK.FX + 10 * T + 16, MK.FY + 9 * T + 20); up(0, 0);
      ok("koyunca yerinde ve dekor kapandı", ch.x === 10 && ch.y === 9 && !MK.Dekor.active); }
    document.title = "TEST " + out.join(" | ");
  }
  requestAnimationFrame(frame);
})();
