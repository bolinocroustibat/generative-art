import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	multiplyMat4,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	noiseTable,
	P5_NOISE_GLSL,
	uploadNoiseTable,
} from "../../helpers/p5NoiseShader.ts"

// Radius of the circle the height noise travels in one loop, in noise cells
const DRIFT = 0.6
// Floats per tile: centre (2), half extents (2), height scale (1), noise point (2), colour (3)
const STRIDE = 10

type RGB = [number, number, number]

const VERTEX_SHADER = `#version 300 es
precision highp float;
precision highp int;
in vec2 aCorner;
in vec2 iCenter;
in vec2 iHalf;
in float iHeight;
in vec2 iNoise;
in vec3 iColor;
uniform mat4 uMatrix;
uniform vec2 uAlong;
out vec3 vColor;
${P5_NOISE_GLSL}
void main() {
	float n = p5Noise(vec3(iNoise.x + uAlong.x, iNoise.y, uAlong.y), 4, 0.5);
	float z = iHeight * pow(n, 1.4);
	gl_Position = uMatrix * vec4(iCenter + aCorner * iHalf, z, 1.0);
	vColor = iColor;
}
`

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 outColor;
void main() {
	outColor = vec4(vColor, 1.0);
}
`

// Moving version of ttttt: the same tilted city of tiles, each tile rising and falling with the
// noise that sets its height. The noise is sampled along a circle that starts at the still's
// sample, so a wave of heights rolls across the city; at time 0 it is the still's picture, and it
// loops seamlessly. The tiles are built once and their heights move on the GPU.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: RGB[] = []
	let matrix: number[] = []
	let tiles = 0
	let program: WebGLProgram | null = null
	let vao: WebGLVertexArrayObject | null = null
	let instanceBuffer: WebGLBuffer | null = null
	let table: WebGLTexture | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		palette = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	// Palette lerp without p5.Color objects: hundreds of thousands of tiles
	const getColor = (v: number): RGB => {
		const value = Math.abs(v) % palette.length
		const c1 = palette[Math.floor(value) % palette.length]
		const c2 = palette[Math.floor(value + 1) % palette.length]
		const t = value % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	// Perspective as in p5 (+Y down), the camera at eyeZ looking at the origin, then
	// translate(0, 0, tz), rotateX(ax), rotateZ(az); column-major
	const viewMatrix = (unit: number, ax: number, az: number): number[] => {
		const eyeZ = p.height / 2 / Math.tan(Math.PI / 6)
		const near = eyeZ / 10
		const far = eyeZ * 10
		const f = 1 / Math.tan(Math.PI / 6)
		const nf = 1 / (near - far)
		const projection = [
			f / (p.width / p.height),
			0,
			0,
			0,
			0,
			-f,
			0,
			0,
			0,
			0,
			(far + near) * nf,
			-1,
			0,
			0,
			2 * far * near * nf,
			0,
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
			-200 * unit - eyeZ,
			1,
		]
		const cx = Math.cos(ax)
		const sx = Math.sin(ax)
		const rotateX = [1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1]
		const cz = Math.cos(az)
		const sz = Math.sin(az)
		const rotateZ = [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
		return multiplyMat4(
			projection,
			multiplyMat4(translate, multiplyMat4(rotateX, rotateZ)),
		)
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a 960 x 960 space scaled to the canvas
		const unit = p.min(p.width, p.height) / 960

		const ax = p.PI * p.random(0.0, 0.3)
		const az = p.PI * p.random(0.2, 0.4)
		matrix = viewMatrix(unit, ax, az)
		// Ambient 128 plus a directional 128 along -z; every tile faces +z
		const shade = 0.5 + 0.5 * p.cos(ax)

		// The list of rects, kept in insertion order. Removed slots stay in place and a
		// Fenwick tree over live slots finds the n-th rect of the list.
		const sub = p.floor(p.random(4, 800000))
		const capacity = 1 + 4 * sub
		const rx = new Float64Array(capacity)
		const ry = new Float64Array(capacity)
		const rw = new Float64Array(capacity)
		const rh = new Float64Array(capacity)
		const tree = new Int32Array(capacity + 1)
		let top = 1
		while (top * 2 <= capacity) top *= 2
		let slots = 0
		let count = 0

		const addTree = (slot: number, delta: number): void => {
			for (let i = slot + 1; i <= capacity; i += i & -i) tree[i] += delta
		}
		// Slot of the rect at list index k (0-based)
		const nth = (k: number): number => {
			let pos = 0
			let rest = k + 1
			for (let step = top; step > 0; step >>= 1) {
				const next = pos + step
				if (next <= capacity && tree[next] < rest) {
					pos = next
					rest -= tree[next]
				}
			}
			return pos
		}
		const add = (x: number, y: number, w: number, h: number): void => {
			rx[slots] = x
			ry[slots] = y
			rw[slots] = w
			rh[slots] = h
			addTree(slots, 1)
			slots++
			count++
		}

		add(0, 0, p.width * 3, p.height * 3)

		const minSide = 4 * unit
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(count * p.random(0.6, 1)))
			const slot = nth(ind)
			const x = rx[slot]
			const y = ry[slot]
			const w = rw[slot]
			const h = rh[slot]
			if (w < minSide || h < minSide) continue
			const w1 = w * p.random(0.4, 0.6)
			const w2 = w - w1
			const h1 = h * p.random(0.4, 0.6)
			const h2 = h - h1
			add(x - w * 0.5 + w1 * 0.5, y - h * 0.5 + h1 * 0.5, w1, h1)
			add(x + w * 0.5 - w2 * 0.5, y - h * 0.5 + h1 * 0.5, w2, h1)
			add(x + w * 0.5 - w2 * 0.5, y + h * 0.5 - h2 * 0.5, w2, h2)
			add(x - w * 0.5 + w1 * 0.5, y + h * 0.5 - h2 * 0.5, w1, h2)
			addTree(slot, -1)
			rx[slot] = Number.NaN
			count--
		}

		const det = p.random(0.01)
		const des = p.random(1000)
		const gap = 2 * unit
		const data = new Float32Array(count * STRIDE)
		let k = 0
		for (let i = 0; i < slots; i++) {
			const x = rx[i]
			if (Number.isNaN(x)) continue
			const y = ry[i]
			const w = rw[i]
			const h = rh[i]
			const base = getColor(p.random(colors.length))
			// Mixed toward black, then shaded
			const dark = (1 - p.random(1)) * shade
			data[k] = x
			data[k + 1] = y
			data[k + 2] = (w - gap) * 0.5
			data[k + 3] = (h - gap) * 0.5
			// The tile sits at half its height: min(w, h) * noise^1.4 * 10 / 2
			data[k + 4] = Math.min(w, h) * 5
			data[k + 5] = des + (x / unit) * det
			data[k + 6] = des + (y / unit) * det
			data[k + 7] = (base[0] * dark) / 255
			data[k + 8] = (base[1] * dark) / 255
			data[k + 9] = (base[2] * dark) / 255
			k += STRIDE
		}
		tiles = count
		upload(data)
	}

	const upload = (data: Float32Array): void => {
		const gl = p.drawingContext as WebGL2RenderingContext
		if (!program) program = linkProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER)
		table = uploadNoiseTable(gl, noiseTable(seed), table)

		if (!vao) {
			vao = gl.createVertexArray()
			gl.bindVertexArray(vao)
			const corners = gl.createBuffer()
			gl.bindBuffer(gl.ARRAY_BUFFER, corners)
			// The still's two triangles: (x0 y0, x1 y0, x1 y1) and (x0 y0, x1 y1, x0 y1)
			gl.bufferData(
				gl.ARRAY_BUFFER,
				new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]),
				gl.STATIC_DRAW,
			)
			const corner = gl.getAttribLocation(program, "aCorner")
			gl.enableVertexAttribArray(corner)
			gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)

			instanceBuffer = gl.createBuffer()
			gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer)
			const attributes: [string, number, number][] = [
				["iCenter", 2, 0],
				["iHalf", 2, 2],
				["iHeight", 1, 4],
				["iNoise", 2, 5],
				["iColor", 3, 7],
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
					STRIDE * 4,
					offset * 4,
				)
				gl.vertexAttribDivisor(location, 1)
			}
			gl.bindVertexArray(null)
		}
		gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer)
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
		gl.bindBuffer(gl.ARRAY_BUFFER, null)
	}

	p.draw = (): void => {
		if (!program || !vao) return
		const gl = p.drawingContext as WebGL2RenderingContext
		const loop = loopPhase(p)
		const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM)

		gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
		gl.clearColor(0, 0, 0, 1)
		gl.clearDepth(1)
		gl.depthMask(true)
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
		gl.enable(gl.DEPTH_TEST)
		gl.depthFunc(gl.LEQUAL)
		gl.disable(gl.CULL_FACE)
		gl.disable(gl.BLEND)

		gl.useProgram(program)
		gl.uniformMatrix4fv(
			gl.getUniformLocation(program, "uMatrix"),
			false,
			new Float32Array(matrix),
		)
		// Along the circle: zero at time 0
		gl.uniform2f(
			gl.getUniformLocation(program, "uAlong"),
			Math.sin(loop) * DRIFT,
			(Math.cos(loop) - 1) * DRIFT,
		)
		gl.activeTexture(gl.TEXTURE0)
		gl.bindTexture(gl.TEXTURE_2D, table)
		gl.uniform1i(gl.getUniformLocation(program, "uNoiseTable"), 0)

		gl.bindVertexArray(vao)
		gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, tiles)
		gl.bindVertexArray(null)
		gl.bindTexture(gl.TEXTURE_2D, null)
		gl.useProgram(previousProgram)
		gl.enable(gl.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "ttttt/ttttt_motion",
	})
}

new p5(sketch)
