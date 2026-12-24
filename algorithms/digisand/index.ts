import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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
		p.noiseDetail(2, 0.5)

		// The original was 960 x 960 with a 10 px grid
		const span = p.min(p.width, p.height)
		const unit = span / 960
		const area = (p.width * p.height) / (span * span)

		const back = getInterpolatedColor(p, colors, p.random(200))
		let col = getInterpolatedColor(p, colors, p.random(200))
		p.background(back)

		p.noStroke()
		const det = 0.0018 / unit
		const des = 0.1
		const sep = 10 * unit
		for (let j = 0; j < p.height; j += sep) {
			for (let i = 0; i < p.width; i += sep) {
				if (p.noise(des + i * det, des + j * det) < 0.5) p.fill(back)
				else p.fill(col)
				p.rect(i, j, sep, sep)
			}
		}

		p.fill(255, 40)
		for (let i = 0; i < p.round(10990 * area); i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % sep
			y -= y % sep
			p.rect(x + unit, y + unit, 8 * unit, 8 * unit)
		}

		const half = 5 * unit
		for (let i = 0; i < p.round(20 * area); i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % sep
			y -= y % sep
			let ax = x
			let ay = y
			col = rcol()
			const lineStyle = withAlpha(col, 80)
			const dotStyle = withAlpha(col, 255)
			ctx.lineWidth = unit
			ctx.lineCap = "round"
			for (let j = 0; j < 600; j++) {
				x += Math.trunc(p.random(-2, 2)) * sep
				y += Math.trunc(p.random(-2, 2)) * sep
				ctx.strokeStyle = lineStyle
				ctx.beginPath()
				ctx.moveTo(x + half, y + half)
				ctx.lineTo(ax + half, ay + half)
				ctx.stroke()
				ax = x
				ay = y
				ctx.fillStyle = dotStyle
				ctx.beginPath()
				ctx.arc(x, y, unit, 0, p.TAU)
				ctx.fill()
			}
		}

		const w = 10 * unit
		const h = 30 * unit
		for (let i = 0; i < p.round(100 * area); i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % w
			y -= y % h
			p.fill(rcol())
			p.rect(x, y, w, h)
		}

		for (let i = 0; i < p.round(30 * area); i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			const s = p.random(0.2) * span
			if (s <= 0) continue

			x -= x % s
			y -= y % s

			if (p.random(1) < 0.8) {
				p.fill(p.lerpColor(rcol(), p.color(255), p.random(0.2, 0.5)))
				p.ellipse(x, y, s, s)

				p.beginShape()
				if (p.random(1) < 0.2) p.vertex(x - s * 0.5, y - s * 0.5)
				p.vertex(x, y - s * 0.5)
				if (p.random(1) < 0.2) p.vertex(x + s * 0.5, y - s * 0.5)
				p.vertex(x + s * 0.5, y)
				if (p.random(1) < 0.2) p.vertex(x + s * 0.5, y + s * 0.5)
				p.vertex(x, y + s * 0.5)
				if (p.random(1) < 0.2) p.vertex(x - s * 0.5, y + s * 0.5)
				p.vertex(x - s * 0.5, y)
				p.endShape()
			}

			col = getInterpolatedColor(p, colors, p.random(colors.length))
			p.fill(col)
			aro(x, y, s, s * 0.1)
			p.noStroke()
			p.ellipse(x, y, s * 0.04, s * 0.04)
			arc2(x, y, s, s * 1.4, 12, 0)
			const cc = p.floor(p.random(8, 40))
			const da = p.TAU / cc

			if (p.random(1) < 0.1) {
				p.fill(col)
				for (let j = 0; j < cc; j++) {
					p.ellipse(
						x + p.cos(da * j) * s * 0.6,
						y + p.sin(da * j) * s * 0.6,
						s * 0.02,
						s * 0.02,
					)
				}
			}
		}
	}

	// Ring of outer diameter s and thickness b
	const aro = (x: number, y: number, s: number, b: number): void => {
		const r = s * 0.5
		ctx.beginPath()
		ctx.arc(x, y, r, 0, p.TAU)
		ctx.arc(x, y, p.max(0, r - b), p.TAU, 0, true)
		ctx.fill()
	}

	// Black ring between diameters s1 and s2, fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, `rgba(0,0,0,${alp1 / 255})`)
		gradient.addColorStop(1, `rgba(0,0,0,${alp2 / 255})`)
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, p.max(r1, r2), 0, p.TAU)
		ctx.arc(x, y, p.min(r1, r2), p.TAU, 0, true)
		ctx.fill()
	}

	const withAlpha = (c: p5.Color, alpha: number): string => {
		return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`
	}

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "digisand",
	})
}

new p5(sketch)
