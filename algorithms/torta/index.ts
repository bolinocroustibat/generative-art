import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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
		p.background(rcol())

		// The original is 960 px: pixel constants scale with the canvas
		const size = p.min(p.width, p.height)
		const sc = size / 960

		p.rectMode(p.CENTER)
		const cc = p.floor(p.random(600) * p.random(0.2, 1))
		for (let i = 0; i < cc; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = size * p.random(0.1, 0.2)

			const col1 = rcol()
			const col2 = rcol()

			p.push()
			p.translate(x, y)
			p.rotate(p.random(p.TWO_PI))

			if (p.random(1) < 0.5) {
				p.noStroke()
				srect(s, s * 0.1, 20, 0)
				srect(s, s * 0.3, 8, 0)
				p.fill(rcol())
				p.rect(0, 0, s * 0.1, s * 0.1)
				p.fill(rcol())
				p.ellipse(0, 0, s * 0.04, s * 0.04)
			}

			if (p.random(1) < 0.3) {
				p.noFill()
				p.stroke(col1)
				p.strokeWeight(p.random(0.8, 3.4) * sc)
			} else {
				p.noStroke()
				p.fill(col1)
			}

			if (p.random(1) < 0.5) {
				p.noFill()
				p.stroke(rcol())
				p.strokeWeight(2 * sc)
				// The original draws this ring at (x, y) inside the translated frame
				p.ellipse(x, y, s * 0.4, s * 0.4)
			} else {
				p.fill(col1)
				p.rect(0, 0, s, s)

				if (p.random(1) < 0.2) {
					p.fill(rcol())
					p.ellipse(0, 0, s * 0.5, s * 0.5)

					if (p.random(1) < 0.5)
						p.arc(s * 0.5, 0, s * 0.5, s * 0.5, p.PI * 2.5, p.PI * 3.5)
					if (p.random(1) < 0.5)
						p.arc(-s * 0.5, 0, s * 0.5, s * 0.5, p.PI * 1.5, p.PI * 2.5)
					if (p.random(1) < 0.5)
						p.arc(0, s * 0.5, s * 0.5, s * 0.5, p.PI, p.TAU)
					if (p.random(1) < 0.5) p.arc(0, -s * 0.5, s * 0.5, s * 0.5, 0, p.PI)
				}

				if (p.random(1) < 0.3) {
					p.stroke(col2)
					p.noFill()
					const ccc = p.floor(((s / sc) * (s / sc)) / 100)
					for (let j = 0; j < ccc; j++) {
						const ss = s * p.random(0.1)
						p.strokeWeight(sc)
						const xx = p.random((-s + ss) * 0.5, (s - ss) * 0.5)
						const yy = p.random((-s + ss) * 0.5, (s - ss) * 0.5)
						const a1 = p.random(p.TWO_PI)
						const a2 = a1 + p.random(p.HALF_PI)
						p.arc(xx, yy, ss, ss, a1, a2)
					}
				}
				if (p.random(1) < 0.4) {
					const div = p.floor(p.random(2, 12))
					p.stroke(col2)
					for (let j = 0; j <= div; j++) {
						const xx = p.map(j, 0, div, -s * 0.5, s * 0.5)
						const yy = p.map(j, 0, div, -s * 0.5, s * 0.5)
						p.line(xx, -s * 0.5, xx, s * 0.5)
						p.line(-s * 0.5, yy, s * 0.5, yy)
					}
				}

				if (p.random(1) < 0.2) {
					p.fill(rcol())
					p.ellipse(0, 0, s * 0.5, s * 0.5)
				}
			}
			p.pop()

			p.noFill()
			const col = rcol()
			for (let j = 0; j < 40; j++) {
				const xx = p.random(p.width)
				const yy = p.random(p.height)
				const ss = size * p.random(0.02)
				const a1 = p.random(p.TAU)
				const a2 = a1 + p.random(p.HALF_PI)
				const arcColor = p.color(col)
				arcColor.setAlpha(p.random(200) * p.random(1))
				p.stroke(arcColor)
				p.strokeWeight(sc)
				p.arc(xx, yy, ss, ss, a1, a2)
			}
		}
	}

	// Soft black shadow around a centered square of side w: four trapezoids fading
	// from alpha alp1 at the square to alpha alp2 at distance s
	const srect = (w: number, s: number, alp1: number, alp2: number): void => {
		const m = w * 0.5
		const o = m + s
		const sides: [number, number][] = [
			[1, 0],
			[0, 1],
			[-1, 0],
			[0, -1],
		]
		for (const [dx, dy] of sides) {
			const gradient = ctx.createLinearGradient(dx * m, dy * m, dx * o, dy * o)
			gradient.addColorStop(0, `rgba(0,0,0,${alp1 / 255})`)
			gradient.addColorStop(1, `rgba(0,0,0,${alp2 / 255})`)
			ctx.fillStyle = gradient
			// Tangent direction along the side
			const tx = -dy
			const ty = dx
			ctx.beginPath()
			ctx.moveTo(dx * m + tx * m, dy * m + ty * m)
			ctx.lineTo(dx * m - tx * m, dy * m - ty * m)
			ctx.lineTo(dx * o - tx * o, dy * o - ty * o)
			ctx.lineTo(dx * o + tx * o, dy * o + ty * o)
			ctx.closePath()
			ctx.fill()
		}
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "torta",
	})
}

new p5(sketch)
