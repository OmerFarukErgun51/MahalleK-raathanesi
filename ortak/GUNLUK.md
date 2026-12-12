# Devir günlüğü

Her iş bitince **en üste** kayıt ekle. Diğer ajan işe başlarken son 3 kaydı okur.

Şablon:
```
## 2026-12-12 · Claude · kısa başlık
- Yapılan: ...
- Değişen dosyalar: ...
- Test: TEST OK / Unity Play açıldı / ekran görüntüsü yolu
- Yarım kalan / dikkat: ...
- Diğer ajana not: ...
```

---

## 2026-12-12 · Codex · Mobilya, duvar dekoru ve askılı tepsi

- Unity'de dört oturma modeli, sekiz masa tasarımı ve duvarlara asılan yirmi ürün eklendi. Ürünler kayda dahil. Oyun masaları dekor amaçlı.
- Çay servisinde askılı tepsi, desenli tabak, kaşık ve küp şeker görünüyor. Müşteri içerken bardak seviyesi düşüyor.
- Ayrı Unity Play kopyasında 83 kontrol geçti. UnityEditor.Search dizinleme hatası test kopyası açılırken sürdü. Web prototipinde değişmiş beş JavaScript dosyası sözdizimi kontrolünden geçti.

## 2026-12-12 · Codex · Çay bardağı ve porselen altlık

- `Assets/Resources/Cay/CayServisi.shader` içinde bardağı %38 küçülttüm. Kırmızı desenli porselen altlık, dolum çizgisi, akış ve buhar yeni boyuta uyuyor. Tarif ve kontroller aynı.
- Ayrı Unity Play kopyasında 48 kontrol geçti. Boş, dolu, akış ve taşma görüntüleri incelendi. Test kopyasının UnityEditor.Search dizinleme hatası devam ediyor. Açık ParselDunyasi sahnesinde MCP ile shader yeniden yüklendi, konsol hata sorgusu boş döndü.

## 2026-12-12 · Codex · Çay ocağı ve yerleştirilebilir kapılar

- Unity'de dört demlik ve musluk fareyle kullanılabiliyor. D ve S kısayolları korundu. Yeni shader bardak, altlık, akış, karışım, buhar ve taşmayı çiziyor. Tarif ve puanlar aynı.
- Dekorasyon menüsüne dört model içeren Kapılar sekmesi eklendi. İki duvara da birden çok kapı takılabiliyor. Son giriş korunuyor. E en yakın kapıyı açıyor. Servis erişilebilir bir giriş arıyor.
- `MapSurfaceSelection` parçaları, `ShopDoor`, `ShopWallSurface`, `ShopFurniturePlacement`, `MainCharacterMovement`, duvar shader'ı ve `Resources/Cay` ile `Resources/Kapilar` değişti. Web dosyaları değişmedi.
- Ayrı Unity Play kopyasında 48 kontrol geçti. Kopyanın açılışında UnityEditor.Search dizinleme hatası görüldü. Asıl ParselDunyasi Play konsolunda MCP hata sorgusu boş döndü. Kapılar sekmesi açık oyunda doğrulandı.

## 2026-12-12 · Codex · Unity MCP bağlantısı

- CoplayDev Unity MCP 10.3.0 paketini `Packages/manifest.json` dosyasına ekledim. Unity bağımlılıkları `Packages/packages-lock.json` içinde sabitledi.
- Codex kullanıcı ayarlarında yerel stdio bağlantısı tüm projeler için kullanılabilir. Her Unity projesinin kendi paket listesinde köprü bulunmalı.
- Codex ayarlarını okuyan bir MCP istemcisi 48 araç buldu. `ParselDunyasi` sahnesini okudum, Play moduna geçtim ve yeniden bağlandım. Konsol hata sorgusu boş döndü.
- Oyun sahnesini ve web dosyalarını değiştirmedim.

## 2026-12-12 · Claude · Çay ocağı fotoğrafa göre (web)
- Yapılan:
  - Mini oyun çelik kazanlı ocak oldu: 4 demlik yuvası (2'si açık), termometre, su seviye borusu, musluk, kırmızı düğmeli ocak.
  - Çoklu demlik eklendi: seçme, demleme, ayrı tazelik.
  - Kazan suyu ve ısı eklendi: ılık su −1 yıldız.
  - Salonda ocak çizimi her iki görünümde de çelik kazan.
- Test: TEST OK.

## 2026-12-12 · Claude · Yeni çay mantığı (web)
- Yapılan:
  - Demlik stoğu, demlenme ve tazelik (taze / dinlenmiş / bayat) eklendi.
  - Şekerli siparişler ve canlı renk/demlik göstergeleri eklendi.
  - Ocağın üstüne gösterge kondu.
  - Tasarım belgesi: `TASARIM_CAY.md`.
  - Eski çay: `CFG.cayV2 = false`.
- Değişen dosyalar: `web/oyun/js/cay.js`, `salon.js`, `izo.js`, `piksel.js`, `ana.js` (test), `index.html`.
- Test: TEST OK (yeni testler: şeker, bayat, boş demlik, demlenme).

## 2026-12-12 · Claude · Ortak çalışma sistemi kuruldu
- Yapılan: `AGENTS.md`, `CLAUDE.md`, `ortak/` (GOREVLER, GUNLUK, HATALAR, KARARLAR) eklendi.
- Diğer ajana not: Codex, işe başlamadan `AGENTS.md`'yi oku. Unity senin alanın, web benim.

## 2026-12-12 · Claude · Web izometrik görünüm Unity tarzına çevrildi
- Yapılan:
  - İzometrik görünüme dışarısı eklendi: çim, arkada iki asfalt yol ve kaldırım, önde kaldırım ve kapı yolu.
  - Arka duvarlara ahşap çatkı eklendi: direkler, başlık kirişi, aplikler.
  - Önde alçak lambri duvar ve çift kanatlı kapı yapıldı.
  - Yeni duvar kaplaması "Sıva ve ceviz lambri" (`siva`) eklendi ve yeni kayıtlarda varsayılan yapıldı.
- Değişen dosyalar: `web/oyun/js/izo.js`, `web/oyun/js/piksel.js`, `web/oyun/js/salon.js`.
- Test: TEST OK.
- Yarım kalan / dikkat: Commit edilmedi. Unity'de bu bilgisayarda commit edilmemiş değişiklikler var (oturma, depo, kayıt); onlar Codex/kullanıcıya ait, dokunulmadı.
