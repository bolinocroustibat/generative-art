import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }
type Triangle = { p1: Point; p2: Point; p3: Point }
type Node = Point & { s: number }
type Rgb = [number, number, number]

const GREEN: Rgb = [0x9a, 0xe3, 0x2e]
const WHITE: Rgb = [255, 255, 255]
const BLACK: Rgb = [0, 0, 0]

const VERTEX_SOURCE = `
attribute vec2 position;
attribute vec4 color;
uniform vec2 resolution;
varying vec4 vColor;
void main() {
	vec2 clip = position / resolution * 2.0 - 1.0;
	gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
	vColor = color;
}
`

const FRAGMENT_SOURCE = `
precision mediump float;
varying vec4 vColor;
void main() {
	gl_FragColor = vec4(vColor.rgb * vColor.a, vColor.a);
}
`

// Floats per vertex: x, y, r, g, b, a
const STRIDE = 6

// Triangles with an alpha per vertex need a GPU: they are drawn on a transparent
// offscreen WebGL canvas, then composited onto the p5 canvas.
const createGradientLayer = (
	width: number,
	height: number,
	density: number,
): {
	canvas: HTMLCanvasElement
	draw: (data: Float32Array) => void
} => {
	const canvas = document.createElement("canvas")
	canvas.width = Math.round(width * density)
	canvas.height = Math.round(height * density)
	const gl = canvas.getContext("webgl", {
		alpha: true,
		premultipliedAlpha: true,
		antialias: true,
		preserveDrawingBuffer: true,
	})
	if (!gl) throw new Error("WebGL is not available")

	const compile = (type: number, source: string): WebGLShader => {
		const shader = gl.createShader(type)
		if (!shader) throw new Error("Cannot create shader")
		gl.shaderSource(shader, source)
		gl.compileShader(shader)
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			throw new Error(gl.getShaderInfoLog(shader) ?? "Shader error")
		}
		return shader
	}
	const program = gl.createProgram()
	gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX_SOURCE))
	gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT_SOURCE))
	gl.linkProgram(program)
	gl.useProgram(program)

	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
	const position = gl.getAttribLocation(program, "position")
	const color = gl.getAttribLocation(program, "color")
	gl.enableVertexAttribArray(position)
	gl.enableVertexAttribArray(color)
	gl.vertexAttribPointer(position, 2, gl.FLOAT, false, STRIDE * 4, 0)
	gl.vertexAttribPointer(color, 4, gl.FLOAT, false, STRIDE * 4, 8)
	gl.uniform2f(gl.getUniformLocation(program, "resolution"), width, height)
	gl.viewport(0, 0, canvas.width, canvas.height)
	gl.enable(gl.BLEND)
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

	return {
		canvas,
		draw: (data): void => {
			gl.clearColor(0, 0, 0, 0)
			gl.clear(gl.COLOR_BUFFER_BIT)
			gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
			gl.drawArrays(gl.TRIANGLES, 0, data.length / STRIDE)
		},
	}
}

// Bowyer-Watson Delaunay triangulation, as in the sketch's Triangulator tab
const triangulate = (points: Point[]): Triangle[] => {
	const vertices = [...points].sort((a, b) => a.x - b.x)
	let xmin = vertices[0].x
	let ymin = vertices[0].y
	let xmax = xmin
	let ymax = ymin
	for (const v of vertices) {
		xmin = Math.min(xmin, v.x)
		xmax = Math.max(xmax, v.x)
		ymin = Math.min(ymin, v.y)
		ymax = Math.max(ymax, v.y)
	}
	const dmax = Math.max(xmax - xmin, ymax - ymin)
	const xmid = (xmax + xmin) * 0.5
	const ymid = (ymax + ymin) * 0.5
	const s1: Point = { x: xmid - 2 * dmax, y: ymid - dmax }
	const s2: Point = { x: xmid, y: ymid + 2 * dmax }
	const s3: Point = { x: xmid + 2 * dmax, y: ymid - dmax }

	type Cell = Triangle & { cx: number; cy: number; r2: number }
	const cell = (p1: Point, p2: Point, p3: Point): Cell => {
		const d =
			2 * (p1.x * (p2.y - p3.y) + p2.x * (p3.y - p1.y) + p3.x * (p1.y - p2.y))
		const a1 = p1.x * p1.x + p1.y * p1.y
		const a2 = p2.x * p2.x + p2.y * p2.y
		const a3 = p3.x * p3.x + p3.y * p3.y
		const cx =
			(a1 * (p2.y - p3.y) + a2 * (p3.y - p1.y) + a3 * (p1.y - p2.y)) / d
		const cy =
			(a1 * (p3.x - p2.x) + a2 * (p1.x - p3.x) + a3 * (p2.x - p1.x)) / d
		const r2 = (p2.x - cx) ** 2 + (p2.y - cy) ** 2
		return { p1, p2, p3, cx, cy, r2 }
	}

	let triangles: Cell[] = [cell(s1, s2, s3)]
	for (const v of vertices) {
		const edges: [Point, Point][] = []
		const kept: Cell[] = []
		for (const t of triangles) {
			if ((v.x - t.cx) ** 2 + (v.y - t.cy) ** 2 <= t.r2) {
				edges.push([t.p1, t.p2], [t.p2, t.p3], [t.p3, t.p1])
			} else {
				kept.push(t)
			}
		}
		// Edges shared by two removed triangles are interior: drop them
		const boundary = edges.filter(
			(e, i) =>
				!edges.some(
					(o, j) =>
						i !== j &&
						((o[0] === e[0] && o[1] === e[1]) ||
							(o[0] === e[1] && o[1] === e[0])),
				),
		)
		for (const [a, b] of boundary) kept.push(cell(a, b, v))
		triangles = kept
	}
	const isSuper = (q: Point): boolean => q === s1 || q === s2 || q === s3
	return triangles
		.filter((t) => !isSuper(t.p1) && !isSuper(t.p2) && !isSuper(t.p3))
		.map(({ p1, p2, p3 }) => ({ p1, p2, p3 }))
}

