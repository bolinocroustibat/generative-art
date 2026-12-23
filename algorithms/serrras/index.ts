import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Box = { x: number; y: number; z: number; w: number; h: number; d: number }

const VERTEX_SOURCE = `
attribute vec2 position;
attribute vec4 color;
varying vec4 vColor;
void main() {
	vColor = color;
	gl_Position = vec4(position, 0.0, 1.0);
}`

const FRAGMENT_SOURCE = `
precision mediump float;
varying vec4 vColor;
void main() {
	gl_FragColor = vColor;
}`

// Floats per vertex: x, y, r, g, b, a
const STRIDE = 6
const MAX_LINES = 200000

// A box split into up to 28,000 boxes, each hatched with thousands of hairlines: tens of millions
// of lines. p5 cannot draw that many, so the lines go through Processing's camera and perspective
// by hand and are drawn as 1 px GL lines on an offscreen WebGL canvas, over several frames.
// Processing's 0.12 px perspective strokes become alpha scaled by their projected width.
// The 960 px original is scaled to the short side of the canvas.
const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let glCanvas: HTMLCanvasElement
	let gl: WebGLRenderingContext
	let program: WebGLProgram
	let glBuffer: WebGLBuffer
	const vertices = new Float32Array(MAX_LINES * 2 * STRIDE)
	let lineCount = 0

	let boxes: Box[] = []
	let cursor = 0
	let drawing = false
	let unit = 1
	let w = 960
	let h = 960
	let rot: number[] = []
	let origin: number[] = []
	let eye = 0
	let focal = 0
	let near = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		setupGl()
		const colors = await getColorPalette()
		palette = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const setupGl = (): void => {
		glCanvas = document.createElement("canvas")
		glCanvas.width = p.width * p.pixelDensity()
		glCanvas.height = p.height * p.pixelDensity()
		const context = glCanvas.getContext("webgl", {
			preserveDrawingBuffer: true,
			antialias: true,
		})
		if (!context) throw new Error("WebGL is not available")
		gl = context
		const compile = (type: number, source: string): WebGLShader => {
			const shader = gl.createShader(type)
			if (!shader) throw new Error("Cannot create a shader")
			gl.shaderSource(shader, source)
			gl.compileShader(shader)
			return shader
		}
		const created = gl.createProgram()
		const buffer = gl.createBuffer()
		if (!created || !buffer) throw new Error("Cannot create WebGL objects")
		program = created
		glBuffer = buffer
		gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX_SOURCE))
		gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT_SOURCE))
		gl.linkProgram(program)
		gl.useProgram(program)
		gl.bindBuffer(gl.ARRAY_BUFFER, glBuffer)
		const position = gl.getAttribLocation(program, "position")
		const color = gl.getAttribLocation(program, "color")
		gl.enableVertexAttribArray(position)
		gl.enableVertexAttribArray(color)
		gl.vertexAttribPointer(position, 2, gl.FLOAT, false, STRIDE * 4, 0)
		gl.vertexAttribPointer(color, 4, gl.FLOAT, false, STRIDE * 4, 8)
		gl.enable(gl.BLEND)
		gl.blendFuncSeparate(
			gl.SRC_ALPHA,
			gl.ONE_MINUS_SRC_ALPHA,
			gl.ONE,
			gl.ONE_MINUS_SRC_ALPHA,
		)
		gl.viewport(0, 0, glCanvas.width, glCanvas.height)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		gl.clearColor(1, 1, 1, 1)
		gl.clear(gl.COLOR_BUFFER_BIT)
		lineCount = 0

		unit = p.min(p.width, p.height) / 960
		w = p.width / unit
		h = p.height / unit

		const fov = p.PI / p.random(3, 5)
		focal = h / 2 / Math.tan(fov / 2)
		near = focal / 10
		// perspective() leaves the default camera where it is
		eye = h / 2 / Math.tan(Math.PI / 6)

		const ry = p.random(-0.1, 0.1)
		const rz = p.random(-0.1, 0.1)
		const rx = p.HALF_PI
		const rotX = [
			1,
			0,
			0,
			0,
			Math.cos(rx),
			-Math.sin(rx),
			0,
			Math.sin(rx),
			Math.cos(rx),
		]
		const rotY = [
			Math.cos(ry),
			0,
			Math.sin(ry),
			0,
			1,
			0,
			-Math.sin(ry),
			0,
			Math.cos(ry),
		]
		const rotZ = [
			Math.cos(rz),
			-Math.sin(rz),
			0,
			Math.sin(rz),
			Math.cos(rz),
			0,
			0,
			0,
			1,
		]
		// scale(0.6) after the rotations
		rot = multiply(multiply(rotX, rotY), rotZ).map((v) => v * 0.6)
		origin = [w * 0.5, h * 0.55, -500]

		boxes = [{ x: 0, y: 0, z: 0, w: w * 3, h: h * 3, d: w * 1.5 }]
		const subs = p.floor(p.random(4000))
		for (let l = 0; l < subs; l++) {
			const pick = p.random(1)
			const ind = p.floor(p.random(boxes.length * pick))
			const b = boxes[ind]
			const w1 = p.random(0.3, 0.7) * b.w
			const w2 = b.w - w1
			const h1 = p.random(0.3, 0.7) * b.h
			const h2 = b.h - h1
			const d1 = p.random(0.3, 0.7) * b.d
			const d2 = b.d - d1

			const left = b.x - b.w * 0.5 + w1 * 0.5
			const right = b.x + b.w * 0.5 - w2 * 0.5
			const top = b.y - b.h * 0.5 + h1 * 0.5
			const bottom = b.y + b.h * 0.5 - h2 * 0.5
			const front = b.z - b.d * 0.5 + d1 * 0.5
			const back = b.z + b.d * 0.5 - d2 * 0.5
			boxes.push({ x: left, y: top, z: front, w: w1, h: h1, d: d1 })
			boxes.push({ x: right, y: top, z: front, w: w2, h: h1, d: d1 })
			boxes.push({ x: left, y: bottom, z: front, w: w1, h: h2, d: d1 })
			boxes.push({ x: right, y: bottom, z: front, w: w2, h: h2, d: d1 })
			boxes.push({ x: left, y: top, z: back, w: w1, h: h1, d: d2 })
			boxes.push({ x: right, y: top, z: back, w: w2, h: h1, d: d2 })
			boxes.push({ x: left, y: bottom, z: back, w: w1, h: h2, d: d2 })
			boxes.push({ x: right, y: bottom, z: back, w: w2, h: h2, d: d2 })
			boxes.splice(ind, 1)
		}

		cursor = 0
		drawing = true
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const multiply = (a: number[], b: number[]): number[] => {
		const out: number[] = []
		for (let r = 0; r < 3; r++) {
			for (let c = 0; c < 3; c++) {
				out.push(
					a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c],
				)
			}
		}
		return out
	}

	p.draw = (): void => {
		if (!drawing) return
		const start = performance.now()
		while (cursor < boxes.length && performance.now() - start < 60) {
			const o = boxes[cursor++]
			const c1 = rcol()
			modulo(o, c1, p.random(100, 160))
			const c2 = rcol()
			modulo(o, c2, p.random(160))
			const c3 = rcol()
			modulo(o, c3, p.random(160))
		}
		flush()
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(glCanvas, 0, 0)
		ctx.restore()
		if (cursor >= boxes.length) {
			drawing = false
			ctx.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	// The original's modulo1: up to 1,000 random hatching lines over the box
	const modulo = (o: Box, col: Rgb, alpha: number): void => {
		const mw = o.w * 0.5
		const mh = o.h * 0.5
		const md = o.d * 0.5
		const cc = 100
		const a = alpha / 255
		for (let i = 0; i < cc; i++) {
			const v = p.map(i, 0, cc - 1, -1, 1)
			const x = mw * v
			if (p.random(1) < 0.5) line(o, x, -mh, -md, x, mh, md, col, a)
			if (p.random(1) < 0.5) line(o, x, mh, -md, x, -mh, md, col, a)
			if (p.random(1) < 0.5) line(o, x, mh, md, x, mh, -md, col, a)
			if (p.random(1) < 0.5) line(o, x, -mh, md, x, -mh, -md, col, a)
			if (p.random(1) < 0.5) line(o, x, -mh, -md, x, mh, md, col, a)
			if (p.random(1) < 0.5) line(o, x, mh, -md, x, -mh, md, col, a)
			if (p.random(1) < 0.5) line(o, mw, mh * v, md, mw, mh * v, -md, col, a)
			if (p.random(1) < 0.5) line(o, mw, -mh * v, md, mw, -mh * v, -md, col, a)
			if (p.random(1) < 0.5) line(o, -mw, mh * v, -md, mw, mh * v, -md, col, a)
			if (p.random(1) < 0.5) line(o, -mw, -mh * v, md, mw, -mh * v, md, col, a)
		}
	}

	// Eye-space position of a point given in the box's local frame
	const toEye = (o: Box, x: number, y: number, z: number): number[] => {
		const lx = o.x + x
		const ly = o.y + y
		const lz = o.z + z
		const wx = origin[0] + rot[0] * lx + rot[1] * ly + rot[2] * lz
		const wy = origin[1] + rot[3] * lx + rot[4] * ly + rot[5] * lz
		const wz = origin[2] + rot[6] * lx + rot[7] * ly + rot[8] * lz
		return [wx - w / 2, wy - h / 2, eye - wz]
	}

	const line = (
		o: Box,
		x1: number,
		y1: number,
		z1: number,
		x2: number,
		y2: number,
		z2: number,
		col: Rgb,
		alpha: number,
	): void => {
		let a = toEye(o, x1, y1, z1)
		let b = toEye(o, x2, y2, z2)
		if (a[2] < near && b[2] < near) return
		// Clip against the near plane
		if (a[2] < near || b[2] < near) {
			const t = (near - a[2]) / (b[2] - a[2])
			const cut = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near]
			if (a[2] < near) a = cut
			else b = cut
		}
		if (lineCount >= MAX_LINES) flush()
		// Device pixels per world unit at depth 1, for the stroke width
		const density = p.pixelDensity()
		const k = lineCount * 2 * STRIDE
		const writeVertex = (offset: number, q: number[]): void => {
			const sx = w / 2 + (q[0] * focal) / q[2]
			const sy = h / 2 + (q[1] * focal) / q[2]
			// hint(ENABLE_STROKE_PERSPECTIVE): strokeWeight(0.2) under scale(0.6)
			const width = ((0.2 * 0.6 * focal) / q[2]) * unit * density
			vertices[offset] = (sx / w) * 2 - 1
			vertices[offset + 1] = 1 - (sy / h) * 2
			vertices[offset + 2] = col[0] / 255
			vertices[offset + 3] = col[1] / 255
			vertices[offset + 4] = col[2] / 255
			vertices[offset + 5] = alpha * Math.min(1, width)
		}
		writeVertex(k, a)
		writeVertex(k + STRIDE, b)
		lineCount++
	}

	const flush = (): void => {
		if (lineCount === 0) return
		gl.bufferData(
			gl.ARRAY_BUFFER,
			vertices.subarray(0, lineCount * 2 * STRIDE),
			gl.STREAM_DRAW,
		)
		gl.drawArrays(gl.LINES, 0, lineCount * 2)
		lineCount = 0
	}

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "serrras",
	})
}

new p5(sketch)
