import type p5 from "p5"
import { getCanvasDimensions } from "./canvasDimensions.ts"
import { getColorPalette, getInterpolatedColor } from "./colorUtils.ts"
import { setupKeyboardControls } from "./keyboardControls.ts"
import { loopPhase } from "./loopTime.ts"
import { simplexNoise } from "./simplexNoise.ts"
import { linkProgram } from "./webgl.ts"

// Shared by orderco, orderco03 and ordercurveop: a checkerboard of quads
// stretched by power curves and a random per-cell multiplier, then bent by
// a simplex displacement field. Drawn in a 960 x 960 space, scaled to the canvas.

export type OrdercoOptions = {
	algorithmName: string
	cellScale: number // grid density factor
	powerRange: number // upper bound of the power curve exponents
	colorChance: number // chance a cell is black or white instead of a palette color
}

export const ORDERCO_SPACE = 960
const SPACE = ORDERCO_SPACE

// Radii, in noise units, of the circles the three warp fields slide around when `time` turns
// (angle, amplitude, displacement): the moving version's ripple
const WARP_RADII = [0.08, 0.04, 0.012]

/** The offsets and details of the three simplex fields that bend the grid. */
export type OrdercoWarp = {
	desAng: number
	detAng: number
	desAmp: number
	detAmp: number
	desDes: number
	detDes: number
}

/** A cell before the warp: its corners' x and y in the 960 space, and its color. */
export type OrdercoQuad = {
	x1: number
	x2: number
	y1: number
	y2: number
	color: p5.Color
}

export type OrdercoLayout = {
	background: p5.Color
	warp: OrdercoWarp
	quads: OrdercoQuad[]
}

/**
 * The (x, y) offsets added to each warp field's input at a loop phase `time` (radians): each
 * field slides around a small circle that starts at 0, so time 0 is the still's warp.
 */
export const ordercoWarpOffsets = (time: number): number[] => {
	const offsets: number[] = []
	for (const r of WARP_RADII) {
		offsets.push(r * (Math.cos(time) - 1), r * Math.sin(time))
	}
	return offsets
}

/** The warped position of (x, y). `time` (a loop phase, default 0: the still) slides the fields. */
export const ordercoWarpPoint = (
	warp: OrdercoWarp,
	x: number,
	y: number,
	time = 0,
): [number, number] => {
	const o = time === 0 ? [0, 0, 0, 0, 0, 0] : ordercoWarpOffsets(time)
	const { desAng, detAng, desAmp, detAmp, desDes, detDes } = warp
	const ang = simplexNoise(
		desAng + x * detAng + o[0],
		desAng + y * detAng + o[1],
	)
	const amp =
		simplexNoise(desAmp + x * detAmp + o[2], desAmp + y * detAmp + o[3]) * 500
	const des =
		simplexNoise(desDes + x * detDes + o[4], desDes + y * detDes + o[5]) * amp
	return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
}

// biome-ignore format: simplex permutation table
const SIMPLEX_PERM = "151,160,137,91,90,15,131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,190,6,148,247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,88,237,149,56,87,174,20,125,136,171,168,68,175,74,165,71,134,139,48,27,166,77,146,158,231,83,111,229,122,60,211,133,230,220,105,92,41,55,46,245,40,244,102,143,54,65,25,63,161,1,216,80,73,209,76,132,187,208,89,18,169,200,196,135,130,116,188,159,86,164,100,109,198,173,186,3,64,52,217,226,250,124,123,5,202,38,147,118,126,255,82,85,212,207,206,59,227,47,16,58,17,182,189,28,42,223,183,170,213,119,248,152,2,44,154,163,70,221,153,101,155,167,43,172,9,129,22,39,253,19,98,108,110,79,113,224,232,178,185,112,104,218,246,97,228,251,34,242,193,238,210,144,12,191,179,162,241,81,51,145,235,249,14,239,107,49,192,214,31,181,199,106,157,184,84,204,176,115,121,50,45,127,4,150,254,138,236,205,93,222,114,67,29,24,72,243,141,128,195,78,66,215,61,156,180"

/**
 * GLSL ES 3.00: `vec2 ordercoWarpPoint(vec2 q)`, the warp of ordercoWarpPoint on the GPU (2D
 * simplex noise as in helpers/simplexNoise.ts, to float precision). It reads the uniforms
 * `uWarpDes` (desAng, desAmp, desDes), `uWarpDet` (the three details) and `uWarpOffsets[3]`
 * (ordercoWarpOffsets, in pairs).
 */
