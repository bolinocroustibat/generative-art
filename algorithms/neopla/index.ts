import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Rgba = [number, number, number, number]
type Vec3 = [number, number, number]
type Mat4 = number[]

const VERTEX_SOURCE = `
attribute vec3 position;
attribute vec4 color;
uniform mat4 mvp;
varying vec4 vColor;
void main() {
	gl_Position = mvp * vec4(position, 1.0);
	vColor = color;
}
`

const FRAGMENT_SOURCE = `
precision mediump float;
varying vec4 vColor;
void main() {
	gl_FragColor = vColor;
}
`

// Floats per vertex: x, y, z, r, g, b, a
const STRIDE = 7
// Vertices per draw call
const CHUNK = 300000
// Processing's default sphereDetail
const SPHERE_DETAIL = 30

// Column-major 4x4 matrices
const multiply = (a: Mat4, b: Mat4): Mat4 => {
	const out = new Array<number>(16).fill(0)
	for (let col = 0; col < 4; col++) {
		for (let row = 0; row < 4; row++) {
			let sum = 0
			for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[col * 4 + k]
			out[col * 4 + row] = sum
		}
	}
	return out
}

const translation = (x: number, y: number, z: number): Mat4 => [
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
	x,
	y,
	z,
	1,
]

const rotationX = (a: number): Mat4 => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]
}

const rotationY = (a: number): Mat4 => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]
}

const rotationZ = (a: number): Mat4 => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
}

const apply = (m: Mat4, [x, y, z]: Vec3): Vec3 => [
	m[0] * x + m[4] * y + m[8] * z + m[12],
	m[1] * x + m[5] * y + m[9] * z + m[13],
	m[2] * x + m[6] * y + m[10] * z + m[14],
]

