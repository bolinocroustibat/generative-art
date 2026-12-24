import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

// Drawn in a 960-wide space, scaled to the canvas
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

	const rcol = (alpha = 255): p5.Color => {
		const c = p.color(colors[p.floor(p.random(colors.length))])
		c.setAlpha(alpha)
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const u = p.width / SPACE
		const w = SPACE
		const h = p.height / u

		p.background(p.lerpColor(rcol(), p.color(0), p.random(0.9, 1)))
		p.push()
		p.scale(u)

		// Glowing dots in the sky
		p.noStroke()
		for (let i = 0; i < 10; i++) {
			const x = p.random(w)
			const y = h * p.random(0.2)
			const s = p.random(200) * p.random(1)
			p.fill(rcol(40))
			p.ellipse(x, y, s, s)
		}

		// Sky band, a vertical gradient between two colors
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const top = rcol(20)
		const bottom = rcol(20)
		const gradient = ctx.createLinearGradient(0, 0, 0, h * 0.2)
		gradient.addColorStop(0, top.toString())
		gradient.addColorStop(1, bottom.toString())
		ctx.fillStyle = gradient
		ctx.fillRect(0, 0, w, h * 0.2)

		// Stems with a dot at the tip
		const pts: { x: number; y: number }[] = []
		p.stroke(255, 180)
		for (let i = 0; i < 10000; i++) {
			const val = p.random(0.2, p.random(p.random(0.2), p.random(0.4, 1.2)))
			const x = p.random(w)
			const y = h * val
			const s = p.random(8, 10) * 5
			const y2 = y - s * (val - 0.18)
			p.line(x, y, x, y2)
			p.ellipse(x, y2, 4 * val, 4 * val)
			pts.push({ x, y: y2 })
		}

		for (const [a, b, c] of triangulatePoints(pts)) {
			if (p.random(1) < 0.9) continue
			p.fill(rcol())
			p.triangle(a.x, a.y, b.x, b.y, c.x, c.y)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "hor001",
	})
}

new p5(sketch)
