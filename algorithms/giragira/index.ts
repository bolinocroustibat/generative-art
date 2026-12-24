import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px square
const BASE = 960
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let job: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: hundreds of thousands of small gradient paths
		// raster much faster in software than through the GPU canvas
		const element = document.createElement("canvas")
		element.getContext("2d", { willReadFrequently: true })
		p.createCanvas(dimensions.width, dimensions.height, p.P2D, element)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// The image is drawn over several frames; the random state carries over between them
	p.draw = (): void => {
		if (!job) return
		p.push()
		p.scale(unit)
		const start = performance.now()
		let finished = false
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				finished = true
				break
			}
		}
		p.pop()
		if (finished) {
			job = null
			p.noLoop()
			ctx.canvas.dataset.done = "true"
		}
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const rgba = (hex: string, alpha: number): string => {
		const c = p.color(hex)
		return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / BASE
		p.background(10)
		job = paint(p.width / unit, p.height / unit)
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	function* paint(W: number, H: number): Generator<void> {
		ctx.lineCap = "round"
		ctx.lineJoin = "round"
		ctx.lineWidth = 1

		// Flow field strokes
		let des = p.random(1000)
		let det = p.random(0.001)
		p.noiseDetail(2)
		for (let i = 0; i < 20000; i++) {
			let x = p.random(-100, W + 100)
			let y = p.random(-100, H + 100)
			ctx.strokeStyle = rgba(rcol(), 50)
			ctx.beginPath()
			ctx.moveTo(x, y)
			for (let j = 0; j < 100; j++) {
				const a = p.noise(des + x * det, des + y * det) * p.TAU * 20
				x += p.cos(a)
				y += p.sin(a)
				ctx.lineTo(x, y)
			}
			ctx.stroke()
			if (i % 100 === 0) yield
		}

		// Stars on a grid of halving sizes
		for (let i = 0; i < 200; i++) {
			const s = BASE / 2 ** p.floor(p.random(1, 6))
			let x = p.random(W + s)
			let y = p.random(H + s)
			x -= x % s
			y -= y % s
			const seg = p.floor(p.random(12, p.random(20, 30)))
			const ang = p.random(p.TAU)
			const da = (p.TAU * 0.5) / seg
			const sep = s * p.random(0.4, p.random(0.4, 0.9))
			const pw = p.random(0.4, 0.8)
			for (let j = 0; j <= 50; j++) {
				const ss = p.map(j, 0, 50, 1, 0) ** pw * s
				estrella(x, y, ss - sep, ss, ang + da, seg, rcol(), rcol())
			}
			yield
		}

		// Dashed walkers ending in a dot
		ctx.strokeStyle = "rgba(255,255,255,0.235)"
		for (let i = 0; i < 200; i++) {
			let x = p.random(-100, W + 100)
			let y = p.random(-100, H + 100)
			des = p.random(1000)
			det = p.random(0.02)
			ctx.beginPath()
			for (let j = 0; j < 200; j++) {
				const dd = des + j * det
				const a = p.noise(dd + x * det, dd + y * det) * p.TAU * 10
				const nx = x + p.cos(a)
				const ny = y + p.sin(a)
				if (j % 10 < 7) {
					ctx.moveTo(x, y)
					ctx.lineTo(nx, ny)
				}
				x = nx
				y = ny
			}
			ctx.stroke()
			dot(x, y, 8, "rgba(255,255,255,0.078)")
			dot(x, y, 5, "rgba(255,255,255,0.863)")
			if (i % 20 === 0) yield
		}

		// Pairs of small leaves; the original translates twice, so they land at (1 + scale) * position
		p.noStroke()
		const ldet = p.random(0.01)
		const ldes = p.random(1000)
		for (let i = 0; i < 20000; i++) {
			const xx = p.random(W)
			const yy = p.random(H)
			const sc = p.noise(ldes + ldet * xx, ldes + ldet * yy)
			const col = p.color(rcol())
			const rot = p.PI * p.random(0.2, 0.4)
			p.push()
			p.translate(xx, yy)
			p.scale(sc)
			p.rotate(p.random(p.TAU))
			p.push()
			p.translate(0, -2)
			p.rotate(rot)
			leaf(xx, yy, col)
			p.pop()
			p.translate(0, 2)
			p.rotate(-rot)
			leaf(xx, yy, col)
			p.pop()
			if (i % 1000 === 0) yield
		}
	}

	const leaf = (x: number, y: number, col: p5.Color): void => {
		col.setAlpha(80)
		p.fill(col)
		p.ellipse(x, y, 8, 2)
		col.setAlpha(180)
		p.fill(col)
		p.ellipse(x, y, 2, 1)
	}

	const dot = (x: number, y: number, d: number, fill: string): void => {
		ctx.beginPath()
		ctx.arc(x, y, d * 0.5, 0, p.TWO_PI)
		ctx.fillStyle = fill
		ctx.fill()
		ctx.stroke()
	}

	// Triangle with color cBase on the edge (bx1, by1)-(bx2, by2) fading to cTip at (tx, ty),
	// the same as Processing's per-vertex fill
	const fadeTriangle = (
		bx1: number,
		by1: number,
		bx2: number,
		by2: number,
		tx: number,
		ty: number,
		cBase: string,
		cTip: string,
		stroke: string,
	): void => {
		const ex = bx2 - bx1
		const ey = by2 - by1
		const len = ex * ex + ey * ey
		const t = len > 0 ? ((tx - bx1) * ex + (ty - by1) * ey) / len : 0
		const gradient = ctx.createLinearGradient(
			bx1 + ex * t,
			by1 + ey * t,
			tx,
			ty,
		)
		gradient.addColorStop(0, cBase)
		gradient.addColorStop(1, cTip)
		ctx.beginPath()
		ctx.moveTo(bx1, by1)
		ctx.lineTo(tx, ty)
		ctx.lineTo(bx2, by2)
		ctx.closePath()
		ctx.fillStyle = gradient
		ctx.fill()
		ctx.strokeStyle = stroke
		ctx.stroke()
	}

	const estrella = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a: number,
		seg: number,
		c1: string,
		c2: string,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const da = p.TAU / seg
		const col1 = rgba(c1, 255)
		const col2 = rgba(c2, 255)
		for (let i = 0; i < seg; i++) {
			const a1 = a + da * i
			const a2 = a + da * (i + 0.5)
			fadeTriangle(
				x + p.cos(a1) * r1,
				y + p.sin(a1) * r1,
				x + p.cos(a1 + da) * r1,
				y + p.sin(a1 + da) * r1,
				x + p.cos(a2) * r2,
				y + p.sin(a2) * r2,
				col1,
				col2,
				"rgba(255,255,255,0.039)",
			)
			fadeTriangle(
				x + p.cos(a2) * r2,
				y + p.sin(a2) * r2,
				x + p.cos(a2 + da) * r2,
				y + p.sin(a2 + da) * r2,
				x + p.cos(a1 + da) * r1,
				y + p.sin(a1 + da) * r1,
				"rgba(0,0,0,0)",
				"rgba(0,0,0,0.078)",
				"rgba(0,0,0,0.02)",
			)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "giragira",
	})
}

new p5(sketch)
