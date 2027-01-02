import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { type Disc, packDiscs } from "../../helpers/packedTree.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Moving version of lissapack: the same packed discs, whose harmonographs morph as the phase of
// each pendulum swings back and forth on a timing of its own, so the fine spiralling lines fold
// and unfold inside their discs. The discs and their tints stay put. At time 0 it is the still's
// picture; it loops.
//
// The paper and the tints are drawn once on an offscreen canvas. The lines are WebGL2 ribbons
// whose points are computed in the vertex shader from each disc's pendulums; each disc is drawn at
// a depth of its own, so its line covers a pixel once, like a single canvas stroke.

type Pendulum = { f: number; phase: number; amp: number; damp: number }

type Figure = {
	x: number
	y: number
	sx: number
	sy: number
	steps: number
	color: [number, number, number]
	pendulums: Pendulum[]
	// Motion only: the timing of each pendulum's swing
	offsets: number[]
}

const RATIOS: [number, number][] = [
	[1, 1],
	[1, 2],
	[2, 3],
	[3, 4],
	[1, 3],
	[3, 5],
	[2, 5],
]

const DT = 0.06
const MAX_STEPS = 5000
// How far each pendulum's phase swings, in radians
const SWING = 0.35
const INK_ALPHA = 0.85

const VERTEX = `#version 300 es
in vec2 aPoint;
uniform vec4 uPend[4];
uniform vec4 uPlace;
uniform vec2 uSize;
uniform float uDt;
uniform float uHalfWidth;
uniform float uDepth;

void main() {
	float t = aPoint.x * uDt;
	vec2 pos = vec2(0.0);
	vec2 vel = vec2(0.0);
	for (int k = 0; k < 4; k++) {
		vec4 q = uPend[k];
		float a = q.x * t + q.y;
		float e = q.z * exp(-q.w * t);
		float v = e * sin(a);
		float d = e * (q.x * cos(a) - q.w * sin(a));
		if (k < 2) {
			pos.x += v;
			vel.x += d;
		} else {
			pos.y += v;
			vel.y += d;
		}
	}
	vec2 p = uPlace.xy + pos * uPlace.zw;
	vec2 tangent = vel * uPlace.zw;
	float len = length(tangent);
	vec2 normal = len > 1e-6 ? vec2(-tangent.y, tangent.x) / len : vec2(0.0, 1.0);
	p += normal * aPoint.y * uHalfWidth;
	gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, uDepth, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 outColor;
void main() {
	outColor = vec4(uColor.rgb * uColor.a, uColor.a);
}`

type LineRenderer = {
	canvas: HTMLCanvasElement
	draw: (figures: Figure[], loop: number, halfWidth: number) => void
}

