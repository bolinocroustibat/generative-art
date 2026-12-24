import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Rect = { x: number; y: number; w: number; h: number }
type Vec3 = [number, number, number]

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

// Column-major 4x4 product a * b
const multiply = (a: number[], b: number[]): number[] => {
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

// The scene has hundreds of thousands of translucent quads with a color per
// vertex: it is drawn with raw WebGL on an offscreen canvas, then copied onto p5.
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
		begin: (background: Rgb, mvp: number[]): void => {
			gl.clearColor(background[0], background[1], background[2], 1)
			gl.clearDepth(1)
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
			gl.uniformMatrix4fv(mvpLocation, false, new Float32Array(mvp))
		},
		// Quad from 4 corners with 4 RGBA colors
		quad: (corners: Vec3[], tints: number[][]): void => {
			if (fillCount + 6 > CHUNK) flush()
			for (const k of [0, 1, 2, 0, 2, 3]) {
				fills.set([...corners[k], ...tints[k]], fillCount * STRIDE)
				fillCount++
			}
		},
		outline: (corners: Vec3[], alpha: number): void => {
			if (lineCount + 8 > CHUNK) flush()
			for (let k = 0; k < 4; k++) {
				lines.set([...corners[k], 0, 0, 0, alpha], lineCount * STRIDE)
				lines.set(
					[...corners[(k + 1) % 4], 0, 0, 0, alpha],
					(lineCount + 1) * STRIDE,
				)
				lineCount += 2
			}
		},
		end: flush,
	}
}

