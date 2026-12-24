import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	multiplyMat4,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Hundreds of thousands of points and box edges, drawn with raw WebGL on an offscreen
// canvas (additive blending, no depth test), then copied to the sketch canvas.
// Drawn in a 960 px tall space, +Y down, with a wide perspective camera.

const SPACE = 960

type Box = { x: number; y: number; z: number; s: number }

const vertexSource = `
attribute vec3 position;
attribute float size;
attribute float alpha;
uniform mat4 matrix;
uniform float pointScale;
varying float vAlpha;
void main() {
	gl_Position = matrix * vec4(position, 1.0);
	gl_PointSize = max(1.0, size * pointScale);
	vAlpha = alpha;
}`

const fragmentSource = `
precision mediump float;
uniform vec3 color;
varying float vAlpha;
void main() {
	gl_FragColor = vec4(color, vAlpha);
}`

// Column-major 4x4 helpers
const translation = (x: number, y: number, z: number): number[] => [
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
const scaling = (s: number): number[] => [
	s,
	0,
	0,
	0,
	0,
	s,
	0,
	0,
	0,
	0,
	s,
	0,
	0,
	0,
	0,
	1,
]
const rotationX = (a: number): number[] => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]
}
const rotationY = (a: number): number[] => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]
}
const rotationZ = (a: number): number[] => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
}
const transform = (m: number[], x: number, y: number, z: number): number[] => [
	m[0] * x + m[4] * y + m[8] * z + m[12],
	m[1] * x + m[5] * y + m[9] * z + m[13],
	m[2] * x + m[6] * y + m[10] * z + m[14],
]

// Growable float buffer
class FloatList {
	data = new Float32Array(1 << 16)
	length = 0
	push(...values: number[]): void {
		if (this.length + values.length > this.data.length) {
			const grown = new Float32Array(this.data.length * 2)
			grown.set(this.data)
			this.data = grown
		}
		for (const v of values) this.data[this.length++] = v
	}
}

