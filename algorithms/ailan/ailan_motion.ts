import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of ailan: the same grid of warped lines under warped discs. The two noise fields
// of the warp (the direction and the length of each point's shift) slide along small circles, so
// the line grid ripples and the discs wobble. The warp is computed per vertex on the GPU, with
// the same simplex noise as the still. At time 0 it is the still's picture; it loops.

// Radius of the circles the two noise fields slide along, in the 960 px space
const ANGLE_FLOW = 10
const LENGTH_FLOW = 25

// Skewing factors of 2D simplex noise
const F2 = 0.5 * (Math.sqrt(3) - 1)

// biome-ignore format: reference permutation table of the simplex noise helper
const P = [151,160,137,91,90,15,131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,190,6,148,247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,88,237,149,56,87,174,20,125,136,171,168,68,175,74,165,71,134,139,48,27,166,77,146,158,231,83,111,229,122,60,211,133,230,220,105,92,41,55,46,245,40,244,102,143,54,65,25,63,161,1,216,80,73,209,76,132,187,208,89,18,169,200,196,135,130,116,188,159,86,164,100,109,198,173,186,3,64,52,217,226,250,124,123,5,202,38,147,118,126,255,82,85,212,207,206,59,227,47,16,58,17,182,189,28,42,223,183,170,213,119,248,152,2,44,154,163,70,221,153,101,155,167,43,172,9,129,22,39,253,19,98,108,110,79,113,224,232,178,185,112,104,218,246,97,228,251,34,242,193,238,210,144,12,191,179,162,241,81,51,145,235,249,14,239,107,49,192,214,31,181,199,106,157,184,84,204,176,115,121,50,45,127,4,150,254,138,236,205,93,222,114,67,29,24,72,243,141,128,195,78,66,215,61,156,180]

// The 2D simplex noise of helpers/simplexNoise.ts. Its input is a large offset, given as the
// integer part (mod 256) and the fraction of its skewed coordinates, plus a small local point:
// float precision stays fine however large the offset.
const VERTEX = `#version 300 es
precision highp float;
precision highp int;
in vec2 aPos;
in vec4 aColor;
uniform highp usampler2D uPerm;
uniform vec2 uSize;
uniform float uUnit;
uniform float uAngleDet;
uniform vec2 uAngleFrac;
uniform ivec2 uAngleInt;
uniform float uLengthDet;
uniform vec2 uLengthFrac;
uniform ivec2 uLengthInt;
out vec4 vColor;

const float F2 = 0.36602540378443865;
const float G2 = 0.21132486540518713;
const vec2 GRAD[12] = vec2[12](
	vec2(1.0, 1.0), vec2(-1.0, 1.0), vec2(1.0, -1.0), vec2(-1.0, -1.0),
	vec2(1.0, 0.0), vec2(-1.0, 0.0), vec2(1.0, 0.0), vec2(-1.0, 0.0),
	vec2(0.0, 1.0), vec2(0.0, -1.0), vec2(0.0, 1.0), vec2(0.0, -1.0)
);

int perm(int i) {
	return int(texelFetch(uPerm, ivec2(i, 0), 0).r);
}

float corner(vec2 d, int g) {
	float t = 0.5 - dot(d, d);
	if (t <= 0.0) return 0.0;
	t *= t;
	return t * t * dot(GRAD[g], d);
}

float simplex(vec2 local, vec2 frac, ivec2 whole) {
	vec2 skewed = frac + local + (local.x + local.y) * F2;
	vec2 cell = floor(skewed);
	vec2 inside = skewed - cell;
	ivec2 ij = (ivec2(cell) + whole) & 255;
	vec2 d0 = inside - (inside.x + inside.y) * G2;
	ivec2 o = d0.x > d0.y ? ivec2(1, 0) : ivec2(0, 1);
	vec2 d1 = d0 - vec2(o) + G2;
	vec2 d2 = d0 - 1.0 + 2.0 * G2;
	int g0 = perm(ij.x + perm(ij.y)) % 12;
	int g1 = perm(ij.x + o.x + perm(ij.y + o.y)) % 12;
	int g2 = perm(ij.x + 1 + perm(ij.y + 1)) % 12;
	return 70.0 * (corner(d0, g0) + corner(d1, g1) + corner(d2, g2));
}

void main() {
	vec2 n = aPos / uUnit;
	float ang = simplex(n * uAngleDet, uAngleFrac, uAngleInt) * 6.283185307179586 * 30.0;
	float des = simplex(n * uLengthDet, uLengthFrac, uLengthInt) * 90.0 * uUnit;
	vec2 pos = aPos + vec2(cos(ang), sin(ang)) * des;
	gl_Position = vec4(pos.x / uSize.x * 2.0 - 1.0, 1.0 - pos.y / uSize.y * 2.0, 0.0, 1.0);
	vColor = aColor;
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
	outColor = vColor;
}`

// An offset of the noise, split for the shader: the integer parts (mod 256) and the fractions
// of its skewed coordinates
type Split = { frac: [number, number]; whole: [number, number] }

