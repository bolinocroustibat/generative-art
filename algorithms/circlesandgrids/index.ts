import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960; the short side of the canvas is 960 units
const REF_SHORT = 960

type Circle = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let W = REF_SHORT
	let H = REF_SHORT

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / REF_SHORT
		W = p.width / unit
		H = p.height / unit
		const span = p.max(W, H)

		p.push()
		p.scale(unit)
		p.background(240)

		const str = p.random(12, 180)
		const des = p.random(str)

		p.strokeWeight(str * 0.4)
		p.stroke(20)
		for (let i = -des; i <= span * 2.5 + str; i += str * 2) {
			p.line(-90, i, i, -90)
		}
		drawCircle(p.random(0.3, 0.6), p.floor(p.random(4, p.random(10, 50))))

		p.strokeWeight(str * 0.4)
		p.stroke(20)
		for (let i = -des + str; i <= span * 2.5 + str; i += str * 2) {
			p.line(-90, i, i, -90)
		}

		const div = p.floor(p.random(2, 40 * p.random(1)))
		const ss = W / div
		const rows = p.ceil(H / ss)

		p.stroke(rcol())
		p.strokeWeight(1.5)
		for (let i = 0; i <= div; i++) p.line(i * ss, 0, i * ss, H)
		for (let j = 0; j <= rows; j++) p.line(0, j * ss, W, j * ss)

		p.noStroke()
		p.fill(240)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= div; i++) {
				p.rect((i + 0.45) * ss, (j + 0.45) * ss, ss * 0.1, ss * 0.1)
			}
		}

		const cc = p.floor(p.random(0.05) * div * rows)
		for (let i = 0; i < cc; i++) {
			let w = p.floor(p.random(1, 5))
			let h = p.floor(p.random(1, 5))
			w = h = p.min(w, h)
			const x = p.floor(p.random(-w, div + 1 - w)) * ss - ss * 0.1
			const y = p.floor(p.random(-h, rows + 1 - h)) * ss - ss * 0.1
			p.fill(rcol())
			p.rect(x, y, ss * (w + 0.2), ss * (h + 0.2))
		}

		drawCircle2(p.random(0.3, 0.8), p.floor(p.random(20)))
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
	const drawCircle = (maxDist: number, cc: number): void => {
		const circles = randomCircles(maxDist, cc)
		p.noStroke()
		for (let i = 0; i < circles.length; i++) {
			const act = circles[i]
			for (let j = i + 1; j < circles.length; j++) {
				const aux = circles[j]
				const points = pointsCircle(act, aux)
				if (points) {
					const ss = (aux.s + act.s) * 0.12
					p.fill(rcol())
					p.ellipse(points[0], points[1], ss, ss)
					p.fill(rcol())
					p.ellipse(points[2], points[3], ss, ss)
				}
			}
		}
	}

	const drawCircle2 = (maxDist: number, cc: number): void => {
		const circles: Circle[] = []
		p.stroke(240)
		p.noFill()
		for (let i = 0; i < cc; i++) {
			const ang = p.random(p.TWO_PI)
			const dis = REF_SHORT * p.random(maxDist)
			const x = W / 2 + p.cos(ang) * dis
			const y = H / 2 + p.sin(ang) * dis
			const s = p.random(REF_SHORT) * p.random(0.2, 1.2)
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

	// The original builds its four colors in code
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
			generate()
		},
		algorithmName: "circlesandgrids",
	})
}

new p5(sketch)
