import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// mandalitas (2015): five hundred little star mandalas on the default gray, each a
// stack of shrinking star polygons in grays or orange with a soft drop shadow.
// Drawn progressively, ten mandalas per frame, straight on the 2D context.
const sketch = (p: p5) => {
	let seed: number
	let drawn = 0
	const total = 500
	const perFrame = 10
	// The Processing sketch was 800 x 800
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width, p.height) / 800
		p.background(204)
		drawn = 0
		const canvas = p.drawingContext.canvas
		if (canvas instanceof HTMLCanvasElement) canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (unit === 0 || drawn >= total) return
		for (let n = 0; n < perFrame && drawn < total; n++, drawn++) mandala()
		if (drawn >= total) {
			const canvas = p.drawingContext.canvas
			if (canvas instanceof HTMLCanvasElement) canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	const mandala = (): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const x = p.random(p.width)
		const y = p.random(p.height)
		const d = p.random(80, 340) * p.random(1) * unit
		const c = p.floor(p.random(3, 22))
		const s = p.floor(p.random(1, 7))
		const cc = p.floor(p.random(1, 20))
		ctx.lineJoin = "miter"
		for (let j = 0; j < cc; j++) {
			// The same star is drawn six times: five soft strokes, then the fill
			const path = form1(x, y, d / (j + 1), c, s)
			ctx.strokeStyle = "rgba(0, 0, 0, 0.0235)"
			for (let k = 5; k >= 1; k--) {
				// The original drew an unused random number per star
				p.random(0.2)
				ctx.lineWidth = k * unit
				ctx.stroke(path)
			}
			p.random(0.2)
			const gray = p.random(255)
			let fill = `rgb(${gray}, ${gray}, ${gray})`
			if (p.random(1) < 0.2) fill = `rgb(255, ${p.random(60, 200)}, 0)`
			ctx.fillStyle = fill
			ctx.fill(path)
		}
	}

	const form1 = (
		x: number,
		y: number,
		d: number,
		c: number,
		s: number,
	): Path2D => {
		const r = d * 0.5
		const da = p.TWO_PI / c
		const path = new Path2D()
		for (let i = 0; i < c; i++) {
			for (let j = -s; j <= s; j++) {
				const a = da * (i + j / s)
				const rr = (r / s) * (Math.abs(j) + 1)
				if (i === 0 && j === -s)
					path.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
				else path.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
			}
		}
		path.closePath()
		return path
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mandalitas",
	})
}

new p5(sketch)
