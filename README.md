# Mahalle Kıraathanesi

Piksel sanatlı 2D kıraathane işletme oyunu. Çay doldurma ve tost hazırlama gibi istasyon mini oyunlarını dekorasyon ve dükkân genişletmeyle birleştirir. Oyun **Unity**'de geliştiriliyor.

[Geliştirme sırası ve deneme adımları](GELISTIRME.md)

## Unity 2D · Parsel zemini

1. Bu proje klasörünü Unity Hub'a ekle ve Unity **6000.6.9f1** ile aç.
2. Project panelinde **Assets → Scenes → ParselDunyasi** sahnesini aç. **Play** modunda fare tekerleğini çevirerek imlecin gösterdiği noktaya yakınlaş veya uzaklaş. Tekerleğe basılı tutup sürükleyerek haritada gezin. Çim parseline sol tıklayarak seç.
3. **Parsel Izgarası**, XY düzleminde 1×1 birimlik hücrelere sahip. Mahalle 96×76 parsel. Kamera, kıraathane arsasını ve sokağı 38° eğimli V açısıyla gösterir. Yollar 4 parsel genişliğindedir.
4. **Assets → Materials → ParselZemini** malzemesinden çim, asfalt ve kaldırım renklerini değiştirebilirsin. Parsel sınırlarını görmek için **Parsel Çizgisi Genişliği** değerini artır.

Unity, **Game** önizlemesini pencereye otomatik sığdırır. Dükkâna yakınlaşmak için oyun alanında fare tekerleğini kullan.

Kıraathane 36×24 parsellik çim arsanın üst köşesindedir. Dükkânın 12×8 adet 1×1 zemin parseli çimle aynı seviyededir. Play modunda sol alttan **Dekorasyon** menüsünü aç. Zemin veya Duvar sekmesindeki önizleme kartlarından bir kaplama seçip uygulamak istediğin parçalara sol tıkla. Zeminde desenli karo, altıgen karo, mermer, dama, mozaik ve hasır parke bulunur. Duvar seçenekleri arasında taş örgü, kemerli panel, tuğla, çıtalı ahşap, çizgili duvar kâğıdı ve seramik bulunur. **Varsayılan** seçiliyken tıklanan parça ilk görünümüne döner. **Assets → Materials** altında üst duvar, sol duvar ve parkenin renkleri ve dokuları ayrı malzemelerden ayarlanır.

Arsanın kaldırımı üst ve sol duvarın dış kenarına kadar gelir. Ana karakterin önlük rengi ve gölge ışığı **Assets → Materials → AnaKarakter** malzemesinden ayarlanır.

**Play** modunda **WASD** veya **ok tuşları** ana karakteri ekran yönlerine göre hareket ettirir. Dükkânın açık kenarlarından girip çıkabilirsin.

**Mobilya** sekmesinden masa veya sandalye seçip dükkânın boş zemin parseline sol tıkla. Masa ve sandalye 1×1, çay ocağı 2×1 parsel kaplar. Tekerlek ocağı da çevirir. Yeşil alan uygun, kırmızı alan dolu veya sınır dışıdır. Sandalyeyi fare tekerleğiyle parsel ızgarasının dört yönüne (−Y, −X, +Y, +X) döndürebilirsin. Taşımak için mobilyaya çift tıkla. Mobilya fareyi takip eder ve boş bir parsele tek tıklayınca oraya oturur. **Esc** taşımayı iptal eder. **Kaldır** ile mobilyayı kaldırabilirsin.

Sandalyelere müşteriler oturur. İşletmeci ayakta servis yapar. Mobilyaya çift tıklayarak dükkânı açmadan taşıyabilir, sağ tıklayıp **Depoya kaldır** ile depoya koyabilirsin. Mobilya kataloğu depodaki adedi gösterir ve yerleştirme sırasında önce depodan kullanır. Zemin ve duvar kaplamaları, mobilya konumları ve depo otomatik olarak bu bilgisayara kaydedilir.

**Mobilya** içinde masa ve ocak, oturma grubu ve oyun masaları ayrı listelenir. Bir model seçip aynı türden mevcut eşyaya tıklayarak görünümünü değiştirebilirsin. Okey, iskambil, tavla, bilardo ve karambol masaları şimdilik dekor amaçlıdır.

**Kapılar** sekmesinden bir model seçip iki duvardan birine tıkla. Mevcut kapıya tıklarsan modeli değişir. En az bir giriş kalmalıdır. Yakındaki kapıyı **E** ile açıp kapatabilirsin.

**Duvar Dekoru** sekmesinden bir askı, pano veya tablo seçip istediğin duvar bölümüne tıkla. Her bölüm bir eşya alır. **Kaldır** ile eşyayı kaldırınca duvar kaplaması korunur.

## Unity'de çay servisi

