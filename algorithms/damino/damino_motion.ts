import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Moving version of damino: the same grid of noisy bands crossing the frame, with faceted discs
// on top. The widths of the bands breathe: the noise that sets them is sampled along a small
// circle that starts at the still's point. The bands are drawn with WebGL, their hundreds of
// thousands of corners stored once and widened in the vertex shader. At time 0 it is the still's
// picture; it loops.
// Drawn in a 960 x 960 space, scaled and centered on the canvas.

// Radius, in noise units, of the circle along which each band's width noise is sampled
const BREATH = 0.35

const VERTEX = `#version 300 es
in vec2 a_position;
in vec2 a_offset;
in vec2 a_meta;
in vec4 a_color;
uniform vec4 u_widths[128];
uniform vec2 u_scale;
uniform vec2 u_shift;
out vec4 v_color;
void main() {
	int k = int(a_meta.y + 0.5);
	vec4 w = u_widths[k / 2];
	vec2 pair = k % 2 == 0 ? w.xy : w.zw;
	vec2 pos = a_position + a_offset * mix(pair.x, pair.y, a_meta.x);
	gl_Position = vec4(pos * u_scale + u_shift, 0.0, 1.0);
	v_color = a_color;
}`

const FRAGMENT = `#version 300 es
precision mediump float;
in vec4 v_color;
out vec4 outColor;
void main() {
	outColor = vec4(v_color.rgb * v_color.a, v_color.a);
}`

type Disc = { points: [number, number][]; color: string }

// Corners of all bands: position, offset direction times the position noise, the share along
// the band and the band's index in the width table, and the color
type Mesh = {
	floats: number[]
	bytes: number[]
	indices: number[]
}

// The p5 noise point that sets the width at one end of a band
type Breath = { x: number; y: number; z: number }

