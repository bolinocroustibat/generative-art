import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const SPACE = 960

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

	// Fills the current path with a linear gradient between two points
	const gradientFill = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		c1: string,
		c2: string,
	): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const g = ctx.createLinearGradient(x1, y1, x2, y2)
		g.addColorStop(0, c1)
		g.addColorStop(1, c2)
		ctx.fillStyle = g
	}

	const gradientRect = (
		top: number,
		c1: string,
		c2: string,
		bb: number,
	): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		gradientFill(0, top, 0, SPACE - bb, c1, c2)
		ctx.fillRect(bb, top, SPACE - 2 * bb, SPACE - bb - top)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)
		p.push()
		const k = p.min(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)
		p.noStroke()

		const bb = 10
		gradientRect(bb, rcol(), rcol(), bb)

		for (let i = 0; i < 1000; i++) {
			const xx = p.lerp(bb, SPACE - bb, p.random(1))
			const yy = p.lerp(bb, SPACE * 0.5, p.random(1) * p.random(0.4, 1))
			p.stroke(255)
			p.strokeWeight(p.random(2))
			p.point(xx, yy)
		}
		p.noStroke()

		gradientRect(SPACE * 0.3, rcol(), rcol(), bb)

		p.random(0.001)
		const div = 120
		let col = rcol()
		for (let i = 0; i < div; i++) {
			const v1 = ((i * 1) / div) ** 9
			const v2 = ((i + 1) / div) ** 9
			const y1 = p.lerp(SPACE * 0.3, SPACE - bb, v1)
			const y2 = p.lerp(SPACE * 0.3, SPACE - bb, v2)
			const sub = p.floor(p.random(50, 600 * p.random(0.5, 1)))
			const amp = p.random(0.8, 1.05) - 0.2
			for (let j = 0; j < sub; j++) {
				if (p.random(1) < amp) continue
				const x1 = p.lerp(bb, SPACE - bb, j / sub)
				const x2 = p.lerp(bb, SPACE - bb, (j + 1) / sub)
				if (p.random(1) < 0.2) col = rcol()
				p.fill(col)
				p.quad(x1, y1, x2, y1, x2, y2, x1, y2)
				if (p.random(1) < 0.2) {
					const xx = (x1 + x2) * 0.5
					const amph = p.sin(
						p.map(p.abs(SPACE * 0.5 - xx), 0, SPACE * 0.5, p.HALF_PI, 0),
					)
					const hh = (x2 - x1) * 6 * amph * p.random(1, 1.3)
					p.fill(rcol())
					p.arc(xx, y1, hh, hh * p.random(2.4, 3), p.PI, p.TWO_PI)
					p.fill(rcol())
				}
			}
		}

		const ctx = p.drawingContext as CanvasRenderingContext2D
		for (let i = 0; i < 8; i++) {
			const x = p.random(bb * 2, SPACE - bb * 2)
			const y = p.random(SPACE * 0.4, SPACE * 0.7)
			const v = p.map(y, 0, SPACE, 0.2, 1)
			const s = p.random(10, 60) * p.random(1, 2) * p.random(0.1, 1) * v * 2.0
			const ang1 = p.PI * p.random(0.4, 0.6)
			const dis1 = p.random(1, 3) * 2
			const ang2 = ang1 + p.PI * p.random(-0.05, 0.05) + p.HALF_PI
			const dis2 = p.random(0.6, 0.8)
			const amp =
				(dis1 - dis2) * p.random(1.5, 4) * p.random(0.1, p.random(0.15, 0.2))

			p.fill(rcol())
			p.ellipse(x, y, s, s)
			if (p.random(1) < 0.5) {
				p.fill(rcol())
				p.arc(x, y, s, s, ang1 - p.PI, ang1)
			}
			const cx = x + p.cos(ang1) * dis2 * s
			const cy = y + p.sin(ang1) * dis2 * s
			const dx = p.cos(ang2) * s * amp
			const dy = p.sin(ang2) * s * amp
			const tx = x + p.cos(ang1) * dis1 * s
			const ty = y + p.sin(ang1) * dis1 * s
			// Two-color triangle: gradient from its base to its tip
			gradientFill(cx, cy, tx, ty, rcol(), rcol())
			ctx.beginPath()
			ctx.moveTo(cx - dx, cy - dy)
			ctx.lineTo(cx + dx, cy + dy)
			ctx.lineTo(tx, ty)
			ctx.closePath()
			ctx.fill()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mala",
	})
}

new p5(sketch)
