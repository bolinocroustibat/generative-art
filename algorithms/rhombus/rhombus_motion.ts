import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of rhombus: the same scattered stacks of nested rhombi with their fading
// shadows. Each rhombus of a stack sways around the stack's center, the inner ones further, with
// a lag from layer to layer so the sway ripples inward. At time 0 it is the still's picture; it
// loops. Every triangle is stored once on the GPU with its stack and layer, and the vertex shader
// turns it, so a frame is a single draw call.

// Drawn in a 960 space, scaled to the canvas's short side
const SPACE = 960
// How far the outermost and innermost rhombi of a stack sway, in radians
const OUTER_SWAY = 0.12
const INNER_SWAY = 0.5
// Phase lag from one layer to the next one inward
const LAG = 0.35
// Layers below the first one of a stack (depth 0 is the innermost)
const SUB = 10

// Per vertex: position around the stack's center (2), color (4), stack center (2), stack angle,
// sway direction, sway phase offset, layer depth
const FLOATS = 12

const VERTEX_SHADER = `#version 300 es
precision highp float;
in vec2 aLocal;
in vec4 aColor;
in vec2 aCenter;
in vec4 aStack;
uniform float uPhase;
uniform float uUnit;
uniform vec2 uSize;
out vec4 vColor;
void main() {
	float depth = aStack.w;
	float amp = ${INNER_SWAY.toFixed(4)} + ${(OUTER_SWAY - INNER_SWAY).toFixed(4)} * depth / ${SUB.toFixed(1)};
	float phi = aStack.z - depth * ${LAG.toFixed(4)};
	float a = aStack.x + aStack.y * amp * (sin(uPhase + phi) - sin(phi));
	float c = cos(a);
	float s = sin(a);
	vec2 world = aCenter + vec2(c * aLocal.x - s * aLocal.y, s * aLocal.x + c * aLocal.y);
	vec2 clip = world * uUnit / uSize * 2.0 - 1.0;
	gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
	vColor = aColor;
}`

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
	outColor = vColor;
}`

type Line = { x1: number; y1: number; x2: number; y2: number }
type Stack = { x: number; y: number; ang: number; dir: number; offset: number }
type Vertex = [number, number, number, number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let background: [number, number, number] = [0, 0, 0]
	let program: WebGLProgram | null = null
	let vao: WebGLVertexArrayObject | null = null
	let buffer: WebGLBuffer | null = null
	let count = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const rgb = (c: string): [number, number, number] => {
		const color = p.color(c)
		return [p.red(color) / 255, p.green(color) / 255, p.blue(color) / 255]
	}

	// The still's random calls, in the same order; every rhombus and its shadows become
	// triangles around their stack's center
	const build = (): void => {
		p.randomSeed(seed)
		background = rgb(rcol())
		const unit = p.min(p.width, p.height) / SPACE
		const w = p.width / unit
		const h = p.height / unit
		const stacks: Stack[] = []
		// Per stack, per layer (outermost first): the triangles
		const layers: { stack: number; depth: number; tris: Vertex[] }[] = []
		for (let j = 0; j < 100; j++) {
			const s = p.random(0.5)
			const lines: Line[] = [{ x1: -s, y1: 0, x2: s, y2: 0 }]
			for (let i = 0; i < SUB; i++) {
				lines.push(nextLine(lines[lines.length - 1]))
			}
			stacks.push({
				x: p.random(w),
				y: p.random(h),
				ang: p.random(p.TAU),
				dir: 1,
				offset: 0,
			})
			let acol = rcol()
			for (let i = lines.length - 1; i >= 0; i--) {
				let col = rcol()
				while (colors.length > 1 && acol === col) col = rcol()
				layers.push({ stack: j, depth: i, tris: rhombus(lines[i], rgb(col)) })
				acol = col
			}
		}
		// Motion only, after all of the still's random calls
		for (const s of stacks) {
			s.dir = p.random(1) < 0.5 ? -1 : 1
			s.offset = p.random(p.TAU)
		}

		count = layers.reduce((n, l) => n + l.tris.length, 0)
		const data = new Float32Array(count * FLOATS)
		let o = 0
		for (const l of layers) {
			const st = stacks[l.stack]
			for (const v of l.tris) {
				data.set(v, o)
				data.set([st.x, st.y, st.ang, st.dir, st.offset, l.depth], o + 6)
				o += FLOATS
			}
		}
		upload(data)
	}

	const nextLine = (l: Line): Line => {
		const cx = (l.x1 + l.x2) * 0.5
		const cy = (l.y1 + l.y2) * 0.5
		const h = p.dist(l.x1, l.y1, l.x2, l.y2)
		const ang = p.atan2(l.y2 - l.y1, l.x2 - l.x1)
		const des = h * p.sqrt(4 / 5)
		return {
			x1: cx + p.cos(ang + p.HALF_PI) * des,
			y1: cy + p.sin(ang + p.HALF_PI) * des,
			x2: cx + p.cos(ang - p.HALF_PI) * des,
			y2: cy + p.sin(ang - p.HALF_PI) * des,
		}
	}

	// The triangles of one rhombus: its four shadows, fading from alp to transparent, then itself
	const rhombus = (l: Line, col: [number, number, number]): Vertex[] => {
		const { x1, y1, x2, y2 } = l
		const cx = (x1 + x2) * 0.5
		const cy = (y1 + y2) * 0.5
		const h = p.dist(x1, y1, x2, y2)
		const ang = p.atan2(y2 - y1, x2 - x1)
		const des = h * p.sqrt(4 / 5)
		const shw = h * 0.8
		const alp = 100 / 255
		const out: Vertex[] = []

		for (const side of [1, -1]) {
			const na = ang + side * p.HALF_PI
			const tip: Vertex = [
				cx + p.cos(na) * des,
				cy + p.sin(na) * des,
				0,
				0,
				0,
				alp,
			]
			const far: Vertex = [
				cx + p.cos(na) * (des + shw),
				cy + p.sin(na) * (des + shw),
				0,
				0,
				0,
				0,
			]
			for (const end of [-1, 1]) {
				const ex = end < 0 ? x1 : x2
				const ey = end < 0 ? y1 : y2
				const e: Vertex = [ex, ey, 0, 0, 0, alp]
				const reach: Vertex = [
					ex + end * p.cos(ang) * shw,
					ey + end * p.sin(ang) * shw,
					0,
					0,
					0,
					0,
				]
				out.push(tip, e, reach, tip, reach, far)
			}
		}

		const [r, g, b] = col
		const up: Vertex = [
			cx + p.cos(ang + p.HALF_PI) * des,
			cy + p.sin(ang + p.HALF_PI) * des,
			r,
			g,
			b,
			1,
		]
		const down: Vertex = [
			cx + p.cos(ang - p.HALF_PI) * des,
			cy + p.sin(ang - p.HALF_PI) * des,
			r,
			g,
			b,
			1,
		]
		const a: Vertex = [x1, y1, r, g, b, 1]
		const z: Vertex = [x2, y2, r, g, b, 1]
		out.push(up, z, a, z, a, down)
		return out
	}

	const upload = (data: Float32Array): void => {
		const gl = p.drawingContext as WebGL2RenderingContext
		if (!program) program = linkProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER)
		if (!vao) {
			vao = gl.createVertexArray()
			gl.bindVertexArray(vao)
			buffer = gl.createBuffer()
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
			const attributes: [string, number, number][] = [
				["aLocal", 2, 0],
				["aColor", 4, 2],
				["aCenter", 2, 6],
				["aStack", 4, 8],
			]
			for (const [name, size, offset] of attributes) {
				const location = gl.getAttribLocation(program, name)
				if (location < 0) continue
				gl.enableVertexAttribArray(location)
				gl.vertexAttribPointer(
					location,
					size,
					gl.FLOAT,
					false,
					FLOATS * 4,
					offset * 4,
				)
			}
			gl.bindVertexArray(null)
		}
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
		gl.bindBuffer(gl.ARRAY_BUFFER, null)
	}

	p.draw = (): void => {
		if (!program || !vao) return
		const gl = p.drawingContext as WebGL2RenderingContext
		const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM)
		gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
		gl.clearColor(background[0], background[1], background[2], 1)
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
		gl.disable(gl.DEPTH_TEST)
		gl.disable(gl.CULL_FACE)
		gl.enable(gl.BLEND)
		gl.blendEquation(gl.FUNC_ADD)
		gl.blendFuncSeparate(
			gl.SRC_ALPHA,
			gl.ONE_MINUS_SRC_ALPHA,
			gl.ONE,
			gl.ONE_MINUS_SRC_ALPHA,
		)
		gl.useProgram(program)
		const uniform = (name: string): WebGLUniformLocation | null =>
			gl.getUniformLocation(program as WebGLProgram, name)
		gl.uniform1f(uniform("uPhase"), loopPhase(p))
		gl.uniform1f(uniform("uUnit"), p.min(p.width, p.height) / SPACE)
		gl.uniform2f(uniform("uSize"), p.width, p.height)
		gl.bindVertexArray(vao)
		gl.drawArrays(gl.TRIANGLES, 0, count)
		gl.bindVertexArray(null)
		gl.useProgram(previousProgram)
		gl.enable(gl.DEPTH_TEST)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "rhombus/rhombus_motion",
	})
}

new p5(sketch)
