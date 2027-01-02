import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of sphhhh: the same sphere of flat-colored quads seen from inside. The quads
// flow along the tunnel, out of one pole and toward the other, then back, while the sphere turns
// a little about the tunnel's axis. At time 0 it is the still's picture; it loops.
//
// The sphere can have more than a million quads: each is one WebGL instance holding its color,
// its corners computed in the vertex shader from its place in the grid.

// How far the quads on the equator slide along the meridians at the middle of the loop, in
// radians
const SLIDE = 0.25
// Swing of the turn about the tunnel's axis, in radians
const TURN = 0.2

const VERTEX_SOURCE = `#version 300 es
in vec3 aColor;
uniform int uM;
uniform int uN;
uniform float uSize;
uniform float uShift;
uniform mat4 uMatrix;
out vec3 vColor;
const float PI = 3.14159265358979;
void main() {
	int m = gl_InstanceID % uM;
	int n = gl_InstanceID / uM;
	// Corners v1 (m, n), v2 (m + 1, n), v3 (m + 1, n + 1), v4 (m, n + 1), as two triangles
	int k = gl_VertexID;
	int corner = k < 3 ? k : (k == 3 ? 0 : k - 2);
	int dm = corner == 1 || corner == 2 ? 1 : 0;
	int dn = corner >= 2 ? 1 : 0;
	float an = float(n + dn) / float(uN) * PI;
	// Each point moves along its meridian toward the pole at am = PI, most at the equator and
	// not at all at the poles, so the sphere neither tears nor folds
	float am = float(m + dm) / float(uM) * 2.0 * PI;
	am += uShift * sin(am);
	vec3 v = vec3(sin(am) * cos(an), cos(am), sin(am) * sin(an)) * uSize;
	vColor = aColor;
	gl_Position = uMatrix * vec4(v, 1.0);
}`

const FRAGMENT_SOURCE = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 outColor;
void main() {
	outColor = vec4(vColor, 1.0);
}`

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

type Quads = {
	gl: WebGL2RenderingContext
	program: WebGLProgram
	vao: WebGLVertexArrayObject
	buffer: WebGLBuffer
}

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ready = false
	let glCanvas: HTMLCanvasElement | null = null
	let quads: Quads | null = null
	let count = 0
	// Projection, view and model of the still
	let matrix: Mat4 = new Float32Array(16)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const setupQuads = (): Quads | null => {
		glCanvas = document.createElement("canvas")
		const gl = glCanvas.getContext("webgl2", { antialias: true })
		if (!gl) return null
		const program = linkProgram(gl, VERTEX_SOURCE, FRAGMENT_SOURCE)
		const vao = gl.createVertexArray()
		const buffer = gl.createBuffer()
		if (!vao || !buffer) return null
		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		const location = gl.getAttribLocation(program, "aColor")
		gl.enableVertexAttribArray(location)
		gl.vertexAttribPointer(location, 3, gl.UNSIGNED_BYTE, true, 3, 0)
		gl.vertexAttribDivisor(location, 1)
		gl.bindVertexArray(null)
		return { gl, program, vao, buffer }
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

	const build = (): void => {
		ready = false
		p.noiseSeed(seed)
		p.randomSeed(seed)
		if (!quads) quads = setupQuads()
		if (!quads || !glCanvas) return
		glCanvas.width = p.width
		glCanvas.height = p.height

		// Drawn in a 1280 x 720 space: sizes follow the height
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

		// perspective(fov) seen from the default eye; y grows downward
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
		matrix = multiply(projection, multiply(view, model))

		const M = res * 2
		const N = res
		const data = meshSphere(M, N, size, unit)
		count = M * N
		const gl = quads.gl
		gl.bindBuffer(gl.ARRAY_BUFFER, quads.buffer)
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
		gl.useProgram(quads.program)
		gl.uniform1i(gl.getUniformLocation(quads.program, "uM"), M)
		gl.uniform1i(gl.getUniformLocation(quads.program, "uN"), N)
		gl.uniform1f(gl.getUniformLocation(quads.program, "uSize"), size)
		ready = true
	}

	// The color of each quad, in the grid's order, as bytes
	const meshSphere = (
		M: number,
		N: number,
		s: number,
		unit: number,
	): Uint8Array => {
		const data = new Uint8Array(M * N * 3)
		const det = (p.random(1) * p.random(1)) / unit
		const des = p.random(1000)
		p.random(1)
		let o = 0
		for (let n = 0; n < N; n++) {
			const an1 = p.map(n, 0, N, 0, p.PI)
			const an2 = p.map(n + 1, 0, N, 0, p.PI)
			for (let m = 0; m < M; m++) {
				const am1 = p.map(m, 0, M, 0, p.TWO_PI)
				const am2 = p.map(m + 1, 0, M, 0, p.TWO_PI)
				// Sum of the corners v1 and v3
				const x =
					(Math.sin(am1) * Math.cos(an1) + Math.sin(am2) * Math.cos(an2)) * s
				const y = (Math.cos(am1) + Math.cos(am2)) * s
				const z =
					(Math.sin(am1) * Math.sin(an1) + Math.sin(am2) * Math.sin(an2)) * s
				const color = getColor(
					p.noise(x * det + des, y * det + des, z * det + des) * 9,
				)
				data[o] = Math.round(color[0] * 255)
				data[o + 1] = Math.round(color[1] * 255)
				data[o + 2] = Math.round(color[2] * 255)
				o += 3
			}
		}
		return data
	}

	p.draw = (): void => {
		if (!ready || !quads || !glCanvas) return
		const phase = loopPhase(p)
		const { gl, program, vao } = quads
		// A turn about the tunnel's axis (y), after the still's transform
		const turn = TURN * Math.sin(phase)
		const ct = Math.cos(turn)
		const st = Math.sin(turn)
		const spin = fromRows([
			[ct, 0, st, 0],
			[0, 1, 0, 0],
			[-st, 0, ct, 0],
			[0, 0, 0, 1],
		])
		gl.viewport(0, 0, glCanvas.width, glCanvas.height)
		gl.clearColor(10 / 255, 10 / 255, 10 / 255, 1)
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
		gl.enable(gl.DEPTH_TEST)
		gl.depthFunc(gl.LEQUAL)
		gl.disable(gl.CULL_FACE)
		gl.useProgram(program)
		gl.uniformMatrix4fv(
			gl.getUniformLocation(program, "uMatrix"),
			false,
			multiply(matrix, spin),
		)
		gl.uniform1f(
			gl.getUniformLocation(program, "uShift"),
			(SLIDE * (1 - Math.cos(phase))) / 2,
		)
		gl.bindVertexArray(vao)
		gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count)
		gl.bindVertexArray(null)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.drawImage(glCanvas, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "sphhhh_motion",
	})
}

new p5(sketch)
