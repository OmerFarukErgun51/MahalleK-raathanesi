// Pencereden düşen ışık huzmesi + süzülen toz zerreleri. Pencerenin önünde, zemine doğru genişleyen ColorRect.
shader_type canvas_item;
render_mode blend_add;

uniform vec4 isik_rengi : source_color = vec4(1.0, 0.925, 0.706, 1.0);
uniform float guc : hint_range(0.0, 0.5) = 0.1;
uniform float acilma : hint_range(0.0, 1.0) = 0.35;     // aşağıda ne kadar genişler
uniform vec2 piksel_boyu = vec2(80.0, 60.0);
uniform float toz : hint_range(0.0, 1.0) = 0.5;

float rastgele(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void fragment() {
	vec2 uv = floor(UV * piksel_boyu) / piksel_boyu;
	float yari = 0.25 + acilma * uv.y;                   // yamuk huzme
	float ic = step(abs(uv.x - 0.5), yari);
	float a = ic * guc * (1.0 - uv.y * 0.6);
	// Toz: seyrek, yavaş süzülen tek pikseller
	vec2 hucre = floor(vec2(uv.x * piksel_boyu.x, uv.y * piksel_boyu.y + TIME * 4.0));
	float z = step(0.996 - toz * 0.004, rastgele(hucre)) * ic;
	COLOR = vec4(isik_rengi.rgb, a + z * 0.35);
}
