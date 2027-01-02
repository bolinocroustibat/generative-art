import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of radigrafff: the same squares and spirographs, inked by subtraction. The
// spirograph in each square swings slowly about its centre, neighbours in opposite directions
// and each at its own timing. The tiles, the grid and the scribbles are drawn once and kept; the
// spirographs are subtracted over them. At time 0 it is the still's picture; it loops.

// Floats per line vertex: position around the centre, centre, alpha, swing, offset
const STRIDE = 7

// Each spirograph turns about its centre; lines are subtracted like p5's SUBTRACT blend mode
const VERTEX = `#version 300 es
in vec2 aPos;
in vec2 aCenter;
in vec3 aSpin;
uniform float uPhase;
uniform float uUnit;
uniform vec2 uSize;
out float vAlpha;
void main() {
	float a = aSpin.y * (sin(uPhase + aSpin.z) - sin(aSpin.z));
	float c = cos(a);
	float s = sin(a);
	vec2 p = (aCenter + vec2(c * aPos.x - s * aPos.y, s * aPos.x + c * aPos.y)) * uUnit;
	gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
	vAlpha = aSpin.x;
}`

const FRAGMENT = `#version 300 es
precision highp float;
in float vAlpha;
uniform vec3 uColor;
out vec4 outColor;
void main() {
	outColor = vec4(uColor * vAlpha, vAlpha);
}`

// The kept picture, drawn as it is
const BACK_VERTEX = `#version 300 es
in vec2 aCorner;
out vec2 vUv;
void main() {
	vUv = vec2(aCorner.x, -aCorner.y) * 0.5 + 0.5;
	gl_Position = vec4(aCorner, 0.0, 1.0);
}`

