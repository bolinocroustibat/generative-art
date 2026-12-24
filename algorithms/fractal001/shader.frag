precision highp float;

uniform sampler2D tex0;
uniform vec2 texelSize;
uniform sampler2D grad;
varying vec2 vTexCoord;

// Perturbed Mandelbrot set, colored by escape time through a gradient strip
void main(void) {
	vec2 center = vec2(0.2, 0.9);
	float scale = 1.2;

	// Origin at the bottom-left corner, +Y up, the square view centered on the canvas
	vec2 size = 1.0 / texelSize;
	vec2 uv = vec2(vTexCoord.x, 1.0 - vTexCoord.y);
	vec2 position = (uv - 0.5) * size / min(size.x, size.y) + 0.5;

	vec2 c;
	c.x = 1.3333 * (position.x - 0.5) * scale - center.x;
	c.y = (position.y - 0.5) * scale - center.y;

	vec2 z = c;
	float count = 0.0;
	for (int i = 0; i < 100; i++) {
		float x = (z.x * z.x - z.y * z.y) + c.x;
		float y = (z.y * z.x + z.x * z.y) + c.y;
		x = mix(x, cos(x * 80.2), 0.01);
		if ((x * x + y * y) > 4.0) break;
		z.x = x;
		z.y = y;
		count += 1.0;
	}

	gl_FragColor = vec4(texture2D(grad, vec2(count / 100.0, 0.0)).rgb, 1.0);
}
