import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const SPACE = 960

type Point = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)

		const k = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)

		const bb = p.random(20, 50)
		p.noStroke()
		const points: Point[] = []
		for (let i = 0; i < 90; i++) {
			const ss = p.floor(p.random(10, p.random(20, 50))) * 10
			let xx = p.random(bb + ss * 0.5, SPACE - bb - ss * 0.5)
			let yy = p.random(bb + ss * 0.5, SPACE - bb - ss * 0.5)
			xx -= xx % 10
			yy -= yy % 10
			const col = rcol()
			p.random(40, 50) // keeps the random sequence of an unused alpha
			p.fill(withAlpha(col, 250))
			if (p.random(1) < 0.2) p.ellipse(xx, yy, ss * 0.5, ss * 0.5)
			p.fill(255, 180)
			p.ellipse(xx, yy, ss * 0.11, ss * 0.11)
			p.fill(rcol())
			p.ellipse(xx, yy, ss * 0.1, ss * 0.1)
			p.fill(rcol())
			p.ellipse(xx, yy, ss * 0.02, ss * 0.02)
			points.push({ x: xx, y: yy })
		}

		for (let i = 0; i < 20; i++) {
			const p1 = points[p.floor(p.random(points.length))]
			const p2 = points[p.floor(p.random(points.length))]
			p.noFill()
			p.stroke(rcol())
			lineNoise(p1.x, p1.y, p2.x, p2.y)
		}
		p.pop()
	}

	// A noise walk, rotated and scaled so that it joins the two points
	const lineNoise = (x1: number, y1: number, x2: number, y2: number): void => {
		const lar = p.floor(p.dist(x1, y1, x2, y2))
		const newAng = p.atan2(y2 - y1, x2 - x1)
		let ix = 0
		let iy = 0
		const det = p.random(0.01)
		const des = p.random(1000)
		const walk: Point[] = [{ x: ix, y: iy }]
		for (let k = 0; k < lar; k++) {
			const ang =
				(simplexNoise(des + ix * det, des + iy * det) * 2 - 1) * p.PI * 3.8
			ix += p.cos(ang)
			iy += p.sin(ang)
			walk.push({ x: ix, y: iy })
		}
		const last = walk[walk.length - 1]
		const ang = p.atan2(last.y, last.x)
		const dis = p.dist(0, 0, last.x, last.y)
		const rot = -ang + newAng
		const mult = dis > 0 ? lar / dis : 0
		const cr = p.cos(rot)
		const sr = p.sin(rot)

		p.strokeWeight(p.random(1, p.random(1, 6)))
		// Consecutive points are joined in pairs, leaving gaps between pairs
		for (let k = 0; k + 1 < walk.length; k += 2) {
			const a = walk[k]
			const b = walk[k + 1]
			p.line(
				x1 + (a.x * cr - a.y * sr) * mult,
				y1 + (a.x * sr + a.y * cr) * mult,
				x1 + (b.x * cr - b.y * sr) * mult,
				y1 + (b.x * sr + b.y * cr) * mult,
			)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "curvinas",
	})
}

new p5(sketch)
