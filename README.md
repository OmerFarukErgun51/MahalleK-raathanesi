# Mahalle Kıraathanesi

Piksel sanatlı kıraathane işletme oyunu. PlateUp tarzı istasyon mini oyunları (çay doldurma, tost hazırlama) ile Cafeland tarzı dekor ve genişletme bir arada. Asıl oyun **Godot**'ta yapılacak. Şu an tasarım ve oyun mantığı web prototipinde kuruluyor.

## Web prototipi (aktif)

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
