import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	buildOrderco,
	ORDERCO_SPACE,
	ORDERCO_WARP_GLSL,
	type OrdercoOptions,
	ordercoWarpOffsets,
} from "../../helpers/orderco.ts"

// Moving version of orderco03: the same scattered checkerboard quads. The three simplex fields
// that bend them (angle, amplitude, displacement) slide slowly around small circles, so the
// quads drift, turn and stretch. At time 0 it is the still's picture; it loops.
// The cells are stored once in WebGL2 buffers; the warp runs in the vertex shader each frame,
// on an offscreen canvas copied to the sketch canvas.

const OPTIONS: OrdercoOptions = {
	algorithmName: "orderco03_motion",
	cellScale: 0.8,
	powerRange: 1.2,
	colorChance: 0.5,
}

const vertexSource = `#version 300 es
precision highp float;
precision highp int;
in vec2 position;
in vec4 color;
uniform vec2 resolution;
uniform float unit;
out vec4 vColor;
${ORDERCO_WARP_GLSL}
void main() {
	// 960 space, zoomed 1.4 times about a point 20% in, scaled to the canvas, +Y down
	vec2 screen = unit * (ordercoWarpPoint(position) * 1.4 - ${(ORDERCO_SPACE * 0.2).toFixed(1)});
	vec2 clip = screen / resolution * 2.0 - 1.0;
	gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
	vColor = color;
}`

const fragmentSource = `#version 300 es
precision mediump float;
in vec4 vColor;
out vec4 fragColor;
void main() {
	fragColor = vColor;
}`

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let glCanvas: HTMLCanvasElement
	let gl: WebGL2RenderingContext
	let program: WebGLProgram
	let vao: WebGLVertexArrayObject
	let positionBuffer: WebGLBuffer
	let colorBuffer: WebGLBuffer
	let indexBuffer: WebGLBuffer
	let indexCount = 0
	let background: [number, number, number] = [0, 0, 0]
	let warpDes: [number, number, number] = [0, 0, 0]
	let warpDet: [number, number, number] = [0, 0, 0]

	const created = <T>(value: T | null): T => {
		if (!value) throw new Error("WebGL object creation failed")
		return value
	}

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		glCanvas = document.createElement("canvas")
		glCanvas.width = p.width
		glCanvas.height = p.height
		gl = created(glCanvas.getContext("webgl2", { antialias: true }))
		program = linkProgram(gl, vertexSource, fragmentSource)
		vao = created(gl.createVertexArray())
		positionBuffer = created(gl.createBuffer())
		colorBuffer = created(gl.createBuffer())
		indexBuffer = created(gl.createBuffer())
		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
		const position = gl.getAttribLocation(program, "position")
		gl.enableVertexAttribArray(position)
		gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
		gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
		const color = gl.getAttribLocation(program, "color")
		gl.enableVertexAttribArray(color)
		gl.vertexAttribPointer(color, 4, gl.UNSIGNED_BYTE, true, 0, 0)
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
		gl.bindVertexArray(null)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const layout = buildOrderco(p, colors, OPTIONS)
		const bg = layout.background
		background = [p.red(bg) / 255, p.green(bg) / 255, p.blue(bg) / 255]
		const { warp, quads } = layout
		warpDes = [warp.desAng, warp.desAmp, warp.desDes]
		warpDet = [warp.detAng, warp.detAmp, warp.detDes]

		// Corners in drawing order p4, p1, p2, p3; the last one at alpha 120
		const positions = new Float32Array(quads.length * 8)
		const rgba = new Uint8Array(quads.length * 16)
		const indices = new Uint32Array(quads.length * 6)
		quads.forEach((q, n) => {
			positions.set([q.x1, q.y2, q.x1, q.y1, q.x2, q.y1, q.x2, q.y2], n * 8)
			const r = p.red(q.color)
			const g = p.green(q.color)
			const b = p.blue(q.color)
			rgba.set([r, g, b, 255, r, g, b, 255, r, g, b, 255, r, g, b, 120], n * 16)
			const v = n * 4
			indices.set([v, v + 1, v + 2, v, v + 2, v + 3], n * 6)
		})
		gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
		gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW)
		gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
		gl.bufferData(gl.ARRAY_BUFFER, rgba, gl.STATIC_DRAW)
		gl.bindVertexArray(vao)
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
		gl.bindVertexArray(null)
		indexCount = indices.length
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		gl.viewport(0, 0, glCanvas.width, glCanvas.height)
		gl.disable(gl.DEPTH_TEST)
		gl.enable(gl.BLEND)
		gl.blendFuncSeparate(
			gl.SRC_ALPHA,
			gl.ONE_MINUS_SRC_ALPHA,
			gl.ONE,
			gl.ONE_MINUS_SRC_ALPHA,
		)
		gl.clearColor(background[0], background[1], background[2], 1)
		gl.clear(gl.COLOR_BUFFER_BIT)
		gl.useProgram(program)
		const uniform = (name: string): WebGLUniformLocation | null =>
			gl.getUniformLocation(program, name)
		gl.uniform2f(uniform("resolution"), p.width, p.height)
		gl.uniform1f(uniform("unit"), Math.max(p.width, p.height) / ORDERCO_SPACE)
		gl.uniform3fv(uniform("uWarpDes"), warpDes)
		gl.uniform3fv(uniform("uWarpDet"), warpDet)
		gl.uniform2fv(uniform("uWarpOffsets"), ordercoWarpOffsets(phase))
		gl.bindVertexArray(vao)
		gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0)
		gl.bindVertexArray(null)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.drawImage(glCanvas, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: OPTIONS.algorithmName,
	})
}

new p5(sketch)
