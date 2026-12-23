// Batched 3D triangles with flat colors, drawn straight through WebGL with a depth test.
// The original draws hundreds of thousands of small quads; p5's immediate mode is
// too slow for that, one draw call per batch keeps it fast.
// Positions are in the sketch's units, centered on the canvas, +Y down, +Z toward the
// viewer, seen through Processing's default perspective camera.

const VERTEX_SOURCE = `#version 300 es
in vec3 aPosition;
in vec3 aColor;
uniform mat3 uRotation;
uniform float uEyeZ;
uniform float uFocal;
uniform float uAspect;
uniform float uNear;
uniform float uFar;
out vec3 vColor;
void main() {
	vec3 p = uRotation * aPosition;
	float z = p.z - uEyeZ;
	gl_Position = vec4(
		uFocal / uAspect * p.x,
		-uFocal * p.y,
		(uFar + uNear) / (uNear - uFar) * z + 2.0 * uFar * uNear / (uNear - uFar),
		-z
	);
	vColor = aColor;
}`

const FRAGMENT_SOURCE = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 outColor;
void main() {
	outColor = vec4(vColor, 1.0);
}`

// Floats per vertex: x, y, z, r, g, b
const STRIDE = 6
const MAX_VERTICES = 3 * 100000

export type Rgb = [number, number, number]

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

const multiply = (a: number[], b: number[]): number[] => {
	// Row-major 3x3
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

// Same order as Processing's rotateX(ax); rotateY(ay); rotateZ(az)
export const rotationXYZ = (ax: number, ay: number, az: number): number[] => {
	const rx = [
		1,
		0,
		0,
		0,
		Math.cos(ax),
		-Math.sin(ax),
		0,
		Math.sin(ax),
		Math.cos(ax),
	]
	const ry = [
		Math.cos(ay),
		0,
		Math.sin(ay),
		0,
		1,
		0,
		-Math.sin(ay),
		0,
		Math.cos(ay),
	]
	const rz = [
		Math.cos(az),
		-Math.sin(az),
		0,
		Math.sin(az),
		Math.cos(az),
		0,
		0,
		0,
		1,
	]
	return multiply(rx, multiply(ry, rz))
}

export class Mesh {
	private gl: WebGL2RenderingContext
	private program: WebGLProgram
	private buffer: WebGLBuffer
	private vao: WebGLVertexArrayObject
	private data = new Float32Array(MAX_VERTICES * STRIDE)
	private count = 0
	// Row-major rotation applied to every vertex
	rotation: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1]
	// Canvas size in the sketch's units
	width = 1
	height = 1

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

		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		const position = gl.getAttribLocation(program, "aPosition")
		const color = gl.getAttribLocation(program, "aColor")
		gl.enableVertexAttribArray(position)
		gl.vertexAttribPointer(position, 3, gl.FLOAT, false, STRIDE * 4, 0)
		gl.enableVertexAttribArray(color)
		gl.vertexAttribPointer(color, 3, gl.FLOAT, false, STRIDE * 4, 12)
		gl.bindVertexArray(null)
		gl.bindBuffer(gl.ARRAY_BUFFER, null)
	}

	clearDepth(): void {
		const gl = this.gl
		gl.depthMask(true)
		gl.clearDepth(1)
		gl.clear(gl.DEPTH_BUFFER_BIT)
	}

	private vertex(x: number, y: number, z: number, c: Rgb): void {
		const o = this.count * STRIDE
		this.data[o] = x
		this.data[o + 1] = y
		this.data[o + 2] = z
		this.data[o + 3] = c[0] / 255
		this.data[o + 4] = c[1] / 255
		this.data[o + 5] = c[2] / 255
		this.count++
	}

	// Convex quad split along its first diagonal, in one color
	quad(
		ax: number,
		ay: number,
		az: number,
		bx: number,
		by: number,
		bz: number,
		cx: number,
		cy: number,
		cz: number,
		dx: number,
		dy: number,
		dz: number,
		c: Rgb,
	): void {
		if (this.count + 6 > MAX_VERTICES) this.flush()
		this.vertex(ax, ay, az, c)
		this.vertex(bx, by, bz, c)
		this.vertex(cx, cy, cz, c)
		this.vertex(ax, ay, az, c)
		this.vertex(cx, cy, cz, c)
		this.vertex(dx, dy, dz, c)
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
			blend: gl.isEnabled(gl.BLEND),
		}
		const fov = Math.PI / 3
		const eyeZ = this.height / 2 / Math.tan(fov / 2)
		const r = this.rotation
		gl.useProgram(this.program)
		const uniform = (name: string): WebGLUniformLocation | null =>
			gl.getUniformLocation(this.program, name)
		// WebGL wants column-major
		gl.uniformMatrix3fv(uniform("uRotation"), false, [
			r[0],
			r[3],
			r[6],
			r[1],
			r[4],
			r[7],
			r[2],
			r[5],
			r[8],
		])
		gl.uniform1f(uniform("uEyeZ"), eyeZ)
		gl.uniform1f(uniform("uFocal"), 1 / Math.tan(fov / 2))
		gl.uniform1f(uniform("uAspect"), this.width / this.height)
		gl.uniform1f(uniform("uNear"), eyeZ / 10)
		gl.uniform1f(uniform("uFar"), eyeZ * 10)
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
		gl.disable(gl.BLEND)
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
		if (saved.blend) gl.enable(gl.BLEND)
		else gl.disable(gl.BLEND)
		this.count = 0
	}
}
