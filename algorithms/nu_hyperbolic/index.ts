import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Regular tilings of the hyperbolic plane by p-gons meeting q at each corner
// (1/p + 1/q < 1/2), drawn per pixel in a fragment shader. Each pixel is mapped into the
// Poincaré disc (from a disc on the page, from the upper half-plane above a horizon, or
// from a band across the page), moved by a random Möbius isometry, then folded back into
// the triangle with angles π/p, π/q and π/2 by rotations, a reflection in a spoke and
// inversions in the circle of the central polygon's edge. The fold tracks the parity of
// its reflections, the number of inversions, the parity of the corner's colour in the
// edge graph and, through the composed Möbius map, the centre of the polygon the pixel
// came from, which picks its colour. Each seed picks p and q, the model and the framing
// (one disc, several discs laid on the paper, a disc cropped large, a half-plane, a band),
// a colouring (random per polygon, by ring of polygons, by a field around the disc, or
// two colours like a kaleidoscope) and a decoration measured in hyperbolic distances:
// flat polygons, bands parallel to the edges, Truchet arcs that join across polygons into
// long curves, stars, rosettes around the corners or a web of nested polygons. Lines keep
// a constant hyperbolic width and are anti-aliased with the pixel's hyperbolic size;
// polygons smaller than a pixel fade into the mean colour toward the rim. The page is
// paper with grain, and the discs cast soft shadows.

const VERTEX_SOURCE = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`

const MAX_DISCS = 8
const MAX_COLORS = 8

const FRAGMENT_SOURCE = `#version 300 es
precision highp float;
precision highp int;
out vec4 outColor;

const float PI = 3.14159265359;
uniform vec2 uRes;
uniform float uUnit;
uniform int uModel;
uniform int uSS;
uniform float uP;
uniform int uPEven;
uniform float uC;
uniform float uR;
uniform vec2 uV;
uniform float uRho;
uniform float uHalfEdge;
uniform float uOV;
uniform int uNDiscs;
uniform vec3 uDisc[${MAX_DISCS}];
uniform vec4 uMob[${MAX_DISCS}];
uniform vec2 uOrigin;
uniform float uAngle;
uniform float uScale;
uniform vec3 uCol[${MAX_COLORS}];
uniform int uNCol;
uniform vec3 uInk;
uniform vec3 uLineColor;
uniform vec3 uPaper;
uniform vec3 uMean;
uniform int uColorMode;
uniform int uDecor;
uniform float uLineW;
uniform float uSpokeW;
uniform float uBands;
uniform float uShade;
uniform vec4 uStar;
uniform float uTruchetW;
uniform float uTruFill;
uniform vec4 uArc;
uniform float uFieldK;
uniform float uFieldM;
uniform float uSeed;
uniform vec2 uShadowOff;
uniform float uShadowBlur;
uniform float uRimW;

vec2 cmul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 cconj(vec2 a) { return vec2(a.x, -a.y); }
vec2 cdiv(vec2 a, vec2 b) {
	float d = dot(b, b);
	return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / d;
}
float hash21(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32 + uSeed);
	return fract(p.x * p.y);
}
float hypDist(vec2 z, vec2 w) {
	float t = length(z - w) / length(vec2(1.0, 0.0) - cmul(cconj(w), z));
	return 2.0 * atanh(min(t, 0.999999));
}
float cover(float signedDist, float px) {
	return smoothstep(-px, px, signedDist);
}
vec3 colorAt(int i) {
	int k = i % uNCol;
	if (k < 0) k += uNCol;
	return uCol[k];
}

