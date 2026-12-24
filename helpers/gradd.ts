import type p5 from "p5"
import { linkProgram } from "./index.ts"

// Thin, faint polylines drawn straight with WebGL, shared by the grad* sketches.
// Points go through an affine matrix stack, then a perspective camera placed
// like a default 3D view of a (width x height) space, all on the CPU, and each
// segment becomes a screen-space quad of constant pixel width.

type GL = WebGLRenderingContext | WebGL2RenderingContext

export type GradBlend = "normal" | "add"

const vertexSource = `
attribute vec2 aPosition;
attribute vec4 aColor;
uniform vec2 uResolution;
varying vec4 vColor;
void main() {
	vec2 ndc = aPosition / uResolution * 2.0 - 1.0;
	gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
	vColor = vec4(aColor.rgb * aColor.a, aColor.a);
}
`

const fragmentSource = `
precision mediump float;
varying vec4 vColor;
void main() {
	gl_FragColor = vColor;
}
`

const CHUNK = 200000

export class GradLines {
	// Drawing space: width x height units, with min(width, height) = 960
	readonly width: number
	readonly height: number
	private gl: GL
	private program: WebGLProgram
	private buffers: WebGLBuffer[]
	private positions = new Float32Array(CHUNK * 12)
	private colors = new Uint8Array(CHUNK * 24)
	private count = 0
	private blend: GradBlend
	private deviceScale: number
	private deviceWidth: number
	private deviceHeight: number
	private matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]
	private stack: number[][] = []
	private focal = 1
	private eyeZ = 1
	private near = 0.1
	private aspect = 1

	constructor(p: p5, blend: GradBlend) {
		const gl = p.drawingContext as GL
		this.gl = gl
		this.blend = blend
		this.program = linkProgram(gl, vertexSource, fragmentSource)
		this.buffers = [gl.createBuffer(), gl.createBuffer()]
		const unit = Math.min(p.width, p.height) / 960
		this.width = p.width / unit
		this.height = p.height / unit
		this.deviceWidth = gl.drawingBufferWidth
		this.deviceHeight = gl.drawingBufferHeight
		this.deviceScale = this.deviceWidth / this.width
		this.aspect = p.width / p.height
		this.perspective(Math.PI / 3)
		this.eyeZ = this.height / 2 / Math.tan(Math.PI / 6)
	}

	// Field of view only; the eye stays at the default distance
	perspective(fov: number): void {
		this.focal = 1 / Math.tan(fov / 2)
		const cameraZ = this.height / 2 / Math.tan(fov / 2)
		this.near = cameraZ / 10
	}

	reset(): void {
		this.matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]
		this.stack = []
	}

	push(): void {
		this.stack.push(this.matrix.slice())
	}

	pop(): void {
		const matrix = this.stack.pop()
		if (matrix) this.matrix = matrix
	}

	private multiply(r: number[]): void {
		const m = this.matrix
		const out = new Array<number>(12)
		for (let row = 0; row < 3; row++) {
			for (let col = 0; col < 4; col++) {
				let sum = col === 3 ? m[row * 4 + 3] : 0
				for (let k = 0; k < 3; k++) sum += m[row * 4 + k] * r[k * 4 + col]
				out[row * 4 + col] = sum
			}
		}
		this.matrix = out
	}

	translate(x: number, y: number, z = 0): void {
		this.multiply([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z])
	}

	scale(s: number): void {
		this.multiply([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0])
	}

	rotateX(a: number): void {
		const c = Math.cos(a)
		const s = Math.sin(a)
		this.multiply([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0])
	}

	rotateY(a: number): void {
		const c = Math.cos(a)
		const s = Math.sin(a)
		this.multiply([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0])
	}

	rotateZ(a: number): void {
		const c = Math.cos(a)
		const s = Math.sin(a)
		this.multiply([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0])
	}

	// Projects n local points (z = 0) to device pixels; returns false entries
	// as NaN when a point lies behind the near plane
	private project(xs: Float64Array, ys: Float64Array, n: number): void {
		const m = this.matrix
		const cx = this.width / 2
		const cy = this.height / 2
		const fx = (this.focal / this.aspect) * (this.deviceWidth / 2)
		const fy = this.focal * (this.deviceHeight / 2)
		for (let i = 0; i < n; i++) {
			const x = xs[i]
			const y = ys[i]
			const wx = m[0] * x + m[1] * y + m[3] - cx
			const wy = m[4] * x + m[5] * y + m[7] - cy
			const depth = this.eyeZ - (m[8] * x + m[9] * y + m[11])
			if (depth < this.near) {
				xs[i] = Number.NaN
				continue
			}
			xs[i] = this.deviceWidth / 2 + (fx * wx) / depth
			ys[i] = this.deviceHeight / 2 + (fy * wy) / depth
		}
	}

	// Polyline through n local points; xs and ys are overwritten.
	// Alpha goes from alpha0 to alpha1 (0-255) along the line; weight is in
	// drawing-space pixels and does not shrink with depth.
	line(
		xs: Float64Array,
		ys: Float64Array,
		n: number,
		r: number,
		g: number,
		b: number,
		alpha0: number,
		alpha1: number,
		weight: number,
	): void {
		if (n < 2 || (alpha0 <= 0 && alpha1 <= 0)) return
		this.project(xs, ys, n)
		let thickness = weight * this.deviceScale
		let fade = 1
		if (thickness < 1) {
			fade = thickness
			thickness = 1
		}
		const half = thickness / 2
		for (let i = 0; i < n - 1; i++) {
			const ax = xs[i]
			const bx = xs[i + 1]
			if (Number.isNaN(ax) || Number.isNaN(bx)) continue
			const ay = ys[i]
			const by = ys[i + 1]
			const dx = bx - ax
			const dy = by - ay
			const length = Math.hypot(dx, dy)
			if (length === 0) continue
			const nx = (-dy / length) * half
			const ny = (dx / length) * half
			const va = Math.max(0, alpha0 + ((alpha1 - alpha0) * i) / (n - 1)) * fade
			const vb =
				Math.max(0, alpha0 + ((alpha1 - alpha0) * (i + 1)) / (n - 1)) * fade
			const pos = this.positions
			const o = this.count * 12
			pos[o] = ax + nx
			pos[o + 1] = ay + ny
			pos[o + 2] = ax - nx
			pos[o + 3] = ay - ny
			pos[o + 4] = bx + nx
			pos[o + 5] = by + ny
			pos[o + 6] = bx + nx
			pos[o + 7] = by + ny
			pos[o + 8] = ax - nx
			pos[o + 9] = ay - ny
			pos[o + 10] = bx - nx
			pos[o + 11] = by - ny
			const col = this.colors
			const c = this.count * 24
			for (let k = 0; k < 6; k++) {
				col[c + k * 4] = r
				col[c + k * 4 + 1] = g
				col[c + k * 4 + 2] = b
				col[c + k * 4 + 3] = k === 2 || k === 3 || k === 5 ? vb : va
			}
			this.count++
			if (this.count === CHUNK) this.flush()
		}
	}

	flush(): void {
		if (this.count === 0) return
		const gl = this.gl
		gl.useProgram(this.program)
		gl.disable(gl.DEPTH_TEST)
		gl.enable(gl.BLEND)
		gl.blendEquation(gl.FUNC_ADD)
		gl.blendFunc(gl.ONE, this.blend === "add" ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA)
		gl.uniform2f(
			gl.getUniformLocation(this.program, "uResolution"),
			this.deviceWidth,
			this.deviceHeight,
		)
		const attributes: [string, ArrayBufferView, number, number, boolean][] = [
			[
				"aPosition",
				this.positions.subarray(0, this.count * 12),
				2,
				gl.FLOAT,
				false,
			],
			[
				"aColor",
				this.colors.subarray(0, this.count * 24),
				4,
				gl.UNSIGNED_BYTE,
				true,
			],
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
		gl.drawArrays(gl.TRIANGLES, 0, this.count * 6)
		for (const location of locations) gl.disableVertexAttribArray(location)
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
		gl.enable(gl.DEPTH_TEST)
		this.count = 0
	}
}

// Steps a drawing generator for about budgetMs per frame; returns true when done
export const stepFor = (work: Generator<void>, budgetMs: number): boolean => {
	const start = performance.now()
	while (performance.now() - start < budgetMs) {
		if (work.next().done) return true
	}
	return false
}
