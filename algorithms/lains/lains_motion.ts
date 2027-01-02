import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

// Moving version of lains: the same black and white ring targets under the same stripes, lines
// and dotted discs. The rings of every target zoom outward, each growing by two rings per loop
// while new ones open at the center, so the targets seem to pour out of themselves. At time 0 it
// is the still's picture; it loops.

// Drawn in a space 960 units across its shorter side, scaled to the canvas
const SPACE = 960
// Rings each target grows by per loop: two, so black and white come back in place
const RINGS_PER_LOOP = 2

type Dot = { x: number; y: number; s: number }
// A target: center, outer diameter and the ratio from one ring to the next
type Target = { x: number; y: number; size: number; mul: number }
type Speck = { x: number; y: number; s: number; white: boolean }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let W = SPACE
	let H = SPACE
	let k = 1
	// The targets under the specks, the specks, the targets over them
	let lower: Target[] = []
	let specks: Speck[] = []
	let upper: Target[] = []
	// Everything drawn after the targets, on a transparent layer
	let top: p5.Graphics | null = null
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		// Density 2: the finest rings are thinner than a pixel, and at density 1 they alias into a
		// moiré unlike the still's
		p.pixelDensity(2)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const lineSine = (
		g: p5.Graphics,
		x1: number,
		y1: number,
		a1: number,
		x2: number,
		y2: number,
		a2: number,
		s: number,
	): void => {
		const res = p.floor(p.dist(x1, y1, x2, y2) + 2)
		const ang = p.atan2(y2 - y1, x2 - x1)
		const dx = p.cos(ang - p.HALF_PI)
		const dy = p.sin(ang - p.HALF_PI)
		g.noFill()
		g.beginShape()
		for (let i = 0; i <= res; i++) {
			const xx = p.map(i, 0, res, x1, x2)
			const yy = p.map(i, 0, res, y1, y2)
			const aa = p.cos(p.map(i, 0, res, a1, a2)) * s
			g.vertex(xx + aa * dx, yy + aa * dy)
		}
		g.endShape()
	}

	// The still's random calls, in the same order: the targets and specks are stored, the rest is
	// drawn once on the top layer
	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		k = p.min(p.width, p.height) / SPACE
		W = p.width / k
		H = p.height / k

		lower = [
			{
				x: W * 0.5,
				y: H * 0.5,
				size: p.max(W, H) * 1.41,
				mul: p.random(0.95, 0.97) + 0.025,
			},
		]
		for (let i = 0; i < 20; i++) {
			let x = p.random(0, W + 120)
			let y = p.random(0, H + 120)
			x -= x % 120
			y -= y % 60
			lower.push({
				x,
				y,
				size: SPACE * p.random(0.2, 0.4),
				mul: p.random(0.91, 0.97),
			})
		}

		specks = []
		for (let i = 0; i < 120; i++) {
			const x = p.random(0, W + 120)
			const y = p.random(0, H + 120)
			const s = p.random(1, 2) * p.random(0.5, 1)
			specks.push({ x, y, s, white: !(p.random(1) < 0.5) })
		}

		upper = []
		for (let i = 0; i < 30; i++) {
			const x = p.random(0, W + 120)
			const y = p.random(0, H + 120)
			upper.push({
				x,
				y,
				size: SPACE * p.random(0.2, 0.4) * 0.25,
				mul: p.random(0.91, 0.97),
			})
		}

		top?.remove()
		const g = p.createGraphics(p.width, p.height)
		g.pixelDensity(p.pixelDensity())
		g.clear()
		top = g
		g.push()
		g.scale(k)

		g.rectMode(p.CENTER)
		for (let i = 0; i < 20; i++) {
			let x = p.random(0, W + 120)
			let y = p.random(0, H + 120)
			x -= x % 120
			y -= y % 60
			x += 60
			y += 30
			const col = 240 * p.floor(p.random(2))
			g.noStroke()
			g.fill(col, 80)
			g.rect(x, y, 34, 19)
			g.fill(col)
			g.rect(x, y, 30, 15)
		}

		g.rectMode(p.CORNER)
		for (let i = 0; i < 20; i++) {
			let x = p.random(0, W + 120)
			let y = p.random(0, H + 120)
			x -= x % 120
			y -= y % 60
			g.noStroke()
			g.fill(p.random(1) < 0.5 ? 240 : 0)
			const cc = 20
			const ss = 120 / cc
			for (let j = 0; j < cc; j++) {
				g.rect(x + ss * j, y, ss * 0.8, 60)
			}
		}

		g.strokeWeight(2)
		for (let i = 0; i < 10; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const d = p.random(70, 100) * 0.9
			const a1 = p.random(p.TAU)
			const a2 = a1 + p.random(3, 7) * p.TAU
			g.stroke(255 * p.floor(p.random(2)))
			lineSine(g, x, y, a1, x + d, y, a2, 2)
		}

		const points: { x: number; y: number }[] = []
		const minDis = p.random(2, 12)
		for (let i = 0; i < 28; i++) {
			let x = p.random(0, W + 120)
			let y = p.random(0, H + 120)
			x -= x % 120
			y -= y % 60
			if (points.every((o) => p.dist(x, y, o.x, o.y) >= minDis)) {
				points.push({ x, y })
			}
		}

		g.stroke(240, 20)
		g.strokeWeight(1)
		for (const [a, b, c] of triangulatePoints(points)) {
			g.fill(p.random(255), p.random(40 * 0.4))
			g.triangle(a.x, a.y, b.x, b.y, c.x, c.y)
		}

		const ctx = g.drawingContext as CanvasRenderingContext2D
		const ss = 80
		for (const center of points) {
			g.noStroke()
			g.fill(250)
			g.ellipse(center.x, center.y, ss * 1.06, ss * 1.06)
			g.fill(rcol())
			g.ellipse(center.x, center.y, ss, ss)

			const dots: Dot[] = []
			for (let j = 0; j < 3000; j++) {
				const a = p.random(p.TAU)
				const r = p.sqrt(p.random(1)) * p.random(1)
				const x = center.x + p.cos(a) * r * ss * 0.5
				const y = center.y + p.sin(a) * r * ss * 0.5
				const s = ss * 0.05 * (1 - r)
				const blocked = dots.some(
					(o) => p.dist(x, y, o.x, o.y) < (s + o.s) * 1.2,
				)
				if (blocked) continue

				const col = p.random(1) < 0.1 ? rcol() : p.color(255)
				const [cr, cg, cb] = [p.red(col), p.green(col), p.blue(col)]
				// Ray fading from the dot towards the center
				const gradient = ctx.createLinearGradient(x, y, center.x, center.y)
				gradient.addColorStop(0, `rgba(${cr},${cg},${cb},${60 / 255})`)
				gradient.addColorStop(1, `rgba(${cr},${cg},${cb},0)`)
				ctx.strokeStyle = gradient
				ctx.lineWidth = s * 0.4
				ctx.beginPath()
				ctx.moveTo(x, y)
				ctx.lineTo(center.x, center.y)
				ctx.stroke()

				g.strokeWeight(s)
				g.stroke(col)
				g.point(x, y)
				dots.push({ x, y, s })
			}
		}
		g.pop()
		ready = true
	}

	// A target with its rings moved out by `shift` rings: the outer disc keeps its size and takes
	// the color of the ring that fills it, and the smaller rings go on one even-odd path
	const target = (
		ctx: CanvasRenderingContext2D,
		t: Target,
		shift: number,
	): void => {
		// Ring j has diameter size * mul^(j - shift) and is black for even j
		const outer = Math.floor(shift)
		ctx.fillStyle = outer % 2 === 0 ? "#000" : "#fff"
		ctx.beginPath()
		ctx.arc(t.x, t.y, t.size * 0.5, 0, Math.PI * 2)
		ctx.fill()
		const rings = new Path2D()
		let s = t.size * t.mul ** (outer + 1 - shift)
		while (s > 1) {
			rings.moveTo(t.x + s * 0.5, t.y)
			rings.arc(t.x, t.y, s * 0.5, 0, Math.PI * 2)
			s *= t.mul
		}
		ctx.fillStyle = outer % 2 === 0 ? "#fff" : "#000"
		ctx.fill(rings, "evenodd")
	}

	p.draw = (): void => {
		if (!ready || !top) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const shift = (loopPhase(p) / (Math.PI * 2)) * RINGS_PER_LOOP
		const d = p.pixelDensity()
		ctx.setTransform(d, 0, 0, d, 0, 0)
		ctx.fillStyle = "rgb(3,3,3)"
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.setTransform(k * d, 0, 0, k * d, 0, 0)
		for (const t of lower) target(ctx, t, shift)
		for (const white of [false, true]) {
			const path = new Path2D()
			for (const d of specks) {
				if (d.white !== white) continue
				path.moveTo(d.x + d.s * 0.5, d.y)
				path.arc(d.x, d.y, d.s * 0.5, 0, Math.PI * 2)
			}
			ctx.fillStyle = white ? "#fff" : "#000"
			ctx.fill(path)
		}
		for (const t of upper) target(ctx, t, shift)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(top.elt as HTMLCanvasElement, 0, 0)
		ctx.setTransform(d, 0, 0, d, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "lains_motion",
	})
}

new p5(sketch)
