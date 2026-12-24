import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }

// Drawn in a 960 x 960 space with the origin top-left, scaled to cover the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(getRandomColor(p, colors))

	// Ring of segments fading from alp1 on the inner diameter s1 to alp2 on s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = Math.trunc(Math.max(4, p.PI * Math.max(s1, s2) * 0.1 * 3))
		const r = p.red(col)
		const g = p.green(col)
		const b = p.blue(col)
		p.push()
		p.noStroke()
		p.beginShape(p.TRIANGLE_STRIP)
		for (let i = 0; i <= cc; i++) {
			const ang = p.map(i, 0, cc, a1, a2)
			p.fill(r, g, b, alp1)
			p.vertex(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1)
			p.fill(r, g, b, alp2)
			p.vertex(x + Math.cos(ang) * r2, y + Math.sin(ang) * r2)
		}
		p.endShape()
		p.pop()
	}

	const snap = (v: number, s: number): number => v - (v % s)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		p.background(rcol())
		const k = p.max(p.width, p.height) / SPACE
		p.push()
		p.translate(-SPACE * k * 0.5, -SPACE * k * 0.5)
		p.scale(k)
		p.noStroke()

		let s = 20
		p.rectMode(p.CENTER)

		// Outlined squares snapped to the grid; their stroke carries over to the cells
		for (let i = 0; i < 200; i++) {
			const x = snap(p.random(SPACE + s), s)
			const y = snap(p.random(SPACE + s), s)
			p.stroke(rcol())
			p.noFill()
			p.rect(x, y, 120, 120)
		}

		for (let j = 0; j < SPACE + s; j += s) {
			for (let i = 0; i < SPACE + s; i += s) {
				if (p.random(1) < 0.1) {
					p.fill(rcol())
					p.rect(i - s * 0.5, j - s * 0.5, 20, 20)
				}
			}
		}

		for (let j = 0; j < SPACE + s; j += s) {
			for (let i = 0; i < SPACE + s; i += s) {
				p.fill(rcol())
				if (p.random(1) < 0.8) p.rect(i, j, 2, 2)
				if (p.random(1) < 0.1) {
					p.fill(rcol())
					p.rect(i, j, 10, 10)
					p.fill(rcol())
					p.rect(i, j, 4, 4)
				}
			}
		}

		const points: Point[] = []
		for (let i = 0; i < 200; i++) {
			const x = snap(p.random(SPACE + s), s)
			const y = snap(p.random(SPACE + s), s)
			if (!points.some((q) => p.dist(x, y, q.x, q.y) < 2)) points.push({ x, y })
		}

		for (const [a, b, c] of triangulatePoints(points)) {
			if (p.random(1) < 0.4) continue
			p.stroke(p.random(1) < 0.5 ? 0 : 255)
			const col = rcol()
			p.beginShape(p.TRIANGLES)
			p.fill(col)
			p.vertex(a.x, a.y)
			p.fill(p.red(col), p.green(col), p.blue(col), p.random(180, 255))
			p.vertex(b.x, b.y)
			p.fill(p.red(col), p.green(col), p.blue(col), p.random(180, 255))
			p.vertex(c.x, c.y)
			p.endShape()
		}

		p.noStroke()
		for (const pt of points) {
			p.fill(rcol())
			p.ellipse(pt.x, pt.y, s * 0.3, s * 0.3)
			p.fill(p.floor(p.random(2)) * 255)
			p.ellipse(pt.x, pt.y, s * 0.1, s * 0.1)
		}

		const black = p.color(0)
		s = 80
		for (let i = 0; i < 80; i++) {
			const x = snap(p.random(SPACE + s), s)
			const y = snap(p.random(SPACE + s), s)
			const ss = s
			p.fill(rcol())
			p.ellipse(x, y, ss - 8, ss - 8)
			arc2(x, y, ss * 0.5 - 8, ss * 2, 0, p.TWO_PI, black, 30, 0)
			arc2(x, y, ss * 0.5 - 8, ss * 0.52, 0, p.TWO_PI, black, 50, 0)
			const inv = p.random(1) < 0.5
			p.fill(inv ? 0 : 255)
			p.ellipse(x, y, ss * 0.5 - 8, ss * 0.5 - 8)

			p.fill(inv ? 255 : 0)
			if (p.random(1) < 0.8) {
				const rot = p.HALF_PI * p.floor(p.random(2))
				const ang = p.random(p.random(p.PI * 0.5), p.random(p.PI * 0.5, p.PI))
				p.arc(
					x,
					y,
					ss * 0.5 - 8,
					ss * 0.5 - 8,
					p.PI * 1.5 - ang + rot,
					p.PI * 1.5 + ang + rot,
					p.CHORD,
				)
			} else {
				p.random(ss * 0.5 - 3)
				p.random(0.2, 0.8)
				rcol()
				const sss = p.random(ss * 0.5 - 3) * p.random(0.2, 0.9)
				p.fill(inv ? 255 : 0)
				p.ellipse(x, y, sss, sss)
			}
		}

		s = 40
		for (let i = 0; i < 80; i++) {
			const x = snap(p.random(SPACE + s), s)
			const y = snap(p.random(SPACE + s), s)
			p.fill(rcol())
			p.ellipse(x, y, s - 8, s - 8)
			p.fill(p.floor(p.random(2)) * 255)
			p.ellipse(x, y, s * 0.4, s * 0.4)
			arc2(x, y, s - 8, s * 2, 0, p.TWO_PI, black, 20, 0)

			if (p.random(1) < 0.1) {
				arc2(x, y, s * 6, s * 5, 0, p.TWO_PI, rcol(), 255, 0)
				arc2(x, y, s * 6, s * 12, 0, p.TWO_PI, black, 20, 0)
				arc2(x, y, s * 6, s * 8, 0, p.TWO_PI, black, 20, 0)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pilones",
	})
}

new p5(sketch)
