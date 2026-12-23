import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	LineBatch,
	multiply,
	perspective,
	rotationX,
	rotationY,
	rotationZ,
	scaling,
	translation,
} from "./lines.ts"

// The Processing sketch was 960 px wide: every length is in those units
const DESIGN_SIZE = 960
const MODULES = 100000
// Time spent drawing modules per frame, in milliseconds
const FRAME_BUDGET = 60
// Processing drew stroke(0, 20) at strokeWeight(0.2); a one-pixel hairline gets
// about the same coverage with a lower alpha. Lines are depth tested like in P3D,
// which keeps the hundreds of overlapping lines per pixel from turning black.
const LINE_ALPHA = (20 / 255) * 0.6

const sketch = (p: p5) => {
	let seed: number
	let batch: LineBatch
	let width = DESIGN_SIZE
	let height = DESIGN_SIZE
	let ss = 0
	let cursor = 0
	let canvas: HTMLCanvasElement
	let layer: p5.Framebuffer

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const gl = p.drawingContext as WebGL2RenderingContext
		batch = new LineBatch(gl)
		if (gl.canvas instanceof HTMLCanvasElement) canvas = gl.canvas
		layer = p.createFramebuffer({ depth: true, antialias: true })
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)

		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		width = p.width / unit
		height = p.height / unit

		// Processing's default camera and perspective, in the sketch's pixel space
		const eyeZ = height / 2 / Math.tan(Math.PI / 6)
		const projection = perspective(
			Math.PI / 3,
			width / height,
			eyeZ / 10,
			eyeZ * 10,
		)
		const view = translation(-width / 2, -height / 2, -eyeZ)
		let model = translation(width * 0.5, height * 0.55, -200)
		model = multiply(model, rotationX(p.HALF_PI))
		model = multiply(model, rotationY(p.random(-0.1, 0.1)))
		model = multiply(model, rotationZ(p.random(-0.1, 0.1)))
		model = multiply(model, scaling(0.6))
		batch.matrix = multiply(projection, multiply(view, model))
		batch.color = [0, 0, 0, LINE_ALPHA]

		ss = p.random(20, 120)
		cursor = 0
		layer.begin()
		p.background(255)
		layer.end()
		canvas.dataset.done = "false"
		p.loop()
	}

	// Modules are drawn over several frames into a framebuffer that keeps its depth
	// buffer between frames; the random state carries over
	p.draw = (): void => {
		if (cursor < MODULES) {
			const start = performance.now()
			layer.begin()
			while (cursor < MODULES && performance.now() - start < FRAME_BUDGET) {
				for (let k = 0; k < 500 && cursor < MODULES; k++, cursor++) {
					let xx = p.random(-width, width)
					let yy = p.random(-height, height)
					let zz = p.random(-height, height)
					xx -= xx % ss
					yy -= yy % ss
					zz -= zz % ss
					modulo1(xx, yy, zz, ss, ss, ss)
				}
			}
			batch.flush()
			layer.end()
		}
		p.background(255)
		p.imageMode(p.CENTER)
		p.image(layer, 0, 0, p.width, p.height)
		if (cursor >= MODULES && p.isLooping()) {
			p.noLoop()
			canvas.dataset.done = "true"
		}
	}

	const modulo1 = (
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		d: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const md = d * 0.5
		const line = (
			x1: number,
			y1: number,
			z1: number,
			x2: number,
			y2: number,
			z2: number,
		): void => {
			if (p.random(1) < 0.5)
				batch.line(x + x1, y + y1, z + z1, x + x2, y + y2, z + z2)
		}
		const cc = 16
		for (let i = 0; i < cc; i++) {
			const v = p.map(i, 0, cc - 1, -1, 1)
			line(mw * v, -mh, -md, mw * v, +mh, +md)
			line(mw * v, +mh, -md, mw * v, -mh, +md)
			line(mw * v, +mh, +md, mw * v, +mh, -md)
			line(mw * v, -mh, +md, mw * v, -mh, -md)
			line(mw * v, -mh, -md, mw * v, +mh, +md)
			line(mw * v, +mh, -md, mw * v, -mh, +md)
			line(mw, +mh * v, +md, mw, +mh * v, -md)
			line(mw, -mh * v, +md, mw, -mh * v, -md)
			line(-mw, +mh * v, -md, mw, +mh * v, -md)
			line(-mw, -mh * v, +md, mw, -mh * v, +md)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "hombros",
	})
}

new p5(sketch)