export const ORDERCO_WARP_GLSL = `
uniform vec3 uWarpDes;
uniform vec3 uWarpDet;
uniform vec2 uWarpOffsets[3];

const int SIMPLEX_P[256] = int[256](${SIMPLEX_PERM});
const vec2 SIMPLEX_GRAD[12] = vec2[12](
	vec2(1.0, 1.0), vec2(-1.0, 1.0), vec2(1.0, -1.0), vec2(-1.0, -1.0),
	vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(1.0, 0.0), vec2(-1.0, 0.0),
	vec2(0.0, 1.0), vec2(0.0, -1.0), vec2(0.0, 1.0), vec2(0.0, -1.0)
);

int simplexPerm(int i) {
	return SIMPLEX_P[i & 255];
}

float simplexCorner(vec2 d, int g) {
	float t = 0.5 - dot(d, d);
	if (t <= 0.0) return 0.0;
	t *= t;
	return t * t * dot(SIMPLEX_GRAD[g], d);
}

float simplex2(vec2 v) {
	const float F2 = 0.36602540378443865;
	const float G2 = 0.21132486540518713;
	float s = (v.x + v.y) * F2;
	float i = floor(v.x + s);
	float j = floor(v.y + s);
	float t = (i + j) * G2;
	vec2 d0 = v - vec2(i - t, j - t);
	ivec2 o = d0.x > d0.y ? ivec2(1, 0) : ivec2(0, 1);
	vec2 d1 = d0 - vec2(o) + G2;
	vec2 d2 = d0 - 1.0 + 2.0 * G2;
	int ii = int(i) & 255;
	int jj = int(j) & 255;
	int g0 = simplexPerm(ii + simplexPerm(jj)) % 12;
	int g1 = simplexPerm(ii + o.x + simplexPerm(jj + o.y)) % 12;
	int g2 = simplexPerm(ii + 1 + simplexPerm(jj + 1)) % 12;
	return 70.0 * (simplexCorner(d0, g0) + simplexCorner(d1, g1) + simplexCorner(d2, g2));
}

vec2 ordercoWarpPoint(vec2 q) {
	float ang = simplex2(vec2(uWarpDes.x) + q * uWarpDet.x + uWarpOffsets[0]);
	float amp = simplex2(vec2(uWarpDes.y) + q * uWarpDet.y + uWarpOffsets[1]) * 500.0;
	float des = simplex2(vec2(uWarpDes.z) + q * uWarpDet.z + uWarpOffsets[2]) * amp;
	return q + vec2(cos(ang), sin(ang)) * des;
}
`

/**
 * Spends the random calls of the picture in order and returns its background, warp and cells,
 * row by row. Call it after p.randomSeed.
 */
export const buildOrderco = (
	p: p5,
	colors: string[],
	options: OrdercoOptions,
): OrdercoLayout => {
	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])
	const background = getInterpolatedColor(p, colors, p.random(colors.length))
	const warp: OrdercoWarp = {
		desAng: p.random(1000),
		detAng: p.random(0.0002, 0.0003) * 4,
		desAmp: p.random(1000),
		detAmp: p.random(0.0001, 0.0003) * 5,
		desDes: p.random(1000),
		detDes: p.random(0.0002, 0.0003) * 0.2,
	}

	const cw = p.floor(p.random(12, 20) * 20 * options.cellScale)
	const ch = p.floor(p.random(12, 30) * 15 * options.cellScale)
	const ww = 1 / cw
	const hh = 1 / ch
	const pick = (): number => {
		const v = p.random(1, options.powerRange)
		return p.random(1) < 0.5 ? 1 / v : v
	}
	const pw1 = pick()
	const pw2 = pick()
	const ph1 = pick()
	const ph2 = pick()

	// two unused noise offsets and details, kept so a seed gives the same picture
	for (let k = 0; k < 4; k++) p.random()

	const quads: OrdercoQuad[] = []
	for (let j = 0; j < ch; j++) {
		const pwrh1 = p.map(j, 0, ch, ph1, ph2)
		const pwrh2 = p.map(j + 1, 0, ch, ph1, ph2)
		for (let i = 0; i < cw; i++) {
			const pwrw1 = p.map(i, 0, cw, pw1, pw2)
			const pwrw2 = p.map(i + 1, 0, cw, pw1, pw2)
			const mult = p.random(120) * p.random(0.5, 1)
			let color = rcol()
			if (p.random(1) < options.colorChance) {
				color = (i + j) % 2 === 0 ? p.color(255) : p.color(0)
			}
			quads.push({
				x1: (i * ww) ** pwrw1 * SPACE * mult,
				x2: ((i + 1) * ww) ** pwrw2 * SPACE * mult,
				y1: (j * hh) ** pwrh1 * SPACE * mult,
				y2: ((j + 1) * hh) ** pwrh2 * SPACE * mult,
				color,
			})
		}
	}
	return { background, warp, quads }
}

