import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: [number, number, number][] = []
	// The Processing sketch was 960 x 960
	let unit = 1
	const cc = 2200
	let row = cc
	let det = 0
	let dic = 0
	const err = 0.01

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// Each stroke fades out over 2 pixels with per-vertex colors: WebGL draws them
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		canvas().dataset.done = "false"
		colors = await getColorPalette()
		rgb = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const canvas = (): HTMLCanvasElement =>
		(p.drawingContext as WebGLRenderingContext).canvas as HTMLCanvasElement

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960
		p.background(getRandomColor(p, colors))

		det = (p.random(0.004, 0.008) * 0.2) / unit
		dic = p.random(0.04, 0.3)
		row = 0
		canvas().dataset.done = "false"
		p.loop()
	}

	// 2200 strokes of about 400 segments: draw a band of them per frame
	p.draw = (): void => {
		if (row >= cc) return
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.push()
		// Processing P2D origin is the top-left corner
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		const end = p.min(cc, row + 40)
		for (; row < end; row++) mountain(row)
		p.pop()
		if (row >= cc) {
			p.noLoop()
			// Marks the canvas so captures can wait for the complete image
			canvas().dataset.done = "true"
		}
	}

	const mountain = (i: number): void => {
		const ss = p.height / cc
		const len = p.width * 0.4
		let lx = 0
		let ly = (i + 0.5) * ss
		det *= p.random(1 - err, 1 + err)
		let vel = 0.2 + p.noise(lx * det * 0.5, ly * det * 0.5) * 1.2
		vel *= 5 * unit
		const xs: number[] = []
		const ys: number[] = []
		for (let j = 0; j <= len; j++) {
			const amp = p.map(j, 0, len, 0, 1) ** 2.8 * 20
			const ang = p.map(
				p.noise(lx * det, ly * det),
				0,
				1,
				p.PI * (2 - amp),
				p.PI * (2 + amp),
			)
			xs.push(lx)
			ys.push(ly)
			lx += p.cos(ang) * vel
			ly += p.sin(ang) * vel
		}

		// The original picks a stroke and a fill that the quads override
		getRandomColor(p, colors)
		getRandomColor(p, colors)
		const ic =
			(p.cos(i * dic) * 0.5 + 0.5) * (rgb.length * p.map(i, 0, cc, 0, 0.4))
		const dc = p.random(0.099, 0.1) * 0.32

		// Each quad goes from opaque on the line to transparent 2 pixels below;
		// neighbors share their edge color, so one strip draws the whole stroke
		const drop = 2 * unit
		p.beginShape(p.TRIANGLE_STRIP)
		for (let j = 0; j < xs.length; j++) {
			const [r, g, b] = getColor(ic + dc * j)
			p.fill(r, g, b, 255)
			p.vertex(xs[j], ys[j])
			p.fill(r, g, b, 0)
			p.vertex(xs[j], ys[j] + drop)
		}
		p.endShape()
	}

	const getColor = (value: number): [number, number, number] => {
		const n = rgb.length
		const v = Math.abs(value) % n
		const a = rgb[Math.floor(v) % n]
		const b = rgb[Math.floor(v + 1) % n]
		const t = v % 1
		return [
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pelolos002",
	})
}

new p5(sketch)
