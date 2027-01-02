import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of flat: the same curved grid of shaded bow ties with stacked discs. The four
// exponents that bend the grid's columns and rows swing slowly, each with a phase of its own, so
// the tiles stretch and squeeze and the grid breathes. The tiles are rebuilt each frame as
// triangles with a color per corner (the linear gradients are exact that way), and each stack of
// four discs with their shadow rings is one quad shaded in the fragment shader, all in one WebGL
// draw that keeps the still's order. At time 0 it is the still's picture; it loops.

// Swing of the logarithm of each exponent
const SWING = 0.18

type Rgb = [number, number, number]
type Rgba = [number, number, number, number]
type Point = { x: number; y: number }

type Cell = {
	tie1: [Rgb, Rgb]
	tie2: [Rgb, Rgb]
	c1: Rgb
	c2: Rgb
}

// Floats per vertex: position, color, then for a disc stack its local position, second color
// and mode (0: a plain colored triangle, 1: a disc stack)
const STRIDE = 12
// Half side of a disc stack's quad, in units of the cell's size times the noise: the outer shadow
// ring reaches twice the largest disc's radius, 0.4
const STACK = 0.8

const VERTEX = `#version 300 es
in vec2 aPos;
in vec4 aColor;
in vec2 aLocal;
in vec3 aColor2;
in float aMode;
uniform vec2 uSize;
out vec4 vColor;
out vec2 vLocal;
flat out vec3 vColor2;
flat out float vMode;
void main() {
	gl_Position = vec4(aPos.x / uSize.x * 2.0 - 1.0, 1.0 - aPos.y / uSize.y * 2.0, 0.0, 1.0);
	vColor = aColor;
	vLocal = aLocal;
	vColor2 = aColor2;
	vMode = aMode;
}`

