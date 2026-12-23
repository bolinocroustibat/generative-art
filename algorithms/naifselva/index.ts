import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }
type Triangle = { p1: Point; p2: Point; p3: Point }
type Rgb = [number, number, number]

const VERTEX_SOURCE = `
attribute vec2 position;
attribute vec3 color;
uniform vec2 resolution;
varying vec3 vColor;
void main() {
	vec2 clip = position / resolution * 2.0 - 1.0;
	gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
	vColor = color;
}
`

const FRAGMENT_SOURCE = `
precision mediump float;
varying vec3 vColor;
void main() {
	gl_FragColor = vec4(vColor, 1.0);
}
`

// Floats per vertex: x, y, r, g, b
const STRIDE = 5

// Triangles with a color per vertex need a GPU: they are drawn on an offscreen
// WebGL canvas, then copied onto the p5 canvas.
const createGradientRenderer = (
	width: number,
	height: number,
	density: number,
): {
	canvas: HTMLCanvasElement
	draw: (data: Float32Array, background: Rgb) => void
} => {
	const canvas = document.createElement("canvas")
	canvas.width = Math.round(width * density)
	canvas.height = Math.round(height * density)
	const gl = canvas.getContext("webgl", {
		alpha: false,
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
	gl.vertexAttribPointer(color, 3, gl.FLOAT, false, STRIDE * 4, 8)
	gl.uniform2f(gl.getUniformLocation(program, "resolution"), width, height)
	gl.viewport(0, 0, canvas.width, canvas.height)

	return {
		canvas,
		draw: (data, background): void => {
			gl.clearColor(background[0], background[1], background[2], 1)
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

const lerpPoint = (a: Point, b: Point, t: number): Point => ({
	x: a.x + (b.x - a.x) * t,
	y: a.y + (b.y - a.y) * t,
})

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let renderer: ReturnType<typeof createGradientRenderer>

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		renderer = createGradientRenderer(p.width, p.height, p.pixelDensity())
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	const generate = (): void => {
		p.randomSeed(seed)

		// The Processing sketch was 960 x 960: same margin and point density
		const unit = p.height / 960
		const bb = 100 * unit
		const area = (p.width * p.height) / (p.height * p.height)
		const cc = p.floor(p.random(400, 1000) * area)
		const points: Point[] = []
		for (let i = 0; i < cc; i++) {
			points.push({
				x: p.random(-bb, p.width + bb),
				y: p.random(-bb, p.height + bb),
			})
		}
		const tris = triangulate(points)

		// The original redraws from the same seed every frame
		p.randomSeed(seed)
		const amp1 = p.random(1) * p.random(1)
		const amp2 = p.random(1) * p.random(1)

		const data = new Float32Array(tris.length * 3 * STRIDE)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const masks = new Path2D()
		tris.forEach((t, i) => {
			const { p1, p2, p3 } = t
			const offset = i * 3 * STRIDE
			data.set([p1.x, p1.y, ...rcol()], offset)
			data.set([p2.x, p2.y, ...rcol()], offset + STRIDE)
			data.set([p3.x, p3.y, ...rcol()], offset + STRIDE * 2)

			const cen: Point = {
				x: (p1.x + p2.x + p3.x) / 3,
				y: (p1.y + p2.y + p3.y) / 3,
			}
			const i1 = lerpPoint(p1, cen, amp1)
			const i2 = lerpPoint(p2, cen, amp1)
			const i3 = lerpPoint(p3, cen, amp1)
			const c1 = lerpPoint(lerpPoint(p1, p2, 0.5), cen, amp2)
			const c2 = lerpPoint(lerpPoint(p2, p3, 0.5), cen, amp2)
			const c3 = lerpPoint(lerpPoint(p3, p1, 0.5), cen, amp2)
			// Black frame around a hexagonal window onto the gradient
			const outline = [p1, p2, p3, p1, c3, i3, c2, i2, c1, i1, c3, p1, c3]
			masks.moveTo(outline[0].x, outline[0].y)
			for (const q of outline.slice(1)) masks.lineTo(q.x, q.y)
			masks.closePath()
		})

		renderer.draw(data, [250 / 255, 250 / 255, 250 / 255])
		p.background(250)
		ctx.drawImage(renderer.canvas, 0, 0, p.width, p.height)
		ctx.fillStyle = "#000"
		ctx.fill(masks, "evenodd")
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "naifselva",
	})
}

new p5(sketch)
