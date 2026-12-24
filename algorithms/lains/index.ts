import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

// Drawn in a space 960 units across its shorter side, scaled to the canvas
const SPACE = 960

type Dot = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let W = SPACE
	let H = SPACE

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const rings = (x: number, y: number, size: number, mul: number): void => {
		let s = size
		let inv = true
		p.noStroke()
		while (s > 1) {
			p.fill(inv ? 0 : 255)
			p.ellipse(x, y, s, s)
			inv = !inv
			s *= mul
		}
	}

	const lineSine = (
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
		p.noFill()
		p.beginShape()
		for (let i = 0; i <= res; i++) {
			const xx = p.map(i, 0, res, x1, x2)
			const yy = p.map(i, 0, res, y1, y2)
			const aa = p.cos(p.map(i, 0, res, a1, a2)) * s
			p.vertex(xx + aa * dx, yy + aa * dy)
		}
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const k = p.min(p.width, p.height) / SPACE
		W = p.width / k
		H = p.height / k

		p.push()
		p.scale(k)
		p.background(3)

		rings(W * 0.5, H * 0.5, p.max(W, H) * 1.41, p.random(0.95, 0.97) + 0.025)

		for (let i = 0; i < 20; i++) {
			let x = p.random(0, W + 120)
			let y = p.random(0, H + 120)
			x -= x % 120
			y -= y % 60
			rings(x, y, SPACE * p.random(0.2, 0.4), p.random(0.91, 0.97))
		}

		for (let i = 0; i < 120; i++) {
			const x = p.random(0, W + 120)
			const y = p.random(0, H + 120)
			const s = p.random(1, 2) * p.random(0.5, 1)
			p.fill(p.random(1) < 0.5 ? 0 : 255)
			p.ellipse(x, y, s, s)
		}

		for (let i = 0; i < 30; i++) {
			const x = p.random(0, W + 120)
			const y = p.random(0, H + 120)
			rings(x, y, SPACE * p.random(0.2, 0.4) * 0.25, p.random(0.91, 0.97))
		}

		p.rectMode(p.CENTER)
		for (let i = 0; i < 20; i++) {
			let x = p.random(0, W + 120)
			let y = p.random(0, H + 120)
			x -= x % 120
			y -= y % 60
			x += 60
			y += 30
			const col = 240 * p.floor(p.random(2))
			p.noStroke()
			p.fill(col, 80)
			p.rect(x, y, 34, 19)
			p.fill(col)
			p.rect(x, y, 30, 15)
		}

		p.rectMode(p.CORNER)
		for (let i = 0; i < 20; i++) {
			let x = p.random(0, W + 120)
			let y = p.random(0, H + 120)
			x -= x % 120
			y -= y % 60
			p.noStroke()
			p.fill(p.random(1) < 0.5 ? 240 : 0)
			const cc = 20
			const ss = 120 / cc
			for (let j = 0; j < cc; j++) {
				p.rect(x + ss * j, y, ss * 0.8, 60)
			}
		}

		p.strokeWeight(2)
		for (let i = 0; i < 10; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const d = p.random(70, 100) * 0.9
			const a1 = p.random(p.TAU)
			const a2 = a1 + p.random(3, 7) * p.TAU
			p.stroke(255 * p.floor(p.random(2)))
			lineSine(x, y, a1, x + d, y, a2, 2)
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

		p.stroke(240, 20)
		p.strokeWeight(1)
		for (const [a, b, c] of triangulatePoints(points)) {
			p.fill(p.random(255), p.random(40 * 0.4))
			p.triangle(a.x, a.y, b.x, b.y, c.x, c.y)
		}

		const ctx = p.drawingContext as CanvasRenderingContext2D
		const ss = 80
		for (const center of points) {
			p.noStroke()
			p.fill(250)
			p.ellipse(center.x, center.y, ss * 1.06, ss * 1.06)
			p.fill(rcol())
			p.ellipse(center.x, center.y, ss, ss)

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

				p.strokeWeight(s)
				p.stroke(col)
				p.point(x, y)
				dots.push({ x, y, s })
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lains",
	})
}

new p5(sketch)
