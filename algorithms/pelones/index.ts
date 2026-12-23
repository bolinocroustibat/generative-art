import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Disc = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	// The Processing sketch was 960 x 960
	let unit = 1
	// The drawing runs over several frames, one chunk per frame
	let steps: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.canvas.dataset.done = "false"
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	p.draw = (): void => {
		if (!steps) return
		if (steps.next().done) {
			steps = null
			p.noLoop()
			// Marks the canvas so captures can wait for the complete image
			ctx.canvas.dataset.done = "true"
		}
	}

	const generate = (): void => {
		steps = paint()
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	function* paint(): Generator<void> {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960
		p.strokeWeight(unit)

		p.background(getRandomColor(p, colors))

		const margin = 50 * unit
		const pts: { x: number; y: number }[] = []
		for (let i = 0; i < 1000; i++) {
			pts.push({
				x: p.random(-margin, p.width + margin),
				y: p.random(-margin, p.height + margin),
			})
		}
		const maxDis = 50 * unit
		p.stroke(255, 30)
		for (let i = 0; i < pts.length; i++) {
			const p1 = pts[i]
			const s = p.random(2) * unit
			p.fill(255)
			p.ellipse(p1.x, p1.y, s, s)
			for (let j = i + 1; j < pts.length; j++) {
				const p2 = pts[j]
				if (p.dist(p1.x, p1.y, p2.x, p2.y) < maxDis) {
					p.line(p1.x, p1.y, p2.x, p2.y)
				}
			}
		}

		// Vertical gradient veil, like the original's two-color quad
		p.noStroke()
		const top = getRandomColor(p, colors)
		const topAlpha = p.random(240)
		const bottom = getRandomColor(p, colors)
		const bottomAlpha = p.random(240)
		const gradient = ctx.createLinearGradient(0, 0, 0, p.height)
		gradient.addColorStop(0, rgba(top, topAlpha))
		gradient.addColorStop(1, rgba(bottom, bottomAlpha))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.restore()

		yield
		yield* olas()
		balls()
		yield

		p.noStroke()
		p.fill(0)
		const det = p.random(0.1) / unit
		const des = p.random(1000)
		// 40 000 dots on a 960 x 960 canvas, same density on any aspect ratio
		const dots = p.round(
			(40000 * p.width * p.height) / (960 * 960 * unit * unit),
		)
		// All dots share one fill: draw them as one path
		ctx.save()
		ctx.fillStyle = "#000"
		ctx.beginPath()
		for (let i = 0; i < dots; i++) {
			const xx = p.random(p.width)
			const yy = p.random(p.height)
			const ss = p.random(2) * p.noise(des + xx * det, des + yy * det) * unit
			ctx.moveTo(xx + ss * 0.5, yy)
			ctx.arc(xx, yy, ss * 0.5, 0, Math.PI * 2)
		}
		ctx.fill()
		ctx.restore()
	}

	function* olas(): Generator<void> {
		const points: Disc[] = []
		for (let i = 0; i < 120; i++) {
			points.push({
				x: p.random(p.width),
				y: p.random(p.height),
				s: p.width * p.random(0.4) * p.random(1),
			})
		}

		// The original masks the strokes with an offscreen image of the discs
		// drawn at half position and half size
		const w = p.ceil(p.width)
		const h = p.ceil(p.height)
		const mask = new Uint8Array(w * h)
		for (const d of points) {
			const cx = d.x * 0.5
			const cy = d.y * 0.5
			const r = d.s * 0.25
			const x0 = p.max(0, p.floor(cx - r))
			const x1 = p.min(w - 1, p.ceil(cx + r))
			const y0 = p.max(0, p.floor(cy - r))
			const y1 = p.min(h - 1, p.ceil(cy + r))
			for (let y = y0; y <= y1; y++) {
				for (let x = x0; x <= x1; x++) {
					const dx = x + 0.5 - cx
					const dy = y + 0.5 - cy
					if (dx * dx + dy * dy <= r * r) mask[y * w + x] = 1
				}
			}
		}
		const inside = (x: number, y: number): boolean => {
			const ix = Math.floor(x)
			const iy = Math.floor(y)
			if (ix < 0 || iy < 0 || ix >= w || iy >= h) return false
			return mask[iy * w + ix] === 1
		}

		const det = (p.random(0.02) * p.random(0.2, 1)) / unit
		const des = p.random(1000)
		const det2 = (p.random(0.03) * p.random(0.2, 1)) / unit
		const des2 = p.random(1000)

		p.noStroke()
		p.fill("#F0EEEB")
		for (const d of points) {
			p.ellipse(d.x, d.y, d.s + 4 * unit, d.s + 4 * unit)
		}

		p.stroke(0, 60)
		const count = p.round(
			(40000 * p.width * p.height) / (960 * 960 * unit * unit),
		)
		for (let i = 0; i < count; i++) {
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			const col = getRandomColor(p, colors)
			col.setAlpha(120)
			p.fill(col)
			p.beginShape()
			p.vertex(xx, yy)
			for (let j = 0; j < 20; j++) {
				const res = p.noise(des2 + xx * det2, des2 + yy * det2) ** 4 * p.PI * 8
				const ang = p.noise(des + xx * det, des + yy * det) * p.TAU * res
				xx += p.cos(ang) * unit
				yy += p.sin(ang) * unit
				if (!inside(xx, yy)) break
				p.vertex(xx, yy)
			}
			p.endShape()
			if (i % 4000 === 3999) yield
		}

		p.noStroke()
		const white = p.color(255)
		for (const d of points) {
			ring(d.x, d.y, d.s + 4 * unit, d.s * 0.4, white, 20, 0)
		}
	}

	const balls = (): void => {
		const cc = p.floor(p.random(20, 120) * 0.2)
		const points: Disc[] = []
		for (let i = 0; i < cc; i++) {
			points.push({
				x: p.random(p.width),
				y: p.random(p.height),
				s: p.width * p.random(0.2),
			})
		}

		for (const d of points) {
			ring(d.x, d.y, d.s, d.s * 1.2, getRandomColor(p, colors), 140, 0)
			ring(d.x, d.y, d.s, d.s * 3, getRandomColor(p, colors), 40, 0)
		}

		const white = p.color(255)
		for (const d of points) {
			const xx = d.x
			const yy = d.y
			const ss = d.s
			// Arc lengths are in Processing pixels
			const res = p.floor((ss / unit) * p.PI)

			p.noStroke()
			ring(xx, yy, ss * 0.4, ss * 0.96, white, 0, 40)
			p.noFill()
			p.stroke(0, 200)
			let j = 0
			while (j < res) {
				const vel = p.random(1, 5)
				if (p.random(1) < 0.5) {
					const a1 = p.map(j, 0, res, 0, p.TAU)
					const a2 = p.map(j + vel, 0, res, 0, p.TAU)
					p.arc(xx, yy, ss, ss, a1, a2)
				}
				j += vel
			}
			p.noStroke()
			ring(xx, yy, ss * 0.2, ss * 0.26, white, 255, 255)
			const col = getRandomColor(p, colors)
			col.setAlpha(240)
			p.fill(col)
			p.ellipse(xx, yy, ss * 0.2, ss * 0.2)

			p.noFill()
			for (let k = 0; k < 10; k++) {
				const val = p.map(k + 1, 0, 10, 0, 1)
				const s = ss * (1 + val * (ss / unit) * 0.02)
				p.stroke(255, 80 * (1 - val))
				p.ellipse(xx, yy, s, s)
			}
		}
	}

	const rgba = (col: p5.Color, alpha: number): string => {
		return `rgba(${p.red(col)},${p.green(col)},${p.blue(col)},${alpha / 255})`
	}

	// Annulus whose alpha goes from alp1 at diameter s1 to alp2 at diameter s2
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2) return
		const inner = p.min(r1, r2)
		const outer = p.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, Math.PI * 2)
		if (inner > 0) ctx.arc(x, y, inner, 0, Math.PI * 2, true)
		ctx.fill()
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pelones",
	})
}

new p5(sketch)
