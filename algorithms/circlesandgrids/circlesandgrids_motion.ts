import p5 from "p5"
import {
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of circlesandgrids: the same diagonal stripes over and under a field of dots,
// the same grid of colored tiles, and the same white rings around the center. The stripes slide
// down-right by one period per loop, hiding and showing the dots between them, and each ring
// swings slowly around the center on its own rhythm, its crossings with the other rings moving
// with it. At time 0 it is the still's picture; it loops.

// Drawn with 960 units across the short side of the canvas
const REF_SHORT = 960

type Circle = { x: number; y: number; s: number }

type Ring = {
	ang: number
	dis: number
	s: number
	// Swing around the center, in radians, and its phase
	swing: number
	phase: number
}

const sketch = (p: p5) => {
	let seed: number
	let W = REF_SHORT
	let H = REF_SHORT
	let unit = 1
	let str = 0
	let des = 0
	let span = 0
	let rings: Ring[] = []
	// The dots, and the grid with its tiles, drawn once
	let dots: p5.Graphics | null = null
	let grid: p5.Graphics | null = null
	let ready = false

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		build()
	}

	const layer = (current: p5.Graphics | null): p5.Graphics => {
		const g = current ?? p.createGraphics(p.width, p.height)
		if (!current) g.pixelDensity(1)
		g.clear()
		return g
	}

	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / REF_SHORT
		W = p.width / unit
		H = p.height / unit
		span = p.max(W, H)

		str = p.random(12, 180)
		des = p.random(str)

		dots = layer(dots)
		dots.push()
		dots.scale(unit)
		drawCircle(dots, p.random(0.3, 0.6), p.floor(p.random(4, p.random(10, 50))))
		dots.pop()

		const div = p.floor(p.random(2, 40 * p.random(1)))
		const ss = W / div
		const rows = p.ceil(H / ss)

		grid = layer(grid)
		grid.push()
		grid.scale(unit)
		grid.stroke(rcol())
		grid.strokeWeight(1.5)
		for (let i = 0; i <= div; i++) grid.line(i * ss, 0, i * ss, H)
		for (let j = 0; j <= rows; j++) grid.line(0, j * ss, W, j * ss)

		grid.noStroke()
		grid.fill(240)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= div; i++) {
				grid.rect((i + 0.45) * ss, (j + 0.45) * ss, ss * 0.1, ss * 0.1)
			}
		}

		const cc = p.floor(p.random(0.05) * div * rows)
		for (let i = 0; i < cc; i++) {
			let w = p.floor(p.random(1, 5))
			let h = p.floor(p.random(1, 5))
			w = h = p.min(w, h)
			const x = p.floor(p.random(-w, div + 1 - w)) * ss - ss * 0.1
			const y = p.floor(p.random(-h, rows + 1 - h)) * ss - ss * 0.1
			grid.fill(rcol())
			grid.rect(x, y, ss * (w + 0.2), ss * (h + 0.2))
		}
		grid.pop()

		// The rings around the center
		const maxDist = p.random(0.3, 0.8)
		const count = p.floor(p.random(20))
		rings = []
		for (let i = 0; i < count; i++) {
			const ang = p.random(p.TWO_PI)
			const dis = REF_SHORT * p.random(maxDist)
			const s = p.random(REF_SHORT) * p.random(0.2, 1.2)
			rings.push({ ang, dis, s, swing: 0, phase: 0 })
		}

		// Motion only, after every random call of the still
		for (const ring of rings) {
			ring.swing = p.random(0.2, 0.5) * (p.random(1) < 0.5 ? -1 : 1)
			ring.phase = p.random(p.TWO_PI)
		}
		ready = true
	}

	// Diagonal stripes, every 2·str starting at `start`, shifted down-right by `shift`
	const stripes = (start: number, shift: number): void => {
		p.strokeWeight(str * 0.4)
		p.stroke(20)
		for (let i = start - str * 2 + shift; i <= span * 2.5 + str; i += str * 2) {
			p.line(-90, i, i, -90)
		}
	}

	p.draw = (): void => {
		if (!ready || !dots || !grid) return
		const loop = loopPhase(p)
		const shift = (str * 2 * loop) / p.TWO_PI

		p.push()
		p.scale(unit)
		p.background(240)
		stripes(-des, shift)
		p.pop()
		p.image(dots, 0, 0)
		p.push()
		p.scale(unit)
		stripes(-des + str, shift)
		p.pop()
		p.image(grid, 0, 0)

		p.push()
		p.scale(unit)
		drawCircle2(loop)
		p.pop()
	}

	const randomCircles = (maxDist: number, cc: number): Circle[] => {
		const circles: Circle[] = []
		for (let i = 0; i < cc; i++) {
			const ang = p.random(p.TWO_PI)
			const dis = REF_SHORT * p.random(maxDist)
			circles.push({
				x: W / 2 + p.cos(ang) * dis,
				y: H / 2 + p.sin(ang) * dis,
				s: p.random(REF_SHORT) * p.random(0.2, 1.2),
			})
		}
		return circles
	}

	// Dots where pairs of invisible circles cross
	const drawCircle = (g: p5.Graphics, maxDist: number, cc: number): void => {
		const circles = randomCircles(maxDist, cc)
		g.noStroke()
		for (let i = 0; i < circles.length; i++) {
			const act = circles[i]
			for (let j = i + 1; j < circles.length; j++) {
				const aux = circles[j]
				const points = pointsCircle(act, aux)
				if (points) {
					const ss = (aux.s + act.s) * 0.12
					g.fill(rcol())
					g.ellipse(points[0], points[1], ss, ss)
					g.fill(rcol())
					g.ellipse(points[2], points[3], ss, ss)
				}
			}
		}
	}

	// The rings, each at its angle around the center plus its swing, and circles at their crossings
	const drawCircle2 = (loop: number): void => {
		const circles: Circle[] = []
		p.stroke(240)
		p.noFill()
		for (const ring of rings) {
			const ang =
				ring.ang +
				(Math.sin(loop + ring.phase) - Math.sin(ring.phase)) * ring.swing
			const x = W / 2 + p.cos(ang) * ring.dis
			const y = H / 2 + p.sin(ang) * ring.dis
			const s = ring.s
			p.strokeWeight(s * 0.02)
			p.ellipse(x, y, s, s)
			circles.push({ x, y, s })
			p.strokeWeight(s * 0.01)
			p.line(x - s * 0.02, y, x + s * 0.02, y)
			p.line(x, y - s * 0.02, x, y + s * 0.02)
		}

		for (let i = 0; i < circles.length; i++) {
			const act = circles[i]
			for (let j = i + 1; j < circles.length; j++) {
				const aux = circles[j]
				const points = pointsCircle(act, aux)
				if (points) {
					const ss = (aux.s + act.s) * 0.05
					p.strokeWeight(p.max(1, ss * 0.02))
					p.ellipse(points[0], points[1], ss, ss)
					p.ellipse(points[2], points[3], ss, ss)
				}
			}
		}
	}

	// Four colors built in code
	const rcol = (): p5.Color => {
		if (p.random(1) < 0.5) {
			return p.random(1) < 0.5 ? p.color(240, 80, 40) : p.color(240, 10, 200)
		}
		return p.random(1) < 0.5 ? p.color(200, 240, 10) : p.color(10, 240, 200)
	}

	// Intersection points of two circles, or null when they do not cross
	const pointsCircle = (c1: Circle, c2: Circle): number[] | null => {
		const r1 = c1.s * 0.5
		const r2 = c2.s * 0.5
		const a = c2.x - c1.x
		const b = c2.y - c1.y
		const ds = a * a + b * b
		const d = Math.sqrt(ds)
		if (r1 + r2 <= d) return null
		if (d <= Math.abs(r1 - r2)) return null
		const t = Math.sqrt(
			(d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (-d + r1 + r2),
		)
		const k = r1 * r1 - r2 * r2
		const sx1 = 0.5 * (a + (a * k + b * t) / ds) + c1.x
		const sx2 = 0.5 * (a + (a * k - b * t) / ds) + c1.x
		const sy1 = 0.5 * (b + (b * k - a * t) / ds) + c1.y
		const sy2 = 0.5 * (b + (b * k + a * t) / ds) + c1.y
		return [sx1, sy1, sx2, sy2]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "circlesandgrids_motion",
	})
}

new p5(sketch)
