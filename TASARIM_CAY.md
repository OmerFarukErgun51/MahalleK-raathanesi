# Çay Ocağı Tasarımı

Çay kıraathanenin kalbi. Hedef: çay doldurmak tek bir dokunuş değil, **bir ocağı yönetmek** olsun. Kısa vadede beceri (doğru rengi tutturmak), uzun vadede plan (demi ne zaman tazelemeli?) gerekir.

Web'de oynanır: `web/oyun/` (`js/cay.js`, `js/salon.js`). Eski tek dokunuşlu çaya dönmek için `salon.js` içinde `CFG.cayV2 = false`.

## 0. Referans: gerçek kıraathane çay ocağı

Kullanıcının gönderdiği fotoğraftaki ocak oyuna şöyle uyarlandı:

| Gerçekte | Oyunda |
|---|---|
| Paslanmaz çelik kazan | Kazan suyu (0–1) ve sıcaklığı |
| Üstte 4 demlik | 4 yuva: başta 2 demlik açık, 2'si kilitli (ileride açılır). Her demliğin kendi stoğu ve tazeliği var. |
| Önde termometre | Su sıcaklığı. Yeşil bölge (90° üstü) kaynıyor demek. |
| Yanda su seviye borusu | Kazandaki su miktarı |
| Musluk | Bardağa su musluktan akar |
| Alttaki kırmızı düğmeli ocak | Kazanı ısıtır; su eklenince soğur, yeniden kaynar |

## 1. Döngü

```
Demle (8 sn) → Taze → Dinlenmiş → Bayat
                 │
     her bardakta demlik azalır (~12 bardak)
                 │
Bardak: dem dök → su ekle → şeker koy → servis
```

## 2. Aşama 1: web'de oynanıyor

