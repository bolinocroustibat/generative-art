import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// vapo: a vaporwave still life. A flat or hatched ground, often a zigzag or wavy horizon fill,
// then circles, squares, triangles and zigzag strokes. The Processing sketch was 960 x 960.

const REF = 960

type Point = { x: number; y: number }

// Processing's curveVertex(): a Catmull-Rom spline through every point but the first and last
const catmullRom = (points: Point[], detail = 10): Point[] => {
	const result: Point[] = []
	for (let i = 1; i < points.length - 2; i++) {
		const p0 = points[i - 1]
		const p1 = points[i]
		const p2 = points[i + 1]
		const p3 = points[i + 2]
		for (let k = i === 1 ? 0 : 1; k <= detail; k++) {
			const t = k / detail
			const t2 = t * t
			const t3 = t2 * t
			result.push({
				x:
					0.5 *
					(2 * p1.x +
						(-p0.x + p2.x) * t +
						(2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
						(-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
				y:
					0.5 *
					(2 * p1.y +
						(-p0.y + p2.y) * t +
						(2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
						(-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
			})
		}
	}
	return result
}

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

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// A palette color other than the given ones (gives up after a while on small palettes)
	const rcolExcept = (...avoid: string[]): string => {
		let col = rcol()
		for (let k = 0; k < 100 && avoid.includes(col); k++) col = rcol()
		return col
	}

	// Zigzag points; smooth ones go through a spline like curveVertex()
	const zigzag = (
		x0: number,
		y0: number,
		cc: number,
		dx: number,
		dy: number,
		sx: number,
		sy: number,
		smo: boolean,
	): Point[] => {
		const pts: Point[] = []
		let xx = x0
		let yy = y0
		for (let j = 0; j < cc; j++) {
			if (j % 2 === 0) pts.push({ x: xx - sx, y: yy - sy })
			else pts.push({ x: xx + sx, y: yy + sy })
			xx += dx
			yy += dy
		}
		return smo ? catmullRom(pts) : pts
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / REF
		const W = p.width / unit
		const H = p.height / unit

		const back = rcol()
		let back2 = ""
		p.background(back)
		p.push()
		p.scale(unit)
		p.strokeCap(p.SQUARE)
		p.rectMode(p.CENTER)
		p.strokeWeight(1)

		if (p.random(1) < 0.5) {
			const sep = p.random(4, 60)
			const col = p.color(rcolExcept(back))
			col.setAlpha(p.random(1) < 0.5 ? 120 : p.random(120))
			p.stroke(col)
			p.strokeWeight(sep * p.random(0.5) * p.random(1))
			for (let i = -p.random(sep); i < W + H; i += sep) {
				p.line(-2, i, i, -2)
			}
		}

		if (p.random(1) < 0.8) {
			const diag = p.dist(0, 0, W, H)
			const col = rcolExcept(back)
			const col2 = rcolExcept(back, col)
			back2 = col

			const amp = p.random(180)
			const cc = p.floor(p.random(2, 20)) * 2 + 1
			const des = (diag / cc) * 2
			const smo = p.random(1) < 0.6
			p.noStroke()
			// Outlined with the hatching's weight, as the original never resets it
			if (p.random(1) < 0.4) p.stroke(col2)
			p.fill(col)
			p.push()
			p.translate(W * p.random(0.16, 0.5), H * p.random(0.16, 0.5))
			p.rotate(p.random(p.TWO_PI))
			// The original's first vertex is lost to a second beginShape()
			p.beginShape()
			for (const pt of zigzag(-diag, 0, cc, des, 0, 0, amp, smo))
				p.vertex(pt.x, pt.y)
			p.vertex(diag, 0)
			p.vertex(diag, diag)
			p.vertex(-diag, diag)
			p.endShape()
			p.pop()
		}

		const c = p.floor(p.random(8, 32))
		const ms = p.map(c, 8, 32, 0.3, 0.18)
		for (let i = 0; i < c; i++) {
			const x = p.random(W)
			const y = p.random(H)
			let s = REF * p.random(ms * 0.25, ms * 1.4) * p.random(0.6, 1)
			if (p.random(1) < 0.5) s *= p.random(0.2, 1)
			const col = rcolExcept(back, back2)
			const col2 = rcolExcept(back, back2, col)
			const rnd = p.floor(p.random(4))

			if (rnd === 0) {
				p.noStroke()
				// A stroke the original never draws (random(1) < 0.0)
				p.random(1)
				p.fill(col)
				p.ellipse(x, y, s, s)
			}
			if (rnd === 1) {
				p.noStroke()
				if (p.random(1) < 0.5) {
					p.stroke(col2)
					p.strokeWeight(s * p.random(0.01, 0.3))
				}
				p.fill(col)
				p.push()
				p.translate(x, y)
				p.rotate(p.random(p.TWO_PI))
				p.rect(0, 0, s, s)
				p.pop()
			}
			if (rnd === 2) {
				p.noStroke()
				// A stroke the original never draws (random(1) < 0.0)
				p.random(1)
				p.fill(col)
				p.beginShape()
				const da = p.TWO_PI / 3
				const aa = p.random(p.TWO_PI)
				for (let j = 0; j < 3; j++) {
					const a = p.random(p.random(0.5), 1) * s
					p.vertex(x + p.cos(aa + da * j) * a, y + p.sin(aa + da * j) * a)
				}
				p.endShape(p.CLOSE)
			}
			if (rnd === 3) {
				const r = s * 2
				const ang = p.random(p.TWO_PI)
				p.stroke(col)
				p.strokeWeight(s * p.random(0.095, 0.12))
				let amp = p.random(0.2) * p.random(1)
				if (amp < 0.04) {
					p.line(
						x - p.cos(ang) * r,
						y - p.sin(ang) * r,
						x + p.cos(ang) * r,
						y + p.sin(ang) * r,
					)
				} else {
					p.noFill()
					const cc = p.floor(p.random(2, 8)) * 2 + 1
					const smo = p.random(1) < 0.6
					if (smo) amp *= 1.5
					const des = r / cc
					const pts = zigzag(
						x - p.cos(ang) * r,
						y - p.sin(ang) * r,
						cc,
						p.cos(ang) * des,
						p.sin(ang) * des,
						p.cos(ang + p.PI / 2) * r * amp,
						p.sin(ang + p.PI / 2) * r * amp,
						smo,
					)
					p.beginShape()
					for (const pt of pts) p.vertex(pt.x, pt.y)
					p.endShape()
				}
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "vapo",
	})
}

new p5(sketch)
