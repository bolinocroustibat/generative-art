import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Each vertex is stored before the fan's spread: x, the row's y at the canvas's center line, and
// the side (0 left, 1 right). The vertex shader spreads it: at the outer edge y is multiplied by
// that side's amplitude, at the center line by 1, linearly in between, as in the still.
const VERTEX_SOURCE = `#version 300 es
in vec3 aPosition;
in vec4 aColor;
uniform float uHalf;
uniform vec2 uAmp;
uniform float uAngle;
uniform vec2 uScale;
out vec4 vColor;
void main() {
	float s = 1.0 - abs(aPosition.x) / uHalf;
	float amp = aPosition.z < 0.5 ? uAmp.x : uAmp.y;
	vec2 q = vec2(aPosition.x, aPosition.y * (amp + (1.0 - amp) * s));
	float c = cos(uAngle);
	float n = sin(uAngle);
	vec2 r = vec2(q.x * c - q.y * n, q.x * n + q.y * c);
	gl_Position = vec4(r.x * uScale.x, -r.y * uScale.y, 0.0, 1.0);
	vColor = aColor;
}`

const FRAGMENT_SOURCE = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
	outColor = vColor;
}`

// Bytes per vertex: x, y, side as floats, then r, g, b, a as bytes
const STRIDE = 16

type Fan = {
	angle: number
	amp1: number
	amp2: number
	half: number
	indexCount: number
}

// Moving version of gricula: the same rows of quads, whose two fans open wider and close again,
// each at its own pace, while the whole picture sways a little around the center. At time 0 it is
// the still's picture; it loops seamlessly. The quads (up to about 160k) sit in one WebGL buffer
// built once; only the spread and the angle change per frame.
const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let gl: WebGL2RenderingContext
	let program: WebGLProgram
	let vao: WebGLVertexArrayObject
	let vertexBuffer: WebGLBuffer
	let indexBuffer: WebGLBuffer
	let fan: Fan | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		setupGl()
		seed = p.floor(p.random(999999))
		build()
	}

	const setupGl = (): void => {
		gl = p.drawingContext as WebGL2RenderingContext
		program = linkProgram(gl, VERTEX_SOURCE, FRAGMENT_SOURCE)
		const newVao = gl.createVertexArray()
		const newVertices = gl.createBuffer()
		const newIndices = gl.createBuffer()
		if (!newVao || !newVertices || !newIndices) {
			throw new Error("WebGL setup failed")
		}
		vao = newVao
		vertexBuffer = newVertices
		indexBuffer = newIndices
		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
		const position = gl.getAttribLocation(program, "aPosition")
		const color = gl.getAttribLocation(program, "aColor")
		gl.enableVertexAttribArray(position)
		gl.vertexAttribPointer(position, 3, gl.FLOAT, false, STRIDE, 0)
		gl.enableVertexAttribArray(color)
		gl.vertexAttribPointer(color, 4, gl.UNSIGNED_BYTE, true, STRIDE, 12)
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
		gl.bindVertexArray(null)
		gl.bindBuffer(gl.ARRAY_BUFFER, null)
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const angle = p.random(p.TWO_PI)

		const diag = p.dist(0, 0, p.width, p.height)
		const half = diag * 0.5
		const c1 = p.floor(p.random(40, p.random(40, 800)))
		const amp1 = p.random(1, p.random(1, p.random(1, 90)))
		const amp2 = p.random(1, p.random(1, p.random(1, 90)))
		const sh = diag / c1

		type Quad = [number, number, number, number, number, Rgb]
		const quads: Quad[] = []
		for (let i = 0; i < c1; i++) {
			const yy1 = sh * i - half
			const yy2 = sh * (i + 1) - half

			const c2 = p.floor(p.random(8, p.random(8, 100)))
			const sw = half / c2
			const ic = p.random(1, p.random(100))
			const dc = p.random(rgbColors.length) * p.random(1) * p.random(1)

			for (let j = 0; j < c2; j++) {
				quads.push([
					sw * j - half,
					sw * (j + 1) - half,
					yy1,
					yy2,
					0,
					getColor(ic + dc * j),
				])
			}
			for (let j = 0; j < c2; j++) {
				quads.push([
					half - sw * j,
					half - sw * (j + 1),
					yy1,
					yy2,
					1,
					getColor(ic + dc * j + c2),
				])
			}
		}

		// Four corners per quad, in the still's order: (x1, yy1), (x2, yy1), (x2, yy2), (x1, yy2)
		const data = new ArrayBuffer(quads.length * 4 * STRIDE)
		const floats = new Float32Array(data)
		const bytes = new Uint8Array(data)
		const indices = new Uint32Array(quads.length * 6)
		quads.forEach(([x1, x2, yy1, yy2, side, color], q) => {
			const corners: [number, number][] = [
				[x1, yy1],
				[x2, yy1],
				[x2, yy2],
				[x1, yy2],
			]
			corners.forEach(([x, y], k) => {
				const v = q * 4 + k
				floats[v * 4] = x
				floats[v * 4 + 1] = y
				floats[v * 4 + 2] = side
				const b = v * STRIDE + 12
				bytes[b] = Math.round(color[0])
				bytes[b + 1] = Math.round(color[1])
				bytes[b + 2] = Math.round(color[2])
				bytes[b + 3] = 255
			})
			const o = q * 6
			const v = q * 4
			indices.set([v, v + 1, v + 2, v, v + 2, v + 3], o)
		})

		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
		gl.bindVertexArray(null)
		gl.bindBuffer(gl.ARRAY_BUFFER, null)

		fan = { angle, amp1, amp2, half, indexCount: indices.length }
	}

	// Palette color at a fractional position, blending neighbors
	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.draw = (): void => {
		if (!fan) return
		const loop = loopPhase(p)
		// Spreads only grow from the still's (an amplitude under 1 would uncover the corners): the
		// left fan opens up to 2.5 times once per loop, the right one up to twice, twice per loop
		const amp1 = fan.amp1 * (1 + 0.75 * (1 - Math.cos(loop)))
		const amp2 = fan.amp2 * (1 + 0.5 * (1 - Math.cos(loop * 2)))
		const angle = fan.angle + Math.sin(loop) * 0.2

		// p5 caches its GL state, so leave what this changes as it was
		const savedProgram = gl.getParameter(gl.CURRENT_PROGRAM)
		const depthTest = gl.isEnabled(gl.DEPTH_TEST)
		const blend = gl.isEnabled(gl.BLEND)
		const cullFace = gl.isEnabled(gl.CULL_FACE)

		gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
		gl.clearColor(0, 0, 0, 1)
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
		gl.disable(gl.DEPTH_TEST)
		gl.disable(gl.BLEND)
		gl.disable(gl.CULL_FACE)
		gl.useProgram(program)
		gl.uniform1f(gl.getUniformLocation(program, "uHalf"), fan.half)
		gl.uniform2f(gl.getUniformLocation(program, "uAmp"), amp1, amp2)
		gl.uniform1f(gl.getUniformLocation(program, "uAngle"), angle)
		gl.uniform2f(
			gl.getUniformLocation(program, "uScale"),
			2 / p.width,
			2 / p.height,
		)
		gl.bindVertexArray(vao)
		gl.drawElements(gl.TRIANGLES, fan.indexCount, gl.UNSIGNED_INT, 0)
		gl.bindVertexArray(null)

		gl.useProgram(savedProgram)
		if (depthTest) gl.enable(gl.DEPTH_TEST)
		if (blend) gl.enable(gl.BLEND)
		if (cullFace) gl.enable(gl.CULL_FACE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "gricula/gricula_motion",
	})
}

new p5(sketch)
