import type p5 from "p5"

// Hundreds of thousands of small boxes are far too many for p5's box(), so they are drawn
// with WebGL2 instancing: one cube mesh, one offset, size and color per box.
// Everything is in Processing's logical coordinates (960 px sketch, +Y down) and goes through
// Processing's default ortho() camera, then translate(0, 0, -1000), rotateX and rotateY.

export type Rgba = [number, number, number, number]

export type View = {
	width: number // logical canvas width
	height: number // logical canvas height
	translateZ: number
	rotateX: number
	rotateY: number
	// Processing lights: ambient level and directional level (0 to 1), light direction in object space
	ambient: number
	diffuse: number
	lightDirection: [number, number, number]
}

const FLOATS_PER_INSTANCE = 10

// Growable Float32Array of instance data
class InstanceList {
	data = new Float32Array(FLOATS_PER_INSTANCE * 4096)
	length = 0

	push(values: number[]): void {
		if (this.length + values.length > this.data.length) {
			const grown = new Float32Array(this.data.length * 2)
			grown.set(this.data)
			this.data = grown
		}
		this.data.set(values, this.length)
		this.length += values.length
	}

	view(): Float32Array {
		return this.data.subarray(0, this.length)
	}
}

export class BoxBatch {
	view: View
	matrix: number[]
	fills = new InstanceList()
	strokes = new InstanceList()

	constructor(view: View) {
		this.view = view
		this.matrix = viewMatrix(view)
	}

	// Boxes outside Processing's view volume are left out: tall walls can hold millions of boxes
	visible(x: number, y: number, z: number, size: number): boolean {
		const m = this.matrix
		const margin = (size * 2) / Math.min(this.view.width, this.view.height)
		const cx = m[0] * x + m[4] * y + m[8] * z + m[12]
		const cy = m[1] * x + m[5] * y + m[9] * z + m[13]
		const cz = m[2] * x + m[6] * y + m[10] * z + m[14]
		const limit = 1 + margin
		return Math.abs(cx) < limit && Math.abs(cy) < limit && Math.abs(cz) < limit
	}

	// Box centered at (x, y, z) with sizes (w, h, d), filled and lit
	fill(
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		d: number,
		c: Rgba,
	): void {
		if (!this.visible(x, y, z, Math.max(w, h, d))) return
		this.fills.push([x, y, z, w, h, d, c[0], c[1], c[2], c[3]])
	}

	// Box edges only, unlit like Processing strokes
	stroke(
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		d: number,
		c: Rgba,
	): void {
		if (!this.visible(x, y, z, Math.max(w, h, d))) return
		this.strokes.push([x, y, z, w, h, d, c[0], c[1], c[2], c[3]])
	}
}

