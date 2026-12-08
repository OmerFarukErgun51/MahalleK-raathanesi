# Mahalle Kıraathanesi: Açık Dünya ve Parsel Tasarımı

> **Durum (2026-12-07):** Bu plan **ileride** uygulanacak. Şimdilik oyun parsel öncesi hâlinde: tek parça salon, tek zemin, düz duvarlar (`web/oyun/`). Parselli ve açık dünyalı çalışan deneme sürümü `web/oyun_parsel_acikdunya/` klasöründe yedekli.
> **Geri bildirim:** Dükkânın duvarı ve zemini kare kare bölünmüş görünmesin, tek parça dursun. Duvarlar bu kadar büyük olmasın.

Bu belge oyunun nereye büyüyeceğini anlatır. Web prototipi (`web/oyun/`) bu planın ilk adımlarını deniyor. Asıl oyun Godot'ta yapılacak.

## 1. Temel fikir

- Oyun bir **mahalle haritasında** geçer. Harita **parsellere** bölünmüştür: **1 parsel = 1 kare**. Dünyadaki her şey (yol, kaldırım, ağaç, bina, dükkân eşyası) parsel sayısıyla tanımlanır.
- Oyuncu tek bir dükkânla başlar. Dükkân, oyuncunun sahip olduğu parsellerden oluşur.
- Büyüme **parsel parsel** olur: dükkâna bitişik (yan yana, üst ya da alt) bir parsel satın alınır, duvar o yöne açılır.
- Her parselin kendi zemini vardır. Zemin döşeme, duvar ve süsleme parsel üzerinden yapılır.
- Kamera izometriktir (Cafeland tarzı). Dükkân dışındaki sokaklar, komşu arsalar ve binalar her zaman görünür, yani dünya "açık"tır.

## 2. Parsel modeli

Haritadaki her parsel şu bilgileri taşır:

| Alan | Açıklama | Prototipte |
|---|---|---|
| konum | parsel ızgarasında (px, py) | var |
| sahip | oyuncu / komşu / belediye / satılık | sadece oyuncu ve satılık |
| tür | iç salon, bahçe/teras, mutfak, depo, sokak, park… | sadece iç salon |
| zemin | parke, dama, mozaik… | var (parsel başına) |
| fiyat | bölgeye ve sahip olunan parsel sayısına göre | 20 + başlangıçtan sonraki her parsel için +1 |
| kilit | yıldız, gün ya da itibar şartı | yok |

**Satın alma kuralları**
- Sadece dükkâna bitişik parsel alınır, dükkân hep tek parça kalır.
- Yeni parselin zemini oyuncunun son seçtiği zemin olur.
- Duvarlar otomatik çizilir: sahip olunan bir karenin kuzeyi ya da batısı dükkân değilse oraya duvar gelir.
- Kapı, en alttaki parsel sırasının en sağdaki parselinde durur.
- İleride kapının yeri seçilebilir, birden çok kapı olabilir.

**Eşya boyutları (parsel)**

| Eşya | Parsel |
|---|---|
| Çay ocağı | 2 (2×1) |
| Tost tezgâhı | 2 (2×1) |
| Masa | 1 |
| Sandalye | 1 |
| Halı | 3×3 (zemin katmanı, üstüne eşya konur) |
| Ev / apartman / dükkân (dünya) | 2×2 … 4×4 |
| Ağaç, lamba, bank | 1 |

## 3. İlerleme (oyuncunun yolculuğu)

| Aşama | Alan | Açılan | Hedef |
|---|---|---|---|
| 1. Köşe kahvesi | 12×8 = 96 parsel, 2 masa | çay ocağı, tost tezgâhı | ilk müdavimler, 3 yıldızlı günler |
| 2. Mahalle kahvesi | ~150 parsel | 3. parselden sonra okey masaları, oralet | itibar kazanmak |
| 3. Kıraathane | tüm arsa (24×12) + **bahçe parselleri** (açık hava, çardak, çınar) | Türk kahvesi, nargile köşesi (isteğe bağlı) | yaz/kış farkı |
| 4. Köşe başı | sokak karşısındaki parseller açılır | ikinci dükkân (fırın / simitçi) ya da **depo** parseli | tedarik zinciri |
| 5. Mahallenin kalbi | birden çok bina, park, meydan | turnuvalar (okey, tavla), etkinlik günleri | mahalle itibarı |

