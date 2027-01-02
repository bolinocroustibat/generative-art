import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of boxes: the same ten layers of shaded hexagons, each laid over the last at its
// own angle. Each layer swings slowly about the center of the canvas, a layer against the next, so
// the grids slide over each other. The hue shift the still applies to the whole canvas after each
// layer is applied per layer instead: each layer keeps the sum of the shifts drawn after it.
// At time 0 it is the still's picture; it loops.

type Rgb = [number, number, number]
type Vertex = [number, number, Rgb, number]

const LAYERS = 10

const VERTEX = `#version 300 es
in vec2 aPos;
in vec4 aColor;
in float aLayer;
uniform vec2 uSize;
uniform float uAngle[${LAYERS}];
uniform float uHue[${LAYERS}];
out vec4 vColor;
out float vHue;
void main() {
	int layer = int(aLayer + 0.5);
	float a = uAngle[layer];
	float c = cos(a);
	float s = sin(a);
	vec2 center = uSize * 0.5;
	vec2 d = aPos - center;
	vec2 p = center + vec2(c * d.x - s * d.y, s * d.x + c * d.y);
	gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
	vColor = aColor;
	vHue = uHue[layer];
}`

// The still's hue filter, applied to each fragment before it blends
const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;
in float vHue;
out vec4 outColor;
vec3 rgb2hsv(vec3 c) {
	vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
	vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
	vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
	float d = q.x - min(q.w, q.y);
	float e = 1.0e-10;
	return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}
vec3 hsv2rgb(vec3 c) {
	vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
	vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
	return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}