// Ordered list with O(log n) access by rank and removal, standing in for the
// original's ArrayList (get(i), remove(i), add at the end)
const createRankedList = <T>(capacity: number) => {
	const items: T[] = []
	const tree = new Int32Array(capacity + 1)
	let size = 0
	let log = 1
	while (1 << log <= capacity) log++
	const update = (index: number, delta: number): void => {
		for (let i = index + 1; i <= capacity; i += i & -i) tree[i] += delta
	}
	// Slot index of the element at the given rank
	const find = (rank: number): number => {
		let pos = 0
		let remaining = rank + 1
		for (let step = 1 << log; step > 0; step >>= 1) {
			const next = pos + step
			if (next <= capacity && tree[next] < remaining) {
				pos = next
				remaining -= tree[next]
			}
		}
		return pos
	}
	return {
		size: (): number => size,
		push: (item: T): void => {
			update(items.length, 1)
			items.push(item)
			size++
		},
		get: (rank: number): T => items[find(rank)],
		remove: (rank: number): void => {
			update(find(rank), -1)
			size--
		},
		// Remaining items in order
		values: (): T[] => {
			const out: T[] = []
			for (let rank = 0; rank < size; rank++) out.push(items[find(rank)])
			return out
		},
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

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		const background = rcol()

		// Processing's camera: the eye stays at the default distance, only the
		// projection changes
		const eyeZ = p.height / 2 / Math.tan(Math.PI / 6)
		const fov = Math.PI / p.random(1, 1.8)
		const cameraZ = p.height / 2 / Math.tan(fov / 2)
		const near = cameraZ / 100
		const far = cameraZ * 100
		const f = 1 / Math.tan(fov / 2)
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
		const unit = p.height / 960
		const ax = Math.PI * p.random(-0.1, 0.1)
		const az = p.random(p.TAU)
		const translation = [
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
			-20 * unit - eyeZ,
			1,
		]
		const rotateX = [
			1,
			0,
			0,
			0,
			0,
			Math.cos(ax),
			Math.sin(ax),
			0,
			0,
			-Math.sin(ax),
			Math.cos(ax),
			0,
			0,
			0,
			0,
			1,
		]
		const rotateZ = [
			Math.cos(az),
			Math.sin(az),
			0,
			0,
			-Math.sin(az),
			Math.cos(az),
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
		]
		const mvp = multiply(
			projection,
			multiply(translation, multiply(rotateX, rotateZ)),
		)

		const sub = p.floor(p.random(50000) * p.random(1))
		const list = createRankedList<Rect>(1 + sub * 4)
		list.push({
			x: -p.width * 3,
			y: -p.height * 3,
			w: p.width * 6,
			h: p.height * 6,
		})
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(list.size() * p.random(1)))
			const r = list.get(ind)
			const nw = r.w / 2
			const nh = r.h / 2
			list.push({ x: r.x, y: r.y, w: nw, h: nh })
			list.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: nh })
			list.push({ x: r.x + nw, y: r.y + nh, w: r.w - nw, h: r.h - nh })
			list.push({ x: r.x, y: r.y + nh, w: nw, h: r.h - nh })
			list.remove(ind)
		}

		renderer.begin(background, mvp)
		// stroke(0, 8), doubled because WebGL lines are one device pixel wide
		const lineAlpha = (8 / 255) * 2
		for (const r of list.values()) {
			const corners: Vec3[] = [
				[r.x, r.y, 0],
				[r.x + r.w, r.y, 0],
				[r.x + r.w, r.y + r.h, 0],
				[r.x, r.y + r.h, 0],
			]
			const base = rcol()
			renderer.quad(corners, [
				[...base, 1],
				[...base, 1],
				[...base, 1],
				[...base, 1],
			])
			renderer.outline(corners, lineAlpha)

			// Translucent gradient just above the rect
			const lifted = corners.map(([x, y]): Vec3 => [x, y, 0.1])
			const glow = rcol()
			renderer.quad(lifted, [
				[...glow, 120 / 255],
				[...glow, 120 / 255],
				[...glow, 0],
				[...glow, 0],
			])
			renderer.outline(lifted, lineAlpha)

			const cx = r.x + r.w * 0.5
			const cy = r.y + r.h * 0.5
			const rnd = p.floor(p.random(3))
			if (rnd === 0) {
				const cc = p.floor(p.random(1, 10))
				const ss = Math.min(r.w, r.h) * p.random(0.8)
				const dd = ss / cc
				for (let j = 1; j <= cc; j++) {
					arc2(cx, cy, j * dd, ss, ss * 0.5, rcol(), 60 / 255, 0)
				}
			}
			if (rnd === 1) {
				const ss = Math.min(r.w, r.h) * p.random(0.8)
				const hh = Math.min(r.w, r.h) * 5
				// Unused fill pick, kept for the random sequence
				rcol()
				const c1 = rcol()
				const c2 = rcol()
				box(cx, cy, hh * 0.5, ss, ss, hh, c1, c2, lineAlpha)
			}
		}
		renderer.end()

		p.clear()
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.drawImage(renderer.canvas, 0, 0, p.width, p.height)
	}

	// Ring of quads fading from the outer to the inner diameter
	const arc2 = (
		x: number,
		y: number,
		z: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = Math.max(1, Math.floor(Math.max(r1, r2) * Math.PI))
		const da = p.TWO_PI / cc
		for (let i = 0; i < cc; i++) {
			const ang = da * i
			renderer.quad(
				[
					[x + Math.cos(ang) * r1, y + Math.sin(ang) * r1, z],
					[x + Math.cos(ang + da) * r1, y + Math.sin(ang + da) * r1, z],
					[x + Math.cos(ang + da) * r2, y + Math.sin(ang + da) * r2, z],
					[x + Math.cos(ang) * r2, y + Math.sin(ang) * r2, z],
				],
				[
					[...col, alp1],
					[...col, alp1],
					[...col, alp2],
					[...col, alp2],
				],
			)
		}
	}

	// Open box: top face in c2, sides from c1 at the base to c2 at the top
	const box = (
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		d: number,
		c1: Rgb,
		c2: Rgb,
		lineAlpha: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const md = d * 0.5
		const v = (dx: number, dy: number, dz: number): Vec3 => [
			x + dx,
			y + dy,
			z + dz,
		]
		const a1 = [...c1, 1]
		const a2 = [...c2, 1]
		const faces: [Vec3[], number[][]][] = [
			[
				[v(-mw, -mh, md), v(mw, -mh, md), v(mw, mh, md), v(-mw, mh, md)],
				[a2, a2, a2, a2],
			],
			[
				[v(-mw, -mh, -md), v(mw, -mh, -md), v(mw, -mh, md), v(-mw, -mh, md)],
				[a1, a1, a2, a2],
			],
			[
				[v(mw, -mh, -md), v(mw, mh, -md), v(mw, mh, md), v(mw, -mh, md)],
				[a1, a1, a2, a2],
			],
			[
				[v(-mw, mh, -md), v(mw, mh, -md), v(mw, mh, md), v(-mw, mh, md)],
				[a1, a1, a2, a2],
			],
			[
				[v(mw, -mh, -md), v(-mw, -mh, -md), v(-mw, -mh, md), v(mw, -mh, md)],
				[a1, a1, a2, a2],
			],
			[
				[v(-mw, -mh, -md), v(-mw, mh, -md), v(-mw, mh, md), v(-mw, -mh, md)],
				[a1, a1, a2, a2],
			],
		]
		for (const [corners, tints] of faces) {
			renderer.quad(corners, tints)
			renderer.outline(corners, lineAlpha)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "neonlights",
	})
}

new p5(sketch)
