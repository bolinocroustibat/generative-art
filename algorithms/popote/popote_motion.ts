import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	noiseTable,
	P5_NOISE_GLSL,
	uploadNoiseTable,
} from "../../helpers/p5NoiseShader.ts"

// Moving version of popote: the same stacks of deformed discs and faint rings. The noise that
// turns and pushes every point is sampled along small circles, so the discs slowly wobble and
// flow. The undeformed shapes are uploaded once; the vertex shader warps them with p5's noise
// each frame. At time 0 it is the still's picture; it loops.

// Radii of the circles the two warp noises follow, in noise units: the angle noise turns the
// push, so it moves less
const ANGLE_FLOW = 0.06
const DISPLACEMENT_FLOW = 0.25

type Rgba = [number, number, number, number]

// One draw call: a run of indices with one color
type Part = {
	mode: "fill" | "lines" | "strip"
	first: number
	count: number
	color: Rgba
}

const VERTEX = `#version 300 es
in vec2 aPos;
uniform vec2 uSize;
uniform float uUnit;
uniform vec4 uWarp;
uniform vec3 uFlowAngle;
uniform vec3 uFlowPush;
${P5_NOISE_GLSL}
void main() {
	vec2 n = aPos / uUnit;
	float ang = p5Noise(vec3(uWarp.xx + n * uWarp.y, 0.0) + uFlowAngle, 2, 0.5) * 6.283185307179586 * 2.0;
	float des = p5Noise(vec3(uWarp.zz + n * uWarp.w, 0.0) + uFlowPush, 2, 0.5) * 80.0 * uUnit;
	vec2 p = aPos + vec2(cos(ang), sin(ang)) * des;
	gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 outColor;
void main() {
	outColor = uColor;
}`

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let unit = 1
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	let background: Rgba = [255, 255, 255, 255]
	let positions: number[] = []
	let indices: number[] = []
	let parts: Part[] = []
	// The stroke in use, or null before the first ring sets one
	let stroke: Rgba | null = null
	let gl: WebGL2RenderingContext | null = null
	let glCanvas: HTMLCanvasElement
	let program: WebGLProgram
	let vao: WebGLVertexArrayObject | null = null
	let positionBuffer: WebGLBuffer | null = null
	let indexBuffer: WebGLBuffer | null = null
	let noiseTexture: WebGLTexture | null = null
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const rgba = (c: p5.Color, a: number): Rgba => [
		p.red(c),
		p.green(c),
		p.blue(c),
		a,
	]

	const build = (): void => {
		// The background is picked before seeding
		background = rgba(rcol(), 255)

		p.randomSeed(seed)
		p.noiseSeed(seed)

		unit = p.min(p.width, p.height) / 960
		desAng = p.random(1000)
		detAng = p.random(0.002, 0.01)
		desDes = p.random(1000)
		detDes = p.random(0.002, 0.01)

		positions = []
		indices = []
		parts = []
		stroke = null
		for (let i = 0; i < 30; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.max(p.width, p.height) * p.random(1) * p.random(1)
			rcol()
			p.random(120, 255)
			circle(x, y, s)
			rcol()
			circle(x, y, s * 0.9)
			rcol()
			circle(x, y, s * 0.4)
			stroke = rgba(rcol(), 20)
			aro(x, y, s * 0.6)
		}
		upload()
		ready = true
	}

	const addPoint = (x: number, y: number): number => {
		positions.push(x, y)
		return positions.length / 2 - 1
	}

	// A deformed disc as a triangle fan, in one palette color at alpha 240; once a ring has set a
	// stroke, the edges of every triangle are stroked too
	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = p.floor(p.max(8, (r / unit) * p.PI))
		const da = p.TAU / cc
		rcol()
		const color = rgba(rcol(), 240)
		const c = addPoint(x, y)
		const ring: number[] = []
		for (let i = 0; i <= cc; i++) {
			ring.push(addPoint(x + p.cos(da * i) * r, y + p.sin(da * i) * r))
		}
		const first = indices.length
		for (let i = 1; i <= cc; i++) indices.push(ring[i], ring[i - 1], c)
		parts.push({ mode: "fill", first, count: cc * 3, color })
		if (stroke) {
			const lines = indices.length
			for (let i = 1; i <= cc; i++) {
				indices.push(ring[i], ring[i - 1], ring[i - 1], c, c, ring[i])
			}
			parts.push({ mode: "lines", first: lines, count: cc * 6, color: stroke })
		}
	}

	// A faint deformed ring stroked with the current stroke
	const aro = (x: number, y: number, s1: number): void => {
		const r1 = s1 * 0.5
		const cc = p.floor(p.max(8, (r1 / unit) * p.PI))
		const da = p.TAU / cc
		rcol()
		rcol()
		const first = indices.length
		for (let i = 0; i <= cc; i++) {
			indices.push(addPoint(x + p.cos(da * i) * r1, y + p.sin(da * i) * r1))
		}
		if (stroke)
			parts.push({ mode: "strip", first, count: cc + 1, color: stroke })
	}

	const upload = (): void => {
		if (!gl) {
			glCanvas = document.createElement("canvas")
			glCanvas.width = p.width
			glCanvas.height = p.height
			gl = glCanvas.getContext("webgl2", { antialias: true })
			if (!gl) throw new Error("WebGL2 is not available")
			program = linkProgram(gl, VERTEX, FRAGMENT)
			vao = gl.createVertexArray()
			gl.bindVertexArray(vao)
			positionBuffer = gl.createBuffer()
			gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
			const aPos = gl.getAttribLocation(program, "aPos")
			gl.enableVertexAttribArray(aPos)
			gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
			indexBuffer = gl.createBuffer()
			gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
			gl.bindVertexArray(null)
		}
		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW)
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
		gl.bufferData(
			gl.ELEMENT_ARRAY_BUFFER,
			new Uint32Array(indices),
			gl.STATIC_DRAW,
		)
		gl.bindVertexArray(null)
		noiseTexture = uploadNoiseTable(gl, noiseTable(seed), noiseTexture)
	}

	p.draw = (): void => {
		if (!ready || !gl) return
		const phase = loopPhase(p)
		const s = Math.sin(phase)
		const c = 1 - Math.cos(phase)

		gl.viewport(0, 0, p.width, p.height)
		gl.clearColor(
			background[0] / 255,
			background[1] / 255,
			background[2] / 255,
			1,
		)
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
		gl.uniform2f(gl.getUniformLocation(program, "uSize"), p.width, p.height)
		gl.uniform1f(gl.getUniformLocation(program, "uUnit"), unit)
		gl.uniform4f(
			gl.getUniformLocation(program, "uWarp"),
			desAng,
			detAng,
			desDes,
			detDes,
		)
		gl.uniform3f(
			gl.getUniformLocation(program, "uFlowAngle"),
			ANGLE_FLOW * s,
			0,
			ANGLE_FLOW * c,
		)
		gl.uniform3f(
			gl.getUniformLocation(program, "uFlowPush"),
			0,
			DISPLACEMENT_FLOW * s,
			DISPLACEMENT_FLOW * c,
		)
		gl.activeTexture(gl.TEXTURE0)
		gl.bindTexture(gl.TEXTURE_2D, noiseTexture)
		gl.uniform1i(gl.getUniformLocation(program, "uNoiseTable"), 0)
		const uColor = gl.getUniformLocation(program, "uColor")
		gl.bindVertexArray(vao)
		for (const part of parts) {
			gl.uniform4f(
				uColor,
				part.color[0] / 255,
				part.color[1] / 255,
				part.color[2] / 255,
				part.color[3] / 255,
			)
			const mode =
				part.mode === "fill"
					? gl.TRIANGLES
					: part.mode === "lines"
						? gl.LINES
						: gl.LINE_STRIP
			gl.drawElements(mode, part.count, gl.UNSIGNED_INT, part.first * 4)
		}
		gl.bindVertexArray(null)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(glCanvas, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "popote/popote_motion",
	})
}

new p5(sketch)