**Kilit açma kaynakları**
- **Para:** parseller ve eşyalar.
- **Yıldız / itibar:** yeni parsel bölgeleri, yeni ürünler.
- **Müdavimler:** düzenli gelen karakterler. Her biri bir şey öğretir ya da ister: "Hasan amca bahçe isterse bahçe parseli açılır."

## 4. Açık dünya katmanları

1. **Dükkân içi:** şu anki oyun (servis, mini oyunlar, dekor).
2. **Sokak:** müşteriler sokaktan gelir. Kaldırımda bekleyen kuyruk ve hava durumu burada görünür.
3. **Mahalle:** komşu dükkânlar, satılık arsalar, park. Oyuncu (garson ya da patron) dükkândan çıkıp gezebilir.
   - Tedarikçiden malzeme alınabilir.
   - Rakip kahveye bakılabilir.
   - Etkinlikler bulunabilir.
4. **Şehir haritası (çok sonra):** başka mahallelere şube açmak.

**Kamera ve performans (Godot için)**
- Her parsel bir **chunk** olur. Sadece ekrana yakın parseller çizilir ve simüle edilir.
- Sahip olunan parseller tam simülasyonla çalışır (müşteri, sipariş). Uzaktaki parseller "uyur", sadece özet durumu tutulur.
- Zemin TileMap'te parsel başına 4×4 hücre olur. Duvarlar parsel kenarından otomatik üretilir (web'deki kuralın aynısı).

## 5. Prototipte bugün olanlar (web/oyun)

- **Dünya 60×42 parsel**, parsel parsel üretiliyor:
  - Yollar (iki şeritli, şerit çizgili), kaldırımlar, yaya geçidi.
  - 8 ada: evler, apartmanlar, bakkal/fırın tipi dükkânlar, park (ağaç, bank), sokak lambaları.
- Bizim arsa ortadaki adada, 24×12 parsel. Dükkân 12×8 parselle başlıyor.
- **Hareketli dünya:**
  - Kaldırımlarda yayalar, yollarda arabalar ve taksiler.
  - **Müşteriler sokaktan gelir:** kaldırımın ucundan kapıya yürür. Çıkınca sokağa dönüp uzaklaşırlar.
- **Kamera (izometrik):**
  - Açılışta dükkânı ve önündeki sokağı gösterir.
  - Tekerlekle yakınlaştırılır. Sağ tuşla ya da boş yerde sol tuşla sürükleyince kayar.
  - **C** tuşu kamerayı ortalar.
- **Dekor → Genişlet:**
  - Bitişik parsele dokun ya da sürükleyerek parsel parsel satın al.
  - "Sağa 1 sütun" ve "Aşağı 1 sıra" düğmeleriyle toplu alım.
- **Dekor → Zemin:** zemin seç, parsel parsel döşe (sürükleyerek). "Tüm parsellere döşe" düğmesi de var.
- Dükkân kapalıyken çay ocağı ve tost tezgâhı **deneme** için kullanılabilir. Sonuç sayılmaz.

## 6. Sıradaki adımlar (öneri sırası)

1. **Parsel türü: bahçe/teras.** Açık hava zemini, duvarsız, çit ile ayrılır. Yaz günlerinde daha çok müşteri gelir.
2. **Kamera kaydırma ve yakınlaştırma** (izometrik). Daha büyük bir mahalle ızgarası, örneğin 12×8 parsel.
3. **Sokakta gelen müşteriler.** Müşteriler kaldırımdan yürüyerek kapıya gelir; kuyruk oluşur.
4. **Komşu parseller.** Komşu binalar çizilir, bazıları sonra satılığa çıkar.
5. **Kilit şartları.** Parsel fiyatlarına bir de yıldız/itibar şartı eklenir.
6. **Godot'a taşıma planı.** Parsel = chunk sahnesi. Kayıt yapısı aynen korunur: `parcels{"px,py": zemin}`, eşyalar kare koordinatında.
