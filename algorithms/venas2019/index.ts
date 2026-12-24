import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40
// Flower dots always use this set; the active palette colors the veins
const FLOWERS = ["#f7f033", "#eef6f7", "#c0e3f7", "#bc94f4", "#505edd"]

const random2 = (x: number, y: number): number => {
	const d = x * 12.9898 + y * 78.233
	return Math.abs(Math.sin(d) * 43758.5453123) % 1
}

const noise2 = (x: number, y: number): number => {
	const ix = Math.floor(x)
	const iy = Math.floor(y)
	const fx = x % 1
	const fy = y % 1
	const a = random2(ix, iy)
	const b = random2(ix + 1, iy)
	const c = random2(ix, iy + 1)
	const d = random2(ix + 1, iy + 1)
	const ux = fx * fx * (3 - 2 * fx)
	const uy = fy * fy * (3 - 2 * fy)
	return a + (b - a) * ux + (c - a) * uy * (1 - ux) + (d - b) * ux * uy
}

const fbm = (x: number, y: number): number => {
	let val = 0
	let amp = 0.5
	for (let i = 0; i < 6; i++) {
		val += amp * noise2(x, y)
		x *= 2
		y *= 2
		amp *= 0.5
	}
	return val
}

// Drawn in a space 960 units across the shorter side, scaled to the canvas, over several frames
const sketch = (p: p5) => {
	let seed: number
	let back: string[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let job: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		back = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number, colors: string[], pwr: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, (v % 1) ** pwr)
	}

	function* paint(width: number, height: number): Generator<void> {
		p.background(0)
		const det = p.random(0.002, 0.003) * 1.5
		const detCol = p.random(0.006, 0.01) * 0.8
		const vel = p.random(1, 2)
		const floDet = p.random(0.007, 0.008) * 1.6
		const colDet = p.random(0.0005, 0.001) * 15

		const ends: { x: number; y: number }[] = []
		const lar = p.floor(p.random(40, 50))
		ctx.lineCap = "butt"
		for (let i = 0; i < 26000; i++) {
			let xx = width * p.random(-0.06, 1.06)
			let yy = height * p.random(-0.06, 1.06)
			ctx.lineWidth = p.random(0.4, 1.8)
			const c = getColor(
				fbm(xx * detCol + seed, yy * detCol + seed * 0.02 + seed) ** 1.6 *
					back.length *
					1.1,
				back,
				0.8,
			)
			const rgb = `${p.red(c)},${p.green(c)},${p.blue(c)}`
			ctx.globalCompositeOperation = "lighter"
			let level = -1
			for (let j = 0; j < lar; j++) {
				const a = Math.sin((j / 80) * Math.PI)
				const ang =
					fbm(xx * det + seed * 0.02, yy * det + seed * 0.03 + seed) *
					p.TWO_PI *
					2
				const px = xx
				const py = yy
				xx += Math.cos(ang) * vel
				yy += Math.sin(ang) * vel
				if (j === 0) continue
				// Alpha rises along the stroke; it is drawn in runs of equal alpha
				const alpha = Math.round((60 * a ** 1.3) / 6) * 6
				if (alpha !== level) {
					if (level >= 0) ctx.stroke()
					ctx.beginPath()
					ctx.moveTo(px, py)
					ctx.strokeStyle = `rgba(${rgb},${alpha / 255})`
					level = alpha
				}
				ctx.lineTo(xx, yy)
			}
			if (level >= 0) ctx.stroke()
			ctx.globalCompositeOperation = "source-over"
			ends.push({ x: xx, y: yy })
			if (i % 300 === 0) yield
		}

		p.noStroke()
		for (const f of ends) {
			if (fbm(f.x * floDet + seed, f.y * floDet) < 0.4) {
				for (let k = 0; k < 50; k++) {
					const aa = p.random(p.TWO_PI)
					const dd = p.random(p.random(12), 20)
					const rr = p.random(1, 3)
					const col = getColor(
						fbm(f.x * colDet + seed, f.y * colDet) * FLOWERS.length * 2 +
							p.random(2) * p.random(1),
						FLOWERS,
						1.2,
					)
					const c = p.lerpColor(col, p.color("#3A3A3A"), p.random(0.1))
					c.setAlpha(250)
					p.fill(c)
					p.ellipse(f.x + Math.cos(aa) * dd, f.y + Math.sin(aa) * dd, rr, rr)
				}
			}
		}
	}

	p.draw = (): void => {
		if (!job) return
		p.scale(unit)
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				job = null
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				return
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960
		job = paint(p.width / unit, p.height / unit)
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "venas2019",
	})
}

new p5(sketch)
