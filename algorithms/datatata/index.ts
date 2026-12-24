import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960
// Rings per group, and black or white segments per ring
const RINGS = 200
const SEGMENTS = 360
// Floats per vertex: x, y, z, gray
const STRIDE = 4

// The sketch draws 360 000 single-quad shapes; p5's beginShape() is far too slow for that,
// so the quads are transformed here and drawn in one WebGL2 call with Processing's camera
const VERTEX_SHADER = `#version 300 es
in vec3 aPosition;
in float aGray;
uniform float uEyeZ;
uniform vec2 uFocal;
uniform vec2 uClip;
out float vGray;
void main() {
	// Processing's default camera: Y down, eye on the Z axis looking at the origin
	vec3 v = vec3(aPosition.x, -aPosition.y, aPosition.z - uEyeZ);
	float near = uClip.x;
	float far = uClip.y;
	gl_Position = vec4(
		v.x * uFocal.x,
		v.y * uFocal.y,
		(v.z * (far + near) + 2.0 * far * near) / (near - far),
		-v.z
	);
	vGray = aGray;
}`

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in float vGray;
out vec4 outColor;
void main() {
	outColor = vec4(vec3(vGray), 1.0);
}`

// Column-major 3 x 4 affine matrix, post-multiplied like Processing's matrix stack
class Affine {
	m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]

	copy(): Affine {
		const a = new Affine()
		a.m = this.m.slice()
		return a
	}

	translate(x: number, y: number, z: number): void {
		const m = this.m
		for (let r = 0; r < 3; r++)
			m[9 + r] += x * m[r] + y * m[3 + r] + z * m[6 + r]
	}

	// Mixes columns i and j: ci' = c*ci + s*cj, cj' = -s*ci + c*cj
	private mix(i: number, j: number, angle: number): void {
		const m = this.m
		const c = Math.cos(angle)
		const s = Math.sin(angle)
		for (let r = 0; r < 3; r++) {
			const a = m[i * 3 + r]
			const b = m[j * 3 + r]
			m[i * 3 + r] = c * a + s * b
			m[j * 3 + r] = -s * a + c * b
		}
	}

	rotateX(angle: number): void {
		this.mix(1, 2, angle)
	}

	rotateY(angle: number): void {
		this.mix(2, 0, angle)
	}

	rotateZ(angle: number): void {
		this.mix(0, 1, angle)
	}

	apply(x: number, y: number, z: number, out: Float32Array, at: number): void {
		const m = this.m
		out[at] = m[0] * x + m[3] * y + m[6] * z + m[9]
		out[at + 1] = m[1] * x + m[4] * y + m[7] * z + m[10]
		out[at + 2] = m[2] * x + m[5] * y + m[8] * z + m[11]
	}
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
		throw new Error(gl.getShaderInfoLog(shader) ?? "Shader error")
	}
	return shader
}

const createProgram = (gl: WebGL2RenderingContext): WebGLProgram => {
	const program = gl.createProgram()
	if (!program) throw new Error("Could not create program")
	gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER))
	gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER))
	gl.linkProgram(program)
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		throw new Error(gl.getProgramInfoLog(program) ?? "Link error")
	}
	return program
}

const sketch = (p: p5) => {
	let seed: number
	let program: WebGLProgram
	const data = new Float32Array(5 * RINGS * SEGMENTS * 6 * STRIDE)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		program = createProgram(p.drawingContext as WebGL2RenderingContext)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)
		// Sizes follow the height, like Processing's vertical field of view
		const unit = p.height / DESIGN_SIZE

		const fov = p.PI / p.random(1, 3)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		const near = cameraZ / 100
		const far = cameraZ * 100
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)

		// Five groups of rings standing around a circle, each group turned at random
		let length = 0
		const matrix = new Affine()
		for (let k = 0; k < 5; k++) {
			matrix.rotateX(p.random(p.TWO_PI))
			matrix.rotateY(p.random(p.TWO_PI))
			matrix.rotateZ(p.random(p.TWO_PI))

			const r = DESIGN_SIZE * unit * p.random(1, 2)
			const rr = r * p.random(0.8, 1)
			const da = p.TWO_PI / RINGS
			for (let i = 0; i < RINGS; i++) {
				const ang = da * i
				const local = matrix.copy()
				local.translate(p.cos(ang) * r, p.sin(ang) * r, 0)
				local.rotateZ(ang)
				local.rotateX(p.PI * 0.5)
				length = ring(local, rr, p.random(1, 4) * unit, length)
			}
		}

		const gl = p.drawingContext as WebGL2RenderingContext
		const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM)
		const depthTest = gl.isEnabled(gl.DEPTH_TEST)
		const cullFace = gl.isEnabled(gl.CULL_FACE)
		const blend = gl.isEnabled(gl.BLEND)

		gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
		gl.clear(gl.DEPTH_BUFFER_BIT)
		gl.enable(gl.DEPTH_TEST)
		gl.depthFunc(gl.LEQUAL)
		gl.disable(gl.CULL_FACE)
		gl.disable(gl.BLEND)

		gl.useProgram(program)
		const aspect = p.width / p.height
		const focal = 1 / Math.tan(fov / 2)
		gl.uniform1f(gl.getUniformLocation(program, "uEyeZ"), eyeZ)
		gl.uniform2f(
			gl.getUniformLocation(program, "uFocal"),
			focal / aspect,
			focal,
		)
		gl.uniform2f(gl.getUniformLocation(program, "uClip"), near, far)

		const vao = gl.createVertexArray()
		gl.bindVertexArray(vao)
		const buffer = gl.createBuffer()
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, length), gl.STATIC_DRAW)
		const attributes: [string, number, number][] = [
			["aPosition", 3, 0],
			["aGray", 1, 12],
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
				STRIDE * 4,
				offset,
			)
		}
		gl.drawArrays(gl.TRIANGLES, 0, length / STRIDE)

		gl.bindVertexArray(null)
		gl.bindBuffer(gl.ARRAY_BUFFER, null)
		gl.deleteBuffer(buffer)
		gl.deleteVertexArray(vao)
		gl.useProgram(previousProgram)
		if (!depthTest) gl.disable(gl.DEPTH_TEST)
		if (cullFace) gl.enable(gl.CULL_FACE)
		if (blend) gl.enable(gl.BLEND)
	}

	// A band of SEGMENTS quads around a circle of diameter s, 2a thick, each black or white
	const ring = (
		matrix: Affine,
		s: number,
		a: number,
		start: number,
	): number => {
		const r = s * 0.5
		const da = p.TWO_PI / SEGMENTS
		const corners = new Float32Array(12)
		let at = start
		for (let i = 0; i < SEGMENTS; i++) {
			const a1 = da * i
			const a2 = da * (i + 1)
			const gray = p.floor(p.random(2))
			const c1 = Math.cos(a1) * r
			const s1 = Math.sin(a1) * r
			const c2 = Math.cos(a2) * r
			const s2 = Math.sin(a2) * r
			matrix.apply(c1, s1, a, corners, 0)
			matrix.apply(c1, s1, -a, corners, 3)
			matrix.apply(c2, s2, -a, corners, 6)
			matrix.apply(c2, s2, a, corners, 9)
			for (const corner of [0, 1, 2, 0, 2, 3]) {
				data[at] = corners[corner * 3]
				data[at + 1] = corners[corner * 3 + 1]
				data[at + 2] = corners[corner * 3 + 2]
				data[at + 3] = gray
				at += STRIDE
			}
		}
		return at
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "datatata",
	})
}

new p5(sketch)
