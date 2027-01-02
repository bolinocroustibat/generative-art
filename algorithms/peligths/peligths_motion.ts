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

// Moving version of peligths: the same flowers, discs warped by two noise fields. Both noises
// are sampled along small circles, so the petals slowly undulate. The undeformed fans are
// uploaded once with a color per corner; the vertex shader warps them with p5's noise each
// frame. At time 0 it is the still's picture; it loops.

// Radii of the circles the two warp noises follow, in noise units: the angle noise turns the
// push three times around, so it moves less
const ANGLE_FLOW = 0.04
const DISPLACEMENT_FLOW = 0.2

type Rgba = [number, number, number, number]

const VERTEX = `#version 300 es
in vec2 aPos;
in vec4 aColor;
uniform vec2 uSize;
uniform float uUnit;
uniform vec4 uWarp;
uniform vec3 uFlowAngle;
uniform vec3 uFlowPush;
out vec4 vColor;
${P5_NOISE_GLSL}
void main() {
	float ang = p5Noise(vec3(uWarp.xx + aPos * uWarp.y, 0.0) + uFlowAngle, 2, 0.5) * 6.283185307179586 * 3.0;
	float des = p5Noise(vec3(uWarp.zz + aPos * uWarp.w, 0.0) + uFlowPush, 2, 0.5) * 80.0 * uUnit;
	vec2 p = aPos + vec2(cos(ang), sin(ang)) * des;
	vColor = aColor;
	gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
	outColor = vColor;
}`

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	// Drawn in a 960 x 960 space
	let unit = 1
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	let background: Rgba = [0, 0, 0, 255]
	// Interleaved x, y, r, g, b, a per corner, three corners per triangle
	let vertices: number[] = []
	let gl: WebGL2RenderingContext | null = null
	let glCanvas: HTMLCanvasElement
	let program: WebGLProgram
	let vao: WebGLVertexArrayObject | null = null
	let vertexBuffer: WebGLBuffer | null = null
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

	const rgba = (c: p5.Color, a: number): Rgba => [
		p.red(c),
		p.green(c),
		p.blue(c),
		a,
	]

	const build = (): void => {
		unit = p.min(p.width, p.height) / 960

		// The background is picked before seeding
		p.randomSeed(seed ^ 0x2f1d)
		background = rgba(getRandomColor(p, colors), 255)

		p.randomSeed(seed)
		p.noiseSeed(seed)

		desAng = p.random(1000)
		detAng = p.random(0.004, 0.01) / unit
		desDes = p.random(1000)
		detDes = p.random(0.004, 0.01) / unit

		vertices = []
		for (let i = 0; i < 100; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(1) * p.random(1)
			// Fills that circle() overrides with its own
			getRandomColor(p, colors)
			p.random(120, 255)
			circle(x, y, s)
			getRandomColor(p, colors)
			circle(x, y, s * 0.4)
		}
		upload()
		ready = true
	}

	// A disc as a triangle fan: the rim in one color, the center in another, both at alpha 240
	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = p.floor(p.max(8, r * p.PI))
		const da = p.TAU / cc
		const c1 = rgba(getRandomColor(p, colors), 240)
		const c2 = rgba(getRandomColor(p, colors), 240)
		let px = 0
		let py = 0
		for (let i = 0; i <= cc; i++) {
			const qx = x + p.cos(da * i) * r
			const qy = y + p.sin(da * i) * r
			if (i > 0) {
				vertices.push(qx, qy, ...c1, px, py, ...c1, x, y, ...c2)
			}
			px = qx
			py = qy
		}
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
			vertexBuffer = gl.createBuffer()
			gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
			const aPos = gl.getAttribLocation(program, "aPos")
			gl.enableVertexAttribArray(aPos)
			gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 24, 0)
			const aColor = gl.getAttribLocation(program, "aColor")
			gl.enableVertexAttribArray(aColor)
			gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, 24, 8)
			gl.bindVertexArray(null)
		}
		const data = new Float32Array(vertices)
		for (let i = 0; i < data.length; i += 6) {
			for (let k = 2; k < 6; k++) data[i + k] /= 255
		}
		gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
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
		gl.bindVertexArray(vao)
		gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 6)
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
		algorithmName: "peligths_motion",
	})
}

new p5(sketch)
