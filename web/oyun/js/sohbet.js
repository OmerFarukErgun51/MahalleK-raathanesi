// Müşteri muhabbeti: kıraathane laf balonları (geliş, bekleyiş, masa sohbeti, gidiş).
var MK = window.MK || (window.MK = {});
(function () {
  "use strict";
  const T = MK.TILE, FX = MK.FX, FY = MK.FY, G = MK.G;
  const pick = a => a[Math.floor(Math.random() * a.length)];

  const LAF = {
    gelis: ["Selamünaleyküm!", "Hayırlı işler usta.", "Kolay gelsin!", "Hayırlı sabahlar.", "Merhaba ahali!", "Bizim masa boş mu?"],
    bekle: ["Çaycı, bir tavşan kanı!", "Usta, çay nerde kaldı?", "Ocakçı, iki çay!", "Bir tost yapıver.", "Demli olsun ha!", "Açık olsun, ince belli."],
    sabir: ["Hani çay?", "Çay demleniyor mu, büyüyor mu?", "Usta unuttun bizi!", "Kurudu boğazım be."],
    ye: ["Eline sağlık.", "Oh be, mis gibi!", "Tam kıvamında.", "Çay dediğin böyle olur.", "Allah bereket versin."],
    masa: [
      "Taş senden.", "Okey!", "Çifte gidiyorum.", "Elli bir!", "Gene mi sen?", "Rövanş var mı?",
      "Yaz kardeşim, yaz!", "Düşeş geldi!", "Kâğıdı karıştır hele.", "Pişti!", "Batak dedim, batak!",
      "Maç kaç kaç oldu?", "Hakem yine kör.", "Bu sene şampiyonuz.",
      "Ekmek de pahalandı.", "Hava soğudu be.", "Yağmur gelecek, dizim sızlıyor.", "Gazeteyi gördün mü?",
      "Benim zamanımda...", "Bizim oğlan askerden geldi.", "Emeklilik böyle geçiyor.", "Muhtar seçimi ne olacak?",
      "Dünya nereye gidiyor?", "Rahmetli babam derdi ki...", "Hesap bugün benden.", "Bir çay daha içelim mi?",
    ],
    gidis: ["Eyvallah!", "Allah'a emanet.", "Hesabı yaz usta.", "Yarın yine buradayız.", "Hayırlı akşamlar."],
    // Tiplemeye özel laflar
    emekli: ["Kırk yıl çalıştık, ne geçti elimize?", "Benim zamanımda çay on kuruştu.", "Torun okula başladı.", "Sabah ezanında kalktım yine."],
    dede: ["Gazetede ne yazıyor bakalım...", "Gözlüğümü gördünüz mü?", "Seksen yaşındayım, hâlâ yenemiyorsunuz.", "Eskiden burası bostandı."],
    esnaf: ["Bugün siftah yapmadık.", "Dükkânı çırağa bıraktım.", "Kira yine arttı.", "Veresiye defteri doldu."],
    memur: ["Maaşlar yattı mı?", "Bir imza için üç gün beklettiler.", "Yarın mesai erken.", "Tayinim çıkarsa giderim."],
    genc: ["Abi priz var mı?", "Şarjım bitti ya.", "İş arıyorum abi.", "Askerlik yoklaması geldi."],
    muhtar: ["Seçimde oyunuzu bekliyoruz.", "Sokağın lambası tamir olacak.", "Mahallede kim taşınmış?", "İkametgâh lazımsa bana gelin."],
    taraftar: ["Hakem yine kör!", "Bu sene şampiyonuz!", "Transfer yapmıyor bu yönetim.", "Akşam maç var, kaçırmayın."],
    // Dekora dair (masanın keyfine göre)
    hali: ["Kilim el dokuması mı bu?", "Halı ne güzel, ev gibi oldu.", "Bu kilim memlekettekine benziyor."],
    saksi: ["Çiçekler mis gibi kokuyor.", "Sardunyalar ne güzel açmış.", "Fesleğen kokusu iyi geldi."],
    duvar: ["Şu hat levhasına bak hele.", "Eski fotoğraflar ne güzel.", "Çiniler pek yakışmış."],
    kasvet: ["Burası pek kasvetli be.", "Bir çiçek koysan fena olmaz usta.", "Duvarlar çıplak kalmış."],
    // Girişte mekâna tepki
    giris_iyi: ["Maşallah, ne güzel olmuş burası!", "Mekân şenlenmiş!", "Oh, insan burada dinleniyor.", "Eskisinden de güzel olmuş."],
    giris_kotu: ["Burası pek kasvetli...", "Hiç süs püs yok be.", "Bu ne soğuk mekân böyle."],
    giris_kirli: ["Yerler ne kirli böyle!", "Usta, bir süpürge vursan?", "Ayakkabım yapıştı yere."],
    don: ["Burası bana göre değil.", "Başka kahveye gideyim en iyisi.", "Yok, ben dönüyorum."],
    kizgin: ["Bir daha mı? Yok!", "Bu ne bekletme yahu!", "Karşıdaki kahveye gidiyorum.", "Pes doğrusu!"],
  };
  MK.LAF = LAF;

  const SHOW = 2.6, MAX_ON = 3;
  function say(c, kind) {
    if (G.customers.filter(o => o.say).length >= MAX_ON && !["gelis", "bekle", "sabir", "ye", "gidis", "kizgin"].includes(kind)) return;
    c.say = { text: pick(LAF[kind]), t: SHOW };
  }

  // Masanın keyfi yüksekse en güçlü dekora, düşükse kasvete dair laf (%25)
  function dekorLaf(c) {
    if (Math.random() >= 0.25) return null;
    const k = MK.tableKeyif(c.table);
    if (k.puan < 0.15) return "kasvet";
    if (k.puan < 0.5) return null;
    const best = [["hali", k.hali], ["saksi", k.saksi], ["duvar", k.duvar]].sort((a, b) => b[1] - a[1])[0];
    return best[1] > 0 ? best[0] : null;
  }
  MK.Sohbet = {
    update(dt) {
      for (const c of G.customers) {
        if (c.delay > 0) continue;
        if (c.say && (c.say.t -= dt) <= 0) c.say = null;
        const st = c.state, prev = c._st;
        if (st !== prev) {
          c._st = st;
          if (st === "sit" && Math.random() < 0.6) say(c, "gelis");
          else if (st === "wait" && Math.random() < 0.5) say(c, "bekle");
          else if (st === "eat" && Math.random() < 0.6) say(c, "ye");
          else if (st === "out" && (c.angry || Math.random() < 0.5)) say(c, c.angry ? "kizgin" : "gidis");
          c.chatIn = 3 + Math.random() * 6;
        }
        if (c.mood && !c.moodSaid) { // girişteki tepki (geliş selamından önce gelir)
          c.moodSaid = true;
          const kind = { iyi: "giris_iyi", kotu: "giris_kotu", kirli: "giris_kirli", don: "don" }[c.mood];
          if (kind && (c.mood === "don" || Math.random() < 0.7)) say(c, kind);
        }
        if (st === "wait" && c.patience < 0.35 && !c.complained) { c.complained = true; say(c, "sabir"); }
        if (["sit", "wait", "eat"].includes(st)) {
          c.chatIn = (c.chatIn ?? 4) - dt;
          if (c.chatIn <= 0) { c.chatIn = 6 + Math.random() * 9; if (!c.say && Math.random() < 0.55) say(c, dekorLaf(c) || (LAF[c.look.tip] && Math.random() < 0.5 ? c.look.tip : "masa")); }
        }
      }
    },
    draw(ctx) {
      const iso = MK.Iso.on;
      for (const cu of G.customers) {
        if (!cu.say || cu.delay > 0) continue;
        const seated = ["sit", "wait", "eat"].includes(cu.state);
        let x, y;
        if (seated) {
          const ch = G.save.chairs[cu.seat];
          if (iso) { [x, y] = MK.Iso.screen(ch.x + 0.5, ch.y + 0.5, 12); y -= 44; }
          else { x = FX + ch.x * T + 16; y = FY + ch.y * T - 24; }
          if (cu.state === "wait") y -= 34; // sipariş balonunun üstü
        } else if (iso) { [x, y] = MK.Iso.screen((cu.x - FX) / T, (cu.y - FY - 6) / T); y -= 56; }
        else { x = cu.x; y = cu.y - 56; }
        bubble(ctx, Math.round(x), Math.round(y), cu.say.text, Math.min(1, cu.say.t / 0.3));
      }
    },
  };

  function bubble(c, x, y, text, alpha) {
    c.save(); c.globalAlpha = alpha;
    c.font = "bold 10px 'Trebuchet MS', Verdana, sans-serif"; c.textBaseline = "middle";
    const w = Math.ceil(c.measureText(text).width) + 10, h = 15;
    const bx = Math.max(2, Math.min(MK.W - w - 2, x - Math.round(w / 2))), by = y - h - 4;
    const R = (xx, yy, ww, hh, col) => { c.fillStyle = col; c.fillRect(xx, yy, ww, hh); };
    R(bx + 1, by, w - 2, h, "#2a1a12"); R(bx, by + 1, w, h - 2, "#2a1a12");
    R(bx + 1, by + 1, w - 2, h - 2, "#fbf3df"); R(bx + 1, by + h - 3, w - 2, 2, "#e8dcc0");
    const tx = Math.max(bx + 4, Math.min(bx + w - 8, x - 2));
    R(tx, by + h - 1, 5, 2, "#2a1a12"); R(tx + 1, by + h - 1, 3, 1, "#fbf3df"); R(tx + 1, by + h + 1, 2, 2, "#2a1a12");
    c.fillStyle = "#3b2416"; c.fillText(text, bx + 5, by + h / 2 + 0.5);
    c.restore();
  }
})();
