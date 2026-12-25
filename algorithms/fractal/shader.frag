precision highp float;

uniform sampler2D tex0;
uniform vec2 texelSize;
varying vec2 vTexCoord;

// The view: the complex point at the center, the span of the short side, a rotation
uniform vec2 center;
uniform float span;
uniform float angle;
// The perturbation that bends the Mandelbrot set: x = mix(x, cos(x * frequency), amount)
uniform float frequency;
uniform float amount;
uniform float iterations;
// The palette as a cyclic gradient, walked `bands` times over the escape times
const int MAX_COLORS = 16;
uniform vec3 colors[MAX_COLORS];
uniform float colorCount;
uniform float bands;
uniform float offset;
uniform vec3 insideColor;

const int MAX_ITERATIONS = 400;

vec3 paletteColor(float t) {
	float v = fract(t) * colorCount;
	float index = floor(v);
	float next = mod(index + 1.0, colorCount);
	vec3 a = colors[0];
	vec3 b = colors[0];
	for (int i = 0; i < MAX_COLORS; i++) {
		if (float(i) == index) a = colors[i];
		if (float(i) == next) b = colors[i];
	}
	return mix(a, b, fract(v));
}

// Perturbed Mandelbrot set, colored by escape time through the palette
void main(void) {
	// +Y up, the short side spans `span`, the view centered on the canvas
	vec2 size = 1.0 / texelSize;
	vec2 uv = vec2(vTexCoord.x, 1.0 - vTexCoord.y);
	vec2 position = (uv - 0.5) * size / min(size.x, size.y);
	float s = sin(angle);
	float co = cos(angle);
	vec2 c = center + span * vec2(co * position.x - s * position.y, s * position.x + co * position.y);

	vec2 z = c;
	float count = 0.0;
	for (int i = 0; i < MAX_ITERATIONS; i++) {
		if (float(i) >= iterations) break;
		float x = (z.x * z.x - z.y * z.y) + c.x;
		float y = 2.0 * z.x * z.y + c.y;
		x = mix(x, cos(x * frequency), amount);
		if ((x * x + y * y) > 4.0) break;
		z = vec2(x, y);
		count += 1.0;
	}

	vec3 color = count >= iterations ? insideColor : paletteColor(count / iterations * bands + offset);
	gl_FragColor = vec4(color, 1.0);
}