const createLineRenderer = (width: number, height: number): LineRenderer => {
	const canvas = document.createElement("canvas")
	canvas.width = width
	canvas.height = height
	const gl = canvas.getContext("webgl2", {
		antialias: true,
		depth: true,
		premultipliedAlpha: true,
	})
	if (!gl) throw new Error("WebGL2 is not available")
	const program = linkProgram(gl, VERTEX, FRAGMENT)
	// Every point index twice, once per edge of the ribbon; each disc draws the first ones
	const points = new Float32Array((MAX_STEPS + 1) * 4)
	for (let i = 0; i <= MAX_STEPS; i++) {
		points.set([i, -1, i, 1], i * 4)
	}
	const vao = gl.createVertexArray()
	gl.bindVertexArray(vao)
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
	gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW)
	const aPoint = gl.getAttribLocation(program, "aPoint")
	gl.enableVertexAttribArray(aPoint)
	gl.vertexAttribPointer(aPoint, 2, gl.FLOAT, false, 0, 0)
	gl.bindVertexArray(null)
	const u = (name: string): WebGLUniformLocation | null =>
		gl.getUniformLocation(program, name)
	const uPend = u("uPend")
	const uPlace = u("uPlace")
	const uSize = u("uSize")
	const uDt = u("uDt")
	const uHalfWidth = u("uHalfWidth")
	const uDepth = u("uDepth")
	const uColor = u("uColor")
	const pend = new Float32Array(16)

	return {
		canvas,
		draw: (figures, loop, halfWidth) => {
			gl.viewport(0, 0, width, height)
			gl.clearColor(0, 0, 0, 0)
			gl.clearDepth(1)
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
			gl.enable(gl.DEPTH_TEST)
			// A later disc sits in front; a disc's own samples are covered once
			gl.depthFunc(gl.LESS)
			gl.enable(gl.BLEND)
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
			gl.useProgram(program)
			gl.bindVertexArray(vao)
			gl.uniform2f(uSize, width, height)
			gl.uniform1f(uDt, DT)
			gl.uniform1f(uHalfWidth, halfWidth)
			figures.forEach((f, index) => {
				f.pendulums.forEach((q, k) => {
					const o = f.offsets[k]
					const phase = q.phase + (Math.sin(loop + o) - Math.sin(o)) * SWING
					pend.set([q.f, phase, q.amp, q.damp], k * 4)
				})
				gl.uniform4fv(uPend, pend)
				gl.uniform4f(uPlace, f.x, f.y, f.sx, f.sy)
				gl.uniform1f(uDepth, 0.99 - (1.98 * (index + 1)) / (figures.length + 1))
				gl.uniform4f(
					uColor,
					f.color[0] / 255,
					f.color[1] / 255,
					f.color[2] / 255,
					INK_ALPHA,
				)
				gl.drawArrays(gl.TRIANGLE_STRIP, 0, (f.steps + 1) * 2)
			})
			gl.bindVertexArray(null)
		},
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let background: HTMLCanvasElement | null = null
	let lines: LineRenderer | null = null
	let figures: Figure[] = []
	let halfWidth = 0.25

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		lines = createLineRenderer(p.width, p.height)
		seed = p.floor(p.random(999999))
		build()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, a = 1): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = document.createElement("canvas")
		background.width = p.width
		background.height = p.height
		const ctx = background.getContext("2d") as CanvasRenderingContext2D
		const u = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const dark = p.random(1) < 0.35
		const paper = dark ? sorted[0] : sorted[sorted.length - 1]
		const inks = dark ? sorted.slice(1) : sorted.slice(0, -1)
		if (inks.length === 0) inks.push(dark ? [255, 255, 255] : [0, 0, 0])

		ctx.fillStyle = css(paper)
		ctx.fillRect(0, 0, p.width, p.height)

		const det = p.random(0.0015, 0.004) / u
		const maxSize = p.random(220, 380) * u
		const minSize = p.random(24, 40) * u
		// Candidates from the largest to the smallest, so big discs find room first
		const candidates: Disc[] = []
		const tries = p.round(30000 * (p.width / p.height))
		for (let i = 0; i < tries; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const n = p.noise(x * det, y * det)
			const s = minSize + (maxSize - minSize) * n ** 1.5 * p.random(0.3, 1)
			candidates.push({ x, y, s })
		}
		candidates.sort((c1, c2) => c2.s - c1.s)
		let next = 0
		const discs = packDiscs(tries, maxSize, (): Disc => candidates[next++])

		const familyDet = p.random(0.0008, 0.002) / u
		figures = []
		for (const d of discs) {
			const r = d.s * 0.46
			const family = Math.floor(
				p.noise(200 + d.x * familyDet, 200 + d.y * familyDet) *
					RATIOS.length *
					1.5,
			)
			const [a, b] = RATIOS[family % RATIOS.length]
			const ink = p.random(inks)

			ctx.fillStyle = css(ink, dark ? 0.1 : 0.12)
			ctx.beginPath()
			ctx.arc(d.x, d.y, r * 1.04, 0, p.TWO_PI)
			ctx.fill()

			const detune = (): number => p.random(-0.012, 0.012)
			const pend = (f: number): Pendulum => ({
				f: f + detune(),
				phase: p.random(p.TWO_PI),
				amp: p.random(0.3, 0.7),
				damp: p.random(0.0015, 0.004),
			})
			const px = [pend(a), pend(b)]
			const py = [pend(b), pend(a + p.random([0, 1]))]
			// Amplitudes scaled so the figure stays inside the disc
			figures.push({
				x: d.x,
				y: d.y,
				sx: r / (px[0].amp + px[1].amp),
				sy: r / (py[0].amp + py[1].amp),
				steps: Math.min(
					MAX_STEPS,
					Math.round(p.map(d.s, minSize, maxSize, 800, 5000)),
				),
				color: [ink[0], ink[1], ink[2]],
				pendulums: [...px, ...py],
				offsets: [],
			})
		}
		halfWidth = Math.max(0.35, 0.5 * u) / 2

		// Motion only, after every draw of the still
		for (const f of figures) {
			f.offsets = f.pendulums.map(() => p.random(p.TWO_PI))
		}
	}

	p.draw = (): void => {
		if (!background || !lines) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		lines.draw(figures, loopPhase(p), halfWidth)
		ctx.drawImage(background, 0, 0, p.width, p.height)
		ctx.drawImage(lines.canvas, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "lissapack_motion",
	})
}

new p5(sketch)
