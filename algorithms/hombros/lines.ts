// Batched, depth-tested 3D hairlines in one color, drawn straight through WebGL.
// The original draws millions of faint P3D lines; p5's stroke geometry cannot keep up.

const VERTEX_SOURCE = `#version 300 es
in vec3 aPosition;
uniform mat4 uMatrix;
void main() {
	gl_Position = uMatrix * vec4(aPosition, 1.0);
}`

const FRAGMENT_SOURCE = `#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 outColor;
void main() {
	outColor = uColor;
}`

const MAX_VERTICES = 1000000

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

export class LineBatch {
	private gl: WebGL2RenderingContext
	private program: WebGLProgram
	private buffer: WebGLBuffer
	private vao: WebGLVertexArrayObject
	private matrixLocation: WebGLUniformLocation | null
	private colorLocation: WebGLUniformLocation | null
	private data = new Float32Array(MAX_VERTICES * 3)
	private count = 0
	// Column-major model-view-projection matrix
	matrix: Float32Array = new Float32Array(16)
	// Straight RGBA in 0..1
	color: [number, number, number, number] = [0, 0, 0, 1]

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
		this.colorLocation = gl.getUniformLocation(program, "uColor")

		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		const position = gl.getAttribLocation(program, "aPosition")
		gl.enableVertexAttribArray(position)
		gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 12, 0)
		gl.bindVertexArray(null)
		gl.bindBuffer(gl.ARRAY_BUFFER, null)
	}

	line(
		x1: number,
		y1: number,
		z1: number,
		x2: number,
		y2: number,
		z2: number,
	): void {
		if (this.count + 2 > MAX_VERTICES) this.flush()
		const o = this.count * 3
		const data = this.data
		data[o] = x1
		data[o + 1] = y1
		data[o + 2] = z1
		data[o + 3] = x2
		data[o + 4] = y2
		data[o + 5] = z2
		this.count += 2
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
			srcRgb: gl.getParameter(gl.BLEND_SRC_RGB),
			dstRgb: gl.getParameter(gl.BLEND_DST_RGB),
			srcAlpha: gl.getParameter(gl.BLEND_SRC_ALPHA),
			dstAlpha: gl.getParameter(gl.BLEND_DST_ALPHA),
		}
		gl.useProgram(this.program)
		gl.uniformMatrix4fv(this.matrixLocation, false, this.matrix)
		gl.uniform4fv(this.colorLocation, this.color)
		gl.bindVertexArray(this.vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
		gl.bufferData(
			gl.ARRAY_BUFFER,
			this.data.subarray(0, this.count * 3),
			gl.STREAM_DRAW,
		)
		gl.enable(gl.DEPTH_TEST)
		gl.depthFunc(gl.LEQUAL)
		gl.depthMask(true)
		gl.disable(gl.CULL_FACE)
		gl.enable(gl.BLEND)
		// Straight alpha on top of an opaque canvas that stays opaque
		gl.blendFuncSeparate(
			gl.SRC_ALPHA,
			gl.ONE_MINUS_SRC_ALPHA,
			gl.ONE,
			gl.ONE_MINUS_SRC_ALPHA,
		)
		gl.drawArrays(gl.LINES, 0, this.count)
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
		gl.blendFuncSeparate(
			saved.srcRgb,
			saved.dstRgb,
			saved.srcAlpha,
			saved.dstAlpha,
		)
		this.count = 0
	}
}

// Column-major 4x4 matrices, applied right to left like Processing's matrix stack
export type Mat4 = Float32Array

export const multiply = (a: Mat4, b: Mat4): Mat4 => {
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

export const translation = (x: number, y: number, z: number): Mat4 =>
	new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1])

export const scaling = (s: number): Mat4 =>
	new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1])

export const rotationX = (a: number): Mat4 => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1])
}

export const rotationY = (a: number): Mat4 => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1])
}

export const rotationZ = (a: number): Mat4 => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
}

// Processing's default perspective: y grows downward on screen
export const perspective = (
	fovy: number,
	aspect: number,
	near: number,
	far: number,
): Mat4 => {
	const f = 1 / Math.tan(fovy / 2)
	const nf = 1 / (near - far)
	return new Float32Array([
		f / aspect,
		0,
		0,
		0,
		0,
		-f,
		0,
		0,
		0,
		0,
		(far + near) * nf,
		-1,
		0,
		0,
		2 * far * near * nf,
		0,
	])
}
