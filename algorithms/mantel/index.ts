import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Disc = { x: number; y: number; z: number }

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

// Parameter checks slow the millions of p5 calls below to a crawl
p5.disableFriendlyErrors = true

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// The piece is drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (!job) return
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
		p.noiseDetail(4, 0.5)
		ctx.canvas.dataset.done = "false"
		job = draw()
		p.loop()
	}

	function* draw(): Generator<void> {
		const w = p.width
		const h = p.height
		// The Processing sketch was 3250 x 3250 with strokeWeight(3)
		const span = p.min(w, h)
		const unit = span / 3250

		const back = rcol()
		ctx.fillStyle = rgba(back, 255)
		ctx.fillRect(0, 0, w, h)

		const des = p.random(1000000)
		const det = p.random(0.004, 0.03) / (span / 960)

		// Closed noise walkers that fill the background like a tablecloth
		ctx.lineWidth = 3 * unit
		ctx.lineJoin = "round"
		const steps = span / 9.6
		for (let i = 0; i < 3000; i++) {
			const strokeCol = rcol()
			const fillCol = rcol()
			let x = p.random(w)
			let y = p.random(h)
			ctx.beginPath()
			for (let j = 0; j < steps; j++) {
				const ang = p.noise(des + x * det, des + y * det) * p.TWO_PI
				x += p.cos(ang)
				y += p.sin(ang)
				if (j === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
			ctx.closePath()
			ctx.fillStyle = rgba(fillCol, 240)
			ctx.fill()
			ctx.strokeStyle = rgba(strokeCol, 80)
			ctx.stroke()
			if (i % 100 === 0) yield
		}

		// Packed discs, larger toward the corners
		p.noiseDetail(1, 0.5)
		const points: Disc[] = []
		for (let i = 0; i < 80000; i++) {
			const x = p.random(w)
			const y = p.random(h)
			let dis = p.dist(x, y, w / 2, h / 2)
			dis = dis / (span * 1.41)
			dis = p.map(dis, 0, 1, 2, 1)
			// The original draws these values and then overwrites s
			p.random(0.1)
			p.random(0.5, 1)
			const s =
				span * p.noise(des + x * det, des + y * det) * dis * p.random(0.05, 0.2)

			let add = true
			for (const o of points) {
				const dx = x - o.x
				const dy = y - o.y
				const limit = (s + o.z) * 0.6
				if (dx * dx + dy * dy < limit * limit) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y, z: s })
			if (i % 500 === 0) yield
		}

		const black: Rgb = [0, 0, 0]
		const white: Rgb = [255, 255, 255]

		// Soft drop shadows
		for (const pt of points) {
			const shade = lerpRgb(back, black, p.random(0.05, 0.15))
			const r = pt.z * 0.5
			const res = p.max(8, p.floor(p.PI * r))
			const da = p.TWO_PI / res
			ctx.beginPath()
			for (let j = 0; j < res; j++) {
				const ang = da * j
				let sa = (ang + p.PI * 1.75) % p.TWO_PI
				sa = p.abs(sa - p.PI)
				if (sa < p.HALF_PI) sa = p.HALF_PI
				const rr = r * (1.2 - p.pow(p.abs(p.sin(sa)), 1.5) * 0.2)
				const x = pt.x + p.cos(ang) * rr
				const y = pt.y + p.sin(ang) * rr
				if (j === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
			ctx.closePath()
			ctx.fillStyle = rgba(shade, 80)
			ctx.fill()
			arc2(pt.x, pt.y, pt.z, pt.z * 1.5, black, 20, 0)
			yield
		}

		// Buttons with small dotted seeds
		for (const pt of points) {
			const col = rcol()
			ellipse(pt.x, pt.y, pt.z, pt.z, rgba(col, 255))
			arc2(pt.x, pt.y, pt.z, 0, black, 5, 0)
			arc2(pt.x, pt.y, pt.z, pt.z * 0.5, black, 20, 0)
			arc2(
				pt.x + pt.z * 0.125,
				pt.y - pt.z * 0.125,
				0,
				pt.z * 0.5,
				white,
				20,
				0,
			)

			const r = pt.z * 0.5
			const pp: Disc[] = []
			for (let j = 0; j < 800; j++) {
				const ang = p.random(p.TWO_PI)
				// acos of a value above 1 is NaN, which the original silently skips
				const dis = Math.acos(p.random(p.PI))
				const x = p.cos(ang) * dis * (r * 0.6)
				const y = p.sin(ang) * dis * (r * 0.6)
				const ss = r * p.random(0.04, 0.1)

				let add = true
				for (const o of pp) {
					const dx = x - o.x
					const dy = y - o.y
					if (Math.sqrt(dx * dx + dy * dy) < (ss + o.z) * 0.5) {
						add = false
						break
					}
				}
				if (add) {
					pp.push({ x, y, z: ss })
					if (Number.isNaN(x)) {
						rcol()
						continue
					}
					ctx.fillStyle = rgba(black, 120)
					ctx.beginPath()
					ctx.ellipse(pt.x + x, pt.y + y, ss * 0.5, ss * 0.8, 0, 0, p.PI)
					ctx.closePath()
					ctx.fill()
					ellipse(pt.x + x, pt.y + y, ss, ss, rgba(rcol(), 255))
				}
			}
			yield
		}
	}

	const ellipse = (
		x: number,
		y: number,
		w: number,
		h: number,
		style: string,
	): void => {
		ctx.fillStyle = style
		ctx.beginPath()
		ctx.ellipse(x, y, Math.abs(w) * 0.5, Math.abs(h) * 0.5, 0, 0, p.TWO_PI)
		ctx.fill()
	}

	// Full ring between diameters s1 and s2, fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TWO_PI)
		if (inner > 0) ctx.arc(x, y, inner, p.TWO_PI, 0, true)
		ctx.fill("evenodd")
	}

	const rgba = (col: Rgb, alpha: number): string => {
		const a = p.constrain(alpha, 0, 255) / 255
		return `rgba(${col[0]},${col[1]},${col[2]},${a})`
	}

	const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
		p.lerp(a[0], b[0], t),
		p.lerp(a[1], b[1], t),
		p.lerp(a[2], b[2], t),
	]

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mantel",
	})
}

new p5(sketch)
