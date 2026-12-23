import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Circle = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// The Processing sketch was 960 x 960
		const unit = p.min(p.width, p.height) / 960

		const back = getRandomColor(p, colors)
		const grad = getRandomColor(p, colors)
		p.background(back)

		const circles: Circle[] = []
		for (let i = 0; i < 1000000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(20, 260) * unit
			let add = true
			for (const c of circles) {
				const min = (s + c.s) * 0.55
				const dx = x - c.x
				const dy = y - c.y
				if (dx * dx + dy * dy < min * min) {
					add = false
					break
				}
			}
			if (add) circles.push({ x, y, s })
		}

		p.noStroke()
		for (const c of circles) {
			ring(c.x, c.y, 0, c.s, grad, 20, 0)
		}

		p.noFill()
		const sha = p.lerpColor(back, p.color(20), 0.1)
		const off = 2 * unit
		const sameAsBack = (col: p5.Color): boolean =>
			p.red(col) === p.red(back) &&
			p.green(col) === p.green(back) &&
			p.blue(col) === p.blue(back)
		for (const c of circles) {
			const ss = c.s * 0.5
			let col = getRandomColor(p, colors)
			// Avoids an endless loop when the palette has a single color
			for (let t = 0; t < 100 && sameAsBack(col); t++) {
				col = getRandomColor(p, colors)
			}
			const cc = p.floor(p.random(3, 13))
			const da = p.TWO_PI / cc
			const a = p.random(p.TAU)
			const r1 = ss * 0.5
			const r2 = ss * 0.9

			p.strokeWeight(ss * 0.2)
			p.stroke(sha)
			p.ellipse(c.x + off, c.y + off, ss * 0.4, ss * 0.4)
			for (let j = 0; j < cc; j++) {
				const dx = p.cos(da * j + a)
				const dy = p.sin(da * j + a)
				p.line(
					c.x + dx * r1 + off,
					c.y + dy * r1 + off,
					c.x + dx * r2,
					c.y + dy * r2,
				)
			}

			p.stroke(col)
			spokes(c, ss, cc, da, a, r1, r2)

			p.stroke(back)
			p.strokeWeight(ss * 0.1)
			spokes(c, ss, cc, da, a, r1, r2)
		}

		// Vertical gradient veil, like the original's two-color quad
		const top = getRandomColor(p, colors)
		const bottom = getRandomColor(p, colors)
		const gradient = ctx.createLinearGradient(0, 0, 0, p.height)
		gradient.addColorStop(0, rgba(top, 30))
		gradient.addColorStop(1, rgba(bottom, 30))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.restore()
	}

	const spokes = (
		c: Circle,
		ss: number,
		cc: number,
		da: number,
		a: number,
		r1: number,
		r2: number,
	): void => {
		p.ellipse(c.x, c.y, ss * 0.4, ss * 0.4)
		for (let j = 0; j < cc; j++) {
			const dx = p.cos(da * j + a)
			const dy = p.sin(da * j + a)
			p.line(c.x + dx * r1, c.y + dy * r1, c.x + dx * r2, c.y + dy * r2)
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
		algorithmName: "pelotas",
	})
}

new p5(sketch)
