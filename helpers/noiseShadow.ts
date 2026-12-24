import type p5 from "p5"

// Grain shader for flat shapes with per-vertex colors: each pixel's alpha is scaled
// by 1 to 2 from a hash of its screen position, shifted by the "displace" uniform.
// Also shared rings with an alpha gradient from the inner to the outer radius.

const vertexSource = `precision mediump float;

attribute vec3 aPosition;
attribute vec4 aVertexColor;

uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;

varying vec4 vertColor;

void main() {
	gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(aPosition, 1.0);
	vertColor = aVertexColor;
}
`

const fragmentSource = `precision mediump float;

varying vec4 vertColor;

uniform float displace;

float rand(vec2 co) {
	return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
	vec4 color = vertColor;
	color.a = min(1.0, vertColor.a * (1.0 + pow(rand((gl_FragCoord.xy + displace) * 0.001), 1.2)));
	// p5 blends premultiplied colors
	gl_FragColor = vec4(color.rgb * color.a, color.a);
}
`

export const createNoiseShadowShader = (p: p5): p5.Shader =>
	p.createShader(vertexSource, fragmentSource)

// A new color with the given alpha, leaving the source untouched
export const withAlpha = (p: p5, c: p5.Color, alpha: number): p5.Color =>
	p.color(p.red(c), p.green(c), p.blue(c), alpha)

type RingOptions = {
	// Number of segments the full turn is split into
	res: number
	// Draw one segment every `step` (1 draws a closed ring)
	step?: number
	// Angle of the first segment
	angle?: number
}

// A ring of quads from radius r1 (color c1) to radius r2 (color c2)
export const gradientRing = (
	p: p5,
	x: number,
	y: number,
	r1: number,
	r2: number,
	c1: p5.Color,
	c2: p5.Color,
	{ res, step = 1, angle = 0 }: RingOptions,
): void => {
	if (res <= 0) return
	p.beginShape(p.QUADS)
	for (let i = 0; i < res; i += step) {
		const a1 = (p.TAU * i) / res + angle
		const a2 = (p.TAU * (i + 1)) / res + angle
		p.fill(c1)
		p.vertex(x + Math.cos(a1) * r1, y + Math.sin(a1) * r1)
		p.vertex(x + Math.cos(a2) * r1, y + Math.sin(a2) * r1)
		p.fill(c2)
		p.vertex(x + Math.cos(a2) * r2, y + Math.sin(a2) * r2)
		p.vertex(x + Math.cos(a1) * r2, y + Math.sin(a1) * r2)
	}
	p.endShape()
}