const withAlpha = (p: p5, color: p5.Color, alpha: number): p5.Color => {
	return p.color(p.red(color), p.green(color), p.blue(color), alpha)
}

export const createOrderco = (options: OrdercoOptions): ((p: p5) => void) => {
	const sketch = (p: p5): void => {
		let seed: number
		let colors: string[] = []

		p.setup = async (): Promise<void> => {
			const dimensions = getCanvasDimensions(p)
			p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
			p.pixelDensity(2)
			colors = await getColorPalette()
			seed = p.floor(p.random(999999))
			generate()
		}

		const generate = (): void => {
			p.randomSeed(seed)
			p.noiseSeed(seed)
			const gl = p.drawingContext as WebGLRenderingContext
			gl.disable(gl.DEPTH_TEST)
			const { background, warp, quads } = buildOrderco(p, colors, options)

			p.background(background)
			p.push()
			p.translate(-p.width / 2, -p.height / 2)
			p.scale(p.max(p.width, p.height) / SPACE)
			p.translate(-SPACE * 0.2, -SPACE * 0.2)
			p.scale(1.4)

			p.noStroke()
			for (const { x1, x2, y1, y2, color } of quads) {
				const p1 = ordercoWarpPoint(warp, x1, y1)
				const p2 = ordercoWarpPoint(warp, x2, y1)
				const p3 = ordercoWarpPoint(warp, x2, y2)
				const p4 = ordercoWarpPoint(warp, x1, y2)
				p.beginShape()
				p.fill(color)
				p.vertex(p4[0], p4[1])
				p.vertex(p1[0], p1[1])
				p.vertex(p2[0], p2[1])
				p.fill(withAlpha(p, color, 120))
				p.vertex(p3[0], p3[1])
				p.endShape()
			}
			p.pop()
		}

		p.keyPressed = setupKeyboardControls(p, {
			generateFn: () => {
				seed = p.floor(p.random(999999))
				generate()
			},
			algorithmName: options.algorithmName,
		})
	}

	return sketch
}

// The moving version's renderer, shared by orderco_motion, orderco03_motion and
// ordercurveop_motion: the cells are stored once in WebGL2 buffers; the warp runs in the vertex
// shader each frame (ORDERCO_WARP_GLSL, its fields slid by ordercoWarpOffsets), on an offscreen
// canvas copied to the sketch canvas.

const MOTION_VERTEX_SOURCE = `#version 300 es
precision highp float;
precision highp int;
in vec2 position;
in vec4 color;
uniform vec2 resolution;
uniform float unit;
out vec4 vColor;
${ORDERCO_WARP_GLSL}
void main() {
	// 960 space, zoomed 1.4 times about a point 20% in, scaled to the canvas, +Y down
	vec2 screen = unit * (ordercoWarpPoint(position) * 1.4 - ${(SPACE * 0.2).toFixed(1)});
	vec2 clip = screen / resolution * 2.0 - 1.0;
	gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
	vColor = color;
}`

const MOTION_FRAGMENT_SOURCE = `#version 300 es
precision mediump float;
in vec4 vColor;
out vec4 fragColor;
void main() {
	fragColor = vColor;
}`

/**
 * The moving version of a picture of createOrderco with the same options: the three simplex
 * fields that bend the quads slide slowly around small circles, so the quads drift, turn and
 * stretch. At time 0 it is the still's picture; it loops. `options.algorithmName` is the moving
 * version's id.
 */
