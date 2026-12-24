import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960; everything is drawn in those units and scaled to the canvas
const REF = 960
const BACKGROUND = "#FBFBFB"

type Rgb = [number, number, number]
type Circle = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	const rgbCache = new Map<string, Rgb>()

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.background(BACKGROUND)
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const unit = p.min(p.width, p.height) / REF
		const W = p.width / unit
		const H = p.height / unit

		p.push()
		p.scale(unit)
		p.strokeWeight(2)

		const det = p.random(0.01)
		const des = p.random(10000)

		const max = REF * p.random(0.0625, 0.1875)
		const min = max * p.random(0.01, 0.2)
		const pwr = p.random(0.5, 1.2)
		const cc = 200000
		const sep = p.random(1.2, 2.4)

		// Non-overlapping circles; a spatial hash gives the same result as checking every circle
		const circles: Circle[] = []
		const cell = max * sep
		const buckets = new Map<string, Circle[]>()
		for (let i = 0; i < cc; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const n = p.noise(des + x * det, des + y * det)
			let s = p.map(n ** pwr, 0, 1, min, max)
			if (i > cc / 2) s *= p.map(i, cc / 2, cc, 1, 0.1)

			const gx = Math.floor(x / cell)
			const gy = Math.floor(y / cell)
			let add = true
			for (let oy = -1; oy <= 1 && add; oy++) {
				for (let ox = -1; ox <= 1 && add; ox++) {
					const bucket = buckets.get(`${gx + ox},${gy + oy}`)
					if (!bucket) continue
					for (const c of bucket) {
						if (Math.hypot(x - c[0], y - c[1]) < (c[2] + s) * sep * 0.5) {
							add = false
							break
						}
					}
				}
			}

			if (add) {
				const circle: Circle = [x, y, s]
				circles.push(circle)
				const key = `${gx},${gy}`
				const bucket = buckets.get(key)
				if (bucket) bucket.push(circle)
				else buckets.set(key, [circle])
			}
		}

		p.noStroke()
		for (const [x, y, z] of circles) {
			p.fill(rcol())
			p.ellipse(x, y, z, z)

			if (p.random(1) < 0.05) {
				p.fill(BACKGROUND)
				p.ellipse(x, y, z * 0.4, z * 0.4)
			}

			if (p.random(1) < 0.1) {
				p.noFill()
				p.stroke(0)
				poly(x, y, z - 2, p.random(p.TWO_PI), p.floor(p.random(3, 7)))
				p.noStroke()
			}

			if (p.random(1) < 0.2) {
				p.noFill()
				p.stroke(0)
				p.ellipse(x, y, z * sep, z * sep)
				p.noStroke()
			}

			// Always true in the original
			if (p.random(1) < 20.2) {
				arc2(x, y, z, z * 0.5, rcol(), 14, 0)
			}
		}

		// Links between nearby circles
		p.stroke(0)
		const tries = circles.length * 10
		for (let i = 0; i < tries; i++) {
			const c1 = circles[p.floor(p.random(circles.length))]
			const c2 = circles[p.floor(p.random(circles.length))]

			if (p.dist(c1[0], c1[1], c2[0], c2[1]) < (c1[2] + c2[2]) * sep * 0.7) {
				p.line(c1[0], c1[1], c2[0], c2[1])
				p.fill(0)
				p.ellipse(c1[0], c1[1], c1[2] * 0.1, c1[2] * 0.1)
				p.ellipse(c2[0], c2[1], c2[2] * 0.1, c2[2] * 0.1)
			}
		}
		p.pop()
	}

	const poly = (
		x: number,
		y: number,
		s: number,
		a: number,
		seg: number,
	): void => {
		const r = s * 0.5
		const da = p.TWO_PI / seg
		p.beginShape()
		for (let i = 0; i < seg; i++) {
			const ang = a + da * i
			p.vertex(x + p.cos(ang) * r, y + p.sin(ang) * r)
		}
		p.endShape(p.CLOSE)
	}

	// Full ring from diameter s1 to s2, fading from alp1 to alp2 (Processing per-vertex alpha)
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		hex: string,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = Math.abs(s1 * 0.5)
		const r2 = Math.abs(s2 * 0.5)
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(hex, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(hex, r1 < r2 ? alp2 : alp1))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TWO_PI)
		ctx.arc(x, y, inner, p.TWO_PI, 0, true)
		ctx.closePath()
		ctx.fill()
		ctx.restore()
	}

	const rgba = (hex: string, alpha: number): string => {
		let rgb = rgbCache.get(hex)
		if (!rgb) {
			const c = p.color(hex)
			rgb = [p.red(c), p.green(c), p.blue(c)]
			rgbCache.set(hex, rgb)
		}
		return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha / 255})`
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cnotc",
	})
}

new p5(sketch)
