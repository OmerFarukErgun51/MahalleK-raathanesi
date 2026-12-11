# Mahalle Kıraathanesi

Piksel sanatlı 2D kıraathane işletme oyunu. Çay doldurma ve tost hazırlama gibi istasyon mini oyunlarını dekorasyon ve dükkân genişletmeyle birleştirir. Oyun **Unity**'de geliştiriliyor.

## Unity 2D · Parsel zemini

1. Bu proje klasörünü Unity Hub'a ekle ve Unity **6000.6.9f1** ile aç.
2. Project panelinde **Assets → Scenes → ParselDunyasi** sahnesini aç. **Play** modunda fare tekerleğini çevirerek imlecin gösterdiği noktaya yakınlaş veya uzaklaş. Tekerleğe basılı tutup sürükleyerek haritada gezin. Çim parseline sol tıklayarak seç.
3. **Parsel Izgarası**, XY düzleminde 1×1 birimlik hücrelere sahip. Mahalle 96×76 parsel. Kamera, kıraathane arsasını ve sokağı 38° eğimli V açısıyla gösterir. Yollar 4 parsel genişliğindedir.
4. **Assets → Materials → ParselZemini** malzemesinden çim, asfalt ve kaldırım renklerini değiştirebilirsin. Parsel sınırlarını görmek için **Parsel Çizgisi Genişliği** değerini artır.

Kıraathane 36×24 parsellik çim arsanın üst köşesindedir. Dükkânın 12×8 adet 1×1 zemin parseli çimle aynı seviyededir. Play modunda sol alttan **Kaplama Dükkânı**'nı aç. Zemin veya Duvar sekmesindeki önizleme kartlarından bir kaplama seçip uygulamak istediğin parçalara sol tıkla. Zeminde desenli karo, altıgen karo, mermer, dama, mozaik ve hasır parke bulunur. Duvar seçenekleri arasında taş örgü, kemerli panel, tuğla, çıtalı ahşap, çizgili duvar kâğıdı ve seramik bulunur. **Varsayılan** seçiliyken tıklanan parça ilk görünümüne döner. Kaplamalar Play oturumu boyunca görünür. **Assets → Materials** altında üst duvar, sol duvar ve parkenin renkleri ve dokuları ayrı malzemelerden ayarlanır.

Arsanın kaldırımı üst ve sol duvarın dış kenarına kadar gelir. Ana karakterin önlük rengi ve gölge ışığı **Assets → Materials → AnaKarakter** malzemesinden ayarlanır.

**Play** modunda **WASD** veya **ok tuşları** ana karakteri ekran yönlerine göre hareket ettirir. Dükkânın açık kenarlarından girip çıkabilirsin.

**Mobilya** sekmesinden masa veya sandalye seçip dükkânın boş zemin parseline sol tıkla. Her mobilya bir 1×1 parsel kaplar. Katalog kartı veya yerleştirilmiş bir mobilya seçiliyken fare tekerleğiyle dört yön arasında dön. Taşımak için mobilyaya çift tıkla. Mobilya fareyi takip eder ve boş bir parsele tek tıklayınca oraya oturur. **Esc** taşımayı iptal eder. **Kaldır** ile mobilyayı kaldırabilirsin. Mobilyalar Play oturumu boyunca görünür.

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