// Colour of the point z of the Poincaré disc, whose pixel measures pxH in hyperbolic units
vec3 hyper(vec2 z, float pxH, float shift) {
	float sector = 2.0 * PI / uP;
	vec2 ma = vec2(1.0, 0.0);
	vec2 mb = vec2(0.0);
	vec2 mc = vec2(0.0);
	vec2 md = vec2(1.0, 0.0);
	bool flip = false;
	int aCount = 0;
	int total = 0;
	vec2 e2 = vec2(cos(sector), sin(sector));
	vec2 cc = vec2(uC, 0.0);
	float r2 = uR * uR;
	float k2 = r2 - uC * uC;
	for (int i = 0; i < 200; i++) {
		float k = floor(atan(z.y, z.x) / sector);
		if (k != 0.0) {
			vec2 e = vec2(cos(-k * sector), sin(-k * sector));
			z = cmul(e, z);
			ma = cmul(e, ma);
			mb = cmul(e, mb);
			aCount += int(abs(k));
		}
		if (atan(z.y, z.x) > sector * 0.5) {
			z = cmul(e2, cconj(z));
			ma = cmul(e2, cconj(ma));
			mb = cmul(e2, cconj(mb));
			mc = cconj(mc);
			md = cconj(md);
			flip = !flip;
			total++;
		}
		vec2 d = z - cc;
		float dd = dot(d, d);
		if (dd >= r2) break;
		z = cc + r2 * d / dd;
		vec2 a = cconj(ma);
		vec2 b = cconj(mb);
		vec2 c = cconj(mc);
		vec2 dm = cconj(md);
		ma = uC * a + k2 * c;
		mb = uC * b + k2 * dm;
		mc = a - uC * c;
		md = b - uC * dm;
		float s = max(max(length(ma), length(mb)), max(length(mc), length(md)));
		ma /= s;
		mb /= s;
		mc /= s;
		md /= s;
		flip = !flip;
		total++;
	}
	// Centre of the polygon the point came from
	vec2 centre = cdiv(-mb, ma);
	if (flip) centre = cconj(centre);
	float h = hash21(floor(centre * 211.0 + 0.5) + shift * 7.31);
	float h2 = hash21(floor(centre * 173.0 + 0.5) + 19.7 + shift);
	float distC = 2.0 * atanh(min(length(centre), 0.999999));
	int n = uNCol;
	int i0 = 0;
	if (uColorMode == 0) {
		i0 = int(floor(h * float(n)));
	} else if (uColorMode == 1) {
		// Rings of polygons around the centre of the disc
		i0 = int(floor(distC / (2.0 * uRho) + 0.5));
	} else if (uColorMode == 2) {
		float a = atan(centre.y, centre.x) / (2.0 * PI);
		i0 = int(floor(a * uFieldK + distC * uFieldM + h * 0.6));
	} else {
		i0 = 0;
	}
	i0 += int(shift);
	int i1 = i0 + 1 + int(floor(h2 * float(max(n - 1, 1))));
	vec3 base = colorAt(i0);
	vec3 alt = colorAt(i1);
	float par = float(total % 2);
	if (uColorMode == 3) {
		base = colorAt(int(shift) + int(par));
		alt = colorAt(int(shift) + 2 + int(par));
	}

	// Distances in the fundamental triangle
	float zz = dot(z, z);
	float den = max(1.0 - zz, 1e-7);
	vec2 dc = z - cc;
	float dE = asinh(abs(dot(dc, dc) - r2) / (uR * den));
	float dO = 2.0 * atanh(min(sqrt(zz), 0.999999));
	vec2 rayN = vec2(-sin(sector * 0.5), cos(sector * 0.5));
	float dB = asinh(2.0 * abs(dot(z, rayN)) / den);
	float dA = asinh(2.0 * abs(z.y) / den);
	float px = pxH;
	vec3 col = base;

	if (uDecor == 1) {
		// Bands parallel to the edges
		float f = dE / uRho * uBands;
		float tri = abs(fract(f) - 0.5) * 2.0;
		float e = px / uRho * uBands;
		col = mix(base, alt, smoothstep(0.5 - e, 0.5 + e, tri));
	} else if (uDecor == 2 || uDecor == 4) {
		// Truchet arcs around alternate corners, or rosettes around every corner
		float dV = hypDist(z, uV);
		float dV2 = hypDist(z, cconj(uV));
		bool odd = aCount % 2 == 1;
		bool bit = h2 > 0.5;
		bool both = uDecor == 4 || uPEven == 0;
		float rad = uHalfEdge;
		float dist = 1e9;
		float inside = 0.0;
		if (both || odd != bit) {
			dist = min(dist, abs(dV - rad));
			inside = max(inside, cover(rad - dV, px));
		}
		if (both || odd == bit) {
			dist = min(dist, abs(dV2 - rad));
			inside = max(inside, cover(rad - dV2, px));
		}
		float w = uTruchetW * uRho;
		col = mix(base, mix(base, alt, 0.6), inside * uTruFill);
		float band = cover(w - dist, px);
		float edge = cover(w * 0.22 + px * 0.5 - abs(dist - w), px);
		vec3 arc = mix(alt, uArc.rgb, uArc.w);
		col = mix(col, arc, band);
		col = mix(col, uLineColor, edge * step(0.001, uLineW + 0.001));
	} else if (uDecor == 3) {
		// Star with arms to the corners and to the middles of the edges
		float s0 = uStar.x * uRho - dO;
		float s1 = uStar.y * uRho * (1.0 - dO / (uOV * 0.98)) - dB;
		float s2 = uStar.z * uRho * (1.0 - dO / (uRho * uStar.w)) - dA;
		float s = max(s0, max(s1, s2));
		col = mix(base, alt, cover(s, px));
		float lw = max(uLineW, 0.02) * uRho * 0.6;
		col = mix(col, uLineColor, cover(lw - abs(s), px));
	} else if (uDecor == 5) {
		// Web of nested polygons and spokes
		float f = dE / uRho * uBands;
		float g = abs(fract(f + 0.5) - 0.5) * uRho / uBands;
		float lw = 0.025 * uRho;
		col = mix(base, alt, step(0.5, fract(f * 0.5)) * 0.35);
		col = mix(col, uLineColor, cover(lw - g, px) * 0.8);
	}
	if (uSpokeW > 0.0) {
		float sw = uSpokeW * uRho;
		col = mix(col, uLineColor, cover(sw - min(dA, dB), px) * 0.7);
	}
	col *= 1.0 - uShade * par;
	if (uLineW > 0.0) {
		float lw = uLineW * uRho;
		col = mix(col, uLineColor, cover(lw - dE, px));
	}
	// Polygons smaller than a pixel melt into the mean colour
	float fine = 1.0 - smoothstep(0.25, 1.1, pxH / uRho);
	return mix(uMean * (1.0 - uShade * 0.5), col, fine);
}

