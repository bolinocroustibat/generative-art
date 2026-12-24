import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulate,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const SPACE = 960

type Point = { x: number; y: number }
type Rect = { x: number; y: number; w: number; h: number }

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
		p.background(rcol())

		const k = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)

		p.noStroke()
		for (let i = 0; i < 200; i++) {
			p.fill(withAlpha(rcol(), p.random(180, 255)))
			const s = p.random(1, 3) * p.random(0.5, 1)
			p.ellipse(p.random(SPACE), p.random(SPACE), s, s)
		}

		// Dust: tiny translucent white specks
		p.fill(255, 30)
		for (let i = 0; i < 200000; i++) {
			const s = p.random(1, 5) * 0.2 * p.random(1)
			const x = p.random(SPACE)
			const y = p.random(SPACE)
			p.rect(x - s / 2, y - s / 2, s, s)
		}

		const bb = 10
		const cc = p.floor(p.random(10, 22))
		const ss = (SPACE - bb * 2) / cc

		p.stroke(255, 20)
		p.strokeWeight(0.11)
		for (let i = 0; i <= cc * 10; i++) {
			p.line(bb + ss * i * 0.1, bb, bb + ss * i * 0.1, SPACE - bb)
			p.line(bb, bb + ss * i * 0.1, SPACE - bb, bb + ss * i * 0.1)
		}
		p.strokeWeight(1)
		for (let i = 0; i <= cc; i++) {
			p.line(bb + ss * i, bb, bb + ss * i, SPACE - bb)
			p.line(bb, bb + ss * i, SPACE - bb, bb + ss * i)
		}

		// Recursive subdivision of the grid
		const rects: Rect[] = [{ x: 0, y: 0, w: cc, h: cc }]
		for (let i = 0; i < 30; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			if (r.w === 1 || r.h === 1) continue
			const nw = p.floor(p.random(1, r.w))
			const nh = p.floor(p.random(1, r.h))
			rects.push({ x: r.x, y: r.y, w: nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y + nh, w: r.w - nw, h: r.h - nh })
			rects.push({ x: r.x, y: r.y + nh, w: nw, h: r.h - nh })
			rects.splice(ind, 1)
		}
		p.rectMode(p.CORNER)
		for (const r of rects) {
			p.fill(withAlpha(rcol(), p.random(255) * p.random(0.6, 1)))
			p.rect(bb + r.x * ss + 2, bb + r.y * ss + 2, r.w * ss - 4, r.h * ss - 4)
		}

		const cell = (): number => bb + (p.floor(p.random(cc)) + 0.5) * ss

		const agents: Point[] = []
		for (let i = 0; i < p.pow(cc * 1.2, 0.8); i++) {
			const xx = cell()
			const yy = cell()
			let add = true
			for (const o of agents) {
				if (p.dist(xx, yy, o.x, o.y) < ss) {
					add = false
					break
				}
			}
			if (add) agents.push({ x: xx, y: yy })
		}

		p.rectMode(p.CENTER)
		for (let i = 0; i < p.pow(cc, 1.4); i++) {
			const xx = cell()
			const yy = cell()
			p.fill(rcol())
			p.rect(xx, yy, ss * 0.08, ss * 0.08)
		}

		const points: Point[] = []
		for (let i = 0; i < p.pow(cc, 1.4); i++) {
			const xx = cell()
			const yy = cell()
			points.push({ x: xx, y: yy })
		}

		for (const a of agents) {
			p.stroke(0, 5)
			p.fill(withAlpha(rcol(), 20))
			p.ellipse(a.x, a.y, ss * 4, ss * 4)
		}

		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const xx = bb + ss * (i + 0.5)
				const yy = bb + ss * (j + 0.5)
				p.noStroke()
				p.fill(255, 16)
				p.rect(xx, yy, ss * 0.06, ss * 0.06)
				p.fill(255, 80)
				p.rect(xx, yy, ss * 0.012, ss * 0.012)
				p.noFill()
				p.stroke(255, p.random(60))
				p.rect(xx, yy, ss * 0.8, ss * 0.8)
				if (p.random(1) < 0.2) p.ellipse(xx, yy, ss * 0.2, ss * 0.2)
			}
		}

		for (const pt of points) {
			p.noStroke()
			p.fill(0, 30)
			p.rect(pt.x + 0.5, pt.y + 0.5, ss * 0.8, ss * 0.8)
			p.fill(withAlpha(rcol(), 200))
			p.rect(pt.x, pt.y, ss * 0.8, ss * 0.8)
			p.fill(withAlpha(rcol(), 200))
			p.rect(pt.x, pt.y, ss * 0.2, ss * 0.2)
			p.fill(255)
			p.ellipse(pt.x, pt.y, ss * 0.02, ss * 0.02)

			p.stroke(255, 240, 245, 40)
			p.strokeWeight(0.4)
			for (const a of agents) {
				if (p.dist(pt.x, pt.y, a.x, a.y) < 220) p.line(pt.x, pt.y, a.x, a.y)
			}
		}

		p.stroke(250, 6)
		for (const [a, b, c] of triangulate(agents)) {
			p.fill(withAlpha(rcol(), p.random(12)))
			p.triangle(
				agents[a].x,
				agents[a].y,
				agents[b].x,
				agents[b].y,
				agents[c].x,
				agents[c].y,
			)
		}

		p.noStroke()
		for (const a of agents) {
			p.fill(0)
			p.ellipse(a.x, a.y, ss * 0.9, ss * 0.9)
			p.fill(rcol())
			p.ellipse(a.x, a.y, ss * 0.8, ss * 0.8)
			p.fill(255)
			p.ellipse(a.x, a.y, ss * 0.12, ss * 0.12)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "dadano",
	})
}

new p5(sketch)
