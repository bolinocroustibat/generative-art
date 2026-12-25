import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { type Disc, packDiscs } from "../../helpers/packedTree.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Furry balls packed on a hairy ground. The ground is covered with short faint hairs combed
// by a noise field. Packed discs each cast a soft shadow and get an undercoat, then
// thousands of hairs: each starts inside the disc and leans along a field that swirls around
// a whorl placed off the middle, bent by noise, darker at the root side of the ball and
// lighter toward its lit top left. Hairs past the rim stick out, so the outlines stay soft.
// Grown over frames.

type Ball = Disc & { color: Rgb; wx: number; wy: number; swirl: number }

const FRAME_BUDGET_MS = 35

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let unit = 1
	let balls: Ball[] = []
	let current = -1
	let remaining = 0
	let groundLeft = 0
	let paper: Rgb = [255, 255, 255]
	let ink: Rgb = [0, 0, 0]
	let det = 0
	let ox = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, a = 1): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		ink = sorted[0]
		paper = sorted[sorted.length - 1]
		const pool = sorted.slice(1, -1)
		if (pool.length === 0) pool.push(ink)
		det = p.random(0.002, 0.008) / unit
		ox = p.random(1000)

		context.fillStyle = css(paper)
		context.fillRect(0, 0, p.width, p.height)

		const maxSize = p.random(160, 320) * unit
		const discs = packDiscs(
			p.floor(p.random(1500, 4000)),
			maxSize * 1.15,
			() => ({
				x: p.random(p.width),
				y: p.random(p.height),
				s: Math.max(24 * unit, maxSize * p.random(1) ** 2) * 1.15,
			}),
		)
		balls = discs.map((d) => {
			const s = d.s / 1.15
			const a = p.random(p.TWO_PI)
			const off = p.random(0.1, 0.35) * s
			return {
				x: d.x,
				y: d.y,
				s,
				color: p.random(pool),
				wx: d.x + Math.cos(a) * off,
				wy: d.y + Math.sin(a) * off,
				swirl: p.random(0.3, 1.2) * (p.random(1) < 0.5 ? -1 : 1),
			}
		})
		// Larger balls first, so small ones sit on top
		balls.sort((a, b) => b.s - a.s)
		groundLeft = Math.floor(((p.width * p.height) / (unit * unit)) * 0.25)
		current = -1
		remaining = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	const groundHairs = (count: number): void => {
		context.strokeStyle = css(ink, 0.12)
		context.lineWidth = unit * 0.7
		context.beginPath()
		for (let i = 0; i < count; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const a = simplexNoise(ox + x * det, ox + y * det) * p.TWO_PI * 1.5
			const l = p.random(6, 14) * unit
			context.moveTo(x, y)
			context.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
		}
		context.stroke()
	}

	const startBall = (b: Ball): void => {
		const r = b.s / 2
		const shadow = context.createRadialGradient(
			b.x + r * 0.15,
			b.y + r * 0.25,
			r * 0.5,
			b.x + r * 0.15,
			b.y + r * 0.25,
			r * 1.25,
		)
		shadow.addColorStop(0, css(ink, 0.35))
		shadow.addColorStop(1, css(ink, 0))
		context.fillStyle = shadow
		context.fillRect(b.x - r * 1.5, b.y - r * 1.5, r * 3.2, r * 3.2)
		context.fillStyle = css(mix(b.color, ink, 0.45))
		context.beginPath()
		context.arc(b.x, b.y, r * 0.92, 0, p.TWO_PI)
		context.fill()
		remaining = Math.floor(
			((Math.PI * r * r) / (unit * unit)) * p.random(0.7, 1),
		)
	}

	const ballHairs = (b: Ball, count: number): void => {
		const r = b.s / 2
		const length = Math.min(26, Math.max(7, r * 0.22)) * unit
		context.lineWidth = unit * p.random(0.7, 1.1)
		context.lineCap = "round"
		for (let i = 0; i < count; i++) {
			const d = Math.sqrt(p.random(1)) * r * 0.95
			const a = p.random(p.TWO_PI)
			const x = b.x + Math.cos(a) * d
			const y = b.y + Math.sin(a) * d
			// Around the whorl, leaning out more toward the rim
			const around = Math.atan2(y - b.wy, x - b.wx)
			const n = simplexNoise(ox + x * det * 3, ox + y * det * 3) * 0.8
			const dir = around + p.HALF_PI * b.swirl + n
			// Lit from the top left
			const lx = (x - b.x) / r
			const ly = (y - b.y) / r
			const lit = Math.max(0, Math.min(1, 0.5 - (lx + ly) * 0.35))
			const c = mix(mix(b.color, ink, 0.4), mix(b.color, paper, 0.45), lit)
			context.strokeStyle = css(c, p.random(0.35, 0.75))
			const l = length * p.random(0.6, 1.2)
			const bend = p.random(-0.4, 0.4)
			context.beginPath()
			context.moveTo(x, y)
			context.quadraticCurveTo(
				x + Math.cos(dir) * l * 0.5,
				y + Math.sin(dir) * l * 0.5,
				x + Math.cos(dir + bend) * l,
				y + Math.sin(dir + bend) * l,
			)
			context.stroke()
		}
	}

	p.draw = (): void => {
		if (balls.length === 0 && groundLeft <= 0) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET_MS) {
			if (groundLeft > 0) {
				const batch = Math.min(groundLeft, 4000)
				groundHairs(batch)
				groundLeft -= batch
				continue
			}
			if (remaining <= 0) {
				current++
				if (current >= balls.length) {
					p.noLoop()
					context.canvas.dataset.done = "true"
					return
				}
				startBall(balls[current])
			}
			const batch = Math.min(remaining, 1500)
			ballHairs(balls[current], batch)
			remaining -= batch
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_pelospack",
	})
}

new p5(sketch)