const rgba = (c: Rgb, alpha: number): string =>
	`rgba(${c[0]}, ${c[1]}, ${c[2]}, ${Math.min(255, Math.max(0, alpha)) / 255})`

const sketch = (p: p5) => {
	let seed: number
	let layer: ReturnType<typeof createGradientLayer>
	let ctx: CanvasRenderingContext2D
	// The Processing sketch was 960 x 960
	let unit = 1
	// Side of the square the circular composition fits in
	let span = 960

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		layer = createGradientLayer(p.width, p.height, p.pixelDensity())
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.height / 960
		span = p.min(p.width, p.height)
		p.strokeWeight(unit)
		p.background("#61C2C9")

		p.noStroke()
		p.fill(255, 10)
		grid(160 * unit, 10 * unit)
		p.stroke(255, 20)
		p.noFill()
		grid(40 * unit, 3 * unit)
		back1()

		const cx = p.width * 0.5
		const cy = p.height * 0.5
		ring(cx, cy, span * 0.8, span * 1.45, GREEN, 80, 0, 8)
		ring(cx, cy, span * 0.804, span * 0.9, WHITE, 40, 0, 0)

		p.noStroke()
		p.fill("#9AE32E")
		rects(40 * unit, 2 * unit)

		p.stroke(255, 90)
		circle(cx, cy, span * 0.404, span * 0.405, 256, 9)
		circle(cx, cy, span * 0.404, span * 0.41, 64, 9)

		const points = createPoints()
		borderCircles(points)
		circles(points)
	}

	const grid = (sep: number, ss: number): void => {
		p.rectMode(p.CENTER)
		for (let j = 0; j <= p.height; j += sep) {
			for (let i = 0; i <= p.width; i += sep) {
				p.rect(i, j, ss, ss)
			}
		}
	}

	const back1 = (): void => {
		const ss = 5 * unit
		const cw = p.floor(p.width / ss)
		const ch = p.floor(p.height / ss)
		p.noStroke()
		p.fill(255, 100)
		const det = p.random(0.01) / unit
		const des = p.random(1000)
		p.noiseDetail(2)
		for (let j = 0; j <= ch; j++) {
			for (let i = 0; i <= cw; i++) {
				const x = i * ss
				const y = j * ss
				const n = p.noise(des + x * det, des + y * det) ** 2
				p.ellipse(x, y, ss * n, ss * n)
			}
		}
	}

	const rects = (gridSize: number, ss: number): void => {
		for (let i = 0; i < 100; i++) {
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			xx -= xx % gridSize
			yy -= yy % gridSize
			p.rect(xx, yy, ss, ss)
		}
	}

	const circle = (
		x: number,
		y: number,
		r1: number,
		r2: number,
		c: number,
		a: number,
	): void => {
		const da = p.TAU / c
		for (let i = 0; i < c; i++) {
			const dx = p.cos(da * i + a)
			const dy = p.sin(da * i + a)
			p.line(x + dx * r1, y + dy * r1, x + dx * r2, y + dy * r2)
		}
	}

	const createPoints = (): Node[] => {
		const points: Node[] = []
		for (let i = 0; i < 100; i++) {
			const aa = p.random(p.TAU)
			const dd = p.acos(p.random(p.random(1), 1)) * span * 0.25
			const x = p.width * 0.5 + p.cos(aa) * dd
			const y = p.height * 0.5 + p.sin(aa) * dd
			const s = span * p.random(0.02, 0.1)
			const blocked = points.some((o) => p.dist(x, y, o.x, o.y) < s + o.s)
			if (!blocked) points.push({ x, y, s })
		}
		return points
	}

	// Full ring of quads fading from diameter s1 to s2: a radial gradient.
	// The quads' outlines, when stroked, are drawn as radial lines and two circles.
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
		strokeAlpha: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TAU)
		ctx.arc(x, y, inner, 0, p.TAU, true)
		ctx.fill()
		ctx.restore()

		if (strokeAlpha > 0) {
			const cc = Math.max(2, Math.floor(outer * p.PI))
			const da = p.TAU / cc
			// Each radial edge is shared by two quads
			p.stroke(255, strokeAlpha * 2)
			for (let i = 0; i < cc; i++) {
				const ang = da * i
				p.line(
					x + p.cos(ang) * r1,
					y + p.sin(ang) * r1,
					x + p.cos(ang) * r2,
					y + p.sin(ang) * r2,
				)
			}
			p.stroke(255, strokeAlpha)
			p.noFill()
			p.ellipse(x, y, s1, s1)
			p.ellipse(x, y, s2, s2)
		}
	}

	// Ring sector whose alpha goes from alp1 to alp2 along the angle: a conic gradient.
	// Processing clamps each quad's alpha to [0, 255], so the ramp is cut at zero.
	const arc3 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const amp = a2 - a1
		if (amp <= 0) return
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const end = Math.min(1, amp / p.TAU)
		const gradient = ctx.createConicGradient(a1, x, y)
		gradient.addColorStop(0, rgba(col, alp1))
		if (alp1 * alp2 < 0) {
			gradient.addColorStop((end * alp1) / (alp1 - alp2), rgba(col, 0))
		}
		gradient.addColorStop(end, rgba(col, alp2))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, Math.max(r1, r2), a1, a2)
		ctx.arc(x, y, Math.min(r1, r2), a2, a1, true)
		ctx.closePath()
		ctx.fill()
		ctx.restore()
	}

	const borderCircles = (points: Node[]): void => {
		const angles: number[] = []
		const cx = p.width * 0.5
		const cy = p.height * 0.5
		const ss = span * 0.4
		for (const point of points) {
			const ang = p.atan2(point.y - cy, point.x - cx)
			angles.push(ang)
			const nx = cx + p.cos(ang) * ss
			const ny = cy + p.sin(ang) * ss
			p.stroke(255, 40)
			p.line(nx, ny, point.x, point.y)
			p.stroke(255)
			p.ellipse(nx, ny, 4 * unit, 4 * unit)
		}
		angles.sort((a, b) => a - b)

		for (const ang of angles) {
			const dx = p.cos(ang)
			const dy = p.sin(ang)
			p.stroke(255, 40)
			p.line(
				cx + dx * ss,
				cy + dy * ss,
				cx + dx * ss * 1.05,
				cy + dy * ss * 1.05,
			)
		}

		for (let i = 0; i < angles.length; i++) {
			const a1 = angles[i]
			let a2 = angles[(i + 1) % angles.length]
			if (a1 > a2) a2 += p.TAU
			arc3(cx, cy, ss * 2.01, ss * 2.05, a1, a2, WHITE, 60, -60)
			arc3(cx, cy, ss * 2.01, ss * 2.05, a1, a2, WHITE, -60, 60)
			if (p.random(1) < 0.5) {
				arc3(cx, cy, ss * 2.11, ss * 2.1, a1, a2, GREEN, 220, -60)
			} else {
				arc3(cx, cy, ss * 2.11, ss * 2.1, a1, a2, GREEN, -60, 220)
			}
		}
	}

	const circles = (points: Node[]): void => {
		const triangles = triangulate(points)
		const data = new Float32Array(triangles.length * 3 * STRIDE)
		triangles.forEach((t, i) => {
			let col = WHITE
			let alp = 70
			if (p.random(1) < 0.16) {
				col = GREEN
				alp = 180
			}
			const [r, g, b] = col.map((v) => v / 255)
			;[t.p1, t.p2, t.p3].forEach((v, k) => {
				data.set([v.x, v.y, r, g, b, p.random(alp) / 255], (i * 3 + k) * STRIDE)
			})
		})
		layer.draw(data)
		ctx.drawImage(layer.canvas, 0, 0, p.width, p.height)
		p.stroke(255, 10)
		p.noFill()
		for (const t of triangles)
			p.triangle(t.p1.x, t.p1.y, t.p2.x, t.p2.y, t.p3.x, t.p3.y)

		for (const { x, y, s } of points) {
			let cc = p.floor(p.random(5, 17))
			if (p.random(1) < 0.2) cc = 0
			const da = p.TAU / cc
			const r = p.random(0.7, 1.0)
			const a = p.random(p.TAU)
			p.strokeWeight(0.8 * unit)
			for (let j = 0; j < cc; j++) {
				const ang = a + da * j
				const xx = x + p.cos(ang) * r * s
				const yy = y + p.sin(ang) * r * s
				p.stroke(255, 80)
				p.line(x, y, xx, yy)
				p.noStroke()
				p.fill("#DEDFE3")
				p.ellipse(xx, yy, s * 0.1, s * 0.1)
			}

			p.noStroke()
			ring(x + 2 * unit, y + 2 * unit, s * 0.8, s * 1.2, BLACK, 14, 0, 0)
			p.fill("#DEDFE3")
			p.ellipse(x, y, s, s)
			p.fill(255, 10)
			p.arc(x, y, s, s, p.PI * 1.25, p.PI * 2.25)

			p.fill(200)
			p.stroke(140)
			p.strokeWeight(s * 0.02)
			p.ellipse(x, y, s * 0.1, s * 0.1)
		}
		p.strokeWeight(unit)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nodines",
	})
}

new p5(sketch)
