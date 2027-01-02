import { linkProgram } from "./webgl"

const VERTEX = `#version 300 es
in vec2 aPos;
in vec4 aColor;
uniform vec2 uSize;
out vec4 vColor;
void main() {
	gl_Position = vec4(aPos.x / uSize.x * 2.0 - 1.0, 1.0 - aPos.y / uSize.y * 2.0, 0.0, 1.0);
	vColor = aColor;
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
	outColor = vColor;
}`

export type StripRenderer = {
	canvas: HTMLCanvasElement
	setColors: (colors: Float32Array) => void
	draw: (positions: Float32Array) => void
}

/**
 * Triangle strips with a color per vertex, drawn with alpha blending over white on a WebGL2 canvas
 * of their own, to copy onto a sketch's canvas. Each strip is a ribbon of `n` points, two vertices
 * each (its two edges): `lengths` gives n for every strip, in drawing order. Colors are set once,
 * positions (x, y in canvas pixels) every frame.
 */
export const createStripRenderer = (
	width: number,
	height: number,
	lengths: number[],
): StripRenderer => {
	const COUNT = lengths.reduce((a, b) => a + b, 0)
	const canvas = document.createElement("canvas")
	canvas.width = width
	canvas.height = height
	const gl = canvas.getContext("webgl2", { antialias: true })
	if (!gl) throw new Error("WebGL2 is not available")
	const program = linkProgram(gl, VERTEX, FRAGMENT)
	const vao = gl.createVertexArray()
	gl.bindVertexArray(vao)
	const positionBuffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
	gl.bufferData(gl.ARRAY_BUFFER, COUNT * 2 * 2 * 4, gl.DYNAMIC_DRAW)
	const aPos = gl.getAttribLocation(program, "aPos")
	gl.enableVertexAttribArray(aPos)
	gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
	const colorBuffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
	gl.bufferData(gl.ARRAY_BUFFER, COUNT * 2 * 4 * 4, gl.STATIC_DRAW)
	const aColor = gl.getAttribLocation(program, "aColor")
	gl.enableVertexAttribArray(aColor)
	gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, 0, 0)
	gl.bindVertexArray(null)
	const uSize = gl.getUniformLocation(program, "uSize")

	return {
		canvas,
		setColors: (colors) => {
			gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, colors)
		},
		draw: (positions) => {
			gl.viewport(0, 0, width, height)
			gl.clearColor(1, 1, 1, 1)
			gl.clear(gl.COLOR_BUFFER_BIT)
			gl.disable(gl.DEPTH_TEST)
			gl.enable(gl.BLEND)
			gl.blendFuncSeparate(
				gl.SRC_ALPHA,
				gl.ONE_MINUS_SRC_ALPHA,
				gl.ONE,
				gl.ONE_MINUS_SRC_ALPHA,
			)
			gl.useProgram(program)
			gl.uniform2f(uSize, width, height)
			gl.bindVertexArray(vao)
			gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions)
			let first = 0
			for (const n of lengths) {
				gl.drawArrays(gl.TRIANGLE_STRIP, first, n * 2)
				first += n * 2
			}
			gl.bindVertexArray(null)
		},
	}
}
