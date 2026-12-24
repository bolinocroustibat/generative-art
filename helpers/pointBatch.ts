import { linkProgram } from "./index.ts"

// Batches round, screen-sized points and draws them straight with WebGL

type GL = WebGLRenderingContext | WebGL2RenderingContext

const vertexSource = `
attribute vec3 aPosition;
attribute vec4 aColor;
attribute float aSize;
uniform mat4 uMatrix;
varying vec4 vColor;
void main() {
	gl_Position = uMatrix * vec4(aPosition, 1.0);
	gl_PointSize = aSize;
	vColor = aColor;
}
`

const fragmentSource = `
precision mediump float;
varying vec4 vColor;
void main() {
	vec2 d = gl_PointCoord - vec2(0.5);
	if (dot(d, d) > 0.25) discard;
	gl_FragColor = vColor;
}
`

const CHUNK = 400000

export type PointBlend = "darkest" | "add"

export class PointBatch {
	private gl: GL
	private program: WebGLProgram
	private positions = new Float32Array(CHUNK * 3)
	private colors = new Uint8Array(CHUNK * 4)
	private sizes = new Float32Array(CHUNK)
	private count = 0
	private matrix: number[]
	private blend: PointBlend
	private buffers: WebGLBuffer[]

	constructor(gl: GL, matrix: number[], blend: PointBlend) {
		this.gl = gl
		this.matrix = matrix
		this.blend = blend
		this.program = linkProgram(gl, vertexSource, fragmentSource)
		this.buffers = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()]
	}

	// Size is in device pixels; color channels are 0-255
	add(
		x: number,
		y: number,
		z: number,
		size: number,
		r: number,
		g: number,
		b: number,
		a: number,
	): void {
		const i = this.count
		this.positions[i * 3] = x
		this.positions[i * 3 + 1] = y
		this.positions[i * 3 + 2] = z
		this.colors[i * 4] = r
		this.colors[i * 4 + 1] = g
		this.colors[i * 4 + 2] = b
		this.colors[i * 4 + 3] = a
		this.sizes[i] = size
		this.count++
		if (this.count === CHUNK) this.flush()
	}

	flush(): void {
		if (this.count === 0) return
		const gl = this.gl
		gl.useProgram(this.program)
		gl.disable(gl.DEPTH_TEST)
		gl.enable(gl.BLEND)
		if (this.blend === "darkest") {
			const ext = gl.getExtension("EXT_blend_minmax")
			const min =
				"MIN" in gl ? (gl as WebGL2RenderingContext).MIN : (ext?.MIN_EXT ?? 0)
			gl.blendEquation(min)
			gl.blendFunc(gl.ONE, gl.ONE)
		} else {
			gl.blendEquation(gl.FUNC_ADD)
			gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
		}
		gl.uniformMatrix4fv(
			gl.getUniformLocation(this.program, "uMatrix"),
			false,
			new Float32Array(this.matrix),
		)
		const attributes: [string, ArrayBufferView, number, number, boolean][] = [
			[
				"aPosition",
				this.positions.subarray(0, this.count * 3),
				3,
				gl.FLOAT,
				false,
			],
			[
				"aColor",
				this.colors.subarray(0, this.count * 4),
				4,
				gl.UNSIGNED_BYTE,
				true,
			],
			["aSize", this.sizes.subarray(0, this.count), 1, gl.FLOAT, false],
		]
		const locations: number[] = []
		attributes.forEach(([name, data, size, type, normalized], i) => {
			const location = gl.getAttribLocation(this.program, name)
			locations.push(location)
			gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[i])
			gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW)
			gl.enableVertexAttribArray(location)
			gl.vertexAttribPointer(location, size, type, normalized, 0, 0)
		})
		gl.drawArrays(gl.POINTS, 0, this.count)
		for (const location of locations) gl.disableVertexAttribArray(location)
		gl.blendEquation(gl.FUNC_ADD)
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
		gl.enable(gl.DEPTH_TEST)
		this.count = 0
	}
}

// Column-major 4x4 helpers
export const perspectiveMat4 = (
	fovy: number,
	aspect: number,
	near: number,
	far: number,
): number[] => {
	const f = 1 / Math.tan(fovy / 2)
	return [
		f / aspect,
		0,
		0,
		0,
		0,
		f,
		0,
		0,
		0,
		0,
		(far + near) / (near - far),
		-1,
		0,
		0,
		(2 * far * near) / (near - far),
		0,
	]
}

export const translateMat4 = (x: number, y: number, z: number): number[] => [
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
	x,
	y,
	z,
	1,
]

export const scaleMat4 = (x: number, y: number, z: number): number[] => [
	x,
	0,
	0,
	0,
	0,
	y,
	0,
	0,
	0,
	0,
	z,
	0,
	0,
	0,
	0,
	1,
]

export const rotateXMat4 = (a: number): number[] => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]
}

export const rotateYMat4 = (a: number): number[] => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]
}

export const hexToRgb = (hex: string): [number, number, number] => {
	const n = Number.parseInt(hex.replace("#", "").slice(0, 6), 16)
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