type Renderer = {
	canvas: HTMLCanvasElement
	gl: WebGL2RenderingContext
	program: WebGLProgram
	vao: WebGLVertexArrayObject
	count: number
	widths: WebGLUniformLocation | null
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]
	let renderer: Renderer | null = null
	let discs: Disc[] = []
	// Four noise points per band pair: the two ends of the vertical band, then of the horizontal
	let breaths: Breath[] = []
	let widthScale = 0
	const widthData = new Float32Array(128 * 4)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const bb = -40
		const ss = 960 - bb * 2
		const cc = p.floor(p.random(12, 45) * p.random(0.2, 4) * 0.6)
		const dd = ss / cc
		const det1 = p.random(0.1)
		const det2 = p.random(0.1)
		const det3 = p.random(0.1)
		const det4 = p.random(0.1)
		widthScale = dd * 5.2

		const mesh: Mesh = { floats: [], bytes: [], indices: [] }
		breaths = []
		for (let i = 0; i < cc; i++) {
			const dx = bb + dd * (p.floor(p.random(cc)) + 0.5)
			const dy = bb + dd * (p.floor(p.random(cc)) + 0.5)
			breaths.push(
				{ x: dx * det1, y: dy * det1, z: 0 },
				{ x: dx * det2, y: dy * det2, z: 1 },
				{ x: dx * det3, y: dy * det3, z: 2 },
				{ x: dx * det4, y: dy * det4, z: 3 },
			)

			const col1 = getRandomColor(p, colors)
			const col2 = getRandomColor(p, colors)
			const alp1 = p.random(140, 255)
			const alp2 = p.random(140, 255)
			band(mesh, i * 2, dx, bb, dx, 960 - bb, col1, col2, alp1, alp2)
			band(mesh, i * 2 + 1, bb, dy, 960 - bb, dy, col1, col2, alp1, alp2)
		}

		discs = []
		for (let i = 0; i < 10; i++) {
			let xx = p.random(960)
			let yy = p.random(960)
			const s = p.random(360) * p.random(0.8, 1.8)
			xx -= xx % dd
			yy -= yy % dd
			xx += bb
			yy += bb
			const c = getRandomColor(p, colors)
			c.setAlpha(p.random(p.random(120), 255))
			const color = `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${p.alpha(c) / 255})`
			const points = disc(xx, yy, s)
			if (points.length >= 3) discs.push({ points, color })
		}

		upload(mesh)
	}

	// A random tenth of the points of a circle, the corners of a polygon
	const disc = (x: number, y: number, s: number): [number, number][] => {
		const r = s * 0.5
		const res = p.floor(r * p.PI * 0.5)
		const da = p.TWO_PI / res
		const id = p.random(p.TWO_PI)
		const points: [number, number][] = []
		for (let i = 0; i < res; i++) {
			if (p.random(1) < 0.1) {
				const a = da * i + id
				points.push([x + p.cos(a) * r, y + p.sin(a) * r])
			}
		}
		return points
	}

	// A band of short quads with gaps between them, widened by position noise, its color fading
	// from col1 to col2
	const band = (
		mesh: Mesh,
		k: number,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		col1: p5.Color,
		col2: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const d = p.dist(x1, y1, x2, y2)
		const res = p.floor(d / 2)
		const det = 0.002
		const ang = Math.atan2(y2 - y1, x2 - x1)
		const nx = Math.cos(ang - Math.PI / 2)
		const ny = Math.sin(ang - Math.PI / 2)
		const r1 = p.red(col1)
		const g1 = p.green(col1)
		const b1 = p.blue(col1)
		const r2 = p.red(col2)
		const g2 = p.green(col2)
		const b2 = p.blue(col2)
		const rgba = (v: number): number[] => [
			r1 + (r2 - r1) * v,
			g1 + (g2 - g1) * v,
			b1 + (b2 - b1) * v,
			alp1 + (alp2 - alp1) * v,
		]
		for (let i = 0; i < res; i++) {
			const v1 = i / res
			const v2 = (i + 0.5) / res
			const xx1 = x1 + (x2 - x1) * v1
			const xx2 = x1 + (x2 - x1) * v2
			const yy1 = y1 + (y2 - y1) * v1
			const yy2 = y1 + (y2 - y1) * v2
			const n1 = simplexNoise(xx1 * det, yy1 * det)
			const n2 = simplexNoise(xx2 * det, yy2 * det)
			const c1 = rgba(v1)
			const c2 = rgba(v2)
			const base = mesh.floats.length / 6
			// a, b at the start, c, e at the end; both ends take the width at v1
			mesh.floats.push(xx1, yy1, nx * n1, ny * n1, v1, k)
			mesh.floats.push(xx1, yy1, -nx * n1, -ny * n1, v1, k)
			mesh.floats.push(xx2, yy2, -nx * n2, -ny * n2, v1, k)
			mesh.floats.push(xx2, yy2, nx * n2, ny * n2, v1, k)
			mesh.bytes.push(...c1, ...c1, ...c2, ...c2)
			mesh.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
		}
	}

	const createRenderer = (): Renderer => {
		const canvas = document.createElement("canvas")
		const gl = canvas.getContext("webgl2", {
			antialias: true,
			premultipliedAlpha: true,
			preserveDrawingBuffer: true,
		}) as WebGL2RenderingContext
		const program = linkProgram(gl, VERTEX, FRAGMENT)
		const vao = gl.createVertexArray() as WebGLVertexArrayObject
		return {
			canvas,
			gl,
			program,
			vao,
			count: 0,
			widths: gl.getUniformLocation(program, "u_widths"),
		}
	}

	const upload = (mesh: Mesh): void => {
		if (!renderer) renderer = createRenderer()
		const { gl, program, vao, canvas } = renderer
		canvas.width = p.width
		canvas.height = p.height
		gl.bindVertexArray(vao)

		const floatBuffer = gl.createBuffer()
		gl.bindBuffer(gl.ARRAY_BUFFER, floatBuffer)
		gl.bufferData(
			gl.ARRAY_BUFFER,
			new Float32Array(mesh.floats),
			gl.STATIC_DRAW,
		)
		const attribute = (name: string, size: number, offset: number): void => {
			const location = gl.getAttribLocation(program, name)
			gl.enableVertexAttribArray(location)
			gl.vertexAttribPointer(location, size, gl.FLOAT, false, 24, offset)
		}
		attribute("a_position", 2, 0)
		attribute("a_offset", 2, 8)
		attribute("a_meta", 2, 16)

		const colorBuffer = gl.createBuffer()
		gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
		gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(mesh.bytes), gl.STATIC_DRAW)
		const colorLocation = gl.getAttribLocation(program, "a_color")
		gl.enableVertexAttribArray(colorLocation)
		gl.vertexAttribPointer(colorLocation, 4, gl.UNSIGNED_BYTE, true, 0, 0)

		const indexBuffer = gl.createBuffer()
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
		gl.bufferData(
			gl.ELEMENT_ARRAY_BUFFER,
			new Uint32Array(mesh.indices),
			gl.STATIC_DRAW,
		)
		gl.bindVertexArray(null)
		renderer.count = mesh.indices.length

		// The 960 x 960 space, scaled to fit and centered, in clip coordinates
		const k = p.min(p.width, p.height) / 960
		gl.useProgram(program)
		gl.uniform2f(
			gl.getUniformLocation(program, "u_scale"),
			(2 * k) / p.width,
			(-2 * k) / p.height,
		)
		gl.uniform2f(
			gl.getUniformLocation(program, "u_shift"),
			(-960 * k) / p.width,
			(960 * k) / p.height,
		)
	}

	p.draw = (): void => {
		if (!renderer) return
		const { gl, program, vao, canvas } = renderer
		const phase = loopPhase(p)
		const sx = BREATH * Math.sin(phase)
		const sz = BREATH * (1 - Math.cos(phase))
		for (let i = 0; i < breaths.length; i++) {
			const b = breaths[i]
			widthData[i] = p.noise(b.x + sx, b.y, b.z + sz) * widthScale
		}

		gl.viewport(0, 0, canvas.width, canvas.height)
		gl.clearColor(230 / 255, 230 / 255, 230 / 255, 1)
		gl.clear(gl.COLOR_BUFFER_BIT)
		gl.disable(gl.DEPTH_TEST)
		gl.enable(gl.BLEND)
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
		gl.useProgram(program)
		gl.uniform4fv(renderer.widths, widthData)
		gl.bindVertexArray(vao)
		gl.drawElements(gl.TRIANGLES, renderer.count, gl.UNSIGNED_INT, 0)
		gl.bindVertexArray(null)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.drawImage(canvas, 0, 0, p.width, p.height)
		const k = p.min(p.width, p.height) / 960
		ctx.translate(p.width / 2 - 480 * k, p.height / 2 - 480 * k)
		ctx.scale(k, k)
		for (const d of discs) {
			ctx.fillStyle = d.color
			ctx.beginPath()
			for (const [x, y] of d.points) ctx.lineTo(x, y)
			ctx.closePath()
			ctx.fill()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "damino_motion",
	})
}

new p5(sketch)
