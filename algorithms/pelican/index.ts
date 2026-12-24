import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960
// Ring segments are capped: past this count a ring looks the same
const MAX_SEGMENTS = 720

type Point = { x: number; y: number }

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

	const withAlpha = (c: p5.Color | number, alpha: number): p5.Color => {
		const col = typeof c === "number" ? p.color(c) : p.color(c)
		col.setAlpha(alpha)
		return col
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	// Ring between two circles, fading from alp1 on the first to alp2 on the second
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color | number,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = Math.min(
			MAX_SEGMENTS,
			Math.trunc(Math.max(2, p.PI * (Math.max(s1, s2) * 0.2) ** 2)),
		)
		const c1 = withAlpha(col, alp1)
		const c2 = withAlpha(col, alp2)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const ang1 = p.map(i, 0, cc, 0, p.TWO_PI)
			const ang2 = p.map(i + 1, 0, cc, 0, p.TWO_PI)
			const quad: [number, number, p5.Color][] = [
				[x + Math.cos(ang1) * r1, y + Math.sin(ang1) * r1, c1],
				[x + Math.cos(ang2) * r1, y + Math.sin(ang2) * r1, c1],
				[x + Math.cos(ang2) * r2, y + Math.sin(ang2) * r2, c2],
				[x + Math.cos(ang1) * r2, y + Math.sin(ang1) * r2, c2],
			]
			for (const k of [0, 1, 2, 0, 2, 3]) {
				p.fill(quad[k][2])
				p.vertex(quad[k][0], quad[k][1])
			}
		}
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Shapes overlap in draw order, all at z = 0
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.background(240)
		p.push()
		// Top-left origin, then the 960 space centered and scaled to cover the canvas
		const unit = Math.max(p.width, p.height) / SPACE
		p.translate(-p.width / 2, -p.height / 2)
		p.translate((p.width - SPACE * unit) / 2, (p.height - SPACE * unit) / 2)
		p.scale(unit)

		// Pale dotted grid
		p.rectMode(p.CENTER)
		p.noStroke()
		for (let i = 0; i < 400; i++) {
			let x = p.random(-200, SPACE + 230)
			let y = p.random(-200, SPACE + 230)
			const s = 5
			x -= x % 30
			y -= y % 30
			if (p.random(1) < 0.2) {
				p.fill(250)
				p.rect(x, y, s * 5, s * 5)
			}
			p.fill(220)
			p.rect(x, y, s, s)
			p.fill(240)
			p.rect(x, y, s * 0.2, s * 0.2)
		}

		// Eyes
		const points: Point[] = []
		p.noStroke()
		for (let i = 0; i < 60; i++) {
			let x =
				p.random(-0.8, 0.8) * p.random(1.4) * (SPACE * 0.5 + 30) + SPACE * 0.5
			let y =
				p.random(-0.8, 0.8) * p.random(1.4) * (SPACE * 0.5 + 30) + SPACE * 0.5
			let s = SPACE * p.random(0.08, 0.1) * 0.8
			x -= x % 30
			y -= y % 30

			let add = true
			for (const other of points) {
				if (p.dist(x, y, other.x, other.y) < 2) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y })

			s *= 1 + Math.trunc(p.random(0, 10) * p.random(1) * p.random(0.7, 1))

			p.random(1)
			const col = rcol()

			if (p.random(1) < 0.6) {
				p.fill(withAlpha(col, 240))
				p.ellipse(x, y, s, s, 96)
				ring(x, y, s, s * 0.4, rcol(), 20, 0)
				ring(x, y, s, s * 1.6, 0, 22, 0)
			}

			const ang = p.random(p.TWO_PI)
			const des = s * p.random(0.1) * p.random(1)
			const dx = Math.cos(ang) * des
			const dy = Math.cos(ang) * des
			ring(x + dx, y + dy, 0, s * 0.6, 0, 60, 0)
			p.fill(rcol())
			p.ellipse(x, y, s * 0.4, s * 0.4, 96)
			ring(x, y, s * 0.4, s * 0.4 * 0.4, rcol(), 20, 0)

			p.fill(0, 200)
			p.ellipse(x, y, s * 0.1, s * 0.1, 96)
			p.fill(255)
			p.ellipse(x, y, s * 0.02, s * 0.02)
		}

		// Delaunay mesh between the eyes, with a soft white sheen
		p.stroke(0, 14)
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of triangulatePoints(points)) {
			p.fill(255, p.random(60) * p.random(1))
			p.vertex(a.x, a.y)
			p.fill(255, p.random(60) * p.random(1))
			p.vertex(b.x, b.y)
			p.fill(255, p.random(60) * p.random(1))
			p.vertex(c.x, c.y)
		}
		p.endShape()

		const det1 = p.random(0.001) * 10
		const des1 = p.random(10000)
		const det2 = p.random(0.001) * 10
		const des2 = p.random(10000)

		// Fading strings between two points drifting along noise
		for (let i = 0; i < 10; i++) {
			const p1 = { ...points[p.floor(p.random(points.length))] }
			const p2 = { ...points[p.floor(p.random(points.length))] }
			const c1 = rcol()
			rcol()
			const cc = Math.trunc(p.random(80, 200) * p.random(0.5, 1) * 3)
			const vel = p.random(1, 4) * p.random(0.5, 1)
			p.random(60, 220)
			const alp = 200

			for (let j = 0; j < cc; j++) {
				const ang1 = p.noise(des1 + p1.x * det1, des1 + p1.y * det1) * p.TWO_PI
				const ang2 = p.noise(des2 + p2.x * det2, des2 + p2.y * det2) * p.TWO_PI
				p.stroke(withAlpha(c1, p.map(j, 0, cc, alp, 0)))
				p.line(p1.x, p1.y, p2.x, p2.y)
				p1.x += Math.cos(ang1) * vel
				p1.y += Math.sin(ang1) * vel
				p2.x += Math.cos(ang2) * vel
				p2.y += Math.sin(ang2) * vel
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pelican",
	})
}

new p5(sketch)