1. Boş dükkânda **Hazır düzen kur** ile iki masa, sekiz sandalye ve bir çay ocağı ekleyebilirsin. Mevcut dükkânda **Dekorasyon → Mobilya** bölümünden çay ocağı yerleştir. Sandalye bitişik masaya baksın. Kapıdan sandalyeye ve ocağa yol bırak.
2. Servis kapalıyken ocağa yaklaşıp **E** ile pratik yapabilirsin. Deneme kasayı etkilemez. **Dükkânı aç** ile müşteri kabulü başlar.
3. Sipariş gelince ocağa yaklaş ve **E** tuşuna bas. **D** ile dem, **S** ile su ekle. Ekrandaki düğmeleri de basılı tutabilirsin. Altın çizgi %86 doluluğu gösterir.
4. **Enter** veya **Boşluk** ile sonucu gör. İkinci kez basarak tepsiye al. **Esc** hazırlamayı iptal eder. Masanın veya oturan müşterinin yanında **E** ile servis et.
5. Müşteri çayını bitirince 10 TL ve yıldız başına 3 TL bahşiş öder. Kasa otomatik kaydedilir. **Servisi bitir** ile müşteri çıktıktan sonra tekrar dekorasyon yapabilirsin.

## Web prototipi

- `web/oyun/index.html` dosyasını tarayıcıda aç. Kurulum gerekmez, düz JavaScript.
- Dosyalar (`js/`):
  - `piksel.js`: çizimler
  - `salon.js`: kayıt, ızgara, müşteriler, gün döngüsü
  - `cay.js`, `tost.js`: mini oyunlar
  - `dekor.js`: dekor modu
  - `izo.js`: izometrik görünüm
  - `ana.js`: girdi, HUD, demo ve test
- **Görünüm:** Üstten ya da izometrik. **V** tuşu ile geçilir.
- **Dekor (dükkân kapalıyken):**
  - Eşyaya tıkla: seçilir. Döndür, Kaldır ve Hepsine bu model düğmeleri alttaki panelde.
  - Basılı tutup sürükle ya da çift tıkla: taşınır.
  - Tekerlek ya da R: döndürür.
  - Çay ocağı ve tost tezgâhı da taşınabilir.
- **Deneme:** Dükkân açılmadan çay ocağı ve tost tezgâhı denenebilir, sonuç sayılmaz.
- **Test:** `index.html#test` uçtan uca testi çalıştırır, sonuç sekme başlığına yazılır (`TEST OK …` ya da `HATA …`).
- **Önizleme:** `#demo=salon|buyuk|dekor|yeni|sec|tasi|sus|cay|tost|karakter`. Sonuna `&iso` eklenirse izometrik açılır.
- **Ayarlar:** `MK.CFG` (`salon.js`). `freeMode: true` olduğu sürece her şey bedava (deneme).
- **Kayıt:** Tarayıcının localStorage'ında (`mk_save`). Bilgisayar değişince kayıt taşınmaz.
- **İleride:** Parsel parsel açık dünya fikri `TASARIM_ACIK_DUNYA.md` dosyasında. Çalışan deneme sürümü `web/oyun_parsel_acikdunya/` klasöründe. Şimdilik aktif değil.

## Eski Unity prototipi

Mobil için yatay ekranlı, sabit çapraz kameralı low-poly 3D Unity prototipi. Dükkânda sekiz iç masa, dört kaldırım masası, çay ve kahve ocağı, tost tezgâhı, tatlı vitrini, kasa ve bulaşık bölümü bulunur.

## Oyna

- Unity Hub ile bu klasörü aç. Unity 6000.6.9f1 içinde `Assets/Scenes/Mahalle.unity` sahnesini açıp Play'e bas.
- Telefonda sol alandaki sanal analogla hareket et. Sağdaki düğmeyle yakındaki işi yap. Bilgisayarda WASD veya ok tuşlarıyla hareket et ve E ile etkileş.
- Masadan siparişi al, ilgili istasyonda hazırla ve masaya servis et. Müşteri hesabı isteyince fişi kasaya götür. Kirli tabakları toplayıp bulaşık bölümünde yıka.
- Aynı Wi‑Fi ağında tek cihaz **Wi-Fi odası aç** seçeneğini kullansın. Diğerleri ekranda yazan IPv4 adresini girip **Katıl** seçeneğini kullansın. Oda sahibi dahil en fazla dört oyuncu aynı vardiyayı paylaşır. Bağlantı TCP 47521 üzerinden çalışır.

## Mobil derleme

- Android için Unity Hub üzerinden editöre **Android Build Support**, **Android SDK & NDK Tools** ve **OpenJDK** modüllerini ekle. Projeyi açıp **Mahalle → Android test APK oluştur** menüsünü kullan. Yol `Builds/Android/Mahalle.apk`.
- iOS için Unity’nin iOS modülü ve macOS’ta Xcode gerekir. Projenin yatay ekran ayarı ile yerel ağ izni açıklaması hazır.

Mağaza yayını ve internet üzerinden eşleştirme prototipin sonraki aşamalarıdır.