// Hundreds of thousands of translucent 3D lines: drawn with raw WebGL on an
// offscreen canvas, then copied onto the p5 canvas.
const createRenderer = (width: number, height: number, density: number) => {
	const canvas = document.createElement("canvas")
	canvas.width = Math.round(width * density)
	canvas.height = Math.round(height * density)
	const gl = canvas.getContext("webgl", {
		alpha: false,
		antialias: true,
		depth: true,
		preserveDrawingBuffer: true,
	})
	if (!gl) throw new Error("WebGL is not available")

	const compile = (type: number, source: string): WebGLShader => {
		const shader = gl.createShader(type)
		if (!shader) throw new Error("Cannot create shader")
		gl.shaderSource(shader, source)
		gl.compileShader(shader)
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			throw new Error(gl.getShaderInfoLog(shader) ?? "Shader error")
		}
		return shader
	}
	const program = gl.createProgram()
	gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX_SOURCE))
	gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT_SOURCE))
	gl.linkProgram(program)
	gl.useProgram(program)

	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
	const position = gl.getAttribLocation(program, "position")
	const color = gl.getAttribLocation(program, "color")
	gl.enableVertexAttribArray(position)
	gl.enableVertexAttribArray(color)
	gl.vertexAttribPointer(position, 3, gl.FLOAT, false, STRIDE * 4, 0)
	gl.vertexAttribPointer(color, 4, gl.FLOAT, false, STRIDE * 4, 12)
	const mvpLocation = gl.getUniformLocation(program, "mvp")
	gl.viewport(0, 0, canvas.width, canvas.height)
	gl.enable(gl.BLEND)
	gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
	gl.enable(gl.DEPTH_TEST)
	gl.depthFunc(gl.LEQUAL)
	// Strokes sit slightly in front of the faces they outline, as in Processing
	gl.polygonOffset(1, 1)

	const fills = new Float32Array(CHUNK * STRIDE)
	const lines = new Float32Array(CHUNK * STRIDE)
	let fillCount = 0
	let lineCount = 0

	const flush = (): void => {
		if (fillCount > 0) {
			gl.enable(gl.POLYGON_OFFSET_FILL)
			gl.bufferData(
				gl.ARRAY_BUFFER,
				fills.subarray(0, fillCount * STRIDE),
				gl.STREAM_DRAW,
			)
			gl.drawArrays(gl.TRIANGLES, 0, fillCount)
			gl.disable(gl.POLYGON_OFFSET_FILL)
		}
		if (lineCount > 0) {
			gl.bufferData(
				gl.ARRAY_BUFFER,
				lines.subarray(0, lineCount * STRIDE),
				gl.STREAM_DRAW,
			)
			gl.drawArrays(gl.LINES, 0, lineCount)
		}
		fillCount = 0
		lineCount = 0
	}

	return {
		canvas,
		begin: (background: Rgb, mvp: Mat4): void => {
			gl.clearColor(background[0], background[1], background[2], 1)
			gl.clearDepth(1)
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
			gl.uniformMatrix4fv(mvpLocation, false, new Float32Array(mvp))
		},
		triangle: (a: Vec3, b: Vec3, c: Vec3, color: Rgba): void => {
			if (fillCount + 3 > CHUNK) flush()
			for (const v of [a, b, c]) {
				fills.set([...v, ...color], fillCount * STRIDE)
				fillCount++
			}
		},
		line: (a: Vec3, b: Vec3, color: Rgba): void => {
			if (lineCount + 2 > CHUNK) flush()
			lines.set([...a, ...color], lineCount * STRIDE)
			lines.set([...b, ...color], (lineCount + 1) * STRIDE)
			lineCount += 2
		},
		end: flush,
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let renderer: ReturnType<typeof createRenderer>

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		renderer = createRenderer(p.width, p.height, p.pixelDensity())
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcolIndex = (): number => p.floor(p.random(rgbColors.length))
	const rcol = (): Rgb => rgbColors[rcolIndex()]

	// Index of a color different from the given one, when the palette allows it
	const otherIndex = (index: number): number => {
		let other = rcolIndex()
		while (other === index && rgbColors.length > 1) other = rcolIndex()
		return other
	}

	const getColor = (v: number): Rgb => {
		const n = rgbColors.length
		const position = Math.abs(v) % n
		const c1 = rgbColors[Math.floor(position) % n]
		const c2 = rgbColors[Math.floor(position + 1) % n]
		const t = position % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	// Quad as two triangles, corners in world space
	const quad = (m: Mat4, corners: Vec3[], color: Rgba): void => {
		const [a, b, c, d] = corners.map((v) => apply(m, v))
		renderer.triangle(a, b, c, color)
		renderer.triangle(a, c, d, color)
	}

	const line = (m: Mat4, a: Vec3, b: Vec3, color: Rgba): void => {
		renderer.line(apply(m, a), apply(m, b), color)
	}

	const arcLine = (
		m: Mat4,
		r: number,
		start: number,
		stop: number,
		color: Rgba,
	): void => {
		const steps = Math.max(2, Math.ceil(((stop - start) / p.TAU) * 120))
		for (let i = 0; i < steps; i++) {
			const t1 = start + ((stop - start) * i) / steps
			const t2 = start + ((stop - start) * (i + 1)) / steps
			line(
				m,
				[Math.cos(t1) * r, Math.sin(t1) * r, 0],
				[Math.cos(t2) * r, Math.sin(t2) * r, 0],
				color,
			)
		}
	}

	const sphere = (m: Mat4, r: number, color: Rgba): void => {
		const point = (i: number, j: number): Vec3 => {
			const phi = (Math.PI * j) / SPHERE_DETAIL
			const theta = (p.TAU * i) / SPHERE_DETAIL
			return [
				r * Math.sin(phi) * Math.cos(theta),
				r * Math.cos(phi),
				r * Math.sin(phi) * Math.sin(theta),
			]
		}
		for (let j = 0; j < SPHERE_DETAIL; j++) {
			for (let i = 0; i < SPHERE_DETAIL; i++) {
				quad(
					m,
					[point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)],
					color,
				)
			}
		}
	}

	// Cube of side s with its 12 edges stroked
	const box = (m: Mat4, s: number, fill: Rgba, stroke: Rgba): void => {
		const h = s * 0.5
		const v: Vec3[] = [
			[-h, -h, -h],
			[h, -h, -h],
			[h, h, -h],
			[-h, h, -h],
			[-h, -h, h],
			[h, -h, h],
			[h, h, h],
			[-h, h, h],
		]
		const faces = [
			[0, 1, 2, 3],
			[4, 5, 6, 7],
			[0, 1, 5, 4],
			[3, 2, 6, 7],
			[0, 3, 7, 4],
			[1, 2, 6, 5],
		]
		for (const face of faces) {
			quad(
				m,
				face.map((k) => v[k]),
				fill,
			)
		}
		const edges = [
			[0, 1],
			[1, 2],
			[2, 3],
			[3, 0],
			[4, 5],
			[5, 6],
			[6, 7],
			[7, 4],
			[0, 4],
			[1, 5],
			[2, 6],
			[3, 7],
		]
		for (const [a, b] of edges) line(m, v[a], v[b], stroke)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const backIndex = rcolIndex()
		const grid = rgbColors[otherIndex(backIndex)]
		p.randomSeed(seed)

		// Processing's default perspective camera
		const eyeZ = p.height / 2 / Math.tan(Math.PI / 6)
		const near = eyeZ / 10
		const far = eyeZ * 10
		const f = 1 / Math.tan(Math.PI / 6)
		const aspect = p.width / p.height
		// Y points down like Processing
		const projection = [
			f / aspect,
			0,
			0,
			0,
			0,
			-f,
			0,
			0,
			0,
			0,
			(far + near) / (near - far),
			-1,
			0,
			0,
			(2 * far * near) / (near - far),
			0,
		]
		renderer.begin(
			rgbColors[backIndex],
			multiply(projection, translation(0, 0, -eyeZ)),
		)

		// The Processing sketch was 3250 x 3250
		const span = Math.min(p.width, p.height)
		const unit = span / 3250

		// Dot grid on the screen plane
		const gridColor: Rgba = [...grid, p.random(220, 256) / 255]
		const cc = p.floor(p.random(20, p.random(20, 100)))
		const step = span / cc
		const dot = span * 0.002 * 0.5
		const screen = translation(-p.width / 2, -p.height / 2, 0)
		for (let y = 0; y <= p.height; y += step) {
			for (let x = 0; x <= p.width; x += step) {
				quad(
					screen,
					[
						[x - dot, y - dot, 0],
						[x + dot, y - dot, 0],
						[x + dot, y + dot, 0],
						[x - dot, y + dot, 0],
					],
					gridColor,
				)
			}
		}

		// Unused fill pick, kept for the random sequence
		rcol()
		const world = multiply(
			rotationX(p.random(p.TAU)),
			multiply(rotationY(p.random(p.TAU)), rotationZ(p.random(p.TAU))),
		)

		const size = span * 0.83
		const c = p.floor(p.random(40) * p.random(1))
		for (let i = 0; i < c; i++) {
			const a1 = p.random(p.TAU)
			const a2 = p.random(p.TAU)
			const r = size * 0.5
			const x = Math.sin(a1) * Math.cos(a2) * r
			const y = Math.sin(a1) * Math.sin(a2) * r
			const z = Math.cos(a1) * r
			const s = size * p.random(0.4) * p.random(1)
			planet(multiply(world, translation(x, y, z)), s)
		}

		const strokeColor: Rgba = [...rcol(), 100 / 255]
		const des = p.random(10000)
		const det = (p.random(0.01) * p.random(1)) / unit
		const min = -p.random(p.random(1, 2))
		const max = p.random(0.6, 1)
		const sss = span * p.random(0.018, 0.031)
		const desc = p.random(10000)
		const detc = p.random(0.01) / unit
		for (let i = 0; i < 10000; i++) {
			const x = p.random(-size, size)
			const y = p.random(-size, size)
			const z = p.random(-size, size)
			const n = p.map(
				p.noise(des + x * det, des + y * det, des + z * det),
				0,
				1,
				min,
				max,
			)
			if (n < 0) continue
			const s = n * sss
			const m = multiply(world, translation(x, y, z))
			const fill = getColor(
				p.noise(desc + x * detc, desc + y * detc, desc + z * detc) *
					colors.length *
					2,
			)
			box(m, s, [...fill, 1], strokeColor)
			line(m, [-s, 0, 0], [s, 0, 0], strokeColor)
			line(m, [0, -s, 0], [0, s, 0], strokeColor)
			line(m, [0, 0, -s], [0, 0, s], strokeColor)
		}

		renderer.end()
		p.clear()
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.drawImage(renderer.canvas, 0, 0, p.width, p.height)
	}

	const planet = (m: Mat4, s: number): void => {
		const ps = p.random(0.4, 0.8)
		const c1Index = rcolIndex()
		otherIndex(c1Index)
		sphere(m, s * ps, [...rgbColors[c1Index], 1])

		const des = p.random(10000)
		const det = p.random(2, 10)
		const desc = p.random(10000)
		const detc = p.random(0.4, 4)
		const s1 = s * ps
		const s2 = s
		const min = p.random(0.2, 0.4)
		// Unused stroke pick, kept for the random sequence
		rcol()
		for (let j = 0; j < 100000; j++) {
			const theta = p.random(p.TAU)
			const phi = Math.acos(p.random(-1, 1))
			const x = Math.sin(phi) * Math.cos(theta)
			const y = Math.sin(phi) * Math.sin(theta)
			const z = Math.cos(phi)
			const n = p.noise(des + x * det, des + y * det, des + z * det)
			if (n < min) continue
			const nc =
				p.noise(desc + x * detc, desc + y * detc, desc + z * detc) *
				colors.length *
				2
			const ss = p.map(n, min, 1, s1, s2)
			line(
				m,
				[x * s1, y * s1, z * s1],
				[x * ss, y * ss, z * ss],
				[...getColor(nc), 220 / 255],
			)
		}

		// Orbits
		const cc = p.floor(p.random(2, p.random(4, 20)))
		for (let i = 0; i < cc; i++) {
			const color: Rgba = [...rcol(), 1]
			// Stroke weight of the original; WebGL lines are one pixel wide
			p.random(0.5, 2)
			const orbit = multiply(
				m,
				multiply(
					rotationX(p.random(p.TAU)),
					multiply(rotationY(p.random(p.TAU)), rotationZ(p.random(p.TAU))),
				),
			)
			const ss = s * p.random(ps, 1)
			const rnd = p.floor(p.random(3.5))
			if (rnd === 0) arcLine(orbit, ss, 0, p.TAU, color)
			if (rnd === 1) {
				const ccc = p.floor(p.random(3, 80))
				const da = p.TAU / ccc
				const ang = p.random(p.TAU)
				const amp = p.random(0.1, 0.9)
				for (let j = 0; j < ccc; j++) {
					arcLine(orbit, ss, ang + da * j, ang + da * (j + amp), color)
				}
			}
			if (rnd === 2) {
				const ccc = p.floor(p.random(3, 40))
				const da = p.TAU / ccc
				const ang = p.random(p.TAU)
				const amp = p.random(0.008, 0.04)
				for (let j = 0; j < ccc; j++) {
					const xx = Math.cos(ang + da * j) * ss
					const yy = Math.sin(ang + da * j) * ss
					line(orbit, [xx, yy, ss * amp], [xx, yy, -ss * amp], color)
				}
			}
			if (rnd === 3) line(orbit, [0, 0, 0], [0, 0, ss], color)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "neopla",
	})
}

new p5(sketch)
