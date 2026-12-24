import type p5 from "p5"
import { linkProgram, multiplyMat4 } from "./webgl.ts"

// Hundreds of thousands of window panes are far too many for p5's shapes, so they are drawn
// with WebGL2 instancing: one unit quad, one position, wall direction, height and color per pane.
// Panes stand upright on vertical walls. Coordinates are in a logical space with +Y down,
// seen through an orthographic camera after translate(0, 0, translateZ), rotateX, rotateZ, scale.
// Shared by the lightcity sketches.

export type Rgba = [number, number, number, number]

export type DirectionalLight = {
	color: [number, number, number] // 0 to 1
	direction: [number, number, number] // in camera space
}

export type CityView = {
	width: number // logical canvas width
	height: number // logical canvas height
	translateZ: number
	rotateX: number
	rotateZ: number
	scale: number
	// Panes centered on their position, or with their corner on it
	centered: boolean
	ambient: number // 0 to 1, or 1 with no lights for unlit fills
	lights: DirectionalLight[]
	stroke: Rgba | null
}

const FLOATS_PER_INSTANCE = 10

export class PaneBatch {
	data = new Float32Array(FLOATS_PER_INSTANCE * 65536)
	length = 0

	// Pane at (x, y, z), width w along the wall direction angle, height h up +Z
	add(
		x: number,
		y: number,
		z: number,
		angle: number,
		w: number,
		h: number,
		c: Rgba,
	): void {
		if (this.length + FLOATS_PER_INSTANCE > this.data.length) {
			const grown = new Float32Array(this.data.length * 2)
			grown.set(this.data)
			this.data = grown
		}
		this.data.set(
			[
				x,
				y,
				z,
				Math.cos(angle) * w,
				Math.sin(angle) * w,
				h,
				c[0],
				c[1],
				c[2],
				c[3],
			],
			this.length,
		)
		this.length += FLOATS_PER_INSTANCE
	}
}

const VERTEX_SHADER = `#version 300 es
precision highp float;
in vec2 aCorner;
in vec3 iOffset;
in vec3 iAxis;
in vec4 iColor;
uniform mat4 uProjection;
uniform mat4 uModelView;
uniform vec2 uShift;
uniform float uAmbient;
uniform vec3 uLightColor[2];
uniform vec3 uLightDirection[2];
uniform int uLightCount;
uniform bool uStroke;
uniform vec4 uStrokeColor;
out vec4 vColor;
void main() {
	vec2 c = aCorner + uShift;
	vec3 position = iOffset + vec3(iAxis.xy * c.x, iAxis.z * c.y);
	gl_Position = uProjection * uModelView * vec4(position, 1.0);
	if (uStroke) {
		vColor = uStrokeColor;
		return;
	}
	vec3 normal = normalize(mat3(uModelView) * vec3(-iAxis.y, iAxis.x, 0.0));
	if (normal.z < 0.0) normal = -normal;
	vec3 light = vec3(uAmbient);
	for (int i = 0; i < 2; i++) {
		if (i >= uLightCount) break;
		light += uLightColor[i] * max(0.0, dot(normal, -normalize(uLightDirection[i])));
	}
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

const QUAD_TRIANGLES = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]
const QUAD_EDGES = [0, 0, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 0, 1, 0, 0]

const matrices = (
	view: CityView,
): { projection: number[]; modelView: number[] } => {
	const depth = Math.max(view.width, view.height) * 4
	// Y flipped: +Y points down the screen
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
		-1 / depth,
		0,
		0,
		0,
		0,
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
		view.translateZ,
		1,
	]
	const cx = Math.cos(view.rotateX)
	const sx = Math.sin(view.rotateX)
	const rotateX = [1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1]
	const cz = Math.cos(view.rotateZ)
	const sz = Math.sin(view.rotateZ)
	const rotateZ = [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
	const s = view.scale
	const scale = [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]
	return {
		projection,
		modelView: multiplyMat4(
			translate,
			multiplyMat4(rotateX, multiplyMat4(rotateZ, scale)),
		),
	}
}

let cachedProgram: {
	gl: WebGL2RenderingContext
	program: WebGLProgram
} | null = null

const getProgram = (gl: WebGL2RenderingContext): WebGLProgram => {
	if (cachedProgram && cachedProgram.gl === gl) return cachedProgram.program
	const program = linkProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER)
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
	const corner = gl.getAttribLocation(program, "aCorner")
	gl.enableVertexAttribArray(corner)
	gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 8, 0)

	const instanceBuffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer)
	gl.bufferData(gl.ARRAY_BUFFER, instances, gl.STATIC_DRAW)
	const attributes: [string, number, number][] = [
		["iOffset", 3, 0],
		["iAxis", 3, 12],
		["iColor", 4, 24],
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
			FLOATS_PER_INSTANCE * 4,
			offset,
		)
		gl.vertexAttribDivisor(location, 1)
	}

	gl.drawArraysInstanced(mode, 0, mesh.length / 2, count)

	gl.bindVertexArray(null)
	gl.bindBuffer(gl.ARRAY_BUFFER, null)
	gl.deleteBuffer(meshBuffer)
	gl.deleteBuffer(instanceBuffer)
	gl.deleteVertexArray(vao)
}

// Draws the panes straight into the p5 WEBGL canvas, then hands the GL state back to p5
export const drawPanes = (p: p5, view: CityView, batch: PaneBatch): void => {
	const gl = p.drawingContext as WebGL2RenderingContext
	const program = getProgram(gl)
	const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM)
	const instances = batch.data.subarray(0, batch.length)
	const { projection, modelView } = matrices(view)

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
	const uniform = (name: string): WebGLUniformLocation | null =>
		gl.getUniformLocation(program, name)
	gl.uniformMatrix4fv(
		uniform("uProjection"),
		false,
		new Float32Array(projection),
	)
	gl.uniformMatrix4fv(uniform("uModelView"), false, new Float32Array(modelView))
	const shift = view.centered ? -0.5 : 0
	gl.uniform2f(uniform("uShift"), shift, shift)
	gl.uniform1f(uniform("uAmbient"), view.ambient)
	const lights = view.lights.slice(0, 2)
	gl.uniform1i(uniform("uLightCount"), lights.length)
	const colors = new Float32Array(6)
	const directions = new Float32Array(6)
	lights.forEach((light, i) => {
		colors.set(light.color, i * 3)
		directions.set(light.direction, i * 3)
	})
	gl.uniform3fv(uniform("uLightColor"), colors)
	gl.uniform3fv(uniform("uLightDirection"), directions)

	// Fills pushed back a little so the outlines stay on top
	gl.enable(gl.POLYGON_OFFSET_FILL)
	gl.polygonOffset(1, 1)
	gl.uniform1i(uniform("uStroke"), 0)
	drawInstances(gl, program, QUAD_TRIANGLES, gl.TRIANGLES, instances)
	gl.disable(gl.POLYGON_OFFSET_FILL)
	if (view.stroke) {
		gl.uniform1i(uniform("uStroke"), 1)
		gl.uniform4f(uniform("uStrokeColor"), ...view.stroke)
		drawInstances(gl, program, QUAD_EDGES, gl.LINES, instances)
	}

	gl.useProgram(previousProgram)
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
}
