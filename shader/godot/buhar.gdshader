// Semaver / çay bardağı buharı: küçük ColorRect (ör. 16x32). Piksel piksel yükselen, kıvrılan duman.
shader_type canvas_item;

uniform vec2 piksel_boyu = vec2(16.0, 32.0);
uniform float hiz : hint_range(0.1, 3.0) = 0.7;
uniform float kivrim : hint_range(0.0, 0.5) = 0.18;
uniform float yogunluk : hint_range(0.0, 1.0) = 0.6;
uniform vec4 buhar_rengi : source_color = vec4(1.0, 1.0, 1.0, 1.0);

float rastgele(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float gurultu(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(rastgele(i), rastgele(i + vec2(1.0, 0.0)), f.x), mix(rastgele(i + vec2(0.0, 1.0)), rastgele(i + vec2(1.0, 1.0)), f.x), f.y);
}

void fragment() {
	vec2 uv = floor(UV * piksel_boyu) / piksel_boyu;
	float yukseklik = 1.0 - uv.y;                          // 0 altta, 1 tepede
	float x = uv.x - 0.5 + sin(yukseklik * 6.0 + TIME * 2.0) * kivrim * yukseklik;
	float n = gurultu(vec2(x * 6.0, uv.y * 5.0 + TIME * hiz * 3.0));
	float govde = 1.0 - smoothstep(0.05, 0.25, abs(x));     // ortada ince sütun
	float son = 1.0 - yukseklik;                           // yükseldikçe söner
	float a = step(0.55, n * govde) * son * yogunluk;
	COLOR = vec4(buhar_rengi.rgb, a);
}
