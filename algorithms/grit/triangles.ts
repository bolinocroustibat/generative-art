// Batched triangles with per-vertex colors, drawn straight through WebGL.
// The original relies on Processing's per-vertex fill interpolation for tens of
// thousands of small gradients; one draw call per batch keeps that fast.

const VERTEX_SOURCE = `#version 300 es
in vec2 aPosition;
in vec4 aColor;
uniform vec2 uScale;
out vec4 vColor;
void main() {
	vec2 clip = aPosition * uScale - 1.0;
	gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
	vColor = aColor;
}`

const FRAGMENT_SOURCE = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
	outColor = vColor;
}`

// Floats per vertex: x, y, r, g, b, a
const STRIDE = 6
const MAX_VERTICES = 3 * 200000

export type Rgba = [number, number, number, number]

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

export class TriangleBatch {
	private gl: WebGL2RenderingContext
	private program: WebGLProgram
	private buffer: WebGLBuffer
	private vao: WebGLVertexArrayObject
	private scaleLocation: WebGLUniformLocation | null
	private data = new Float32Array(MAX_VERTICES * STRIDE)
	private count = 0
	// Drawing units per canvas: positions go from 0 to width, height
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
		this.scaleLocation = gl.getUniformLocation(program, "uScale")

		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		const position = gl.getAttribLocation(program, "aPosition")
		const color = gl.getAttribLocation(program, "aColor")
		gl.enableVertexAttribArray(position)
		gl.vertexAttribPointer(position, 2, gl.FLOAT, false, STRIDE * 4, 0)
		gl.enableVertexAttribArray(color)
		gl.vertexAttribPointer(color, 4, gl.FLOAT, false, STRIDE * 4, 8)
		gl.bindVertexArray(null)
		gl.bindBuffer(gl.ARRAY_BUFFER, null)
	}

	// Color channels in 0..255, as in Processing
	vertex(x: number, y: number, c: Rgba): void {
		if (this.count >= MAX_VERTICES) this.flush()
		const o = this.count * STRIDE
		this.data[o] = x
		this.data[o + 1] = y
		this.data[o + 2] = c[0] / 255
		this.data[o + 3] = c[1] / 255
		this.data[o + 4] = c[2] / 255
		this.data[o + 5] = c[3] / 255
		this.count++
	}

	triangle(
		x1: number,
		y1: number,
		c1: Rgba,
		x2: number,
		y2: number,
		c2: Rgba,
		x3: number,
		y3: number,
		c3: Rgba,
	): void {
		// Keep whole triangles in one batch
		if (this.count + 3 > MAX_VERTICES) this.flush()
		this.vertex(x1, y1, c1)
		this.vertex(x2, y2, c2)
		this.vertex(x3, y3, c3)
	}

	// Quad split along its first diagonal, like Processing's tessellation of a convex quad
	quad(points: [number, number][], cols: Rgba[]): void {
		const [a, b, c, d] = points
		this.triangle(a[0], a[1], cols[0], b[0], b[1], cols[1], c[0], c[1], cols[2])
		this.triangle(a[0], a[1], cols[0], c[0], c[1], cols[2], d[0], d[1], cols[3])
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
		gl.uniform2f(this.scaleLocation, 2 / this.width, 2 / this.height)
		gl.bindVertexArray(this.vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
		gl.bufferData(
			gl.ARRAY_BUFFER,
			this.data.subarray(0, this.count * STRIDE),
			gl.STREAM_DRAW,
		)
		gl.disable(gl.DEPTH_TEST)
		gl.disable(gl.CULL_FACE)
		gl.enable(gl.BLEND)
		// Straight alpha on top of an opaque canvas that stays opaque
		gl.blendFuncSeparate(
			gl.SRC_ALPHA,
			gl.ONE_MINUS_SRC_ALPHA,
			gl.ONE,
			gl.ONE_MINUS_SRC_ALPHA,
		)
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
		gl.blendFuncSeparate(
			saved.srcRgb,
			saved.dstRgb,
			saved.srcAlpha,
			saved.dstAlpha,
		)
		this.count = 0
	}
}
