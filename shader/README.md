# Görsel shader mantığı

Mahalle Kıraathanesi'nin görsel kimliği: **sıcak, hafif sararmış, eski fotoğraf havasında piksel sanatı.** Bu klasör o havayı veren shader'ları ve nasıl birleştiğini tutar. Hedef Godot 4 (`godot/*.gdshader`). Web prototipi ileride aynı mantığı canvas üzerinde taklit edebilir.

## Katmanlar (çizim sırası)

| # | Katman | Shader | Nereye takılır |
|---|---|---|---|
| 1 | Zemin + parsel kiri | `zemin_kir.gdshader` | Zemin TileMap katmanı |
| 2 | Eşyalar, karakterler | yok (düz sprite) | Y-sort düğümü |
| 3 | Seçim çerçevesi | `secim_cerceve.gdshader` | Dekor modunda seçili sprite |
| 4 | Semaver buharı | `buhar.gdshader` | Çay ocağının üstünde küçük ColorRect |
| 5 | Lamba ışığı | `lamba_isigi.gdshader` | Her lamba için ColorRect, `blend_add` |
| 6 | Pencere ışık huzmesi | `pencere_isik.gdshader` | Pencere önünde ColorRect, `blend_add` |
| 7 | Nostalji renk tonu | `nostalji_renk.gdshader` | En üstte tam ekran ColorRect (CanvasLayer) |

## Kurallar

1. **Piksel kalır, kayma olmaz.** Her shader UV'yi `piksel_boyu` ızgarasına yuvarlar (`floor(uv * boyut) / boyut`). Işık, buhar ve kir de piksel piksel görünür; yumuşak geçiş yerine basamaklı geçiş (`bant` sayısı) kullanılır.
2. **Sınırlı palet.** Son katman renkleri `renk_seviyesi` adımına yuvarlar. Sahnedeki her şey aynı sıcak palete oturur.
3. **Sıcak ışık, soğuk gölge.** Işık katmanları turuncu-sarı ekler (`#ffe296`). Nostalji katmanı gölgeleri hafif kahve-moraya çeker.
4. **Hareket yavaş ve az.** Lamba titremesi %3–5, buhar yavaş yükselir, toz zerreleri ağır süzülür. Göz yormaz.
5. **Tek ayar noktası.** Tüm uniform'lar Türkçe ve `hint_range` ile; tasarımcı Inspector'dan oynar. Gün içi değişim (sabah serin, akşam sıcak) sadece `nostalji_renk` uniform'larını tween ederek yapılır.

## Parsel kiri mantığı

- Her parselin bir **kir değeri** vardır: 0 temiz, 1 çok kirli. Oyun mantığı bunu tutar (müşteri oturdukça, yürüdükçe artar; garson silince sıfırlanır).
- Değerler, **1 piksel = 1 parsel** olan küçük bir görüntüye yazılır (`kir_haritasi`, örneğin 24×12, filtre: nearest). Her değişimde sadece o piksel güncellenir: `Image.set_pixel` + `ImageTexture.update`.
- Shader, zeminin dünya konumundan parseli bulur, kir değerini okur, gürültüden **leke maskesi** üretir: kir arttıkça leke eşiği düşer, leke büyür. Lekeler parselin içinde kalır, komşu parsele taşmaz.
- Leke türü parsele göre değişir (çay halkası, ayak izi, kırıntı), hepsi `parsel_tohumu` ile sabit: aynı parsel hep aynı lekeyi büyütür, titreme olmaz.

## Gün içi ton önerisi

| Saat | `sicaklik` | `sararma` | `vinyet` |
|---|---|---|---|
| Sabah | 0.15 | 0.20 | 0.25 |
| Öğle | 0.25 | 0.25 | 0.25 |
| Akşam | 0.55 | 0.40 | 0.40 |
| Kapanış | 0.70 | 0.50 | 0.55 |

## Godot'ta kurulum özeti

1. Proje ayarı: `rendering/textures/canvas_textures/default_texture_filter = Nearest`, pencere `stretch/mode = viewport`, temel çözünürlük 960×540.
2. Zemin TileMapLayer → Material → `zemin_kir.gdshader`; `kir_haritasi`'na kodla üretilen ImageTexture atanır.
3. En üste CanvasLayer (layer 10) → tam ekran ColorRect → `nostalji_renk.gdshader`.
4. Işık ColorRect'lerinin materyalinde `render_mode blend_add` zaten tanımlı; sadece boyut ve konum verilir.
