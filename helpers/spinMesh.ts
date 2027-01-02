import { linkProgram } from "./webgl.ts"

// Colored triangles drawn with raw WebGL on a canvas of their own, in canvas pixels (y down),
// for moving versions that turn many vertex-colored shapes. Each vertex belongs to a group that
// turns rigidly about its center by turns · phase + swing · (sin(phase + offset) − sin(offset)):
// at phase 0 every shape is where it was built, and whole turns loop with the phase.

/** A color as red, green, blue and alpha, from 0 to 255 */
export type Rgba = [number, number, number, number]

// Floats per vertex: position, color, group center, turns, swing, offset
const STRIDE = 11

export type SpinMesh = {
	/** Starts a group: the triangles added next turn together about (cx, cy) */
	group: (
		cx: number,
		cy: number,
		turns: number,
		swing: number,
		offset: number,
	) => void
	/** Adds a triangle, with a color per corner */
	triangle: (
		x1: number,
		y1: number,
		c1: Rgba,
		x2: number,
		y2: number,
		c2: Rgba,
		x3: number,
		y3: number,
		c3: Rgba,
	) => void
	data: number[]
}

export const createSpinMesh = (): SpinMesh => {
	const data: number[] = []
	let spin = [0, 0, 0, 0, 0]
	const vertex = (x: number, y: number, c: Rgba): void => {
		data.push(
			x,
			y,
			c[0] / 255,
			c[1] / 255,
			c[2] / 255,
			c[3] / 255,
			spin[0],
			spin[1],
			spin[2],
			spin[3],
			spin[4],
		)
	}
	return {
		group: (cx, cy, turns, swing, offset) => {
			spin = [cx, cy, turns, swing, offset]
		},
		triangle: (x1, y1, c1, x2, y2, c2, x3, y3, c3) => {
			vertex(x1, y1, c1)
			vertex(x2, y2, c2)
			vertex(x3, y3, c3)
		},
		data,
	}
}

const VERTEX = `#version 300 es
in vec2 aPos;
in vec4 aColor;
in vec2 aCenter;
in vec3 aSpin;
uniform float uPhase;
uniform vec2 uSize;
out vec4 vColor;
void main() {
	float a = aSpin.x * uPhase + aSpin.y * (sin(uPhase + aSpin.z) - sin(aSpin.z));
	float c = cos(a);
	float s = sin(a);
	vec2 d = aPos - aCenter;
	vec2 p = aCenter + vec2(c * d.x - s * d.y, s * d.x + c * d.y);
	gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
	vColor = aColor;
}`

// Colors blend straight, then are premultiplied for the blend
const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
	outColor = vec4(vColor.rgb * vColor.a, vColor.a);
}`

export type SpinRenderer = {
	canvas: HTMLCanvasElement
	/** Replaces the triangles drawn */
	upload: (mesh: SpinMesh) => void
	/** Clears to the background and draws every triangle at this phase */
	draw: (phase: number, background: Rgba) => void
}

export const createSpinRenderer = (
	width: number,
	height: number,
): SpinRenderer => {
	const canvas = document.createElement("canvas")
	canvas.width = width
	canvas.height = height
	const gl = canvas.getContext("webgl2", {
		antialias: true,
		premultipliedAlpha: true,
	})
	if (!gl) throw new Error("WebGL2 is not available")
	const program = linkProgram(gl, VERTEX, FRAGMENT)
	const buffer = gl.createBuffer()
	const vao = gl.createVertexArray()
	gl.bindVertexArray(vao)
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
	const attribute = (name: string, size: number, offset: number): void => {
		const location = gl.getAttribLocation(program, name)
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
	attribute("aPos", 2, 0)
	attribute("aColor", 4, 2)
	attribute("aCenter", 2, 6)
	attribute("aSpin", 3, 8)
	gl.bindVertexArray(null)
	const uPhase = gl.getUniformLocation(program, "uPhase")
	const uSize = gl.getUniformLocation(program, "uSize")
	let count = 0

	return {
		canvas,
		upload: (mesh) => {
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
			gl.bufferData(
				gl.ARRAY_BUFFER,
				new Float32Array(mesh.data),
				gl.STATIC_DRAW,
			)
			count = mesh.data.length / STRIDE
		},
		draw: (phase, background) => {
			gl.viewport(0, 0, width, height)
			gl.clearColor(
				background[0] / 255,
				background[1] / 255,
				background[2] / 255,
				background[3] / 255,
			)
			gl.clear(gl.COLOR_BUFFER_BIT)
			gl.disable(gl.DEPTH_TEST)
			gl.enable(gl.BLEND)
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
			gl.useProgram(program)
			gl.uniform1f(uPhase, phase)
			gl.uniform2f(uSize, width, height)
			gl.bindVertexArray(vao)
			gl.drawArrays(gl.TRIANGLES, 0, count)
			gl.bindVertexArray(null)
		},
	}
}
