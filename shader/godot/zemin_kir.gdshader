// Parsel kiri: zemin TileMapLayer materyali.
// kir_haritasi: 1 piksel = 1 parsel, kırmızı kanal = kir (0 temiz, 1 çok kirli). Filtre nearest olmalı.
shader_type canvas_item;

uniform sampler2D kir_haritasi : filter_nearest;
uniform vec2 parsel_sayisi = vec2(24.0, 12.0);   // haritanın boyutu (sütun, sıra)
uniform float parsel_px = 32.0;                  // bir parselin piksel boyu
uniform vec2 zemin_baslangic = vec2(96.0, 96.0); // zeminin dünya konumu (sol üst)
uniform float leke_pikseli = 2.0;                // lekeler kaç piksellik bloklarla çizilir
uniform vec4 kir_rengi : source_color = vec4(0.27, 0.17, 0.10, 0.55);
uniform vec4 cay_rengi : source_color = vec4(0.55, 0.22, 0.08, 0.45);

varying vec2 dunya;

void vertex() { dunya = (MODEL_MATRIX * vec4(VERTEX, 0.0, 1.0)).xy; }

float rastgele(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gurultu(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(rastgele(i), rastgele(i + vec2(1.0, 0.0)), f.x), mix(rastgele(i + vec2(0.0, 1.0)), rastgele(i + vec2(1.0, 1.0)), f.x), f.y);
}

void fragment() {
	vec4 taban = texture(TEXTURE, UV);
	vec2 yerel = dunya - zemin_baslangic;
	vec2 parsel = floor(yerel / parsel_px);
	if (any(lessThan(parsel, vec2(0.0))) || any(greaterThanEqual(parsel, parsel_sayisi))) { COLOR = taban; }
	else {
		float kir = texture(kir_haritasi, (parsel + 0.5) / parsel_sayisi).r;
		// Parsel içi konum, leke pikseline yuvarlanmış (lekeler de piksel piksel)
		vec2 ic = floor(mod(yerel, parsel_px) / leke_pikseli) * leke_pikseli / parsel_px;
		float tohum = rastgele(parsel);
		// Genel kir: gürültü eşiği kir arttıkça düşer
		float n = gurultu(ic * 4.0 + tohum * 17.0) * 0.7 + gurultu(ic * 9.0 + tohum * 5.0) * 0.3;
		float leke = step(1.0 - kir * 0.75, n);
		// Kenarlardan 2 piksel içeride kal (komşu parsele taşma)
		vec2 kenar = min(ic, 1.0 - ic) * parsel_px;
		leke *= step(2.0, min(kenar.x, kenar.y));
		// Çay halkası: kir yüksekse bazı parsellerde
		vec2 merkez = vec2(0.3 + tohum * 0.4, 0.35 + fract(tohum * 7.3) * 0.3);
		float halka = abs(length(ic - merkez) - 0.14);
		float cay = step(halka, 0.03) * step(0.55, kir) * step(0.5, fract(tohum * 3.1));
		vec3 r = mix(taban.rgb, kir_rengi.rgb, leke * kir_rengi.a);
		r = mix(r, cay_rengi.rgb, cay * cay_rengi.a);
		COLOR = vec4(r, taban.a);
	}
}