export const createOrdercoMotion = (
	options: OrdercoOptions,
): ((p: p5) => void) => {
	const sketch = (p: p5): void => {
		let seed: number
		let colors: string[] = []
		let ready = false
		let glCanvas: HTMLCanvasElement
		let gl: WebGL2RenderingContext
		let program: WebGLProgram
		let vao: WebGLVertexArrayObject
		let positionBuffer: WebGLBuffer
		let colorBuffer: WebGLBuffer
		let indexBuffer: WebGLBuffer
		let indexCount = 0
		let background: [number, number, number] = [0, 0, 0]
		let warpDes: [number, number, number] = [0, 0, 0]
		let warpDet: [number, number, number] = [0, 0, 0]

		const created = <T>(value: T | null): T => {
			if (!value) throw new Error("WebGL object creation failed")
			return value
		}

		p.setup = async (): Promise<void> => {
			const dimensions = getCanvasDimensions(p)
			p.createCanvas(dimensions.width, dimensions.height, p.P2D)
			p.pixelDensity(1)
			p.frameRate(30)
			glCanvas = document.createElement("canvas")
			glCanvas.width = p.width
			glCanvas.height = p.height
			gl = created(glCanvas.getContext("webgl2", { antialias: true }))
			program = linkProgram(gl, MOTION_VERTEX_SOURCE, MOTION_FRAGMENT_SOURCE)
			vao = created(gl.createVertexArray())
			positionBuffer = created(gl.createBuffer())
			colorBuffer = created(gl.createBuffer())
			indexBuffer = created(gl.createBuffer())
			gl.bindVertexArray(vao)
			gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
			const position = gl.getAttribLocation(program, "position")
			gl.enableVertexAttribArray(position)
			gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
			gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
			const color = gl.getAttribLocation(program, "color")
			gl.enableVertexAttribArray(color)
			gl.vertexAttribPointer(color, 4, gl.UNSIGNED_BYTE, true, 0, 0)
			gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
			gl.bindVertexArray(null)
			colors = await getColorPalette()
			seed = p.floor(p.random(999999))
			build()
		}

		const build = (): void => {
			p.randomSeed(seed)
			p.noiseSeed(seed)
			const layout = buildOrderco(p, colors, options)
			const bg = layout.background
			background = [p.red(bg) / 255, p.green(bg) / 255, p.blue(bg) / 255]
			const { warp, quads } = layout
			warpDes = [warp.desAng, warp.desAmp, warp.desDes]
			warpDet = [warp.detAng, warp.detAmp, warp.detDes]

			// Corners in drawing order p4, p1, p2, p3; the last one at alpha 120
			const positions = new Float32Array(quads.length * 8)
			const rgba = new Uint8Array(quads.length * 16)
			const indices = new Uint32Array(quads.length * 6)
			quads.forEach((q, n) => {
				positions.set([q.x1, q.y2, q.x1, q.y1, q.x2, q.y1, q.x2, q.y2], n * 8)
				const r = p.red(q.color)
				const g = p.green(q.color)
				const b = p.blue(q.color)
				rgba.set(
					[r, g, b, 255, r, g, b, 255, r, g, b, 255, r, g, b, 120],
					n * 16,
				)
				const v = n * 4
				indices.set([v, v + 1, v + 2, v, v + 2, v + 3], n * 6)
			})
			gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
			gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW)
			gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
			gl.bufferData(gl.ARRAY_BUFFER, rgba, gl.STATIC_DRAW)
			gl.bindVertexArray(vao)
			gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
			gl.bindVertexArray(null)
			indexCount = indices.length
			ready = true
		}

		p.draw = (): void => {
			if (!ready) return
			const phase = loopPhase(p)
			gl.viewport(0, 0, glCanvas.width, glCanvas.height)
			gl.disable(gl.DEPTH_TEST)
			gl.enable(gl.BLEND)
			gl.blendFuncSeparate(
				gl.SRC_ALPHA,
				gl.ONE_MINUS_SRC_ALPHA,
				gl.ONE,
				gl.ONE_MINUS_SRC_ALPHA,
			)
			gl.clearColor(background[0], background[1], background[2], 1)
			gl.clear(gl.COLOR_BUFFER_BIT)
			gl.useProgram(program)
			const uniform = (name: string): WebGLUniformLocation | null =>
				gl.getUniformLocation(program, name)
			gl.uniform2f(uniform("resolution"), p.width, p.height)
			gl.uniform1f(uniform("unit"), Math.max(p.width, p.height) / SPACE)
			gl.uniform3fv(uniform("uWarpDes"), warpDes)
			gl.uniform3fv(uniform("uWarpDet"), warpDet)
			gl.uniform2fv(uniform("uWarpOffsets"), ordercoWarpOffsets(phase))
			gl.bindVertexArray(vao)
			gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0)
			gl.bindVertexArray(null)

			const ctx = p.drawingContext as CanvasRenderingContext2D
			ctx.drawImage(glCanvas, 0, 0, p.width, p.height)
		}

		p.keyPressed = setupKeyboardControls(p, {
			generateFn: () => {
				seed = p.floor(p.random(999999))
				build()
			},
			algorithmName: options.algorithmName,
		})
	}

	return sketch
}