const BACK_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uBack;
out vec4 outColor;
void main() {
	outColor = texture(uBack, vUv);
}`

type Renderer = {
	canvas: HTMLCanvasElement
	upload: (back: HTMLCanvasElement, lines: number[], color: Rgb) => void
	draw: (phase: number, unit: number) => void
}

const createRenderer = (width: number, height: number): Renderer => {
	const canvas = document.createElement("canvas")
	canvas.width = width
	canvas.height = height
	const gl = canvas.getContext("webgl2", {
		antialias: true,
		premultipliedAlpha: true,
	})
	if (!gl) throw new Error("WebGL2 is not available")
	const program = linkProgram(gl, VERTEX, FRAGMENT)
	const backProgram = linkProgram(gl, BACK_VERTEX, BACK_FRAGMENT)

	const buffer = gl.createBuffer()
	const vao = gl.createVertexArray()
	gl.bindVertexArray(vao)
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
	attribute("aCenter", 2, 2)
	attribute("aSpin", 3, 4)

	const backVao = gl.createVertexArray()
	gl.bindVertexArray(backVao)
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
	gl.bufferData(
		gl.ARRAY_BUFFER,
		new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
		gl.STATIC_DRAW,
	)
	const corner = gl.getAttribLocation(backProgram, "aCorner")
	gl.enableVertexAttribArray(corner)
	gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
	gl.bindVertexArray(null)

	const texture = gl.createTexture()
	const uPhase = gl.getUniformLocation(program, "uPhase")
	const uUnit = gl.getUniformLocation(program, "uUnit")
	const uSize = gl.getUniformLocation(program, "uSize")
	const uColor = gl.getUniformLocation(program, "uColor")
	let count = 0
	let color: Rgb = [0, 0, 0]

	return {
		canvas,
		upload: (back, lines, rgb) => {
			gl.bindTexture(gl.TEXTURE_2D, texture)
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, back)
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
			gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lines), gl.STATIC_DRAW)
			count = lines.length / STRIDE
			color = rgb
		},
		draw: (phase, unit) => {
			gl.viewport(0, 0, width, height)
			gl.disable(gl.DEPTH_TEST)
			gl.disable(gl.BLEND)
			gl.useProgram(backProgram)
			gl.bindTexture(gl.TEXTURE_2D, texture)
			gl.bindVertexArray(backVao)
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

			gl.enable(gl.BLEND)
			gl.blendEquationSeparate(gl.FUNC_REVERSE_SUBTRACT, gl.FUNC_ADD)
			gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
			gl.useProgram(program)
			gl.uniform1f(uPhase, phase)
			gl.uniform1f(uUnit, unit)
			gl.uniform2f(uSize, width, height)
			gl.uniform3f(uColor, color[0] / 255, color[1] / 255, color[2] / 255)
			gl.bindVertexArray(vao)
			gl.drawArrays(gl.TRIANGLES, 0, count)
			gl.bindVertexArray(null)
		},
	}
}

// Drawn in a 960 x 960 space; the short side of the canvas is 960 units
const REF_SHORT = 960
// Stroke weights of the 10 000 scribbles are spread over a few batches
const WEIGHT_STEPS = 6

type Quad = { x: number; y: number; w: number; h: number }
type Rgb = [number, number, number]

// A spirograph: its centre, its line alpha, its lines (around the centre) and its swing
type Form = {
	x: number
	y: number
	alpha: number
	verts: number[]
	amp: number
	off: number
}

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ready = false
	let graphics: p5.Graphics | null = null
	let renderer: Renderer | null = null
	let forms: Form[] = []
	let unit = 1
	let lineRgb: Rgb = [0, 0, 0]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const col = (i: number): Rgb => rgbColors[i % rgbColors.length]

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = value % n
		const c1 = rgbColors[p.floor(v % n)]
		const c2 = rgbColors[p.floor((v + 1) % n)]
		const m = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * m,
			c1[1] + (c2[1] - c1[1]) * m,
			c1[2] + (c2[2] - c1[2]) * m,
		]
	}

	const build = (): void => {
		ready = false
		graphics?.remove()
		const g = p.createGraphics(p.width, p.height, p.WEBGL)
		graphics = g
		g.pixelDensity(1)
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / REF_SHORT
		const W = p.width / unit
		const H = p.height / unit

		g.push()
		g.blendMode(p.BLEND)
		g.background("#efcebf")
		g.translate(-p.width / 2, -p.height / 2)
		g.scale(unit)
		g.blendMode(p.SUBTRACT)

		const sub = p.floor(p.random(4, 14))
		const div = p.floor(2 ** p.floor(p.random(5)))
		const ss = W / sub
		const rows = p.ceil(H / ss)
		const sss = ss / div

		// Square tiles packed at random until the grid is full
		const spaces: boolean[][] = Array.from({ length: sub }, () =>
			new Array(rows).fill(false),
		)
		const quads: Quad[] = []
		let fress = sub * rows
		while (fress > 0) {
			p.random(1, sub * p.random(0.5, 1))
			const h = p.floor(p.random(1, p.min(sub, rows) * p.random(0.5, 1)))
			const w = h
			const x = p.floor(p.random(sub - w + 1))
			const y = p.floor(p.random(rows - h + 1))
			let free = true
			for (let yy = 0; yy < h && free; yy++) {
				for (let xx = 0; xx < w; xx++) {
					if (spaces[x + xx][y + yy]) {
						free = false
						break
					}
				}
			}
			if (free) {
				fress -= w * h
				for (let yy = 0; yy < h; yy++) {
					for (let xx = 0; xx < w; xx++) spaces[x + xx][y + yy] = true
				}
				quads.push({ x, y, w, h })
			}
		}

		const bb = 2
		lineRgb = col(1)
		const [lr, lg, lb] = lineRgb
		forms = []
		for (const q of quads) {
			const [r, gg, b] = getColor(p.random(rgbColors.length))
			g.fill(r, gg, b, p.random(256))
			g.noStroke()
			g.rect(
				q.x * ss + bb,
				q.y * ss + bb,
				q.w * ss - bb * 2,
				q.h * ss - bb * 2,
				bb * 2,
			)

			const alpha = p.random(30, 60)
			forms.push(
				form(
					q.x * ss + q.w * ss * 0.5,
					q.y * ss + q.h * ss * 0.5,
					p.min(q.w, q.h) * 0.8 * ss,
					alpha,
				),
			)
		}

		g.stroke(lr, lg, lb, p.random(40, 50))
		for (const thick of [false, true]) {
			g.strokeWeight(thick ? 1.2 : 0.8)
			g.beginShape(p.LINES)
			for (let i = 0; i <= p.max(sub, rows) * div; i++) {
				if ((i % div === 0) !== thick) continue
				const v = sss * i
				g.vertex(0, v)
				g.vertex(W, v)
				g.vertex(v, 0)
				g.vertex(v, H)
			}
			g.endShape()
		}

		// Spent and unused: one random alpha per cell
		for (let i = 0; i < sub * sub; i++) p.random(255)

		// Ten thousand short dark scribbles; arcs as polylines, grouped by stroke weight
		const batches: { verts: number[]; cols: number[] }[] = Array.from(
			{ length: WEIGHT_STEPS },
			() => ({ verts: [], cols: [] }),
		)
		const scribbles = p.floor((10000 * W * H) / (REF_SHORT * REF_SHORT))
		for (let i = 0; i < scribbles; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = p.random(12)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.PI * 0.3)
			const gray = p.random(40)
			const alpha = p.random(255) * p.random(1) * p.random(1)
			const weight = p.random(1)
			const batch =
				batches[p.min(WEIGHT_STEPS - 1, p.floor(weight * WEIGHT_STEPS))]
			const steps = 6
			for (let k = 0; k < steps; k++) {
				const t1 = a1 + ((a2 - a1) * k) / steps
				const t2 = a1 + ((a2 - a1) * (k + 1)) / steps
				batch.verts.push(
					x + p.cos(t1) * s * 0.5,
					y + p.sin(t1) * s * 0.5,
					x + p.cos(t2) * s * 0.5,
					y + p.sin(t2) * s * 0.5,
				)
				batch.cols.push(gray, alpha, gray, alpha)
			}
		}
		batches.forEach((batch, b) => {
			g.strokeWeight((b + 0.5) / WEIGHT_STEPS)
			g.beginShape(p.LINES)
			for (let v = 0; v < batch.verts.length; v += 2) {
				g.stroke(batch.cols[v], batch.cols[v + 1])
				g.vertex(batch.verts[v], batch.verts[v + 1])
			}
			g.endShape()
		})

		g.blendMode(p.BLEND)
		g.pop()

		// Motion only, after all of the still's random calls
		forms.forEach((f, n) => {
			f.amp = p.random(0.3, 0.8) * (n % 2 === 0 ? 1 : -1)
			f.off = p.random(p.TWO_PI)
		})

		// Everything but the spirographs stays still: keep it as a texture, under the spirographs
		if (!renderer) renderer = createRenderer(p.width, p.height)
		const data: number[] = []
		for (const f of forms) {
			const v = f.verts
			for (let k = 0; k < v.length; k += 4) {
				lineQuad(data, f, v[k], v[k + 1], v[k + 2], v[k + 3])
			}
		}
		renderer.upload(g.elt as HTMLCanvasElement, data, lineRgb)

		ready = true
	}

	// One line as a quad one unit wide (strokes scale with the drawing), in the 960-unit space
	// around its spirograph's centre
	const lineQuad = (
		data: number[],
		f: Form,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
	): void => {
		const len = Math.hypot(x2 - x1, y2 - y1)
		const half = 0.5
		const dx = len > 0 ? ((x2 - x1) / len) * half : half
		const dy = len > 0 ? ((y2 - y1) / len) * half : 0
		const corners = [
			[x1 - dx + dy, y1 - dy - dx],
			[x1 - dx - dy, y1 - dy + dx],
			[x2 + dx - dy, y2 + dy + dx],
			[x2 + dx + dy, y2 + dy - dx],
		]
		for (const n of [0, 1, 2, 0, 2, 3]) {
			data.push(
				corners[n][0],
				corners[n][1],
				f.x,
				f.y,
				f.alpha / 255,
				f.amp,
				f.off,
			)
		}
	}

	p.draw = (): void => {
		if (!ready || !renderer) return
		renderer.draw(loopPhase(p), unit)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(renderer.canvas, 0, 0)
	}

	// 1200 lines between two wobbling orbits, around (x, y)
	const form = (x: number, y: number, s: number, alpha: number): Form => {
		const seg = 1200
		let r1 = s * p.random(0.3, 0.5)
		let r2 = s * p.random(0.5)
		const d1 = s * p.random(0.1)
		const d2 = s * p.random(0.1)
		r1 -= d1
		r2 -= d2
		const mr1 = 1 - p.random(0.4)
		const mr2 = 1 - p.random(0.4)
		const step = p.TWO_PI / seg
		const osc1 = step * p.floor(p.random(1, 14))
		const osc2 = step * p.floor(p.random(1, 14))
		const da1 = step * p.floor(p.random(6, p.random(40)))
		const da2 = step * p.floor(p.random(6, p.random(40)))
		const a1 = p.random(p.TWO_PI)
		const a2 = p.random(p.TWO_PI)
		const dd1 = step * p.floor(p.random(1, p.random(40)))
		const dd2 = step * p.floor(p.random(1, p.random(40)))

		const verts: number[] = []
		for (let i = 0; i < seg; i++) {
			const o1 = p.map(p.cos(osc1 * i), -1, 1, mr1, 1)
			const o2 = p.map(p.cos(osc2 * i), -1, 1, mr2, 1)
			verts.push(
				p.cos(a1 + da1 * i) * r1 * o1 + p.cos(dd1 * i) * d1,
				p.sin(a1 + da1 * i) * r1 * o1 + p.sin(dd1 * i) * d1,
				p.cos(a2 + da2 * i) * r2 * o2 + p.cos(dd2 * i) * d2,
				p.sin(a2 + da2 * i) * r2 * o2 + p.sin(dd2 * i) * d2,
			)
		}
		return { x, y, alpha, verts, amp: 0, off: 0 }
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "radigrafff_motion",
	})
}

new p5(sketch)