// A disc stack: for radii 0.4, 0.3, 0.2 and 0.1, a black shadow fading from alpha 10 at the
// radius to 0 at twice the radius, then the disc shaded from the first color at its top to the
// second at its bottom. Output is premultiplied.
const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;
in vec2 vLocal;
flat in vec3 vColor2;
flat in float vMode;
out vec4 outColor;
void main() {
	float len = length(vLocal);
	vec4 col = vec4(0.0);
	for (int l = 0; l < 4; l++) {
		float r = 0.4 - 0.1 * float(l);
		float d = len / r;
		float aa = max(fwidth(d), 1e-6);
		float shadow = 10.0 / 255.0 * clamp(2.0 - d, 0.0, 1.0);
		col = vec4(0.0, 0.0, 0.0, shadow) + col * (1.0 - shadow);
		float cover = clamp((1.0 - d) / aa + 0.5, 0.0, 1.0);
		vec3 shade = mix(vColor.rgb, vColor2, clamp((vLocal.y / r + 1.0) * 0.5, 0.0, 1.0));
		col = vec4(shade * cover, cover) + col * (1.0 - cover);
	}
	outColor = vMode < 0.5 ? vec4(vColor.rgb * vColor.a, vColor.a) : col;
}`

type Renderer = {
	canvas: HTMLCanvasElement
	draw: (data: Float32Array, vertices: number) => void
}

// Triangles with a color per vertex and disc stacks, on a WebGL2 canvas of their own
const createRenderer = (width: number, height: number): Renderer => {
	const canvas = document.createElement("canvas")
	canvas.width = width
	canvas.height = height
	const gl = canvas.getContext("webgl2", { antialias: true })
	if (!gl) throw new Error("WebGL2 is not available")
	const program = linkProgram(gl, VERTEX, FRAGMENT)
	const vao = gl.createVertexArray()
	gl.bindVertexArray(vao)
	const buffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
	const attribute = (name: string, size: number, offset: number): void => {
		const location = gl.getAttribLocation(program, name)
		gl.enableVertexAttribArray(location)
		gl.vertexAttribPointer(
			location,
			size,
			gl.FLOAT,
			false,
			STRIDE * 4,
			offset * 4,
		)
	}
	attribute("aPos", 2, 0)
	attribute("aColor", 4, 2)
	attribute("aLocal", 2, 6)
	attribute("aColor2", 3, 8)
	attribute("aMode", 1, 11)
	gl.bindVertexArray(null)
	const uSize = gl.getUniformLocation(program, "uSize")

	return {
		canvas,
		draw: (data, vertices) => {
			gl.viewport(0, 0, width, height)
			gl.clearColor(0, 0, 0, 0)
			gl.clear(gl.COLOR_BUFFER_BIT)
			gl.disable(gl.DEPTH_TEST)
			gl.enable(gl.BLEND)
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
			gl.useProgram(program)
			gl.uniform2f(uSize, width, height)
			gl.bindVertexArray(vao)
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
			gl.bufferData(
				gl.ARRAY_BUFFER,
				data.subarray(0, vertices * STRIDE),
				gl.STREAM_DRAW,
			)
			gl.drawArrays(gl.TRIANGLES, 0, vertices)
			gl.bindVertexArray(null)
		},
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let renderer: Renderer | null = null

	let top: Rgb = [0, 0, 0]
	let bottom: Rgb = [0, 0, 0]
	let cc = 0
	let exponents = [1, 1, 1, 1]
	let offsets = [0, 0, 0, 0]
	let det = 0
	let des = 0
	let off = 0
	let cells: Cell[] = []

	let data = new Float32Array(1 << 20)
	let count = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		top = rcol()
		bottom = rcol()
		cc = p.floor(p.random(4, p.random(40)))

		let px1 = p.random(1, 4)
		if (p.random(1) < 0.5) px1 = p.random(0.25, 1)
		let px2 = p.random(1, 4)
		if (p.random(1) < 0.5) px2 = p.random(0.25, 1)
		let py1 = p.random(1, 4)
		if (p.random(1) < 0.5) py1 = p.random(0.25, 1)
		let py2 = p.random(1, 4)
		if (p.random(1) < 0.5) py2 = p.random(0.25, 1)
		exponents = [px1, px2, py1, py2]

		// Drawn in a 960 x 960 space
		const unit = p.min(p.width, p.height) / 960
		det = p.random(0.01) / unit
		des = p.random(1000)
		off = 10 * unit

		cells = []
		for (let k = 0; k < cc * cc; k++) {
			const tie1: [Rgb, Rgb] = [rcol(), rcol()]
			const tie2: [Rgb, Rgb] = [rcol(), rcol()]
			const c1 = rcol()
			let c2 = rcol()
			let guard = 0
			while (sameColor(c1, c2) && guard++ < 100) c2 = rcol()
			cells.push({ tie1, tie2, c1, c2 })
		}

		// Phases of the exponent swings, drawn after the still's random calls
		offsets = exponents.map(() => p.random(p.TAU))

		if (!renderer) renderer = createRenderer(p.width, p.height)
	}

	const vertex = (
		x: number,
		y: number,
		c: Rgba,
		u = 0,
		v = 0,
		c2: Rgb = [0, 0, 0],
		mode = 0,
	): void => {
		if ((count + 1) * STRIDE > data.length) {
			const grown = new Float32Array(data.length * 2)
			grown.set(data)
			data = grown
		}
		const k = count * STRIDE
		data[k] = x
		data[k + 1] = y
		data[k + 2] = c[0]
		data[k + 3] = c[1]
		data[k + 4] = c[2]
		data[k + 5] = c[3]
		data[k + 6] = u
		data[k + 7] = v
		data[k + 8] = c2[0] / 255
		data[k + 9] = c2[1] / 255
		data[k + 10] = c2[2] / 255
		data[k + 11] = mode
		count++
	}

	const triangle = (
		a: Point,
		ca: Rgba,
		b: Point,
		cb: Rgba,
		c: Point,
		cc2: Rgba,
	): void => {
		vertex(a.x, a.y, ca)
		vertex(b.x, b.y, cb)
		vertex(c.x, c.y, cc2)
	}

	p.draw = (): void => {
		if (!renderer) return
		const phase = loopPhase(p)
		const [px1, px2, py1, py2] = exponents.map(
			(e, k) =>
				e *
				Math.exp(SWING * (Math.sin(phase + offsets[k]) - Math.sin(offsets[k]))),
		)
		count = 0

		// Background shaded from one color at the top to another at the bottom
		const w = p.width
		const h = p.height
		const ct = rgba(top, 255)
		const cb = rgba(bottom, 255)
		triangle({ x: 0, y: 0 }, ct, { x: w, y: 0 }, ct, { x: w, y: h }, cb)
		triangle({ x: 0, y: 0 }, ct, { x: w, y: h }, cb, { x: 0, y: h }, cb)

		const shadowClear = rgba([0, 0, 0], 0)
		const shadow = rgba([0, 0, 0], 30)
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const cell = cells[j * cc + i]
				const vx1 = p.map(i, 0, cc, 0, 1)
				const vx2 = p.map(i + 1, 0, cc, 0, 1)
				const vy1 = p.map(j, 0, cc, 0, 1)
				const vy2 = p.map(j + 1, 0, cc, 0, 1)

				const x1 = vx1 ** p.map(j, 0, cc, px1, px2) * w
				const x2 = vx2 ** p.map(j + 1, 0, cc, px1, px2) * w
				const x3 = x1
				const x4 = x2
				const y1 = vy1 ** p.map(i, 0, cc, py1, py2) * h
				const y2 = vy2 ** p.map(i + 1, 0, cc, py1, py2) * h
				const y3 = vy2 ** p.map(i, 0, cc, py1, py2) * h
				const y4 = vy1 ** p.map(i + 1, 0, cc, py1, py2) * h

				const a: Point = { x: x1, y: y1 }
				const b: Point = { x: x2, y: y2 }
				const c: Point = { x: x3, y: y3 }
				const d: Point = { x: x4, y: y4 }

				// Bow tie a, b, d, c: two colors on its two diagonals
				bowTie(a, b, d, c, cell.tie1[0], cell.tie1[1])

				gradientFill(
					[a, d, { x: x4 + off, y: y4 - off }, { x: x1 - off, y: y1 - off }],
					[1, 1, 0, 0],
					shadowClear,
					shadow,
				)
				gradientFill(
					[d, b, { x: x2 + off, y: y2 + off }, { x: x4 + off, y: y4 - off }],
					[1, 1, 0, 0],
					shadowClear,
					shadow,
				)
				gradientFill(
					[b, c, { x: x3 - off, y: y3 + off }, { x: x2 + off, y: y2 + off }],
					[1, 1, 0, 0],
					shadowClear,
					shadow,
				)
				gradientFill(
					[c, a, { x: x1 - off, y: y1 - off }, { x: x3 - off, y: y3 + off }],
					[1, 1, 0, 0],
					shadowClear,
					shadow,
				)

				// Bow tie a, b, c, d
				bowTie(a, b, c, d, cell.tie2[0], cell.tie2[1])

				const cx = (x1 + x2) * 0.5
				const cy = (y1 + y2) * 0.5
				// Four discs of radii 0.4, 0.3, 0.2 and 0.1 times the noise times the cell's size
				const n = p.noise(des + cx * det, des + cy * det)
				const sx = (x2 - x1) * n
				const sy = (y2 - y1) * n
				if (sx !== 0 && sy !== 0) stack(cx, cy, sx, sy, cell.c1, cell.c2)
			}
		}

		renderer.draw(data, count)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.clearRect(0, 0, w, h)
		ctx.drawImage(renderer.canvas, 0, 0)
	}

	// Quad of a disc stack centered on (cx, cy), its local unit scaled by (sx, sy)
	const stack = (
		cx: number,
		cy: number,
		sx: number,
		sy: number,
		c1: Rgb,
		c2: Rgb,
	): void => {
		const color = rgba(c1, 255)
		const corner = (u: number, v: number): void =>
			vertex(cx + u * sx, cy + v * sy, color, u, v, c2, 1)
		corner(-STACK, -STACK)
		corner(STACK, -STACK)
		corner(STACK, STACK)
		corner(-STACK, -STACK)
		corner(STACK, STACK)
		corner(-STACK, STACK)
	}

	// Self-intersecting quad p0 p1 p2 p3 (colors c1, c1, c2, c2), filled as two triangles
	// meeting where p0-p1 crosses p2-p3, the crossing taking the mean color
	const bowTie = (
		p0: Point,
		p1: Point,
		p2: Point,
		p3: Point,
		c1: Rgb,
		c2: Rgb,
	): void => {
		const center = intersection(p0, p1, p2, p3)
		const from = rgba(c1, 255)
		const to = rgba(c2, 255)
		if (!center) {
			gradientFill([p0, p1, p2, p3], [0, 0, 1, 1], from, to, 0.3)
			return
		}
		gradientFill([center, p1, p2], [0.5, 0, 1], from, to, 0.3)
		gradientFill([center, p3, p0], [0.5, 1, 0], from, to, 0.3)
	}

	// Crossing point of segments a-b and c-d, or null when they do not cross
	const intersection = (
		a: Point,
		b: Point,
		c: Point,
		d: Point,
	): Point | null => {
		const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x)
		if (Math.abs(den) < 1e-9) return null
		const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den
		const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den
		if (t < 0 || t > 1 || u < 0 || u > 1) return null
		return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
	}

	// Polygon whose color goes from colA (t = 0) to colB (t = 1); t is affine, set by the first
	// three points, and clamped to [0, 1] at each corner
	const gradientFill = (
		points: Point[],
		ts: number[],
		colA: Rgba,
		colB: Rgba,
		grow = 0,
	): void => {
		const [a, b, c] = points
		const det2 = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)
		if (Math.abs(det2) < 1e-9) return
		const gx =
			((ts[1] - ts[0]) * (c.y - a.y) - (ts[2] - ts[0]) * (b.y - a.y)) / det2
		const gy =
			((b.x - a.x) * (ts[2] - ts[0]) - (c.x - a.x) * (ts[1] - ts[0])) / det2
		const g2 = gx * gx + gy * gy
		let shape = points
		if (grow > 0) {
			let cx = 0
			let cy = 0
			for (const pt of points) {
				cx += pt.x / points.length
				cy += pt.y / points.length
			}
			shape = points.map((pt): Point => {
				const dd = Math.hypot(pt.x - cx, pt.y - cy) || 1
				return {
					x: pt.x + ((pt.x - cx) / dd) * grow,
					y: pt.y + ((pt.y - cy) / dd) * grow,
				}
			})
		}
		const colorAt = (pt: Point): Rgba => {
			const t =
				g2 < 1e-12
					? ts[0] > 0.5
						? 1
						: 0
					: Math.min(
							1,
							Math.max(0, ts[0] + gx * (pt.x - a.x) + gy * (pt.y - a.y)),
						)
			return [
				colA[0] + (colB[0] - colA[0]) * t,
				colA[1] + (colB[1] - colA[1]) * t,
				colA[2] + (colB[2] - colA[2]) * t,
				colA[3] + (colB[3] - colA[3]) * t,
			]
		}
		const c0 = colorAt(shape[0])
		for (let k = 1; k < shape.length - 1; k++) {
			triangle(
				shape[0],
				c0,
				shape[k],
				colorAt(shape[k]),
				shape[k + 1],
				colorAt(shape[k + 1]),
			)
		}
	}

	const sameColor = (a: Rgb, b: Rgb): boolean =>
		new Set(colors.map((hex) => hex.toLowerCase())).size > 1 &&
		a[0] === b[0] &&
		a[1] === b[1] &&
		a[2] === b[2]

	const rgba = (col: Rgb, alpha: number): Rgba => [
		col[0] / 255,
		col[1] / 255,
		col[2] / 255,
		alpha / 255,
	]

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "flat_motion",
	})
}

new p5(sketch)