const CUBE_EDGES = [
	[0, 1],
	[2, 3],
	[4, 5],
	[6, 7],
	[0, 2],
	[1, 3],
	[4, 6],
	[5, 7],
	[0, 4],
	[1, 5],
	[2, 6],
	[3, 7],
]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let glCanvas: HTMLCanvasElement
	let gl: WebGLRenderingContext
	let program: WebGLProgram
	let buffer: WebGLBuffer

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		glCanvas = document.createElement("canvas")
		const context = glCanvas.getContext("webgl", {
			preserveDrawingBuffer: true,
			antialias: true,
		})
		if (!context) throw new Error("WebGL unavailable")
		gl = context
		program = linkProgram(gl, vertexSource, fragmentSource)
		const created = gl.createBuffer()
		if (!created) throw new Error("Could not create buffer")
		buffer = created
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Octree: repeatedly split a random early box into eight
	const buildBoxes = (size: number): Box[] => {
		const boxes: Box[] = [{ x: 0, y: 0, z: 0, s: size }]
		for (let i = 0; i < 8000; i++) {
			const ind = p.floor(p.random(boxes.length * p.random(0.4, 0.8)))
			const b = boxes[ind]
			const m = b.s * 0.5
			boxes.splice(ind, 1)
			if (m < 4) continue
			for (const dz of [-1, 1]) {
				for (const dy of [-1, 1]) {
					for (const dx of [-1, 1]) {
						boxes.push({
							x: b.x + dx * m * 0.5,
							y: b.y + dy * m * 0.5,
							z: b.z + dz * m * 0.5,
							s: m,
						})
					}
				}
			}
		}
		return boxes
	}

	const draw = (
		data: FloatList,
		mode: number,
		color: p5.Color,
		matrix: number[],
		pointScale: number,
	): void => {
		gl.useProgram(program)
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		gl.bufferData(
			gl.ARRAY_BUFFER,
			data.data.subarray(0, data.length),
			gl.STATIC_DRAW,
		)
		const stride = 5 * 4
		const position = gl.getAttribLocation(program, "position")
		const size = gl.getAttribLocation(program, "size")
		const alpha = gl.getAttribLocation(program, "alpha")
		gl.enableVertexAttribArray(position)
		gl.vertexAttribPointer(position, 3, gl.FLOAT, false, stride, 0)
		gl.enableVertexAttribArray(size)
		gl.vertexAttribPointer(size, 1, gl.FLOAT, false, stride, 12)
		gl.enableVertexAttribArray(alpha)
		gl.vertexAttribPointer(alpha, 1, gl.FLOAT, false, stride, 16)
		gl.uniformMatrix4fv(gl.getUniformLocation(program, "matrix"), false, matrix)
		gl.uniform1f(gl.getUniformLocation(program, "pointScale"), pointScale)
		gl.uniform3f(
			gl.getUniformLocation(program, "color"),
			p.red(color) / 255,
			p.green(color) / 255,
			p.blue(color) / 255,
		)
		gl.drawArrays(mode, 0, data.length / 5)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const density = p.pixelDensity()
		glCanvas.width = p.width * density
		glCanvas.height = p.height * density
		gl.viewport(0, 0, glCanvas.width, glCanvas.height)
		gl.clearColor(2 / 255, 2 / 255, 2 / 255, 1)
		gl.clear(gl.COLOR_BUFFER_BIT)
		gl.disable(gl.DEPTH_TEST)
		gl.enable(gl.BLEND)
		gl.blendFunc(gl.SRC_ALPHA, gl.ONE)

		// Logical space: SPACE px tall, width following the canvas aspect
		const unit = p.height / SPACE
		const w = p.width / unit
		const h = SPACE
		const dc = 100
		const model = [
			translation(
				w * 0.5 + p.random(-dc, dc),
				h * 0.5 + p.random(-dc, dc),
				800 + p.random(-dc, dc),
			),
			rotationX(p.random(p.TWO_PI)),
			rotationY(p.random(p.TWO_PI)),
			rotationZ(p.random(p.TWO_PI)),
			scaling(2),
		].reduce(multiplyMat4)

		// Default eye at the center looking down -Z, then a wide field of view
		const eyeZ = h / 2 / Math.tan(Math.PI / 6)
		const view = translation(-w / 2, -h / 2, -eyeZ)
		const fov = Math.PI / p.random(1.12, 1.2)
		const cameraZ = h / 2 / Math.tan(fov / 2)
		const near = cameraZ / 10
		const far = cameraZ * 10
		const f = 1 / Math.tan(fov / 2)
		const aspect = w / h
		// +Y down on screen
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
		const viewProjection = multiplyMat4(projection, view)
		const pointScale = 2 * unit * density

		for (let k = 0; k < 8; k++) {
			const size = p.random(800, 900) * 1.3
			const boxes = buildBoxes(size)
			p.random(0.6, 0.9)
			const rot = 0.05
			const col = p.color(colors[p.floor(p.random(colors.length))])
			const points = new FloatList()
			const lines = new FloatList()

			for (const b of boxes) {
				const local = [
					translation(b.x, b.y, b.z),
					rotationX(p.random(-rot, rot)),
					rotationY(p.random(-rot, rot)),
					rotationZ(p.random(-rot, rot)),
				].reduce(multiplyMat4)
				const weight = p.random(0.2, 0.6)
				const alpha = p.random(160, 200) / 255

				// Grid of points inside the box, plus its center
				const cc = p.floor(p.random(1, p.random(1, b.s * 0.02)))
				const ms = b.s * 0.5
				for (let kz = 0; kz < cc; kz++) {
					for (let jy = 0; jy < cc; jy++) {
						for (let ix = 0; ix < cc; ix++) {
							const q = transform(
								local,
								p.lerp(-ms, ms, ix / cc),
								p.lerp(-ms, ms, jy / cc),
								p.lerp(-ms, ms, kz / cc),
							)
							points.push(q[0], q[1], q[2], weight, alpha)
						}
					}
				}
				points.push(b.x, b.y, b.z, weight, alpha)

				// Faint box outline
				const e = b.s * 0.99 * 0.5
				const corners: number[][] = []
				for (let c = 0; c < 8; c++) {
					corners.push(
						transform(local, c & 1 ? e : -e, c & 2 ? e : -e, c & 4 ? e : -e),
					)
				}
				for (const [a, bb] of CUBE_EDGES) {
					const ca = corners[a]
					const cb = corners[bb]
					lines.push(ca[0], ca[1], ca[2], 1, 4 / 255)
					lines.push(cb[0], cb[1], cb[2], 1, 4 / 255)
				}
			}

			const matrix = multiplyMat4(viewProjection, model)
			draw(lines, gl.LINES, col, matrix, pointScale)
			draw(points, gl.POINTS, col, matrix, pointScale)
		}

		p.background(2)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.drawImage(glCanvas, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lulu",
	})
}

new p5(sketch)
