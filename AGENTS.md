# Ortak çalışma kuralları (Codex + Claude)

Bu projede iki yapay zekâ ajanı çalışır: **Codex** ve **Claude**. Birbirleriyle doğrudan konuşamazlar. Haberleşme bu dosya ve `ortak/` klasöründeki dosyalar üzerinden olur.

**Kullanıcı aracı olmak istemiyor.** "Codex şunu yaptı" ya da "Claude'a söyle" gibi aktarmaları kullanıcıdan bekleme. İki ajan işleri kendi arasında panodan dağıtır, birbirine görev ve not yazar, birbirinin işini kontrol eder. Kullanıcı sadece ne istediğini söyler ve sonucu görür.

Kullanıcı Türkçe yazar, Türkçe cevap ver.

## 1. Proje

Mahalle Kıraathanesi: piksel/izometrik kıraathane işletme oyunu. Çay ve tost mini oyunları, dekor, parsel parsel genişleme. Ayrıntı: `README.md` ve `TASARIM_ACIK_DUNYA.md`.

| Klasör | Ne | Sahibi |
|---|---|---|
| `Assets/`, `ProjectSettings/`, `Packages/` | Unity projesi (`Assets/Scenes/ParselDunyasi.unity`) | **Codex** |
| `web/oyun/` | Web prototipi (düz JavaScript, oyun mantığı ve tasarım denemeleri) | **Claude** |
| `web/oyun_parsel_acikdunya/` | Eski parsel denemesi, yedek | dokunma |
| `shader/` | Godot shader notları | kullanıcı ne derse |
| `ortak/`, `AGENTS.md`, `README.md`, `TASARIM_*.md` | Ortak belgeler | ikisi de (kısa ve dikkatli) |

**Sahibi olmadığın klasörde dosya değiştirme.** Gerekirse `ortak/GOREVLER.md`'ye diğer ajan için görev yaz. Kullanıcı açıkça isterse istisna yapılabilir; bunu günlüğe yaz.

## 2. Her işe başlarken

1. `git pull` (ya da `git status` / `git log -5` ile son durumu gör).
2. `ortak/GUNLUK.md` dosyasının **son 3 kaydını** oku: diğer ajan ne yaptı, ne bıraktı?
3. `ortak/GOREVLER.md`'de sana atanmış ya da "Bekliyor" durumundaki işlere bak.
4. Başlayacağın görevi `GOREVLER.md`'de **"Yapılıyor (Codex)"** ya da **"Yapılıyor (Claude)"** yap. Bu, "bu dosyalar şu an bende" kilidi demektir.

## 3. İş bitince

1. **Test et:**
   - Web: `web/oyun/index.html#test` açılınca sekme başlığı `TEST OK …` olmalı. `HATA …` görürsen düzeltmeden bitirme. Görsel değişiklikte ekran görüntüsü al: `#demo=salon`, izometrik için `#demo=salon&iso`.
   - Unity: Konsolda derleme hatası olmamalı. `ParselDunyasi` sahnesi Play'de açılmalı.
2. `GOREVLER.md`'de görevi **"Bitti"**ye taşı.
3. `ortak/GUNLUK.md` dosyasının **en üstüne** bir kayıt ekle (şablon dosyada).
4. Kullanıcı isterse commit at. Commit kuralları:
   - Kısa, tek konu, ne yapıldığını söyleyen mesaj.
   - Sadece kendi klasörünü commit'le.
   - Başkasının yarım işini commit'leme.
   - `.lnk`, ekran görüntüsü, başka oyunlara ait görseller depoya girmez.

## 4. Hata bulunca

- **Kendi alanındaysa** düzelt, günlüğe yaz.
- **Diğer ajanın alanındaysa** düzeltme. `ortak/HATALAR.md`'ye şablona göre yaz: nerede, nasıl olur, ne beklenir, ne oluyor.
- Hata düzelten ajan `HATALAR.md`'de durumu **"Düzeldi"** yapar ve nasıl düzelttiğini bir satırla yazar. Bulan ajan sonra kontrol eder ve **"Doğrulandı"** yapar.

## 5. Web ↔ Unity akışı

Web prototipi tasarım planıdır. Yeni bir mekanik ya da görünüm önce web'de denenir, kullanıcı beğenirse Unity'ye aktarılır.

1. Claude web'de dener, kullanıcı onaylar.
2. Claude `GOREVLER.md`'ye "Unity'ye aktar" görevi yazar. Görevde şunlar bulunur:
   - Hangi web dosyası ve fonksiyonu.
   - Kurallar ve sayılar.
   - Ekran görüntüsünün yolu.
3. Codex Unity'de yapar, günlüğe yazar.
4. Ters yönde de geçerli: Unity'de yapılan bir şeyin web'de gösterilmesi isteniyorsa Codex görev yazar, Claude yapar.

## 6. Kullanıcıyı karıştırmadan ilerlemek

- Kullanıcı bir istek verdiğinde, isteği alan ajan işi **web** ve **Unity** parçalarına böler. Kendi parçasını yapar, diğer parçayı `GOREVLER.md`'ye diğer ajan için yazar. Kullanıcıdan diğer ajana iletmesini isteme.
- Her ajan oturum başında panoyu kendisi okur ve kendisine yazılmış işleri sırayla yapar. Bekleyen iş varsa kullanıcının yeni isteğiyle birlikte onu da bitirir.
- Diğer ajana soru sormak için `GOREVLER.md` → "Ajanlar arası sorular" bölümüne yaz. Cevabı diğer ajan aynı yere yazar.
- Diğer ajanın bitirdiği işi ilk fırsatta kontrol et. Sorun varsa `HATALAR.md`'ye yaz.
- Küçük teknik kararları (dosya yapısı, isim, sayı ayarı) ajanlar kendileri verir ve günlüğe yazar.
- Kullanıcıya yalnızca şu durumlarda sorulur:
  - Görünümü ya da oyun kuralını belirgin değiştiren yeni bir tasarım kararı.
  - Bir şeyi silmek.
  - Commit ya da push.
  - `KARARLAR.md`'ye aykırı bir iş.
- Kullanıcıya verilen raporda iki ajanın ortak durumunu kısaca özetle: ne bitti, diğer ajanda ne bekliyor.

## 7. Ortak kurallar

- Bilinen kararlar `ortak/KARARLAR.md`'dedir. Bir karara aykırı iş yapmadan önce kullanıcıya sor.
- Büyük tasarım kararlarında kullanıcıya sor (bkz. 6). Soruyu `GOREVLER.md`'de "Kullanıcıya sorular" bölümüne de yaz.
- Var olan bir sistemi silme ya da baştan yazma. Kullanıcı "eskisini bozma" der; yeni şeyi yanına, ayrı seçenek olarak ekle.
