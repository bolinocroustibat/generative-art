import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The sphere can have more than a million flat-colored quads: they go straight to WebGL
// in large batches instead of one p5 shape per quad.

const VERTEX_SOURCE = `#version 300 es
in vec3 aPosition;
in vec3 aColor;
uniform mat4 uMatrix;
out vec3 vColor;
void main() {
	vColor = aColor;
	gl_Position = uMatrix * vec4(aPosition, 1.0);
}`

const FRAGMENT_SOURCE = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 outColor;
void main() {
	outColor = vec4(vColor, 1.0);
}`

// Floats per vertex: position, color
const STRIDE = 6
const MAX_QUADS = 60000

type Rgb = [number, number, number]
type Mat4 = Float32Array

// Column-major 4 x 4 product a * b
const multiply = (a: Mat4, b: Mat4): Mat4 => {
	const out = new Float32Array(16)
	for (let c = 0; c < 4; c++) {
		for (let r = 0; r < 4; r++) {
			let sum = 0
			for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k]
			out[c * 4 + r] = sum
		}
	}
	return out
}

const fromRows = (rows: number[][]): Mat4 => {
	const out = new Float32Array(16)
	for (let r = 0; r < 4; r++)
		for (let c = 0; c < 4; c++) out[c * 4 + r] = rows[r][c]
	return out
}

const compile = (
	gl: WebGL2RenderingContext,
	type: number,
	source: string,
): WebGLShader => {
	const shader = gl.createShader(type)
	if (!shader) throw new Error("Could not create shader")
	gl.shaderSource(shader, source)
	gl.compileShader(shader)
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		throw new Error(gl.getShaderInfoLog(shader) ?? "Shader compile error")
	}
	return shader
}

class QuadBatch {
	private gl: WebGL2RenderingContext
	private program: WebGLProgram
	private buffer: WebGLBuffer
	private vao: WebGLVertexArrayObject
	private matrixLocation: WebGLUniformLocation | null
	private data = new Float32Array(MAX_QUADS * 6 * STRIDE)
	private count = 0
	matrix: Mat4 = new Float32Array(16)

	constructor(gl: WebGL2RenderingContext) {
		this.gl = gl
		const program = gl.createProgram()
		const buffer = gl.createBuffer()
		const vao = gl.createVertexArray()
		if (!program || !buffer || !vao) throw new Error("WebGL setup failed")
		gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SOURCE))
		gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SOURCE))
		gl.linkProgram(program)
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
			throw new Error(gl.getProgramInfoLog(program) ?? "Program link error")
		}
		this.program = program
		this.buffer = buffer
		this.vao = vao
		this.matrixLocation = gl.getUniformLocation(program, "uMatrix")
		const savedVao = gl.getParameter(gl.VERTEX_ARRAY_BINDING)
		const savedBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING)
		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		const attributes: [string, number, number][] = [
			["aPosition", 3, 0],
			["aColor", 3, 3],
		]
		for (const [name, size, offset] of attributes) {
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
		gl.bindVertexArray(savedVao)
		gl.bindBuffer(gl.ARRAY_BUFFER, savedBuffer)
	}

	// Corners in order, color in 0..1
	quad(corners: number[][], color: Rgb): void {
		if (this.count + 6 > MAX_QUADS * 6) this.flush()
		const data = this.data
		let o = this.count * STRIDE
		for (const index of [0, 1, 2, 0, 2, 3]) {
			const v = corners[index]
			data[o] = v[0]
			data[o + 1] = v[1]
			data[o + 2] = v[2]
			data[o + 3] = color[0]
			data[o + 4] = color[1]
			data[o + 5] = color[2]
			o += STRIDE
		}
		this.count += 6
	}

	flush(): void {
		if (this.count === 0) return
		const gl = this.gl
		// p5 caches its GL state, so leave everything as it was
		const saved = {
			program: gl.getParameter(gl.CURRENT_PROGRAM),
			vao: gl.getParameter(gl.VERTEX_ARRAY_BINDING),
			buffer: gl.getParameter(gl.ARRAY_BUFFER_BINDING),
			depthTest: gl.isEnabled(gl.DEPTH_TEST),
			depthFunc: gl.getParameter(gl.DEPTH_FUNC),
			depthMask: gl.getParameter(gl.DEPTH_WRITEMASK),
			cullFace: gl.isEnabled(gl.CULL_FACE),
		}
		gl.useProgram(this.program)
		gl.uniformMatrix4fv(this.matrixLocation, false, this.matrix)
		gl.bindVertexArray(this.vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
		gl.bufferData(
			gl.ARRAY_BUFFER,
			this.data.subarray(0, this.count * STRIDE),
			gl.STREAM_DRAW,
		)
		gl.enable(gl.DEPTH_TEST)
		gl.depthFunc(gl.LEQUAL)
		gl.depthMask(true)
		gl.disable(gl.CULL_FACE)
		gl.drawArrays(gl.TRIANGLES, 0, this.count)
		gl.bindVertexArray(saved.vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, saved.buffer)
		gl.useProgram(saved.program)
		if (saved.depthTest) gl.enable(gl.DEPTH_TEST)
		else gl.disable(gl.DEPTH_TEST)
		gl.depthFunc(saved.depthFunc)
		gl.depthMask(saved.depthMask)
		if (saved.cullFace) gl.enable(gl.CULL_FACE)
		else gl.disable(gl.CULL_FACE)
		this.count = 0
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let batch: QuadBatch

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		batch = new QuadBatch(p.drawingContext as WebGL2RenderingContext)
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): Rgb => {
		const v = value % colors.length
		const c1 = colors[p.floor(v % colors.length)]
		const c2 = colors[p.floor((v + 1) % colors.length)]
		const m = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * m,
			c1[1] + (c2[1] - c1[1]) * m,
			c1[2] + (c2[2] - c1[2]) * m,
		]
	}

	const generate = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)
		p.background(10)

		// The original is 1280 x 720: sizes follow the height, like Processing's camera
		const unit = p.height / 720
		const fov = p.PI / p.random(1.1, 3)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		const near = cameraZ / 100
		const far = cameraZ * 100
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)

		const size = p.random(600, 2400) * unit
		const a1 = p.random(p.TWO_PI)
		const a2 = p.random(p.TWO_PI)
		const dd = size * p.random(0.5)
		const tx = p.cos(a1) * p.cos(a2) * dd
		const ty = p.cos(a1) * p.sin(a2) * dd
		const tz = p.sin(a2) * dd
		p.random(-0.1, 0.1)
		const rz = p.random(p.TWO_PI) * p.random(1)
		p.random(1)
		const res = p.floor(p.random(10, p.random(80, 800)))

		// Processing's perspective(fov) seen from its default eye; y grows downward
		const f = 1 / p.tan(fov / 2)
		const aspect = p.width / p.height
		const projection = fromRows([
			[f / aspect, 0, 0, 0],
			[0, -f, 0, 0],
			[0, 0, (far + near) / (near - far), (2 * far * near) / (near - far)],
			[0, 0, -1, 0],
		])
		const view = fromRows([
			[1, 0, 0, 0],
			[0, 1, 0, 0],
			[0, 0, 1, -eyeZ],
			[0, 0, 0, 1],
		])
		// translate, then rotateX(PI), then rotateZ(rz)
		const c = p.cos(rz)
		const s = p.sin(rz)
		const model = fromRows([
			[c, -s, 0, tx],
			[-s, -c, 0, ty],
			[0, 0, -1, tz],
			[0, 0, 0, 1],
		])
		batch.matrix = multiply(projection, multiply(view, model))

		meshSphere(res * 2, res, size, unit)
		batch.flush()
	}

	const meshSphere = (M: number, N: number, s: number, unit: number): void => {
		const det = (p.random(1) * p.random(1)) / unit
		const des = p.random(1000)
		p.random(1)
		for (let n = 0; n < N; n++) {
			const an1 = p.map(n, 0, N, 0, p.PI)
			const an2 = p.map(n + 1, 0, N, 0, p.PI)
			for (let m = 0; m < M; m++) {
				const am1 = p.map(m, 0, M, 0, p.TWO_PI)
				const am2 = p.map(m + 1, 0, M, 0, p.TWO_PI)
				const v1 = [
					Math.sin(am1) * Math.cos(an1) * s,
					Math.cos(am1) * s,
					Math.sin(am1) * Math.sin(an1) * s,
				]
				const v2 = [
					Math.sin(am2) * Math.cos(an1) * s,
					Math.cos(am2) * s,
					Math.sin(am2) * Math.sin(an1) * s,
				]
				const v3 = [
					Math.sin(am2) * Math.cos(an2) * s,
					Math.cos(am2) * s,
					Math.sin(am2) * Math.sin(an2) * s,
				]
				const v4 = [
					Math.sin(am1) * Math.cos(an2) * s,
					Math.cos(am1) * s,
					Math.sin(am1) * Math.sin(an2) * s,
				]
				const color = getColor(
					p.noise(
						(v1[0] + v3[0]) * det + des,
						(v1[1] + v3[1]) * det + des,
						(v1[2] + v3[2]) * det + des,
					) * 9,
				)
				batch.quad([v1, v2, v3, v4], color)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "sphhhh",
	})
}

new p5(sketch)
