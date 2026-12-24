import p5 from "p5"
import {
	curvePoint,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A crowd under a black sun with rings and red rays, drawn in a 960 x 960 space scaled to the canvas
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = 404532
		generate()
	}

	const person = (x: number, y: number, s: number, col: string): void => {
		p.fill(col)
		p.ellipse(x, y - s * 0.75, s * 0.3, s * 0.3)
		p.ellipse(x, y - s * 0.65, s * 0.2, s * 0.44)
		p.fill(0)
		p.ellipse(x - s * 0.05, y - s * 0.25, s * 0.16 * 0.3, s * 0.5)
		p.ellipse(x + s * 0.05, y - s * 0.25, s * 0.16 * 0.3, s * 0.5)
		const head = s * (1.0 / 7.0)
		p.fill(255)
		p.ellipse(x, y - s + head * 0.5, head, head)
	}

	// Catmull-Rom spline through the inner control points
	const spline = (pts: number[][]): void => {
		p.beginShape()
		for (let i = 0; i + 3 < pts.length; i++) {
			const [a, b, c, d] = pts.slice(i, i + 4)
			for (let k = 0; k <= 20; k++) {
				if (i > 0 && k === 0) continue
				const t = k / 20
				p.vertex(
					curvePoint(a[0], b[0], c[0], d[0], t),
					curvePoint(a[1], b[1], c[1], d[1], t),
				)
			}
		}
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(p.max(p.width, p.height) / 960)
		p.translate(-480, -480)
		const w = 960
		const h = 960
		const ss = w * 0.24

		// Red rays fanning from the horizon
		p.stroke(255, 0, 0, 180)
		p.noFill()
		for (let i = 0; i < 30; i++) {
			const v = i * (1 / 29)
			const x1 = w * p.lerp(0.38 + 0.003, 0.62 - 0.003, v)
			const x2 = w * v
			const cx = (x1 + x2) * 0.5
			p.strokeWeight((1 - Math.sin(v * p.PI)) ** 0.6 * 5)
			spline([
				[x1, 0],
				[x1, h * 0.25],
				[x1, h * 0.6],
				[cx, h * 0.8],
				[x2, h],
				[x2, h],
			])
		}

		p.noStroke()
		const cc = p.floor(p.random(1000, 4000))
		for (let i = 0; i < cc; i++) {
			const vy = (i * (1 / cc)) ** 0.4
			const x = p.random(w)
			const y = h * p.lerp(0.5, 1, vy)
			const s = 18 * (0.2 + vy)
			person(x, y, s, colors[p.floor(p.random(colors.length))])
		}

		// Rings around the sun
		p.noFill()
		p.stroke(0)
		for (let i = 0; i < 30; i++) {
			const v = i * 0.04
			const s = w * p.lerp(0.2, 1.6, v ** 2)
			p.strokeWeight(0.5 + v ** 1.4 * 3)
			p.ellipse(w * 0.5, h * 0.25, s, s)
		}

		p.noStroke()
		p.fill(0)
		p.ellipse(w * 0.5, h * 0.25, ss, ss)
		p.fill(255)
		p.ellipse(w * 0.5, h * 0.25, ss * 0.02, ss * 0.02)

		person(w * 0.35, h * 0.6, h * 0.3, colors[0])
		person(w * 0.5, h * 0.6, h * 0.32, colors[1 % colors.length])
		person(w * 0.65, h * 0.6, h * 0.29, colors[2 % colors.length])
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nude",
	})
}

new p5(sketch)
