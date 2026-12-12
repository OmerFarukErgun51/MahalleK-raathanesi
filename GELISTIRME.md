# Mahalle Kıraathanesi geliştirme sırası

Aktif sahne `Assets/Scenes/ParselDunyasi.unity`. Oynanış ve tuşlar [README](README.md) içinde.

| Aşama | Mevcut durum | Kontrol veya sonraki hedef |
|---|---|---|
| 1. Parsel, duvar ve kapı | Çalışıyor | Açılır kapının önüne yeni mobilya konamaz. |
| 2. Masa ve sandalye | İlk sürüm | Ayrı ölçekler ve dört yön var. Oturma pozları her yönde görsel kontrol edilecek. |
| 3. Müşteri görünümleri | İlk sürüm | Üç isim ve renk aynı karakter çizimlerini kullanıyor. Ayrı yüz ve kıyafetler hazırlanacak. |
| 4. Rota ve oturma | İlk sürüm | Bir müşteri kapıdan girer, ulaşabildiği masaya dönük sandalyeyi seçer. Sırada eşzamanlı müşteriler için yer ayırma var. |
| 5. Çay ocağı | Çalışıyor | Dört demlikli çelik kazan iki parsel kaplar. Açık, tavşan kanı ve demli çay hedefleri sırasıyla %22, %35 ve %50 dem içerir. |
| 6. Kasa | İlk sürüm | İlk kasa 1.000 TL. Çay bedeli ve bahşiş kalıcıdır. Dekorasyon şimdilik ücretsiz. |
| 7. Dekorasyon | İlk sürüm | Mobilyalar taşınabilir, döndürülebilir ve depoya alınabilir. Çay ocağı iki parseli işaretler. |
| 8. Vardiya | İlk sürüm | 07.00–24.00 arasında oyun içi bir saat 30 saniye sürer. Çay hazırlarken saat durur. |
| 9. Masa oyunları | Plan | İki kişilik tavla ve dört kişilik okey grupları için önce koltuk rezervasyonu kur. |
| 10. Mahalle ve ekonomi | Plan | Müdavimler, stoklar, günlük giderler ve mahalle olaylarını ekle. |
| 11. Personel ve büyüme | Plan | Garson görevleri, çaycı ve bitişik arsa genişletmesini bağla. |
| 12. Birlikte işletme | Plan | Ortak sipariş ve kasa için eski LAN prototipini ayrı bir testte değerlendir. |

## Sürüm kontrolü

- Eski iki ürünlü depoyu aç. Ürün sayılarını doğrula. 2×1 için yeri kalmayan eski ocağı depoda kontrol et.
- Ocağı dört yönde dene. İkinci hücreye eşya koymayı, duvar dışına döndürmeyi ve taşıma sırasında Esc ile geri dönmeyi dene.
- Denemede bardağı taşıracak kadar su ekle. Sonuç sıfır yıldız olmalı ve kasa değişmemeli.
- Müşteri girerken kapının önünde dur. Kenara çekilince geçiş devam etmeli. Eşikte servisi bitirince müşteri geri dönmeli.
- Tam kıvamında çayı servis et. Kasa yalnız bir kez 19 TL artmalı. İkinci müşteri sipariş verdiğinde servisi kapat. Ödenmemiş sipariş kasayı etkilememeli.
- Gece son müşterinin çıkışından sonra yerleşim kilidi kalkmalı ve ortam aydınlanmalı.