**Ocak (V2.1, fotoğraftan sonra)**
- Bir demlik seçilir ve ondan dökülür. Seçmek için demliğe tıklanır ya da 1–4 tuşlarına basılır. Oyun açılınca en taze dolu demlik seçili gelir.
- **DEMLE** düğmesi ya da R: seçili demliği demler, içinde kalan dem dökülür. Bayat demliği tazelemenin yolu budur. Biri demlenirken diğerinden dökülebilir.
- **Kazan suyu:**
  - Her bardak kazandan biraz su eksiltir.
  - Kazan biterse su akmaz.
  - **SU EKLE** düğmesi ya da W kazanı doldurur, ama soğuk su karışınca kazan soğur ve yeniden kaynaması zaman alır.
  - Kaynamamış suyla (90°'nin altı) yapılan çay "ılık" olur: −1 yıldız.
- **Ocak göstergesi (salonda):** Her demlik için küçük bir dikey çubuk var. Su azsa, soğuksa ya da hazır demlik yoksa uyarı yanıp söner.
- Ayarlar: `demlik` 2, `yuva` 4, `kapasite` 2.4 (demlik başına ~8 bardak), `suBardak` 0.1, `soguk` 20°, `isinma` 6°/sn, `ilik` 90°.

**Demlik (ocak yönetimi)**
- Gün başında demlik dolu ve taze.
- Her bardak, içine dökülen dem kadar demliği azaltır. Bir demlik yaklaşık 12 tavşan kanı eder; demli çay daha çok, açık çay daha az dem harcar.
- Demlik bitince ocakta **"Çay demle"** çıkar. Demlenme 8 saniye sürer, bu sırada çay dökülemez. Müşteri beklerken demlik bitmesin diye önceden plan yapılmalı.
- Döküm sırasında demlik boşalırsa akış durur ve "Demlik boşaldı" uyarısı çıkar.
- **Tazelik:**
  - Taze: ilk 45 saniye.
  - Dinlenmiş: 45 ile 80 saniye arası. Renk biraz koyulaşır.
  - Bayat: 80 saniyeden sonra. Renk belirgin koyulaşır ve bardak 1 yıldız kaybeder.
  - Bayat demi atıp yeniden demlemek oyuncunun kararı: zaman mı, kalite mi?
- **Ocak göstergesi:** Ocağın üstündeki çubuk iki görünümde de var.
  - Kalan dem miktarı.
  - Renk tazeliği gösterir: yeşil taze, sarı dinlenmiş, kahverengi bayat.
  - Demlenirken mavi çubuk ve buhar çıkar.
  - Demlik boşsa kırmızı "!" yanıp söner.

**Sipariş**
- Renk seçenekleri: Açık, Tavşan kanı, Demli.
- Şeker: şekersiz (%40), 1 şeker (%35) ya da 2 şeker (%25).
- Şeker sayısı üst şeritte "▪▪" olarak, müşteri balonunda da küçük küpler olarak görünür.

**Bardak (mini oyun)**
- **DEM** (D) ve **SU** (S) düğmelerine basılı tutulur.
- **ŞEKER** (A): her tıklamada tabağa bir küp eklenir. 3'ten sonra küpler geri alınır.
- **Renk şeridi:** Altın çerçeve istenen rengi, beyaz ibre bardaktaki rengi gösterir. Bayat dem koyulaştırdığı için oyuncu daha az dem dökerek dengeleyebilir.
- **Demlik çubuğu:** Kalan dem ve tazelik. Sipariş kartında "Demlik: Taze · ~9 bardak" yazar.

**Puan (yıldız)**
- 3 yıldız: renk ±0.04 ve doluluk ±0.05 içinde.
- 2 yıldız: renk ±0.08 ve doluluk ±0.10 içinde.
- 1 yıldız: daha uzaktaysa.
- 0 yıldız: bardak taşarsa ya da yarıdan az doluysa.
- Yanlış şeker: −1 yıldız (en az 1 kalır).
- Bayat dem: −1 yıldız (en az 1 kalır).
- Sonuç ekranında sebepler yazar: "2 şeker istemişti, 1 koydun", "Dem bayatmış".

**Deneme (dükkân kapalı)**
- Rastgele bir sipariş gelir, şeker de dahil.
- Demlik "deneme · dolu" sayılır ve azalmaz.

## 3. Aşama 2: sonraki adım (öneri)

1. **Tepsi ve grup siparişi:** "Masa 3'e dört çay!" gibi siparişler.
   - Tepsiye 4 bardak sıralanır, her biri doldurulur.
   - Tek servisle götürülür.
   - Hız bonusu.
2. ~~Semaver suyu~~ (yapıldı: kazan suyu ve termometre)
3. **Bardak stoğu ve bulaşık:**
   - Raf 8 temiz bardakla başlar.
   - Boş bardaklar masalarda birikir, toplanıp yıkanır.
   - Bardak biterse çay verilemez. Bu, mevcut kir sistemine bağlanır.
4. **Müdavim alışkanlıkları:**
   - "Hasan amca hep 2 şekerli tavşan kanı içer."
   - Ezberlenirse bahşiş artar.

## 4. Aşama 3: ilerleme ve açılımlar

| Açılım | Şart | Etki |
|---|---|---|
| Büyük demlik | Mahalle kahvesi | ~18 bardak |
| 3. ve 4. demlik yuvası | itibar ünvanları | Ocaktaki kilitli yuvalar açılır |
| Çırak | para | Açık çayları kendisi doldurur (2 yıldız sabit) |
| Bitki çayları (ıhlamur, adaçayı) | itibar | Yeni sipariş türleri, ayrı demlik |
| Kulplu bardak / duble | itibar | Doluluk çizgisi farklı, fiyat yüksek |
| Bakır semaver (dekor) | para | Su daha hızlı kaynar, keyif puanı |

## 5. Ayar sayıları (`salon.js` → `CFG.cay`)

| Ayar | Değer | Anlamı |
|---|---|---|
| `kapasite` | 2.4 | Demlik başına dem (bardak başına ~0.3) |
| `demleme` | 8 | Demlenme süresi (sn) |
| `taze` / `bayat` | 45 / 80 | Tazelik eşikleri (sn) |
| `dinlenmisKoyu` / `bayatKoyu` | 0.02 / 0.06 | Rengi koyulaştırma |
| `seker` | [0.4, 0.35, 0.25] | Şekersiz / 1 / 2 olasılığı |
| `bos` | 0.12 | Bu dem miktarının altında demlik "boş" sayılır |