const split = (x: number, y: number): Split => {
	const s = (x + y) * F2
	const sx = x + s
	const sy = y + s
	const ix = Math.floor(sx)
	const iy = Math.floor(sy)
	return {
		frac: [sx - ix, sy - iy],
		whole: [((ix % 256) + 256) % 256, ((iy % 256) + 256) % 256],
	}
}

type Warp = {
	angle: Split
	angleDet: number
	length: Split
	lengthDet: number
}

type Renderer = {
	canvas: HTMLCanvasElement
	upload: (
		lines: Float32Array,
		lineColors: Uint8Array,
		strips: [number, number][],
		discs: Float32Array,
		discColors: Uint8Array,
	) => void
	draw: (warp: Warp) => void
}

// The warped lines and discs on a WebGL2 canvas of their own
const createRenderer = (
	width: number,
	height: number,
	unit: number,
): Renderer => {
	const canvas = document.createElement("canvas")
	canvas.width = width
	canvas.height = height
	const gl = canvas.getContext("webgl2", { antialias: true })
	if (!gl) throw new Error("WebGL2 is not available")
	const program = linkProgram(gl, VERTEX, FRAGMENT)
	const uniform = (name: string) => gl.getUniformLocation(program, name)

	const permTexture = gl.createTexture()
	gl.bindTexture(gl.TEXTURE_2D, permTexture)
	gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
	const perm = new Uint8Array(512)
	for (let i = 0; i < 512; i++) perm[i] = P[i & 255]
	gl.texImage2D(
		gl.TEXTURE_2D,
		0,
		gl.R8UI,
		512,
		1,
		0,
		gl.RED_INTEGER,
		gl.UNSIGNED_BYTE,
		perm,
	)
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)

	// One vertex array per kind of shape: positions as floats, colors as bytes
	const makeVao = () => {
		const vao = gl.createVertexArray()
		const positions = gl.createBuffer()
		const colors = gl.createBuffer()
		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, positions)
		const aPos = gl.getAttribLocation(program, "aPos")
		gl.enableVertexAttribArray(aPos)
		gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
		gl.bindBuffer(gl.ARRAY_BUFFER, colors)
		const aColor = gl.getAttribLocation(program, "aColor")
		gl.enableVertexAttribArray(aColor)
		gl.vertexAttribPointer(aColor, 4, gl.UNSIGNED_BYTE, true, 0, 0)
		gl.bindVertexArray(null)
		return { vao, positions, colors }
	}
	const lineVao = makeVao()
	const discVao = makeVao()
	let strips: [number, number][] = []
	let discVertices = 0

	return {
		canvas,
		upload: (lines, lineColors, lineStrips, discs, discColors) => {
			gl.bindBuffer(gl.ARRAY_BUFFER, lineVao.positions)
			gl.bufferData(gl.ARRAY_BUFFER, lines, gl.STATIC_DRAW)
			gl.bindBuffer(gl.ARRAY_BUFFER, lineVao.colors)
			gl.bufferData(gl.ARRAY_BUFFER, lineColors, gl.STATIC_DRAW)
			gl.bindBuffer(gl.ARRAY_BUFFER, discVao.positions)
			gl.bufferData(gl.ARRAY_BUFFER, discs, gl.STATIC_DRAW)
			gl.bindBuffer(gl.ARRAY_BUFFER, discVao.colors)
			gl.bufferData(gl.ARRAY_BUFFER, discColors, gl.STATIC_DRAW)
			strips = lineStrips
			discVertices = discs.length / 2
		},
		draw: (warp) => {
			gl.viewport(0, 0, width, height)
			gl.clearColor(1 / 255, 1 / 255, 1 / 255, 1)
			gl.clear(gl.COLOR_BUFFER_BIT)
			gl.disable(gl.DEPTH_TEST)
			gl.enable(gl.BLEND)
			gl.blendFuncSeparate(
				gl.SRC_ALPHA,
				gl.ONE_MINUS_SRC_ALPHA,
				gl.ONE,
				gl.ONE_MINUS_SRC_ALPHA,
			)
			gl.useProgram(program)
			gl.activeTexture(gl.TEXTURE0)
			gl.bindTexture(gl.TEXTURE_2D, permTexture)
			gl.uniform1i(uniform("uPerm"), 0)
			gl.uniform2f(uniform("uSize"), width, height)
			gl.uniform1f(uniform("uUnit"), unit)
			gl.uniform1f(uniform("uAngleDet"), warp.angleDet)
			gl.uniform2f(uniform("uAngleFrac"), ...warp.angle.frac)
			gl.uniform2i(uniform("uAngleInt"), ...warp.angle.whole)
			gl.uniform1f(uniform("uLengthDet"), warp.lengthDet)
			gl.uniform2f(uniform("uLengthFrac"), ...warp.length.frac)
			gl.uniform2i(uniform("uLengthInt"), ...warp.length.whole)
			gl.bindVertexArray(lineVao.vao)
			for (const [first, count] of strips) {
				gl.drawArrays(gl.LINE_STRIP, first, count)
			}
			gl.bindVertexArray(discVao.vao)
			gl.drawArrays(gl.TRIANGLES, 0, discVertices)
			gl.bindVertexArray(null)
		},
	}
}