vec2 mobius(vec2 z, vec4 m) {
	vec2 a = m.xy;
	vec2 w = cdiv(z - a, vec2(1.0, 0.0) - cmul(cconj(a), z));
	return cmul(vec2(cos(m.z), sin(m.z)), w);
}

vec3 sampleAt(vec2 s) {
	vec2 uv = s / uRes;
	float vig = length(uv - 0.5);
	vec3 col = uPaper * (1.04 - vig * 0.22);
	vec3 shadowCol = uPaper * 0.55 + uInk * 0.12;
	if (uModel == 0) {
		for (int i = 0; i < ${MAX_DISCS}; i++) {
			if (i >= uNDiscs) break;
			vec3 disc = uDisc[i];
			float sd = length(s - disc.xy - uShadowOff) - disc.z;
			float sh = 1.0 - smoothstep(-uShadowBlur, uShadowBlur, sd);
			col = mix(col, shadowCol * (col / max(uPaper, vec3(0.05))), sh * 0.45);
			float d = length(s - disc.xy);
			if (d < disc.z + uRimW + 2.0) {
				vec2 z = (s - disc.xy) / disc.z;
				float zz = min(dot(z, z), 0.999999);
				if (dot(z, z) < 0.999999) {
					float pxH = 2.0 / (disc.z * (1.0 - zz));
					vec3 hc = hyper(mobius(z, uMob[i]), pxH, uMob[i].w);
					col = mix(col, hc, clamp(disc.z - d + 0.5, 0.0, 1.0));
				}
				col = mix(col, uInk, cover(uRimW - abs(d - disc.z), 0.7) * 0.9);
			}
		}
		return col;
	}
	vec2 ds = s - uOrigin;
	vec2 dir = vec2(cos(uAngle), sin(uAngle));
	vec2 w = vec2(dot(ds, dir), dot(ds, vec2(sin(uAngle), -cos(uAngle)))) / uScale;
	vec2 sw = vec2(dot(ds - uShadowOff, vec2(sin(uAngle), -cos(uAngle)))) / uScale;
	if (uModel == 1) {
		// Upper half-plane above the horizon w.y = 0
		float sh = 1.0 - smoothstep(-uShadowBlur, uShadowBlur, sw.x * uScale);
		col = mix(col, shadowCol * (col / max(uPaper, vec3(0.05))), sh * 0.45);
		if (w.y > 0.0) {
			vec2 z = cdiv(w - vec2(0.0, 1.0), w + vec2(0.0, 1.0));
			float pxH = 1.0 / (uScale * w.y);
			vec3 hc = hyper(mobius(z, uMob[0]), pxH, uMob[0].w);
			col = mix(col, hc, clamp(w.y * uScale + 0.5, 0.0, 1.0));
		}
		col = mix(col, uInk, cover(uRimW - abs(w.y * uScale), 0.7) * 0.9);
		return col;
	}
	// Band |w.y| < 1
	float sh = 1.0 - smoothstep(-uShadowBlur, uShadowBlur, (abs(sw.x) - 1.0) * uScale);
	col = mix(col, shadowCol * (col / max(uPaper, vec3(0.05))), sh * 0.45);
	float edgeDist = (1.0 - abs(w.y)) * uScale;
	if (edgeDist > 0.0) {
		vec2 u = PI * w / 2.0;
		float x = clamp(u.x, -30.0, 30.0);
		float dn = cosh(x) + cos(u.y);
		vec2 z = vec2(sinh(x), sin(u.y)) / dn;
		float pxH = (PI / 2.0) / (uScale * max(cos(PI * w.y / 2.0), 1e-6));
		vec3 hc = hyper(mobius(z, uMob[0]), pxH, uMob[0].w);
		col = mix(col, hc, clamp(edgeDist + 0.5, 0.0, 1.0));
	}
	col = mix(col, uInk, cover(uRimW - abs(edgeDist), 0.7) * 0.9);
	return col;
}

