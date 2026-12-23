import type p5 from "p5"

// The ola sketches draw tens of thousands of quads per frame with a color on each vertex.
// p5's beginShape() takes far too long for that, so the quads go straight to WebGL2:
// two triangles per quad, position and color per vertex, in Processing's logical
// coordinates (top-left origin, +Y down).

const FLOATS_PER_VERTEX = 6

const VERTEX_SHADER = `#version 300 es
in vec2 aPosition;
in vec4 aColor;
uniform vec2 uSize;
out vec4 vColor;
void main() {
	vec2 clip = aPosition / uSize * 2.0 - 1.0;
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

// Growable list of vertices: x, y, r, g, b, a (colors 0 to 255, as in Processing)
export class QuadBatch {
	data = new Float32Array(FLOATS_PER_VERTEX * 6 * 8192)
	length = 0

	clear(): void {
		this.length = 0
	}

	private ensure(extra: number): void {
		if (this.length + extra <= this.data.length) return
		let size = this.data.length * 2
		while (size < this.length + extra) size *= 2
		const grown = new Float32Array(size)
		grown.set(this.data.subarray(0, this.length))
		this.data = grown
	}

	private vertex(x: number, y: number, c: ArrayLike<number>, a: number): void {
		const d = this.data
		let i = this.length
		d[i++] = x
		d[i++] = y
		d[i++] = c[0] / 255
		d[i++] = c[1] / 255
		d[i++] = c[2] / 255
		d[i++] = a / 255
		this.length = i
	}

	// Quad a-b-c-d, each corner with its own color and alpha
	quad(
		ax: number,
		ay: number,
		ac: ArrayLike<number>,
		aa: number,
		bx: number,
		by: number,
		bc: ArrayLike<number>,
		ba: number,
		cx: number,
		cy: number,
		cc: ArrayLike<number>,
		ca: number,
		dx: number,
		dy: number,
		dc: ArrayLike<number>,
		da: number,
	): void {
		this.ensure(FLOATS_PER_VERTEX * 6)
		this.vertex(ax, ay, ac, aa)
		this.vertex(bx, by, bc, ba)
		this.vertex(cx, cy, cc, ca)
		this.vertex(ax, ay, ac, aa)
		this.vertex(cx, cy, cc, ca)
		this.vertex(dx, dy, dc, da)
	}
}

const programs = new WeakMap<WebGL2RenderingContext, WebGLProgram>()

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

const getProgram = (gl: WebGL2RenderingContext): WebGLProgram => {
	const cached = programs.get(gl)
	if (cached) return cached
	const program = gl.createProgram()
	if (!program) throw new Error("Could not create program")
	gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER))
	gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER))
	gl.linkProgram(program)
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		throw new Error(gl.getProgramInfoLog(program) ?? "Link error")
	}
	programs.set(gl, program)
	return program
}

// Draws the batch over the p5 WEBGL canvas, mapping (0, 0)-(width, height) to the whole canvas,
// then hands the GL state back to p5
export const drawQuads = (
	p: p5,
	batch: QuadBatch,
	width: number,
	height: number,
): void => {
	if (batch.length === 0) return
	const gl = p.drawingContext as WebGL2RenderingContext
	const program = getProgram(gl)
	const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM)
	const depthTest = gl.isEnabled(gl.DEPTH_TEST)
	const cullFace = gl.isEnabled(gl.CULL_FACE)

	gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
	gl.disable(gl.DEPTH_TEST)
	gl.disable(gl.CULL_FACE)
	gl.enable(gl.BLEND)
	gl.blendFuncSeparate(
		gl.SRC_ALPHA,
		gl.ONE_MINUS_SRC_ALPHA,
		gl.ONE,
		gl.ONE_MINUS_SRC_ALPHA,
	)

	gl.useProgram(program)
	gl.uniform2f(gl.getUniformLocation(program, "uSize"), width, height)

	const vao = gl.createVertexArray()
	gl.bindVertexArray(vao)
	const buffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
	gl.bufferData(
		gl.ARRAY_BUFFER,
		batch.data.subarray(0, batch.length),
		gl.STREAM_DRAW,
	)
	const attributes: [string, number, number][] = [
		["aPosition", 2, 0],
		["aColor", 4, 8],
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
			FLOATS_PER_VERTEX * 4,
			offset,
		)
	}
	gl.drawArrays(gl.TRIANGLES, 0, batch.length / FLOATS_PER_VERTEX)

	gl.bindVertexArray(null)
	gl.bindBuffer(gl.ARRAY_BUFFER, null)
	gl.deleteBuffer(buffer)
	gl.deleteVertexArray(vao)

	gl.useProgram(previousProgram)
	if (depthTest) gl.enable(gl.DEPTH_TEST)
	if (cullFace) gl.enable(gl.CULL_FACE)
}
