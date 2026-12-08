// Sarkıt lamba ışığı: lambanın altına konan ColorRect. Basamaklı (bantlı) halka, hafif titreme.
shader_type canvas_item;
render_mode blend_add;

uniform vec4 isik_rengi : source_color = vec4(1.0, 0.886, 0.588, 1.0);
uniform float guc : hint_range(0.0, 1.0) = 0.3;
uniform float bant : hint_range(2.0, 12.0) = 5.0;      // kaç basamakta söner
uniform float titreme : hint_range(0.0, 0.1) = 0.04;
uniform vec2 piksel_boyu = vec2(180.0, 150.0);         // ColorRect'in piksel boyu
uniform vec2 kaynak = vec2(0.5, 0.08);                 // ışığın çıktığı nokta (UV)

void fragment() {
	vec2 uv = floor(UV * piksel_boyu) / piksel_boyu;
	vec2 d = (uv - kaynak) * vec2(1.0, 1.35);
	float a = 1.0 - clamp(length(d) / 0.75, 0.0, 1.0);
	a = floor(a * bant) / bant;
	float t = 1.0 + titreme * (sin(TIME * 7.3) * 0.6 + sin(TIME * 13.1) * 0.4);
	COLOR = vec4(isik_rengi.rgb, a * a * guc * t);
}
