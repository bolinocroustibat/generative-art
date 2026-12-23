// Flat-colored triangles drawn straight through WebGL2.
// Each column is 160 rings of 80 quads and there can be over two hundred columns:
// p5's beginShape() cannot keep up, so the faces go to one buffer per column.
// Coordinates are Processing's (y down); the matrix maps them to clip space.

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

const programs = new WeakMap<WebGL2RenderingContext, WebGLProgram>()

const getProgram = (gl: WebGL2RenderingContext): WebGLProgram => {
	const cached = programs.get(gl)
	if (cached) return cached
	const program = gl.createProgram()
	if (!program) throw new Error("Could not create program")
	gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SOURCE))
	gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SOURCE))
	gl.linkProgram(program)
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		throw new Error(gl.getProgramInfoLog(program) ?? "Program link error")
	}
	programs.set(gl, program)
	return program
}

export class Batch {
	data = new Float32Array(STRIDE * 3 * 65536)
	length = 0

	clear(): void {
		this.length = 0
	}

	// One vertex of the current triangle list; color in 0..1
	vertex(
		x: number,
		y: number,
		z: number,
		r: number,
		g: number,
		b: number,
	): void {
		if (this.length + STRIDE > this.data.length) {
			const grown = new Float32Array(this.data.length * 2)
			grown.set(this.data)
			this.data = grown
		}
		const d = this.data
		let i = this.length
		d[i++] = x
		d[i++] = y
		d[i++] = z
		d[i++] = r
		d[i++] = g
		d[i++] = b
		this.length = i
	}

	// Draws with depth test over the current WebGL canvas, then hands the GL state back to p5
	draw(gl: WebGL2RenderingContext, matrix: Float32Array): void {
		if (this.length === 0) return
		const program = getProgram(gl)
		const saved = {
			program: gl.getParameter(gl.CURRENT_PROGRAM),
			vao: gl.getParameter(gl.VERTEX_ARRAY_BINDING),
			buffer: gl.getParameter(gl.ARRAY_BUFFER_BINDING),
			depthTest: gl.isEnabled(gl.DEPTH_TEST),
			depthFunc: gl.getParameter(gl.DEPTH_FUNC),
			depthMask: gl.getParameter(gl.DEPTH_WRITEMASK),
			cullFace: gl.isEnabled(gl.CULL_FACE),
		}
		gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
		gl.useProgram(program)
		gl.uniformMatrix4fv(
			gl.getUniformLocation(program, "uMatrix"),
			false,
			matrix,
		)
		const vao = gl.createVertexArray()
		const buffer = gl.createBuffer()
		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		gl.bufferData(
			gl.ARRAY_BUFFER,
			this.data.subarray(0, this.length),
			gl.STREAM_DRAW,
		)
		const attributes: [string, number, number][] = [
			["aPosition", 3, 0],
			["aColor", 3, 3],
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
				offset * 4,
			)
		}
		gl.enable(gl.DEPTH_TEST)
		gl.depthFunc(gl.LEQUAL)
		gl.depthMask(true)
		gl.disable(gl.CULL_FACE)
		gl.drawArrays(gl.TRIANGLES, 0, this.length / STRIDE)

		gl.bindVertexArray(saved.vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, saved.buffer)
		gl.deleteBuffer(buffer)
		gl.deleteVertexArray(vao)
		gl.useProgram(saved.program)
		if (saved.depthTest) gl.enable(gl.DEPTH_TEST)
		else gl.disable(gl.DEPTH_TEST)
		gl.depthFunc(saved.depthFunc)
		gl.depthMask(saved.depthMask)
		if (saved.cullFace) gl.enable(gl.CULL_FACE)
		else gl.disable(gl.CULL_FACE)
	}
}

// Processing's perspective(fov, aspect, near, far) seen from an eye at (0, 0, eyeZ) looking
// at the origin, y growing downward, then rotated around z: a column-major matrix
export const cameraMatrix = (
	fov: number,
	aspect: number,
	eyeZ: number,
	near: number,
	far: number,
	rotationZ: number,
): Float32Array => {
	const f = 1 / Math.tan(fov / 2)
	const a = (far + near) / (near - far)
	const b = (2 * far * near) / (near - far)
	const c = Math.cos(rotationZ)
	const s = Math.sin(rotationZ)
	// projection * translate(0, 0, -eyeZ) * rotateZ(rotationZ)
	return new Float32Array([
		(f / aspect) * c,
		-f * s,
		0,
		0,
		(f / aspect) * -s,
		-f * c,
		0,
		0,
		0,
		0,
		a,
		-1,
		0,
		0,
		a * -eyeZ + b,
		eyeZ,
	])
}
