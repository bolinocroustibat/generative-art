import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

const KAPPA = (4 * (Math.sqrt(2) - 1)) / 3

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let post: p5.Shader
	// The original draws everything in one frame; the port spreads it over frames
	let drawn = 0
	let total = 0
	let ss = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const rgba = (c: p5.Color, alpha = 255): string =>
		`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(10)

		// The original was 960 x 960
		p.strokeWeight(p.min(p.width, p.height) / 960)

		const cc = p.floor(p.max(1, p.random(120) * p.random(1)))
		ss = p.width / cc
		total = cc * 12
		drawn = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (drawn >= total) return
		const start = p.millis()
		while (drawn < total && p.millis() - start < 40) {
			drawItem()
			drawn++
		}
		if (drawn >= total) {
			applyProcessingFilter(p, post)
			p.noLoop()
			// Marks the canvas so captures can wait for the complete image
			ctx.canvas.dataset.done = "true"
		}
	}

	const drawItem = (): void => {
		const black = p.color(0)
		const white = p.color(255)
		p.noStroke()
		{
			const xx = p.random(p.width - ss)
			const yy = p.random(p.height - ss)
			const s = ss * p.floor(p.random(1, 14))
			const a = p.HALF_PI * 0.5 * p.floor(p.random(8))
			let amp = 1.25
			arc2(xx, yy, ss, ss * amp, rcol(), 40, 0)
			ctx.fillStyle = rgba(rcol(), 250)
			circle(xx, yy, s, a, amp)
			const s2 = s * p.random(0.5, 0.8)
			arc2(xx, yy, s2, s * amp, black, 40, 0)
			amp = p.random(1.1, 1.2)
			const ang = p.random(p.TAU)
			const res = p.floor(p.random(18, 60))
			const da = p.PI / res
			const dd = s2 - s2 * amp
			for (let j = 0; j < 3; j++) {
				estrella(
					xx,
					yy,
					s2 + dd * j,
					s2 * amp + dd * j,
					ang,
					res,
					rcol(),
					rcol(),
				)
				estrella(
					xx,
					yy,
					s2 + dd * j,
					s2 * amp + dd * j,
					ang + da,
					res,
					rcol(),
					rcol(),
				)
			}
			p.fill(p.lerpColor(rcol(), white, 0.5))
			p.ellipse(xx, yy, s2, s2)

			arc2(xx, yy, s2, s2 * 0.2, white, 100, 0)

			const seg = p.floor(p.random(7) * p.random(0.5, 1))
			for (let j = 0; j < seg; j++) {
				const r = p.random(1)
				p.stroke(0)
				p.fill(255, 10)
				if (p.random(1) < 0.6) p.ellipse(xx, yy, s2 * r, s2 * r)
				const an = p.random(p.TAU)
				p.noStroke()
				p.fill(0)
				const x = xx + p.cos(an) * s2 * r * 0.5
				const y = yy + p.sin(an) * s2 * r * 0.5
				p.ellipse(x, y, s2 * r * 0.1, s2 * r * 0.1)
				arc2(x, y, s2 * r * 0.1, s2 * r * 0.2, black, 30, 0)

				if (p.random(1) < 0.4) {
					const ccc = p.floor(p.random(2, 10))
					const a1 = p.random(p.TAU)
					const a2 = a1 + p.HALF_PI * p.random(0.2, 0.6)
					p.stroke(0)
					for (let k = 0; k < ccc; k++) {
						const aa = p.map(k, 0, ccc - 1, a1, a2)
						p.line(
							xx,
							yy,
							xx + p.cos(aa) * s2 * r * 0.5,
							yy + p.sin(aa) * s2 * r * 0.5,
						)
					}
				}
			}
			p.noStroke()
			p.fill(0)
			p.ellipse(xx, yy, ss * 0.3, ss * 0.3)
		}
	}

	// Triangles with color c1 at their base and c2 at their tip: a linear gradient
	// from the base to the tip reproduces the per-vertex fills
	const estrella = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a: number,
		seg: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const da = p.TAU / seg
		const base = rgba(c1)
		const tip = rgba(c2)
		for (let i = 0; i < seg; i++) {
			const a1 = a + da * i
			const a2 = a + da * (i + 0.5)
			const bx1 = x + p.cos(a1) * r1
			const by1 = y + p.sin(a1) * r1
			const bx2 = x + p.cos(a1 + da) * r1
			const by2 = y + p.sin(a1 + da) * r1
			const tx = x + p.cos(a2) * r2
			const ty = y + p.sin(a2) * r2
			const mx = (bx1 + bx2) * 0.5
			const my = (by1 + by2) * 0.5
			const gradient = ctx.createLinearGradient(mx, my, tx, ty)
			gradient.addColorStop(0, base)
			gradient.addColorStop(1, tip)
			ctx.fillStyle = gradient
			ctx.beginPath()
			ctx.moveTo(bx1, by1)
			ctx.lineTo(tx, ty)
			ctx.lineTo(bx2, by2)
			ctx.closePath()
			ctx.fill()
		}
	}

	// A circle from four Bezier quarters, the first corner pushed out by amp (a drop)
	const circle = (
		x: number,
		y: number,
		s: number,
		ang: number,
		amp: number,
	): void => {
		const r = s * 0.5
		ctx.beginPath()
		for (let i = 0; i < 4; i++) {
			const ang1 = ang + p.HALF_PI * i
			const ang2 = ang + p.HALF_PI * (i + 1)
			const r1 = i === 0 ? r * amp : r
			const r2 = i === 3 ? r * amp : r
			const sx = x + p.cos(ang1) * r1
			const sy = y + p.sin(ang1) * r1
			if (i === 0) ctx.moveTo(sx, sy)
			else ctx.lineTo(sx, sy)
			ctx.bezierCurveTo(
				x + p.cos(ang1) * r + p.cos(ang1 + p.HALF_PI) * r * KAPPA,
				y + p.sin(ang1) * r + p.sin(ang1 + p.HALF_PI) * r * KAPPA,
				x + p.cos(ang2) * r + p.cos(ang2 - p.HALF_PI) * r * KAPPA,
				y + p.sin(ang2) * r + p.sin(ang2 - p.HALF_PI) * r * KAPPA,
				x + p.cos(ang2) * r2,
				y + p.sin(ang2) * r2,
			)
		}
		ctx.closePath()
		ctx.fill()
	}

	// Full ring whose alpha goes from alpha1 at diameter s1 to alpha2 at diameter s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alpha1: number,
		alpha2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2) return
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alpha1))
		gradient.addColorStop(1, rgba(col, alpha2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, p.max(r1, r2), 0, p.TAU)
		ctx.arc(x, y, p.min(r1, r2), p.TAU, 0, true)
		ctx.closePath()
		ctx.fill()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "piopio",
	})
}

new p5(sketch)