const VERTEX_SHADER = `#version 300 es
precision highp float;
in vec3 aPosition;
in vec3 aNormal;
in vec3 iOffset;
in vec3 iSize;
in vec4 iColor;
uniform mat4 uMatrix;
uniform vec3 uLightDirection;
uniform float uAmbient;
uniform float uDiffuse;
uniform bool uLit;
out vec4 vColor;
void main() {
	gl_Position = uMatrix * vec4(iOffset + aPosition * iSize, 1.0);
	float light = 1.0;
	if (uLit) light = uAmbient + uDiffuse * max(0.0, dot(aNormal, -uLightDirection));
	vColor = vec4(min(iColor.rgb * light, vec3(1.0)), iColor.a);
}
`

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
	outColor = vColor;
}
`

// Unit cube: 6 faces, 2 triangles each, with outward normals
const cubeTriangles = (): number[] => {
	const data: number[] = []
	const faces: { n: [number, number, number]; u: number; v: number }[] = [
		{ n: [1, 0, 0], u: 1, v: 2 },
		{ n: [-1, 0, 0], u: 1, v: 2 },
		{ n: [0, 1, 0], u: 0, v: 2 },
		{ n: [0, -1, 0], u: 0, v: 2 },
		// -Z before +Z so a flat box (a rect) shows its lit +Z side
		{ n: [0, 0, -1], u: 0, v: 1 },
		{ n: [0, 0, 1], u: 0, v: 1 },
	]
	for (const face of faces) {
		const corner = (a: number, b: number): number[] => {
			const pos = [face.n[0] * 0.5, face.n[1] * 0.5, face.n[2] * 0.5]
			pos[face.u] = a
			pos[face.v] = b
			return [...pos, ...face.n]
		}
		data.push(
			...corner(-0.5, -0.5),
			...corner(0.5, -0.5),
			...corner(0.5, 0.5),
			...corner(-0.5, -0.5),
			...corner(0.5, 0.5),
			...corner(-0.5, 0.5),
		)
	}
	return data
}

// Unit cube: 12 edges as line segments
const cubeEdges = (): number[] => {
	const data: number[] = []
	const corners: [number, number, number][] = []
	for (const x of [-0.5, 0.5])
		for (const y of [-0.5, 0.5])
			for (const z of [-0.5, 0.5]) corners.push([x, y, z])
	for (let i = 0; i < corners.length; i++) {
		for (let j = i + 1; j < corners.length; j++) {
			let diff = 0
			for (let k = 0; k < 3; k++) if (corners[i][k] !== corners[j][k]) diff++
			if (diff === 1) data.push(...corners[i], 0, 0, 0, ...corners[j], 0, 0, 0)
		}
	}
	return data
}

// Column-major 4x4 multiply
const multiply = (a: number[], b: number[]): number[] => {
	const out = new Array<number>(16).fill(0)
	for (let col = 0; col < 4; col++) {
		for (let row = 0; row < 4; row++) {
			let sum = 0
			for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[col * 4 + k]
			out[col * 4 + row] = sum
		}
	}
	return out
}

const viewMatrix = (view: View): number[] => {
	// Processing's default ortho(): camera at (h / 2) / tan(PI / 6), near = z / 10, far = z * 10
	const eyeZ = view.height / 2 / Math.tan(Math.PI / 6)
	const near = eyeZ / 10
	const far = eyeZ * 10
	// Y flipped: Processing's +Y points down the screen
	const projection = [
		2 / view.width,
		0,
		0,
		0,
		0,
		-2 / view.height,
		0,
		0,
		0,
		0,
		-2 / (far - near),
		0,
		0,
		0,
		-(far + near) / (far - near),
		1,
	]
	const translate = [
		1,
		0,
		0,
		0,
		0,
		1,
		0,
		0,
		0,
		0,
		1,
		0,
		0,
		0,
		view.translateZ - eyeZ,
		1,
	]
	const cx = Math.cos(view.rotateX)
	const sx = Math.sin(view.rotateX)
	const rotateX = [1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1]
	const cy = Math.cos(view.rotateY)
	const sy = Math.sin(view.rotateY)
	const rotateY = [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1]
	return multiply(projection, multiply(translate, multiply(rotateX, rotateY)))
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

let cachedProgram: {
	gl: WebGL2RenderingContext
	program: WebGLProgram
} | null = null

const getProgram = (gl: WebGL2RenderingContext): WebGLProgram => {
	if (cachedProgram && cachedProgram.gl === gl) return cachedProgram.program
	const program = gl.createProgram()
	if (!program) throw new Error("Could not create program")
	gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER))
	gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER))
	gl.linkProgram(program)
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		throw new Error(gl.getProgramInfoLog(program) ?? "Link error")
	}
	cachedProgram = { gl, program }
	return program
}

const drawInstances = (
	gl: WebGL2RenderingContext,
	program: WebGLProgram,
	mesh: number[],
	mode: number,
	instances: Float32Array,
): void => {
	const count = instances.length / FLOATS_PER_INSTANCE
	if (count === 0) return
	const vao = gl.createVertexArray()
	gl.bindVertexArray(vao)

	const meshBuffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, meshBuffer)
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW)
	const meshAttributes: [string, number, number][] = [
		["aPosition", 3, 0],
		["aNormal", 3, 12],
	]
	for (const [name, size, offset] of meshAttributes) {
		const location = gl.getAttribLocation(program, name)
		if (location < 0) continue
		gl.enableVertexAttribArray(location)
		gl.vertexAttribPointer(location, size, gl.FLOAT, false, 24, offset)
	}

	const instanceBuffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer)
	gl.bufferData(gl.ARRAY_BUFFER, instances, gl.STATIC_DRAW)
	const instanceAttributes: [string, number, number][] = [
		["iOffset", 3, 0],
		["iSize", 3, 12],
		["iColor", 4, 24],
	]
	for (const [name, size, offset] of instanceAttributes) {
		const location = gl.getAttribLocation(program, name)
		if (location < 0) continue
		gl.enableVertexAttribArray(location)
		gl.vertexAttribPointer(
			location,
			size,
			gl.FLOAT,
			false,
			FLOATS_PER_INSTANCE * 4,
			offset,
		)
		gl.vertexAttribDivisor(location, 1)
	}

	gl.drawArraysInstanced(mode, 0, mesh.length / 6, count)

	gl.bindVertexArray(null)
	gl.bindBuffer(gl.ARRAY_BUFFER, null)
	gl.deleteBuffer(meshBuffer)
	gl.deleteBuffer(instanceBuffer)
	gl.deleteVertexArray(vao)
}

// Draws the batch straight into the p5 WEBGL canvas, then hands the GL state back to p5
export const drawBoxes = (p: p5, batch: BoxBatch): void => {
	const view = batch.view
	const gl = p.drawingContext as WebGL2RenderingContext
	const program = getProgram(gl)
	const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM)

	gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
	gl.clear(gl.DEPTH_BUFFER_BIT)
	gl.enable(gl.DEPTH_TEST)
	gl.depthFunc(gl.LEQUAL)
	gl.depthMask(true)
	gl.disable(gl.CULL_FACE)
	gl.enable(gl.BLEND)
	gl.blendFuncSeparate(
		gl.SRC_ALPHA,
		gl.ONE_MINUS_SRC_ALPHA,
		gl.ONE,
		gl.ONE_MINUS_SRC_ALPHA,
	)

	gl.useProgram(program)
	gl.uniformMatrix4fv(
		gl.getUniformLocation(program, "uMatrix"),
		false,
		new Float32Array(batch.matrix),
	)
	const [lx, ly, lz] = view.lightDirection
	const length = Math.hypot(lx, ly, lz) || 1
	gl.uniform3f(
		gl.getUniformLocation(program, "uLightDirection"),
		lx / length,
		ly / length,
		lz / length,
	)
	gl.uniform1f(gl.getUniformLocation(program, "uAmbient"), view.ambient)
	gl.uniform1f(gl.getUniformLocation(program, "uDiffuse"), view.diffuse)

	gl.uniform1i(gl.getUniformLocation(program, "uLit"), 1)
	drawInstances(gl, program, cubeTriangles(), gl.TRIANGLES, batch.fills.view())
	gl.uniform1i(gl.getUniformLocation(program, "uLit"), 0)
	drawInstances(gl, program, cubeEdges(), gl.LINES, batch.strokes.view())

	gl.useProgram(previousProgram)
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
}
