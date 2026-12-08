// Tost tezgâhı yakın plan: hamburger yapar gibi malzemeleri diz, makinede pişir, doğru anda çıkar. 480x270 sahne.
var MK = window.MK || (window.MK = {});
(function () {
  "use strict";
  const R = MK.R, sh = MK.shade, mix = MK.mix, INK = "#2a1a12";
  const C = MK.TOST_CFG = { cookTime: 4.5, golden: [0.66, 0.86], ok: [0.5, 1.0], burnt: 1.08 };
  const ING = MK.INGREDIENTS = { ekmek: { name: "Ekmek" }, kasar: { name: "Kaşar" }, sucuk: { name: "Sucuk" }, domates: { name: "Domates" } };
  const BX = 168, BY = 194;

  function breadColor(p) {
    if (p <= 0) return "#e8bd74";
    if (p < 0.76) return mix("#e8bd74", "#c98636", p / 0.76);
    if (p < 1.05) return mix("#c98636", "#7a4a1e", (p - 0.76) / 0.29);
    return mix("#7a4a1e", "#2e1d12", Math.min(1, (p - 1.05) / 0.3));
  }
  // Tek katman (x merkez, y alt kenar). Döner: kat yüksekliği
  function drawLayer(c, kind, x, y, seed, cook = 0) {
    const w = 88, L = x - w / 2;
    if (kind === "ekmek") {
      const fill = breadColor(cook), crust = mix("#a8692f", "#24170f", Math.min(1, cook / 1.3));
      R(c, L - 1, y - 14, w + 2, 14, INK);
      R(c, L, y - 13, w, 12, crust); R(c, L + 2, y - 11, w - 4, 8, fill);
      R(c, L + 2, y - 11, w - 4, 2, mix(sh(fill, 0.25), fill, Math.min(1, cook)));
      R(c, L + 2, y - 4, w - 4, 1, sh(fill, -0.1));
      for (let i = 0; i < 14; i++) R(c, L + 4 + Math.floor(MK.hash(seed, i) * (w - 8)), y - 9 + Math.floor(MK.hash(i, seed) * 4), 2, 1, sh(fill, -0.18));
      if (cook > 0.3) for (let i = 6; i < w - 6; i += 12) R(c, L + i, y - 11, 6, 2, mix(sh(fill, -0.3), "#24170f", Math.min(1, cook - 0.3)));
      R(c, L, y - 13, 1, 12, sh(crust, -0.2)); R(c, L + w - 1, y - 13, 1, 12, sh(crust, -0.2));
      return 12;
    }
    if (kind === "kasar") {
      R(c, L - 3, y - 7, w + 6, 7, INK);
      R(c, L - 2, y - 6, w + 4, 5, "#f2cf4a"); R(c, L - 2, y - 6, w + 4, 2, "#f8e27a");
      for (let i = 0; i < 7; i++) { const dx = L + Math.floor(MK.hash(seed, i + 30) * (w - 4)), dh = 2 + (i % 3) * 2; R(c, dx - 1, y - 1, 5, dh + 1, INK); R(c, dx, y - 1, 3, dh, "#f2cf4a"); R(c, dx, y - 1, 1, dh, "#f8e27a"); }
      for (let i = 0; i < 6; i++) R(c, L + 6 + i * 14, y - 4, 2, 1, "#e0b83a");
      return 6;
    }
    if (kind === "sucuk" || kind === "domates") {
      const base = kind === "sucuk" ? "#9a2a24" : "#e0503c", rim = kind === "sucuk" ? "#6e1a16" : "#b8352d", dot = kind === "sucuk" ? "#e8b0a0" : "#f6c070";
      for (let i = 0; i < 4; i++) {
        const sx = L + 2 + i * 22 + ((seed + i) % 2);
        R(c, sx - 1, y - 7, 22, 7, INK); R(c, sx, y - 6, 20, 5, rim); R(c, sx + 1, y - 6, 18, 3, base); R(c, sx + 2, y - 6, 16, 1, sh(base, 0.2));
        if (kind === "sucuk") for (let k = 0; k < 4; k++) R(c, sx + 3 + Math.floor(MK.hash(i, k + seed) * 14), y - 5 + (k % 2), 1, 1, dot);
        else { R(c, sx + 5, y - 5, 2, 1, dot); R(c, sx + 13, y - 5, 2, 1, dot); R(c, sx + 9, y - 4, 2, 1, "#f6b0a0"); }
      }
      return 6;
    }
    return 0;
  }
  MK.drawIngredientIcon = function (kind) {
    const cv = MK.makeCanvas(96, 24), c = cv.getContext("2d");
    drawLayer(c, kind, 48, 19, 3);
    return cv;
  };

  let S = null, done = null, ui = null;
  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  MK.Tost = {
    open(order, cb) {
      const recipe = MK.TOST_TYPES[order.variant] || MK.TOST_TYPES["Kaşarlı"];
      S = { phase: "build", stack: [], recipe, variant: order.variant, table: order.table, p: 0, lid: 0, inMachine: false };
      done = cb; buildUI(); refresh(); MK.mini.open(this);
    },
    state: () => S,
    add, undo, toMachine, takeOut, score,
    update(dt) {
      if (!S) return;
      if (S.phase === "cook") {
        S.lid = Math.min(1, S.lid + dt * 5); S.p += dt / C.cookTime;
        ui.marker.style.left = Math.min(100, S.p / 1.25 * 100) + "%";
        if (S.p > 1.3) takeOut();
      } else if (S.phase === "result") S.lid = Math.max(0, S.lid - dt * 5);
    },
    key(code, down) {
      if (!S || !down) return;
      const keys = { Digit1: "ekmek", Digit2: "kasar", Digit3: "sucuk", Digit4: "domates" };
      if (keys[code]) add(keys[code]);
      if (code === "Backspace") undo();
      if (code === "Enter" || code === "Space") { if (S.phase === "build") toMachine(); else if (S.phase === "cook") takeOut(); else if (S.phase === "result") take(); }
      if (code === "Escape" && S.phase === "build") cancel();
    },
    draw(c, now) {
      const sc = MK.mini.small, x = sc.getContext("2d");
      drawScene(x, now / 1000);
      c.imageSmoothingEnabled = false; c.drawImage(sc, 0, 0, MK.W, MK.H);
    },
  };

  function add(kind) { if (S.phase !== "build" || S.stack.length >= 8) return; S.stack.push(kind); refresh(); }
  function undo() { if (S.phase !== "build") return; S.stack.pop(); refresh(); }
  function canCook() { return S.stack.length >= 3 && S.stack[0] === "ekmek" && S.stack[S.stack.length - 1] === "ekmek"; }
  function toMachine() { if (S.phase !== "build" || !canCook()) return; S.phase = "cook"; S.p = 0; S.inMachine = true; refresh(); }
  function score() {
    const ok = S.stack.length === S.recipe.length && S.stack.every((k, i) => k === S.recipe[i]);
    const golden = S.p >= C.golden[0] && S.p <= C.golden[1], near = S.p >= C.ok[0] && S.p <= C.ok[1];
    let stars = (ok ? 1 : 0) + (golden ? 2 : near ? 1 : 0);
    if (S.p > C.burnt) stars = 0;
    const cook = S.p > C.burnt ? "Tost yanmış" : golden ? "Kızarması tam altın" : S.p < C.golden[0] ? (near ? "Biraz soluk kalmış" : "Çiğ kalmış") : "Biraz fazla kızarmış";
    const recipe = ok ? "Malzemeler tam siparişteki gibi" : "Malzemeler siparişle aynı değil";
    const title = stars === 3 ? "Mis gibi!" : stars === 2 ? "Fena değil" : stars === 1 ? "İdare eder" : S.p > C.burnt ? "Tost yandı!" : "Bu tost olmamış";
    return { stars, cook, recipe, title, ok };
  }
  function takeOut() {
    if (S.phase !== "cook") return;
    S.phase = "result"; S.result = score(); refresh();
    MK.mini.result(S.result.title, S.result.stars, [S.result.recipe, S.result.cook], null, S.result.stars ? "Tepsiye al" : "Yine de götür", take);
  }
  function take() { const st = S.result.stars, cb = done; close(); cb(st); }
  function cancel() { const cb = done; close(); cb(null); }
  function close() { S = null; done = null; MK.mini.close(); }

  function buildUI() {
    const box = MK.mini.box; box.innerHTML = "";
    const ticket = el("div", "ticket");
    ticket.append(el("div", "t-head", "SİPARİŞ"), el("div", "t-table", typeof S.table === "number" ? "Masa " + S.table : "DENEME · sayılmaz"), el("div", "t-name", S.variant + " tost"));
    const list = el("div", "t-recipe"); ticket.append(list, el("div", "t-note", "Alttan üste diz,<br>altın renkte çıkar"));
    const side = el("div", "side");
    const go = el("button", "btn go", "MAKİNEYE<small>Enter</small>");
    const undoB = el("button", "btn", "Geri al<small>Backspace</small>");
    const back = el("button", "btn back", "Vazgeç");
    side.append(go, undoB, back);
    const bins = el("div", "bins");
    Object.keys(ING).forEach((k, i) => {
      const b = el("button", "bin"), ic = MK.drawIngredientIcon(k); ic.className = "pix";
      b.append(ic, el("span", null, ING[k].name + " <em>" + (i + 1) + "</em>"));
      b.onclick = () => add(k); bins.append(b);
    });
    const cookbar = el("div", "cookbar hidden"), zones = el("div", "zones"), pct = v => (v / 1.25 * 100) + "%";
    zones.innerHTML = `<i style="left:0;width:${pct(C.golden[0])}" class="z-raw"></i><i style="left:${pct(C.golden[0])};width:${pct(C.golden[1] - C.golden[0])}" class="z-gold"></i>` +
      `<i style="left:${pct(C.golden[1])};width:${pct(C.burnt - C.golden[1])}" class="z-dark"></i><i style="left:${pct(C.burnt)};width:${pct(1.25 - C.burnt)}" class="z-burn"></i>`;
    const marker = el("b", "marker"); zones.append(marker);
    const out = el("button", "btn go big", "ÇIKAR!<small>Enter</small>");
    cookbar.append(el("div", "cb-title", "Pişiyor… altın bölgede çıkar"), zones, out);
    box.append(ticket, side, bins, cookbar);
    go.onclick = toMachine; undoB.onclick = undo; back.onclick = cancel; out.onclick = takeOut;
    ui = { list, go, bins, cookbar, marker, side };
  }
  function refresh() {
    if (!S) return;
    ui.list.innerHTML = "";
    [...S.recipe].reverse().forEach((k, ri) => {
      const i = S.recipe.length - 1 - ri, have = S.stack[i];
      const row = el("div", "r-row" + (have === k ? " ok" : have ? " bad" : "")), ic = MK.drawIngredientIcon(k); ic.className = "pix";
      row.append(ic, el("span", null, ING[k].name)); ui.list.append(row);
    });
    ui.go.disabled = !canCook();
    const building = S.phase === "build";
    ui.bins.classList.toggle("hidden", !building); ui.side.classList.toggle("hidden", !building);
    ui.cookbar.classList.toggle("hidden", S.phase !== "cook");
  }

  let bgCache = null;
  function background() {
    if (bgCache) return bgCache;
    bgCache = MK.makeCanvas(480, 270);
    const c = bgCache.getContext("2d");
    R(c, 0, 0, 480, 270, "#efe3c8");
    for (let i = 0; i < 200; i++) R(c, Math.floor(MK.hash(i, 5) * 480), 10 + Math.floor(MK.hash(i, 6) * 80), 2, 1, "#e6d8ba");
    R(c, 0, 0, 480, 8, "#3a2618"); R(c, 0, 8, 480, 3, "#5e3b22");
    for (let x = 0; x < 480; x += 16) for (let y = 100; y < 164; y += 16) {
      const g = (x / 16 + y / 16) % 2, base = g ? "#e9dfc2" : "#3f7a52";
      R(c, x, y, 16, 16, base); R(c, x, y, 16, 1, sh(base, 0.12)); R(c, x, y, 1, 16, sh(base, 0.08)); R(c, x, y + 15, 16, 1, sh(base, -0.15)); R(c, x + 15, y, 1, 16, sh(base, -0.1));
    }
    R(c, 0, 98, 480, 2, "#c9a24a"); R(c, 0, 164, 480, 4, "#245637");
    R(c, 0, 168, 480, 24, "#efe3c8");
    // Asılı kepçeler ve tava
    R(c, 40, 26, 110, 4, INK); R(c, 41, 27, 108, 2, "#8f5530");
    for (let i = 0; i < 4; i++) { const x = 56 + i * 24; R(c, x, 30, 2, 30, "#6f787d"); R(c, x - 5, 58, 12, 8, INK); R(c, x - 4, 59, 10, 6, "#b9c2c6"); R(c, x - 4, 59, 10, 2, "#e6eef0"); }
    R(c, 190, 30, 2, 12, "#2b2018");
    const pw = dy => Math.round(20 * Math.sqrt(1 - ((dy - 20) / 20.5) ** 2));
    for (let dy = -1; dy < 41; dy++) { const w = pw(Math.max(0, Math.min(39, dy))); R(c, 190 - w, 43 + dy, 2 * w + 2, 1, INK); }
    for (let dy = 0; dy < 40; dy++) { const w = pw(dy); R(c, 191 - w, 43 + dy, 2 * w, 1, "#4a4d52"); R(c, 191 - w, 43 + dy, 3, 1, "#7a7f86"); if (w > 4) R(c, 195 - w, 43 + dy, 2 * w - 8, 1, "#35383c"); }
    R(c, 178, 50, 6, 2, "#9aa0a8"); R(c, 175, 53, 3, 6, "#9aa0a8");
    R(c, 189, 82, 4, 14, INK); R(c, 190, 82, 2, 13, "#5a3a24");
    // Kavanozlar rafı
    R(c, 236, 64, 90, 6, INK); R(c, 237, 65, 88, 4, "#8f5530");
    for (let i = 0; i < 3; i++) { const x = 244 + i * 26; R(c, x, 40, 20, 24, INK); R(c, x + 1, 41, 18, 22, "#e6f0f2"); R(c, x + 2, 48, 16, 14, ["#f2cf4a", "#9a2a24", "#e0503c"][i]); R(c, x + 3, 37, 14, 5, INK); R(c, x + 4, 38, 12, 3, "#c23b2c"); R(c, x + 3, 44, 2, 16, "rgba(255,255,255,.6)"); }
    // Tezgâh
    R(c, 0, 192, 480, 18, "#c9c2b5"); R(c, 0, 192, 480, 2, "#e9e4da"); R(c, 0, 208, 480, 2, "#9d968a");
    R(c, 0, 210, 480, 60, "#6b4226"); R(c, 0, 210, 480, 2, "#3e2616");
    for (const x of [10, 170, 330]) { R(c, x, 220, 140, 42, INK); R(c, x + 1, 221, 138, 40, "#7a4a2a"); R(c, x + 1, 221, 138, 2, "#8c5a36"); R(c, x + 6, 226, 128, 30, "#6b4226"); R(c, x + 64, 238, 12, 4, "#c9a24a"); }
    // Kesme tahtası
    c.fillStyle = "rgba(20,10,5,.25)"; c.fillRect(BX - 66, BY + 8, 140, 4);
    R(c, BX - 68, BY - 2, 136, 12, INK); R(c, BX - 67, BY - 1, 134, 10, "#c08a55"); R(c, BX - 67, BY - 1, 134, 2, "#d8a46c");
    for (let i = 0; i < 5; i++) R(c, BX - 60 + Math.floor(MK.hash(i, 40) * 110), BY + 2 + (i % 3) * 2, 14, 1, "#a8743f");
    R(c, BX + 66, BY + 1, 14, 6, INK); R(c, BX + 67, BY + 2, 12, 4, "#c08a55"); R(c, BX + 74, BY + 3, 3, 2, INK);
    return bgCache;
  }

  function drawScene(c, t) {
    c.drawImage(background(), 0, 0);
    drawMachine(c, t);
    if (!S.inMachine) { let y = BY; S.stack.forEach((k, i) => { y -= drawLayer(c, k, BX, y, i); }); }
  }

  function drawMachine(c, t) {
    const mx = 324, my = 194;
    c.fillStyle = "rgba(20,10,5,.3)"; c.fillRect(mx - 60, my + 2, 120, 5);
    R(c, mx - 62, my - 46, 124, 48, INK);
    R(c, mx - 61, my - 45, 122, 46, "#a9b3b8"); R(c, mx - 61, my - 45, 122, 3, "#e6eef0");
    for (let y = my - 40; y < my; y += 3) R(c, mx - 61, y, 122, 1, "#b9c2c6");
    R(c, mx - 52, my - 36, 104, 12, "#2e2e2e");
    for (let i = 0; i < 12; i++) R(c, mx - 50 + i * 9, my - 35, 4, 10, "#4a4a4a");
    R(c, mx - 56, my - 14, 34, 6, "#7d878c"); R(c, mx - 56, my - 14, 34, 1, "#c9d2d6");
    const on = S && S.phase === "cook";
    R(c, mx + 42, my - 16, 8, 8, INK); R(c, mx + 43, my - 15, 6, 6, on ? (Math.floor(t * 4) % 2 ? "#ff6a4a" : "#ff9a7a") : "#7a2a20");
    if (S.inMachine) {
      const cook = S.phase === "result" || S.phase === "cook" ? S.p : 0;
      R(c, mx - 44, my - 37, 88, 3, "#f2cf4a");
      drawLayer(c, "ekmek", mx, my - 25, 2, cook);
      if (S.phase === "cook" && S.p > 0.85) for (let i = 0; i < 5; i++) {
        const k = (t * (S.p > 1.05 ? 1.5 : 0.8) + i / 5) % 1;
        c.fillStyle = S.p > 1.05 ? `rgba(60,50,45,${0.8 * (1 - k)})` : `rgba(255,255,255,${0.6 * (1 - k)})`;
        c.fillRect(mx - 30 + i * 15 + Math.round(Math.sin(t * 3 + i) * 3), my - 80 - Math.round(k * 50), 4, 4);
      }
    }
    const lid = S ? S.lid : 0, ly = Math.round(my - 46 - (1 - lid) * 46);
    if (lid < 1) { R(c, mx + 54, ly, 6, my - 46 - ly + 2, INK); R(c, mx + 55, ly, 4, my - 46 - ly + 1, "#7d878c"); }
    R(c, mx - 62, ly - 20, 124, 22, INK); R(c, mx - 61, ly - 19, 122, 20, "#a3adb2"); R(c, mx - 61, ly - 19, 122, 3, "#dfe7ea");
    for (let i = 0; i < 10; i++) R(c, mx - 52 + i * 11, ly - 10, 7, 2, "#7d878c");
    R(c, mx - 14, ly - 28, 28, 9, INK); R(c, mx - 13, ly - 27, 26, 7, "#3a2a20"); R(c, mx - 13, ly - 27, 26, 2, "#5a4234");
  }
})();
