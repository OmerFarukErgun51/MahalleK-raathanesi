// Nostalji renk tonu: tüm sahnenin üstünde tam ekran ColorRect.
// Sıcaklık + sararma (sepya) + vinyet + film greni + sınırlı palet.
shader_type canvas_item;

uniform sampler2D ekran : hint_screen_texture, filter_nearest;
uniform float sicaklik : hint_range(0.0, 1.0) = 0.25;   // turuncuya kayma
uniform float sararma : hint_range(0.0, 1.0) = 0.25;    // sepya karışımı
uniform float vinyet : hint_range(0.0, 1.0) = 0.3;      // kenar kararması
uniform float gren : hint_range(0.0, 0.2) = 0.04;       // film greni
uniform float renk_seviyesi : hint_range(4.0, 64.0) = 24.0; // kanal başına ton sayısı
uniform vec2 piksel_boyu = vec2(960.0, 540.0);          // oyunun iç çözünürlüğü
uniform vec3 golge_rengi : source_color = vec3(0.24, 0.16, 0.20); // gölgeler kahve-moraya

float rastgele(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void fragment() {
	vec2 uv = floor(SCREEN_UV * piksel_boyu) / piksel_boyu + 0.5 / piksel_boyu;
	vec3 r = texture(ekran, uv).rgb;

	// Sıcaklık: kırmızıyı kaldır, maviyi indir
	r *= vec3(1.0 + 0.10 * sicaklik, 1.0 + 0.03 * sicaklik, 1.0 - 0.12 * sicaklik);

	// Sararma: sepya ile karıştır
	float l = dot(r, vec3(0.299, 0.587, 0.114));
	vec3 sepya = vec3(l * 1.07, l * 0.86, l * 0.62);
	r = mix(r, sepya, sararma);

	// Gölgeleri sıcak koyu tona çek
	r = mix(golge_rengi, r, smoothstep(0.0, 0.35, l) * 0.35 + 0.65);

	// Vinyet: basamaklı (piksel hissi bozulmasın)
	vec2 d = SCREEN_UV - 0.5;
	float v = 1.0 - vinyet * floor(smoothstep(0.25, 0.75, length(d * vec2(1.0, 0.8))) * 6.0) / 6.0;
	r *= v;

	// Film greni: piksel başına, yavaş değişen
	float g = rastgele(floor(SCREEN_UV * piksel_boyu) + floor(TIME * 12.0)) - 0.5;
	r += g * gren;

	// Sınırlı palet
	r = floor(r * renk_seviyesi + 0.5) / renk_seviyesi;
	COLOR = vec4(clamp(r, 0.0, 1.0), 1.0);
}
