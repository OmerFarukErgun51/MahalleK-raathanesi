// Dekor modunda seçili eşyanın 1 piksellik altın çerçevesi (sprite'ın kendi materyali).
// Sprite kenarına en az 1 piksel boşluk bırakılmalı.
shader_type canvas_item;

uniform vec4 cerceve_rengi : source_color = vec4(0.949, 0.776, 0.427, 1.0);
uniform bool acik = true;
uniform float nabiz : hint_range(0.0, 1.0) = 0.35;     // hafif yanıp sönme

void fragment() {
	vec4 r = texture(TEXTURE, UV);
	if (acik && r.a < 0.5) {
		vec2 p = TEXTURE_PIXEL_SIZE;
		float komsu = texture(TEXTURE, UV + vec2(p.x, 0.0)).a + texture(TEXTURE, UV - vec2(p.x, 0.0)).a
			+ texture(TEXTURE, UV + vec2(0.0, p.y)).a + texture(TEXTURE, UV - vec2(0.0, p.y)).a;
		if (komsu > 0.0) r = vec4(cerceve_rengi.rgb, 1.0 - nabiz * (0.5 + 0.5 * sin(TIME * 5.0)));
	}
	COLOR = r;
}