type Disc = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let renderer: Renderer | null = null

	let unit = 1
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a 960 px space
		unit = p.min(p.width, p.height) / 960

		desAng = p.random(1000)
		detAng = p.random(0.002, 0.01) * 0.02
		desDes = p.random(1000)
		detDes = p.random(0.002, 0.01) * 0.8

		const cc = p.floor(p.random(300, 360) * 0.8)
		const bb = 80 * unit
		const ssx = (p.width - bb * 2) / cc
		const ssy = (p.height - bb * 2) / cc

		const ic = p.random(1)
		const dc = p.random(0.02) * p.random(1) * p.random(1)

		// Each line is a strip of points one unit apart, warped in the shader
		const linePoints: number[] = []
		const lineColors: number[] = []
		const strips: [number, number][] = []
		const nline = (
			x1: number,
			y1: number,
			x2: number,
			y2: number,
			color: p5.Color,
		): void => {
			const count = Math.floor(Math.hypot(x2 - x1, y2 - y1) / unit)
			if (count < 2) return
			strips.push([linePoints.length / 2, count])
			const rgba = [p.red(color), p.green(color), p.blue(color), 140]
			for (let i = 0; i < count; i++) {
				const v = i / (count - 1)
				linePoints.push(x1 + (x2 - x1) * v, y1 + (y2 - y1) * v)
				lineColors.push(...rgba)
			}
		}
		for (let j = 0; j <= cc; j++) {
			nline(bb, bb + j * ssy, p.width - bb, bb + j * ssy, getColor(ic + dc * j))
		}
		for (let j = 0; j <= cc; j++) {
			nline(
				bb + j * ssx,
				bb,
				bb + j * ssx,
				p.height - bb,
				getColor(ic + dc * j),
			)
		}

		const discs: Disc[] = []
		const c = 40
		for (let j = 0; j < c; j++) {
			const v2 = p.map(j, 0, c - 1, 0, 1)
			for (let i = 0; i < c; i++) {
				const v1 = p.map(i, 0, c - 1, 0, 1)
				discs.push({
					x: p.width * p.lerp(0.1, 0.9, v1),
					y: p.height * p.lerp(0.1, 0.9, v2),
					s: (960 * unit * p.random(0.1, 0.8)) / c,
				})
			}
		}

		for (let i = 0; i < 10000; i++) {
			const disc = {
				x: p.width * p.random(0.15, 0.85),
				y: p.height * p.random(0.15, 0.85),
				s: 960 * unit * p.random(0.05, 0.25),
			}
			let add = true
			for (const other of discs) {
				const gap = Math.hypot(disc.x - other.x, disc.y - other.y)
				if (gap < (disc.s + other.s) * 0.5) {
					add = false
					break
				}
			}
			if (add) discs.push(disc)
		}

		// Each disc is a fan of triangles around its center, warped in the shader
		const discPoints: number[] = []
		const discColors: number[] = []
		for (const disc of discs) {
			const color = getRandomColor(p, colors)
			const rgba = [p.red(color), p.green(color), p.blue(color), 255]
			const r = disc.s * 0.5
			const count = p.floor(p.max(8, (r / unit) * p.PI))
			const da = p.TAU / count
			for (let i = 1; i <= count; i++) {
				discPoints.push(
					disc.x,
					disc.y,
					disc.x + p.cos(da * (i - 1)) * r,
					disc.y + p.sin(da * (i - 1)) * r,
					disc.x + p.cos(da * i) * r,
					disc.y + p.sin(da * i) * r,
				)
				discColors.push(...rgba, ...rgba, ...rgba)
			}
		}

		if (!renderer) renderer = createRenderer(p.width, p.height, unit)
		renderer.upload(
			new Float32Array(linePoints),
			new Uint8Array(lineColors),
			strips,
			new Float32Array(discPoints),
			new Uint8Array(discColors),
		)
	}

	p.draw = (): void => {
		if (!renderer) return
		const phase = loopPhase(p)
		const s = Math.sin(phase)
		const c = 1 - Math.cos(phase)
		const angleFlow = ANGLE_FLOW * detAng
		const lengthFlow = LENGTH_FLOW * detDes
		renderer.draw({
			angle: split(desAng + angleFlow * s, desAng + angleFlow * c),
			angleDet: detAng,
			length: split(desDes - lengthFlow * c, desDes + lengthFlow * s),
			lengthDet: detDes,
		})
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(renderer.canvas, 0, 0)
	}

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % 1
		const ind1 = p.floor(v * colors.length)
		const ind2 = (ind1 + 1) % colors.length
		return p.lerpColor(
			p.color(colors[ind1]),
			p.color(colors[ind2]),
			(v * colors.length) % 1,
		)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "ailan_motion",
	})
}

new p5(sketch)