void main() {
	vec3 hsv = rgb2hsv(vColor.rgb);
	hsv.x += vHue;
	vec3 rgb = hsv2rgb(hsv);
	outColor = vec4(rgb * vColor.a, vColor.a);
}`

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let canvas: HTMLCanvasElement | null = null
	let gl: WebGL2RenderingContext | null = null
	let program: WebGLProgram | null = null
	let vao: WebGLVertexArrayObject | null = null
	let positionBuffer: WebGLBuffer | null = null
	let colorBuffer: WebGLBuffer | null = null
	let vertexCount = 0
	let hues: number[] = []
	let swings: { amp: number; offset: number }[] = []

	// Vertices of the current image, in canvas pixels, before the layers turn
	let positions: number[] = []
	let vertexColors: number[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const getColor = (value: number): Rgb => {
		const n = colors.length
		const v = value % n
		const c1 = colors[p.floor(v % n)]
		const c2 = colors[p.floor((v + 1) % n)]
		const m = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * m,
			c1[1] + (c2[1] - c1[1]) * m,
			c1[2] + (c2[2] - c1[2]) * m,
		]
	}

	const rampColor = (x: number, y: number, det: number): Rgb => {
		const xx = p.noise(x * det + 2.4, y * det + 3.1)
		const yy = p.noise(x * det + 20.4, y * det + 323.1)
		return getColor(
			p.lerp(xx, yy, p.noise(x * det + 21, y * det + 45.3)) * colors.length * 2,
		)
	}

	// The still's random calls, in the same order, stored as triangles in canvas pixels
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		positions = []
		vertexColors = []
		hues = []

		const black: Rgb = [0, 0, 0]
		// The grid is 1.4 times a 960 x 960 canvas, so it covers the diagonal
		const size = (p.dist(0, 0, p.width, p.height) * 1.4) / p.sqrt(2)
		const unit = size / (960 * 1.4)

		for (let c = 0; c < LAYERS; c++) {
			const rotation = p.random(p.TWO_PI)
			const cos = Math.cos(rotation)
			const sin = Math.sin(rotation)
			// Rotation about the canvas center, then the grid centered on it
			const place = (x: number, y: number): [number, number] => {
				const gx = x - size * 0.5
				const gy = y - size * 0.5
				return [
					p.width / 2 + cos * gx - sin * gy,
					p.height / 2 + sin * gx + cos * gy,
				]
			}
			const vertex = ([x, y, col, alpha]: Vertex): void => {
				const [px, py] = place(x, y)
				positions.push(px, py, c)
				vertexColors.push(
					Math.round(col[0]),
					Math.round(col[1]),
					Math.round(col[2]),
					alpha,
				)
			}
			// Convex polygon as a triangle fan
			const fan = (vertices: Vertex[]): void => {
				for (let i = 1; i < vertices.length - 1; i++) {
					vertex(vertices[0])
					vertex(vertices[i])
					vertex(vertices[i + 1])
				}
			}

			const cc = p.floor(p.random(5, p.random(30, 60)))
			const ss = size / cc

			// The still's fill(), hidden by the per-vertex colors
			p.random(colors.length)
			const amp = p.random(0.8)
			const det = p.random(0.008) / unit
			const sss = ss * amp * 0.5
			for (let j = 0; j < cc; j++) {
				for (let i = 0; i < cc; i++) {
					const xx = i * ss
					const yy = j * ss
					const hex: [number, number][] = [
						[xx - sss, yy],
						[xx - sss, yy + sss],
						[xx, yy + sss],
						[xx + sss, yy],
						[xx + sss, yy - sss],
						[xx, yy - sss],
					]
					fan(hex.map(([x, y]): Vertex => [x, y, rampColor(x, y, det), 255]))
					fan([
						[xx, yy, black, 80],
						[xx - sss, yy, black, 80],
						[xx, yy - sss, black, 40],
						[xx + sss, yy - sss, black, 40],
					])
					fan([
						[xx, yy, black, 80],
						[xx, yy + sss, black, 80],
						[xx + sss, yy, black, 200],
						[xx + sss, yy - sss, black, 200],
					])
				}
			}
			hues.push(p.random(0.2))
		}

		// A layer gets every hue shift applied from its own on
		for (let c = LAYERS - 2; c >= 0; c--) hues[c] += hues[c + 1]

		// Motion only, after all of the still's random calls
		swings = []
		for (let c = 0; c < LAYERS; c++) {
			const dir = c % 2 === 0 ? 1 : -1
			swings.push({
				amp: dir * p.random(0.03, 0.07),
				offset: p.random(p.TWO_PI),
			})
		}
		upload()
	}

	const setupGl = (): WebGL2RenderingContext | null => {
		if (gl) return gl
		canvas = document.createElement("canvas")
		canvas.width = p.width
		canvas.height = p.height
		gl = canvas.getContext("webgl2", {
			antialias: true,
			premultipliedAlpha: true,
		})
		if (!gl) return null
		program = linkProgram(gl, VERTEX, FRAGMENT)
		positionBuffer = gl.createBuffer()
		colorBuffer = gl.createBuffer()
		vao = gl.createVertexArray()
		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
		const pos = gl.getAttribLocation(program, "aPos")
		gl.enableVertexAttribArray(pos)
		gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 12, 0)
		const layer = gl.getAttribLocation(program, "aLayer")
		gl.enableVertexAttribArray(layer)
		gl.vertexAttribPointer(layer, 1, gl.FLOAT, false, 12, 8)
		gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
		const color = gl.getAttribLocation(program, "aColor")
		gl.enableVertexAttribArray(color)
		gl.vertexAttribPointer(color, 4, gl.UNSIGNED_BYTE, true, 0, 0)
		gl.bindVertexArray(null)
		return gl
	}

	const upload = (): void => {
		const context = setupGl()
		if (!context) return
		context.bindBuffer(context.ARRAY_BUFFER, positionBuffer)
		context.bufferData(
			context.ARRAY_BUFFER,
			new Float32Array(positions),
			context.STATIC_DRAW,
		)
		context.bindBuffer(context.ARRAY_BUFFER, colorBuffer)
		context.bufferData(
			context.ARRAY_BUFFER,
			new Uint8Array(vertexColors),
			context.STATIC_DRAW,
		)
		vertexCount = positions.length / 3
		positions = []
		vertexColors = []
	}

	p.draw = (): void => {
		if (!gl || !canvas || !program) return
		const phase = loopPhase(p)
		const angles = swings.map(
			({ amp, offset }) => amp * (Math.sin(phase + offset) - Math.sin(offset)),
		)
		gl.viewport(0, 0, canvas.width, canvas.height)
		// The default background, seen through the gaps of the first layer
		gl.clearColor(0.8, 0.8, 0.8, 1)
		gl.clear(gl.COLOR_BUFFER_BIT)
		gl.disable(gl.DEPTH_TEST)
		gl.enable(gl.BLEND)
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
		gl.useProgram(program)
		gl.uniform2f(gl.getUniformLocation(program, "uSize"), p.width, p.height)
		gl.uniform1fv(gl.getUniformLocation(program, "uAngle"), angles)
		gl.uniform1fv(gl.getUniformLocation(program, "uHue"), hues)
		gl.bindVertexArray(vao)
		gl.drawArrays(gl.TRIANGLES, 0, vertexCount)
		gl.bindVertexArray(null)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(canvas, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "boxes/boxes_motion",
	})
}

new p5(sketch)
