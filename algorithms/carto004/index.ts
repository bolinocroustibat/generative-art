import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// The Processing sketch was 960 x 960 with 32 x 32 square cells
		const span = p.min(p.width, p.height)
		const u = span / 960
		// Processing truncates these sizes to whole pixels of the 960 px canvas
		const px = (v: number): number => p.floor(v / u) * u

		// lerpColor(rcol(), 220, 0.2) lerps toward the int 220, a transparent blue
		const back = getRandomColor(p, colors)
		p.background(
			p.red(back) * 0.8,
			p.green(back) * 0.8,
			p.blue(back) * 0.8 + 220 * 0.2,
		)
		p.noStroke()
		p.rectMode(p.CENTER)
		const cc = 32
		const ss = span / cc
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cols; i++) {
				p.fill(0, 20)
				p.rect(i * ss, j * ss, px(ss * 1.02), px(ss * 1.02))
				p.fill(230, 80)
				p.rect(i * ss, j * ss, px(ss * 0.3), px(ss * 0.3))
			}
		}

		const sub = 5
		const des = p.random(1)
		const det = p.random(0.01)
		const ns = ss / sub
		for (let j = 0; j <= rows * sub; j++) {
			for (let i = 0; i <= cols * sub; i++) {
				p.fill(0, 40)
				const s2 = px(ns * 0.4 * p.noise(des + det * i, des + det * j))
				if (s2 > 0) p.rect(i * ns, j * ns, s2, s2)
				// The original redraws a grid dot here, at cell (i, j), on every pass
				if (i <= cols && j <= rows) {
					p.fill(230)
					p.rect(i * ss, j * ss, px(ss * 0.1), px(ss * 0.1))
				}
			}
		}

		p.fill(255, 40)
		rects(ss / sub, (ss / sub) * 0.1, 100)

		const half = 0.5 * u
		for (let j = 0; j < 100; j++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % ss
			y -= y % ss

			p.strokeWeight(ss * 0.04)
			p.stroke(80)
			p.strokeCap(p.ROUND)
			for (let i = 0; i < cc * cc * 0.04; i++) {
				const ax = x
				const ay = y
				if (p.random(1) < 0.5) {
					x += ss * (1 - p.floor(p.random(2)) * 2)
					y += ss * (1 - p.floor(p.random(2)) * 2)
				}
				p.line(x + half, y + half, ax + half, ay + half)
			}
		}

		for (let i = 0; i < 6; i++) {
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			xx -= xx % ss
			yy -= yy % ss
			p.noStroke()
			arc2(xx + half, yy + half, ss * 0.2, ss, getRandomColor(p, colors), 80, 0)
		}

		for (let i = 0; i < 80; i++) {
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			xx -= xx % ss
			yy -= yy % ss
			const s3 = ss * p.floor(p.random(1, p.random(1, 8)))
			p.fill(getRandomColor(p, colors))
			diamont(xx + half, yy + half, s3)
			if (p.random(1) < 0.2) {
				p.fill(getRandomColor(p, colors))
				diamont(xx + half, yy + half, s3 - 8 * u)
			}
			if (p.random(1) < 0.2) {
				p.fill(getRandomColor(p, colors))
				p.ellipse(xx + half, yy + half, s3 * 0.2, s3 * 0.2)
			}
		}

		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cols; i++) {
				p.fill(230, 220)
				p.rect(i * ss, j * ss, px(ss * 0.04), px(ss * 0.04))
			}
		}

		const boxes: Rect[] = [
			{
				x: p.width / 2,
				y: p.height / 2,
				w: p.width - ss * 2,
				h: p.height - ss * 2,
			},
		]
		const subs = p.floor(p.random(8, 91))
		for (let i = 0; i < subs; i++) {
			const ind = p.floor(p.random(boxes.length))
			const r = boxes[ind]
			const ww = p.floor(r.w / ss)
			const hh = p.floor(r.h / ss)
			if (ww <= 2 || hh <= 2) continue
			const w1 = p.floor(p.random(1, ww - 1))
			const h1 = p.floor(p.random(1, hh - 1))
			const w2 = ww - w1
			const h2 = hh - h1
			boxes.push({
				x: r.x - r.w * 0.5 + w1 * ss * 0.5,
				y: r.y - r.h * 0.5 + h1 * ss * 0.5,
				w: w1 * ss,
				h: h1 * ss,
			})
			boxes.push({
				x: r.x + r.w * 0.5 - w2 * ss * 0.5,
				y: r.y - r.h * 0.5 + h1 * ss * 0.5,
				w: w2 * ss,
				h: h1 * ss,
			})
			boxes.push({
				x: r.x + r.w * 0.5 - w2 * ss * 0.5,
				y: r.y + r.h * 0.5 - h2 * ss * 0.5,
				w: w2 * ss,
				h: h2 * ss,
			})
			boxes.push({
				x: r.x - r.w * 0.5 + w1 * ss * 0.5,
				y: r.y + r.h * 0.5 - h2 * ss * 0.5,
				w: w1 * ss,
				h: h2 * ss,
			})
			boxes.splice(ind, 1)
		}

		p.strokeWeight(2 * u)
		for (const r of boxes) {
			if (p.random(1) < 0.3) continue
			const col = getRandomColor(p, colors)
			col.setAlpha(20 * p.random(1))
			p.fill(col)
			p.stroke(255, 80)
			p.rect(r.x, r.y, r.w - u, r.h - u, 6 * u)
			p.stroke(0)
			p.rect(r.x, r.y, r.w, r.h)
			p.noStroke()
			p.fill(255, 80)
			p.ellipse(r.x + half, r.y + half, ss * 0.5, ss * 0.5)
			const dd = p.dist(0, 0, r.w, r.h)
			arc2(r.x, r.y, dd * 0.8, dd, p.color(255), 50, 0)
		}
	}

	const diamont = (x: number, y: number, s: number): void => {
		p.beginShape()
		p.vertex(x - s * 0.5, y)
		p.vertex(x, y - s * 0.5)
		p.vertex(x + s * 0.5, y)
		p.vertex(x, y + s * 0.5)
		p.endShape(p.CLOSE)
	}

	const rects = (grid: number, ss: number, cc: number): void => {
		for (let i = 0; i < cc; i++) {
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			xx -= xx % grid
			yy -= yy % grid
			p.rect(xx, yy, ss, ss)
		}
	}

	// Full ring between diameters s1 (alpha alp1) and s2 (alpha alp2), with a linear fade
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = Math.abs(s1) * 0.5
		const r2 = Math.abs(s2) * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const rgba = (alpha: number): string =>
			`rgba(${p.red(col)},${p.green(col)},${p.blue(col)},${alpha / 255})`
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(r1 < r2 ? alp2 : alp1))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TWO_PI)
		if (inner > 0) ctx.arc(x, y, inner, p.TWO_PI, 0, true)
		ctx.fill()
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "carto004",
	})
}

new p5(sketch)
