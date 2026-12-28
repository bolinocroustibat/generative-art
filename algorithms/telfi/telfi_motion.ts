import p5 from "p5"
import {
	getCanvasDimensions,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	noiseTable,
	P5_NOISE_GLSL,
	uploadNoiseTable,
} from "../../helpers/p5NoiseShader.ts"

// Drawn in a 960 x 960 space, fitted to the canvas, seen through a 60 degree
// perspective from in front of its center
const SPACE = 960
const EYE = SPACE / 2 / Math.tan(Math.PI / 6)
// The surface sits this far in front of the picture plane
const LIFT = 200
const KKK = 0.001
// Radius of the circle the displacement noise travels in one loop, in noise cells
const DRIFT = 0.1
// Points along each stripe: from -580 to 580 in steps of 2
const ROW_START = -580
const ROW_STEP = 2
const ROWS = 581

const VERTEX_SHADER = `#version 300 es
precision highp float;
precision highp int;
// The bent point before the noise displacement, its perspective factor and its stripe
in vec2 aPoint;
in float aScale;
in float aStripe;
uniform float uDes;
uniform float uDet;
uniform float uDet2;
uniform vec2 uAlong;
uniform float uUnit;
uniform vec2 uOffset;
uniform vec2 uSize;
flat out float vStripe;
${P5_NOISE_GLSL}
float displace(float det, float amount, vec2 q, float w) {
	vec3 v = vec3(uDes + det * q.x + uAlong.x, uDes + det * q.y, w + uAlong.y);
	return (p5Noise(v, 4, 0.5) * 2.0 - 1.0) * amount;
}
void main() {
	vec2 q = aPoint;
	q.x += displace(uDet, 240.0, q, 777.0);
	q.y += displace(uDet, 240.0, q, 333.0);
	q.x += displace(uDet2, 60.0, q, 999.0);
	q.y += displace(uDet2, 60.0, q, 111.0);
	vec2 screen = (${SPACE / 2}.0 + q * aScale) * uUnit + uOffset;
	gl_Position = vec4(screen.x / uSize.x * 2.0 - 1.0, 1.0 - screen.y / uSize.y * 2.0, 0.0, 1.0);
	vStripe = aStripe;
}
`

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
flat in float vStripe;
out vec4 outColor;
void main() {
	float white = mod(vStripe + 200.0, 2.0);
	outColor = vec4(vec3(white), 1.0);
}
`

// Moving version of telfi: the same bent sheet of black and white stripes, vertical ones under
// horizontal ones that invert what they cross. The two noise fields that push the stripes around
// are sampled along a circle that starts at the still's sample, so the woven moiré slowly flows
// like cloth; at time 0 it is the still's picture, and it loops seamlessly. The bend and the
// perspective do not move: they are computed once, and the noise displacement runs on the GPU.
const sketch = (p: p5) => {
	let seed: number
	let detDes = 0
	let detDes2 = 0
	let desDes = 0
	let unit = 1
	let firstCount = 0
	let secondCount = 0
	let program: WebGLProgram | null = null
	let vao: WebGLVertexArrayObject | null = null
	let vertexBuffer: WebGLBuffer | null = null
	let indexBuffer: WebGLBuffer | null = null
	let table: WebGLTexture | null = null

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		// Edges smoothed like the still's canvas fills; the finest stripes would flicker otherwise
		p.setAttributes("antialias", true)
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		build()
	}

	// Bends the plane in depth with a noise rotation: the point and its perspective factor
	const bend = (x: number, y: number): [number, number, number] => {
		const c = 1 + (p.noise(KKK * x, KKK * y) * 2 - 1) * 0.8
		const s = (p.noise(0, KKK * x, KKK * y) * 2 - 1) * 0.2
		const qz = -s * x
		return [c * x, y, EYE / (EYE - (qz + LIFT))]
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4, 0.5)
		detDes = p.random(0.001)
		detDes2 = p.random(0.001)
		desDes = p.random(10000)
		const sub = p.floor(p.random(60, 140)) * 2
		const ss = (SPACE * 2) / sub
		unit = p.min(p.width, p.height) / SPACE

		// Stripe edges -20 to sub + 20: stripe i lies between edges i and i + 1. The first set
		// runs down the sheet (x fixed along an edge), the second across it.
		const columns = sub + 41
		const perSet = columns * ROWS
		const vertices = new Float32Array(perSet * 2 * 4)
		for (let set = 0; set < 2; set++) {
			for (let c = 0; c < columns; c++) {
				const i = c - 20
				const a = (i - sub * 0.5) * ss
				for (let r = 0; r < ROWS; r++) {
					const j = ROW_START + r * ROW_STEP
					const q = set === 0 ? bend(a, j) : bend(j, a)
					vertices.set([q[0], q[1], q[2], i], (set * perSet + c * ROWS + r) * 4)
				}
			}
		}

		// Stripes in drawing order, each a run of quads between consecutive points. The last
		// corner of each triangle is on the stripe's first edge, which gives the stripe its color.
		const perSetIndices = (columns - 1) * (ROWS - 1) * 6
		const indices = new Uint32Array(perSetIndices * 2)
		let n = 0
		for (let set = 0; set < 2; set++) {
			for (let c = 0; c < columns - 1; c++) {
				for (let r = 1; r < ROWS; r++) {
					const prevA = set * perSet + c * ROWS + r - 1
					const a = prevA + 1
					const prevB = prevA + ROWS
					const b = a + ROWS
					indices.set([prevB, b, prevA, b, a, prevA], n)
					n += 6
				}
			}
		}
		firstCount = perSetIndices
		secondCount = perSetIndices
		upload(vertices, indices)
	}

	const upload = (vertices: Float32Array, indices: Uint32Array): void => {
		const gl = p.drawingContext as WebGL2RenderingContext
		if (!program) program = linkProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER)
		table = uploadNoiseTable(gl, noiseTable(seed), table)

		if (!vao) {
			vao = gl.createVertexArray()
			gl.bindVertexArray(vao)
			vertexBuffer = gl.createBuffer()
			gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
			const attributes: [string, number, number][] = [
				["aPoint", 2, 0],
				["aScale", 1, 2],
				["aStripe", 1, 3],
			]
			for (const [name, size, offset] of attributes) {
				const location = gl.getAttribLocation(program, name)
				if (location < 0) continue
				gl.enableVertexAttribArray(location)
				gl.vertexAttribPointer(location, size, gl.FLOAT, false, 16, offset * 4)
			}
			indexBuffer = gl.createBuffer()
			gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
			gl.bindVertexArray(null)
		}
		gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
		gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
		gl.bindBuffer(gl.ARRAY_BUFFER, null)
		gl.bindVertexArray(vao)
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
		gl.bindVertexArray(null)
	}

	// p.noise repeats every 4096 along x and every 256 along y: the offset is brought down to
	// keep float precision on the GPU, never below the range where p.noise mirrors negative inputs
	const reducedDes = (): number => {
		if (desDes < 4096) return desDes
		const reduced = desDes % 4096
		return reduced < 64 ? reduced + 4096 : reduced
	}

	p.draw = (): void => {
		if (!program || !vao) return
		const gl = p.drawingContext as WebGL2RenderingContext
		const loop = loopPhase(p)
		const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM)

		gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
		gl.clearColor(1, 1, 1, 1)
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
		gl.disable(gl.DEPTH_TEST)
		gl.disable(gl.CULL_FACE)
		gl.disable(gl.BLEND)

		gl.useProgram(program)
		const uniform = (name: string): WebGLUniformLocation | null =>
			gl.getUniformLocation(program as WebGLProgram, name)
		gl.uniform1f(uniform("uDes"), reducedDes())
		gl.uniform1f(uniform("uDet"), detDes)
		gl.uniform1f(uniform("uDet2"), detDes2)
		// Along the circle: zero at time 0
		gl.uniform2f(
			uniform("uAlong"),
			Math.sin(loop) * DRIFT,
			(Math.cos(loop) - 1) * DRIFT,
		)
		gl.uniform1f(uniform("uUnit"), unit)
		gl.uniform2f(
			uniform("uOffset"),
			(p.width - SPACE * unit) / 2,
			(p.height - SPACE * unit) / 2,
		)
		gl.uniform2f(uniform("uSize"), p.width, p.height)
		gl.activeTexture(gl.TEXTURE0)
		gl.bindTexture(gl.TEXTURE_2D, table)
		gl.uniform1i(uniform("uNoiseTable"), 0)

		gl.bindVertexArray(vao)
		gl.drawElements(gl.TRIANGLES, firstCount, gl.UNSIGNED_INT, 0)
		// Difference: a white stripe inverts what lies under it, a black one leaves it
		gl.enable(gl.BLEND)
		gl.blendEquation(gl.FUNC_ADD)
		gl.blendFuncSeparate(
			gl.ONE_MINUS_DST_COLOR,
			gl.ONE_MINUS_SRC_COLOR,
			gl.ZERO,
			gl.ONE,
		)
		gl.drawElements(gl.TRIANGLES, secondCount, gl.UNSIGNED_INT, firstCount * 4)
		gl.bindVertexArray(null)
		gl.bindTexture(gl.TEXTURE_2D, null)
		gl.useProgram(previousProgram)
		gl.enable(gl.DEPTH_TEST)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "telfi/telfi_motion",
	})
}

new p5(sketch)
