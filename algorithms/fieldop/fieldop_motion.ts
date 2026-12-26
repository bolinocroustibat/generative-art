import p5 from "p5"
import {
	getCanvasDimensions,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	noiseTable,
	P5_NOISE_GLSL,
	uploadNoiseTable,
} from "../../helpers/p5NoiseShader.ts"

// Radius of the circle the displacement noise travels in one loop, in noise cells
const DRIFT = 0.25
// Rows of each stripe: j from -580 to 578 in steps of 2
const ROW_START = -580
const ROWS = 580

const VERTEX_SHADER = `#version 300 es
precision highp float;
precision highp int;
// The point before the noise displacement, its perspective factor and its column
in vec2 aPoint;
in float aScale;
in float aColumn;
uniform float uDes;
uniform float uDet;
uniform float uDet2;
uniform vec2 uAlong;
uniform float uUnit;
uniform vec2 uOffset;
uniform vec2 uSize;
flat out float vColumn;
${P5_NOISE_GLSL}
float displace(float det, float amount, vec2 q, float w) {
	vec3 v = vec3(uDes + det * q.x + uAlong.x, uDes + det * q.y, w + uAlong.y);
	return (p5Noise(v, 3, 0.5) * 2.0 - 1.0) * amount;
}
void main() {
	vec2 q = aPoint;
	q += vec2(displace(uDet, 120.0, q, 777.0), displace(uDet, 120.0, q, 333.0));
	q += vec2(displace(uDet2, 30.0, q, 999.0), displace(uDet2, 30.0, q, 111.0));
	vec2 screen = (480.0 + q * aScale) * uUnit + uOffset;
	gl_Position = vec4(screen.x / uSize.x * 2.0 - 1.0, 1.0 - screen.y / uSize.y * 2.0, 0.0, 1.0);
	vColumn = aColumn;
}
`

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
flat in float vColumn;
out vec4 outColor;
void main() {
	float white = mod(vColumn + 200.0, 2.0);
	outColor = vec4(vec3(white), 1.0);
}
`

// Moving version of fieldop: the same black and white stripes, twisted and seen in perspective.
// The noise that pushes the stripes around is sampled along a circle that starts at the still's
// sample, so the moiré ripples and flows; at time 0 it is the still's picture, and it loops
// seamlessly. The twist and the perspective do not move: they are computed once, and the noise
// displacement runs on the GPU.
const sketch = (p: p5) => {
	let seed: number
	let detDes = 0
	let detDes2 = 0
	let desDes = 0
	let kkk = 0.001
	let unit = 1
	let indexCount = 0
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

	// The twist of the field before the noise displacement
	const twist = (x: number, y: number, z: number): [number, number, number] => {
		const c = 1 + simplexNoise(kkk * x, kkk * y, kkk * z) * 12
		const s = simplexNoise(0, kkk * x, kkk * y) * 0.1
		return [c * x + s * z, y, -s * x + c * z]
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		detDes = p.random(0.001)
		detDes2 = p.random(0.001)
		desDes = p.random(10000)
		kkk = p.random(0.0004, 0.012) * 0.4
		const sub = p.floor(p.random(60, 140)) * 12
		const ss = (960 * 1.4) / sub

		// Default perspective: eye at 480 / tan(PI / 6), the field pushed 200 toward it
		const eyeZ = 480 / Math.tan(p.PI / 6)
		const shift = 200
		unit = p.max(p.width, p.height) / 960
		const z = p.random(-200, 200)

		// Columns -20 to sub + 20: stripe i lies between columns i and i + 1
		const columns = sub + 41
		const vertices = new Float32Array(columns * ROWS * 4)
		const valid = new Uint8Array(columns * ROWS)
		for (let c = 0; c < columns; c++) {
			const i = c - 20
			const x = (i - sub * 0.5) * ss
			for (let r = 0; r < ROWS; r++) {
				const q = twist(x, ROW_START + r * 2, z)
				const depth = eyeZ - shift - q[2]
				const v = c * ROWS + r
				valid[v] = depth >= eyeZ / 10 ? 1 : 0
				vertices.set([q[0], q[1], eyeZ / depth, i], v * 4)
			}
		}

		// Stripes in order, each a run of quads between consecutive rows where all four
		// corners are in front of the near plane. The last corner of each triangle is on the
		// stripe's left column, which gives the stripe its colour.
		const indices = new Uint32Array((columns - 1) * (ROWS - 1) * 6)
		let n = 0
		for (let c = 0; c < columns - 1; c++) {
			for (let r = 1; r < ROWS; r++) {
				const prevA = c * ROWS + r - 1
				const a = prevA + 1
				const prevB = prevA + ROWS
				const b = a + ROWS
				if (!(valid[prevA] && valid[a] && valid[prevB] && valid[b])) continue
				indices.set([prevB, b, prevA, b, a, prevA], n)
				n += 6
			}
		}
		indexCount = n
		upload(vertices, indices.subarray(0, n))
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
				["aColumn", 1, 3],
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
			(p.width - 960 * unit) / 2,
			(p.height - 960 * unit) / 2,
		)
		gl.uniform2f(uniform("uSize"), p.width, p.height)
		gl.activeTexture(gl.TEXTURE0)
		gl.bindTexture(gl.TEXTURE_2D, table)
		gl.uniform1i(uniform("uNoiseTable"), 0)

		gl.bindVertexArray(vao)
		gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0)
		gl.bindVertexArray(null)
		gl.bindTexture(gl.TEXTURE_2D, null)
		gl.useProgram(previousProgram)
		gl.enable(gl.DEPTH_TEST)
		gl.enable(gl.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "fieldop/fieldop_motion",
	})
}

new p5(sketch)
