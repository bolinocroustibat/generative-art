import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of rosas: the same grid of cells, each with its left and right colors. The four
// exponents that bend the columns and rows swing slowly, each on its own beat, so the grid
// stretches toward one corner and breathes back. At time 0 it is the still's picture; it loops.
//
// Each cell is a quad whose left edge has one color and whose right edge another. Both edges are
// vertical, so per-vertex color interpolation is exactly a horizontal linear gradient. The grid
// can hold hundreds of thousands of cells: they are drawn with WebGL, one instance per cell, with
// the corners computed in the vertex shader from the exponents.

// Swing of each exponent, as a factor in log space
const SWING = 0.25

const VERTEX_SOURCE = `#version 300 es
in vec3 aColor1;
in vec3 aColor2;
uniform int uCells;
// px1, px2, py1, py2
uniform vec4 uPow;
uniform vec2 uSize;
out vec3 vColor;

float bend(float v, float e) {
	return v <= 0.0 ? 0.0 : pow(v, e);
}

void main() {
	int i = gl_InstanceID % uCells;
	int j = gl_InstanceID / uCells;
	float cc = float(uCells);
	float vx1 = float(i) / cc;
	float vx2 = float(i + 1) / cc;
	float vy1 = float(j) / cc;
	float vy2 = float(j + 1) / cc;
	float ex1 = mix(uPow.x, uPow.y, float(j) / cc);
	float ex2 = mix(uPow.x, uPow.y, float(j + 1) / cc);
	float ey1 = mix(uPow.z, uPow.w, float(i) / cc);
	float ey2 = mix(uPow.z, uPow.w, float(i + 1) / cc);
	float x1 = bend(vx1, ex1) * uSize.x;
	float x2 = bend(vx2, ex2) * uSize.x;
	// Corners in order (x1, y1), (x1, y3), (x2, y2), (x2, y4), as two triangles
	int k = gl_VertexID;
	int corner = k < 3 ? k : (k == 3 ? 0 : k - 2);
	vec2 q;
	if (corner == 0) q = vec2(x1, bend(vy1, ey1) * uSize.y);
	else if (corner == 1) q = vec2(x1, bend(vy2, ey1) * uSize.y);
	else if (corner == 2) q = vec2(x2, bend(vy2, ey2) * uSize.y);
	else q = vec2(x2, bend(vy1, ey2) * uSize.y);
	vColor = corner < 2 ? aColor1 : aColor2;
	vec2 clip = q / uSize * 2.0 - 1.0;
	gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`

const FRAGMENT_SOURCE = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 outColor;
void main() {
	outColor = vec4(vColor, 1.0);
}`

type Cells = {
	gl: WebGL2RenderingContext
	program: WebGLProgram
	vao: WebGLVertexArrayObject
	buffer: WebGLBuffer
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let back: HTMLCanvasElement | null = null
	let glCanvas: HTMLCanvasElement | null = null
	let cells: Cells | null = null
	let count = 0
	// Exponents of the still, and the beat of each one's swing
	let pow = [1, 1, 1, 1]
	let offsets = [0, 0, 0, 0]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const setupCells = (): Cells | null => {
		glCanvas = document.createElement("canvas")
		const gl = glCanvas.getContext("webgl2", {
			antialias: true,
			premultipliedAlpha: true,
		})
		if (!gl) return null
		const program = linkProgram(gl, VERTEX_SOURCE, FRAGMENT_SOURCE)
		const vao = gl.createVertexArray()
		const buffer = gl.createBuffer()
		if (!vao || !buffer) return null
		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		const attributes: [string, number][] = [
			["aColor1", 0],
			["aColor2", 3],
		]
		for (const [name, offset] of attributes) {
			const location = gl.getAttribLocation(program, name)
			gl.enableVertexAttribArray(location)
			gl.vertexAttribPointer(location, 3, gl.UNSIGNED_BYTE, true, 6, offset)
			gl.vertexAttribDivisor(location, 1)
		}
		gl.bindVertexArray(null)
		return { gl, program, vao, buffer }
	}

	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		const w = p.width
		const h = p.height
		if (!cells) cells = setupCells()
		if (!cells || !glCanvas) return
		const d = p.pixelDensity()
		glCanvas.width = w * d
		glCanvas.height = h * d

		back = document.createElement("canvas")
		back.width = w
		back.height = h
		const ctx = back.getContext("2d")
		if (!ctx) return
		const gradient = ctx.createLinearGradient(0, 0, 0, h)
		gradient.addColorStop(0, rcol())
		gradient.addColorStop(1, rcol())
		ctx.fillStyle = gradient
		ctx.fillRect(0, 0, w, h)

		const cc = p.floor(p.random(4, p.random(560)))

		const maxPow = p.random(80)
		let px1 = p.random(1, maxPow)
		if (p.random(1) < 0.5) px1 = p.random(1 / maxPow, 1)
		let px2 = p.random(1, maxPow)
		if (p.random(1) < 0.5) px2 = p.random(1 / maxPow, 1)

		let py1 = p.random(1, maxPow)
		if (p.random(1) < 0.5) py1 = p.random(1 / maxPow, 1)
		let py2 = p.random(1, maxPow)
		if (p.random(1) < 0.5) py2 = p.random(1 / maxPow, 1)

		// Unused, kept so the random sequence matches
		p.random(0.01)
		p.random(1000)

		const rgb = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		count = cc * cc
		const data = new Uint8Array(count * 6)
		for (let n = 0; n < count; n++) {
			const c1 = rgb[p.floor(p.random(colors.length))]
			const c2 = rgb[p.floor(p.random(colors.length))]
			data.set(c1, n * 6)
			data.set(c2, n * 6 + 3)
		}
		const gl = cells.gl
		gl.bindBuffer(gl.ARRAY_BUFFER, cells.buffer)
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
		pow = [px1, px2, py1, py2]

		// Motion only, after all of the still's random calls
		offsets = pow.map(() => p.random(p.TWO_PI))
		gl.useProgram(cells.program)
		gl.uniform1i(gl.getUniformLocation(cells.program, "uCells"), cc)
		gl.uniform2f(gl.getUniformLocation(cells.program, "uSize"), w, h)
		ready = true
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.draw = (): void => {
		if (!ready || !cells || !glCanvas || !back) return
		const phase = loopPhase(p)
		const { gl, program, vao } = cells
		const bent = pow.map(
			(e, k) =>
				e *
				Math.exp(SWING * (Math.sin(phase + offsets[k]) - Math.sin(offsets[k]))),
		)
		gl.viewport(0, 0, glCanvas.width, glCanvas.height)
		gl.clearColor(0, 0, 0, 0)
		gl.clear(gl.COLOR_BUFFER_BIT)
		gl.useProgram(program)
		gl.uniform4f(
			gl.getUniformLocation(program, "uPow"),
			bent[0],
			bent[1],
			bent[2],
			bent[3],
		)
		gl.bindVertexArray(vao)
		gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count)
		gl.bindVertexArray(null)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.drawImage(back, 0, 0, p.width, p.height)
		ctx.drawImage(glCanvas, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "rosas_motion",
	})
}

new p5(sketch)