void main() {
	vec2 s = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
	vec3 col = vec3(0.0);
	float n = float(uSS * uSS);
	for (int j = 0; j < 3; j++) {
		if (j >= uSS) break;
		for (int i = 0; i < 3; i++) {
			if (i >= uSS) break;
			vec2 o = (vec2(float(i), float(j)) + 0.5) / float(uSS) - 0.5;
			col += sampleAt(s + o);
		}
	}
	col /= n;
	// Paper grain
	float g = hash21(floor(s)) - 0.5;
	float g2 = hash21(floor(s / 3.0) + 11.0) - 0.5;
	col += (g * 0.035 + g2 * 0.025);
	outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

type Uniform = {
	name: string
	set: (gl: WebGL2RenderingContext, loc: WebGLUniformLocation) => void
}

type Model = "disc" | "halfplane" | "band"
type Framing = "single" | "crop" | "fill" | "several"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let glCanvas: HTMLCanvasElement
	let gl: WebGL2RenderingContext
	let program: WebGLProgram
	let rowsDone = 0
	let rowsTotal = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
		p.noLoop()
		colors = await getColorPalette()
		createRenderer()
		seed = p.floor(p.random(999999))
		generate()
	}

	const createRenderer = (): void => {
		const density = p.pixelDensity()
		glCanvas = document.createElement("canvas")
		glCanvas.width = Math.round(p.width * density)
		glCanvas.height = Math.round(p.height * density)
		const context2 = glCanvas.getContext("webgl2", {
			alpha: false,
			antialias: false,
			preserveDrawingBuffer: true,
		})
		if (!context2) throw new Error("WebGL2 is not available")
		gl = context2
		// A context lost under load comes back empty: build the program again and redraw
		glCanvas.addEventListener("webglcontextlost", (event) =>
			event.preventDefault(),
		)
		glCanvas.addEventListener("webglcontextrestored", () => {
			initProgram()
			generate()
		})
		initProgram()
	}

	const initProgram = (): void => {
		program = linkProgram(gl, VERTEX_SOURCE, FRAGMENT_SOURCE)
		gl.useProgram(program)
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
		gl.bufferData(
			gl.ARRAY_BUFFER,
			new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
			gl.STATIC_DRAW,
		)
		const position = gl.getAttribLocation(program, "position")
		gl.enableVertexAttribArray(position)
		gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
		gl.viewport(0, 0, glCanvas.width, glCanvas.height)
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]
	const unit3 = (c: Rgb): number[] => [c[0] / 255, c[1] / 255, c[2] / 255]
	const WHITE: Rgb = [255, 255, 255]
	const BLACK: Rgb = [0, 0, 0]

	// Corner of the central polygon, at distance |V| from the centre of the unit disc
	const cornerRadius = (a: number, b: number): number => {
		const kk = Math.cos(Math.PI / b) / Math.sin(Math.PI / a)
		const r = 1 / Math.sqrt(kk * kk - 1)
		const C = kk * r
		const cosP = Math.cos(Math.PI / a)
		return C * cosP - Math.sqrt(C * C * cosP * cosP - 1)
	}

	// Pairs {p, q} with 1/p + 1/q < 1/2. Large polygons fill the disc with a few shapes, so
	// they come less often than small ones
	const pickPQ = (): [number, number] => {
		const pairs: Array<[number, number, number]> = []
		for (let a = 3; a <= 12; a++) {
			for (let b = 3; b <= 12; b++) {
				if (1 / a + 1 / b >= 0.5 - 1e-9) continue
				const v = cornerRadius(a, b)
				const weight =
					v < 0.45 ? 1 : v < 0.6 ? 0.6 : v < 0.7 ? 0.3 : v < 0.8 ? 0.08 : 0.015
				pairs.push([a, b, weight])
			}
		}
		const sum = pairs.reduce((s, x) => s + x[2], 0)
		let t = p.random(sum)
		for (const [a, b, w] of pairs) {
			t -= w
			if (t <= 0) return [a, b]
		}
		return [7, 3]
	}

	// Isometry of the disc moving the point at distance r from the centre to the centre; with
	// minA = 0 it is sometimes the identity, which keeps the polygon in the middle
	const randomMobius = (maxA: number, shift: number, minA = 0): number[] => {
		const centred = minA === 0 && p.random(1) < 0.3
		const r = centred ? 0 : minA + (maxA - minA) * p.random(1) ** 0.7
		const a = p.random(p.TWO_PI)
		return [r * Math.cos(a), r * Math.sin(a), p.random(p.TWO_PI), shift]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		context.canvas.dataset.done = "false"
		const W = glCanvas.width
		const H = glCanvas.height
		const u = H / 960

		// --- Tiling: polygon edge circle, corner and sizes of the fundamental triangle
		const [tp, tq] = pickPQ()
		const kk = Math.cos(Math.PI / tq) / Math.sin(Math.PI / tp)
		const r = 1 / Math.sqrt(kk * kk - 1)
		const C = kk * r
		const cosP = Math.cos(Math.PI / tp)
		const vLen = cornerRadius(tp, tq)
		const vx = vLen * cosP
		const vy = vLen * Math.sin(Math.PI / tp)
		const rho = 2 * Math.atanh(C - r)
		const ov = 2 * Math.atanh(vLen)
		const mx = C - r
		const tm = Math.hypot(vx - mx, vy) / Math.hypot(1 - mx * vx, -mx * vy)
		const halfEdge = 2 * Math.atanh(tm)

		// --- Colours
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkest = sorted[0]
		const lightest = sorted[sorted.length - 1]
		const ink = mix(darkest, BLACK, 0.45)
		const darkGround = p.random(1) < 0.3
		const paper = darkGround
			? mix(darkest, BLACK, 0.3)
			: mix(lightest, WHITE, 0.55)
		let tiles = sorted.length > 3 ? sorted.slice(1) : [...sorted]
		if (darkGround && tiles.length > 3)
			tiles = tiles.slice(0, -1).concat([lightest])
		tiles = [...tiles].sort(() => p.random(-1, 1)).slice(0, MAX_COLORS)
		const lightLines = darkGround ? p.random(1) < 0.6 : p.random(1) < 0.15
		const lineColor = lightLines ? mix(lightest, WHITE, 0.5) : ink
		const mean = tiles
			.reduce<Rgb>((s, c) => [s[0] + c[0], s[1] + c[1], s[2] + c[2]], [0, 0, 0])
			.map((v) => v / tiles.length) as Rgb

		// --- Pattern
		const colorMode = p.random([0, 0, 1, 1, 2, 2, 3])
		const decor: number = p.random([0, 1, 1, 2, 2, 2, 3, 3, 4, 5])
		const lineW =
			p.random(1) < 0.12 && decor !== 0
				? 0
				: p.random([0.015, 0.03, 0.05, 0.09])
		const spokeW = p.random(1) < 0.2 ? p.random(0.008, 0.02) : 0
		const shade = p.random(1) < 0.4 ? p.random(0.06, 0.22) : 0
		const bands = p.floor(p.random(2, 7)) + 0.0
		const star = [
			p.random(0.15, 0.45),
			p.random(0.15, 0.5),
			p.random(1) < 0.5 ? p.random(0.1, 0.4) : 0,
			p.random(0.6, 1),
		]
		const truchetW = p.random(0.06, 0.22)
		const truFill = p.random(1) < 0.5 ? 1 : 0
		// Arcs in one colour, so the curves read across polygons, or in each polygon's own
		const arc = [...unit3(p.random(tiles)), p.random(1) < 0.6 ? 1 : 0]
		const fieldK = p.floor(p.random(1, 7))
		const fieldM = p.random(0, 0.8)
		const lineMix = lineW > 0 ? Math.min(0.5, lineW * 4) : 0
		const meanColor = mix(mean, lineColor, lineMix)

		// --- Model and framing
		const modelRoll = p.random(1)
		const model: Model =
			modelRoll < 0.6 ? "disc" : modelRoll < 0.8 ? "halfplane" : "band"
		const discs: number[][] = []
		const mobs: number[][] = []
		let origin = [W / 2, H / 2]
		let angle = 0
		let scale = H * 0.3
		if (model === "disc") {
			const framing: Framing = p.random([
				"single",
				"single",
				"crop",
				"crop",
				"fill",
				"several",
				"several",
			])
			if (framing === "single") {
				const R = H * p.random(0.4, 0.46)
				discs.push([W * p.random(0.42, 0.58), H / 2, R])
				mobs.push(randomMobius(0.8, 0))
			} else if (framing === "crop") {
				const R = H * p.random(0.7, 1.3)
				const a = p.random(p.TWO_PI)
				const off = R * p.random(0.3, 0.85)
				discs.push([W / 2 + Math.cos(a) * off, H / 2 + Math.sin(a) * off, R])
				mobs.push(randomMobius(0.9, 0, 0.4))
			} else if (framing === "fill") {
				// The rim runs just past the corners
				const R = Math.hypot(W, H) * p.random(0.49, 0.55)
				discs.push([W / 2, H / 2, R])
				mobs.push(randomMobius(0.9, 0))
			} else {
				const target = p.floor(p.random(3, MAX_DISCS + 1))
				const overlap = p.random(1) < 0.35
				const maxR = H * p.random(0.24, 0.42)
				// The radius shrinks with the attempts, so large discs go down first
				for (let t = 0; t < 4000 && discs.length < target; t++) {
					const R = maxR * (1 - (t / 4000) * 0.7) * p.random(0.75, 1)
					const x = p.random(R * 0.7, W - R * 0.7)
					const y = p.random(R * 0.7, H - R * 0.7)
					let ok = true
					for (const d of discs) {
						const gap = Math.hypot(d[0] - x, d[1] - y) - d[2] - R
						if (overlap ? gap < -0.6 * Math.min(R, d[2]) : gap < 18 * u)
							ok = false
					}
					if (ok) discs.push([x, y, R])
				}
				discs.sort((a, b) => b[2] - a[2])
				for (let i = 0; i < discs.length; i++) {
					mobs.push(randomMobius(0.85, p.random(1) < 0.5 ? i : 0))
				}
			}
		} else if (model === "halfplane") {
			const flipped = p.random(1) < 0.3
			angle = (flipped ? Math.PI : 0) + p.random(-0.25, 0.25)
			const horizon = p.random(0.72, 1.04)
			const y = flipped ? H * (1 - horizon) : H * horizon
			origin = [W * p.random(0.2, 0.8), y]
			scale = H * p.random(0.1, 0.4)
			mobs.push(randomMobius(0.5, 0))
		} else {
			angle = p.random(1) < 0.6 ? p.random(-0.3, 0.3) : p.random(-1.2, 1.2)
			const diag = Math.hypot(W, H)
			scale = Math.max(diag / 9, H * p.random(0.2, 0.46))
			origin = [W * p.random(0.35, 0.65), H * p.random(0.35, 0.65)]
			mobs.push(randomMobius(0.4, 0))
		}
		while (discs.length < MAX_DISCS) discs.push([0, 0, 0])
		while (mobs.length < MAX_DISCS) mobs.push([0, 0, 0, 0])
		const nDiscs = model === "disc" ? discs.filter((d) => d[2] > 0).length : 0

		// Fewer samples where the picture is costly: many discs over large areas
		const ss = 2

		const colorArray: number[] = []
		for (let i = 0; i < MAX_COLORS; i++) {
			colorArray.push(...unit3(tiles[i % tiles.length]))
		}

		const uniforms: Uniform[] = [
			{ name: "uRes", set: (g, l) => g.uniform2f(l, W, H) },
			{ name: "uUnit", set: (g, l) => g.uniform1f(l, u) },
			{
				name: "uModel",
				set: (g, l) =>
					g.uniform1i(l, ["disc", "halfplane", "band"].indexOf(model)),
			},
			{ name: "uSS", set: (g, l) => g.uniform1i(l, ss) },
			{ name: "uP", set: (g, l) => g.uniform1f(l, tp) },
			{ name: "uPEven", set: (g, l) => g.uniform1i(l, tp % 2 === 0 ? 1 : 0) },
			{ name: "uC", set: (g, l) => g.uniform1f(l, C) },
			{ name: "uR", set: (g, l) => g.uniform1f(l, r) },
			{ name: "uV", set: (g, l) => g.uniform2f(l, vx, vy) },
			{ name: "uRho", set: (g, l) => g.uniform1f(l, rho) },
			{ name: "uHalfEdge", set: (g, l) => g.uniform1f(l, halfEdge) },
			{ name: "uOV", set: (g, l) => g.uniform1f(l, ov) },
			{ name: "uNDiscs", set: (g, l) => g.uniform1i(l, nDiscs) },
			{ name: "uDisc", set: (g, l) => g.uniform3fv(l, discs.flat()) },
			{ name: "uMob", set: (g, l) => g.uniform4fv(l, mobs.flat()) },
			{ name: "uOrigin", set: (g, l) => g.uniform2f(l, origin[0], origin[1]) },
			{ name: "uAngle", set: (g, l) => g.uniform1f(l, angle) },
			{ name: "uScale", set: (g, l) => g.uniform1f(l, scale) },
			{ name: "uCol", set: (g, l) => g.uniform3fv(l, colorArray) },
			{ name: "uNCol", set: (g, l) => g.uniform1i(l, tiles.length) },
			{ name: "uInk", set: (g, l) => g.uniform3fv(l, unit3(ink)) },
			{ name: "uLineColor", set: (g, l) => g.uniform3fv(l, unit3(lineColor)) },
			{ name: "uPaper", set: (g, l) => g.uniform3fv(l, unit3(paper)) },
			{ name: "uMean", set: (g, l) => g.uniform3fv(l, unit3(meanColor)) },
			{ name: "uColorMode", set: (g, l) => g.uniform1i(l, colorMode) },
			{ name: "uDecor", set: (g, l) => g.uniform1i(l, decor) },
			{ name: "uLineW", set: (g, l) => g.uniform1f(l, lineW) },
			{ name: "uSpokeW", set: (g, l) => g.uniform1f(l, spokeW) },
			{ name: "uBands", set: (g, l) => g.uniform1f(l, bands) },
			{ name: "uShade", set: (g, l) => g.uniform1f(l, shade) },
			{ name: "uStar", set: (g, l) => g.uniform4fv(l, star) },
			{ name: "uTruchetW", set: (g, l) => g.uniform1f(l, truchetW) },
			{ name: "uTruFill", set: (g, l) => g.uniform1f(l, truFill) },
			{ name: "uArc", set: (g, l) => g.uniform4fv(l, arc) },
			{ name: "uFieldK", set: (g, l) => g.uniform1f(l, fieldK) },
			{ name: "uFieldM", set: (g, l) => g.uniform1f(l, fieldM) },
			{ name: "uSeed", set: (g, l) => g.uniform1f(l, p.random(100)) },
			{ name: "uShadowOff", set: (g, l) => g.uniform2f(l, 7 * u, 11 * u) },
			{ name: "uShadowBlur", set: (g, l) => g.uniform1f(l, 16 * u) },
			{ name: "uRimW", set: (g, l) => g.uniform1f(l, 1.4 * u) },
		]
		gl.useProgram(program)
		for (const uniform of uniforms) {
			const loc = gl.getUniformLocation(program, uniform.name)
			if (loc) uniform.set(gl, loc)
		}
		rowsDone = 0
		rowsTotal = H
		p.loop()
	}

	// The picture is drawn in strips of rows, a few per frame, so no single draw call
	// keeps the GPU busy for long
	p.draw = (): void => {
		if (rowsDone >= rowsTotal || gl.isContextLost()) return
		const strip = Math.ceil(rowsTotal / 12)
		gl.enable(gl.SCISSOR_TEST)
		for (let k = 0; k < 2 && rowsDone < rowsTotal; k++) {
			gl.scissor(0, rowsDone, glCanvas.width, strip)
			gl.drawArrays(gl.TRIANGLES, 0, 6)
			rowsDone += strip
		}
		gl.disable(gl.SCISSOR_TEST)
		if (rowsDone >= rowsTotal) {
			context.save()
			context.setTransform(1, 0, 0, 1, 0, 0)
			context.drawImage(
				glCanvas,
				0,
				0,
				context.canvas.width,
				context.canvas.height,
			)
			context.restore()
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_hyperbolic",
	})
}

new p5(sketch)
