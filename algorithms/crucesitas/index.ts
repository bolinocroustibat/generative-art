import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 600
const BASE = 600

// Rows of little X crosses, blurred a little more every ten rows, under faint white
// bubbles and a last layer of slanted strokes with a soft glow.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let gra: p5.Graphics | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width / BASE, p.height / BASE)
		const width = p.width / unit
		const height = p.height / unit
		p.background(rcol())
		p.push()
		p.scale(unit)
		p.strokeCap(p.SQUARE)
		for (let i = 0; i < 150; i++) {
			if (i % 10 === 0) p.filter(p.BLUR, 1)
			const x = p.random(width)
			const y = p.random(height)
			const t = p.random(3, 10)
			const c = p.floor(p.random(1, 15))
			let dx = 0
			let dy = 0
			if (p.random(1) < 0.5) dx = p.random(2, 3)
			else dy = p.random(2, 3)
			p.strokeWeight(t * 0.3)
			p.stroke(rcol())
			for (let j = -c; j < c; j++) {
				const cx = x + t * j * dx
				const cy = y + t * j * dy
				p.line(cx - t, cy - t, cx + t, cy + t)
				p.line(cx + t, cy - t, cx - t, cy + t)
			}
		}
		p.strokeCap(p.ROUND)
		for (let i = 0; i < 100; i++) {
			const x = p.random(width)
			const y = p.random(height)
			const t = p.random(3, 120)
			p.strokeWeight(1)
			p.stroke(255, 12)
			p.fill(255, 8)
			p.ellipse(x, y, t, t)
		}
		p.pop()

		// Slanted strokes on their own layer, laid over a blurred copy of themselves
		if (!gra) gra = p.createGraphics(p.width, p.height)
		gra.clear()
		gra.push()
		gra.scale(unit)
		gra.strokeCap(p.SQUARE)
		for (let i = 0; i < 20; i++) {
			const x = p.random(width)
			const y = p.random(height)
			const t = p.random(1, 5)
			const c = p.floor(p.random(1, 6))
			const dy = p.random(2, 3)
			gra.strokeWeight(t * p.random(0.3, 0.9))
			gra.stroke(rcol())
			for (let j = -c; j < c; j++) {
				const tt = t * p.random(1, 10)
				gra.line(x, y + t * j * dy, x + tt, y + t * j * dy + tt)
			}
		}
		gra.pop()
		const aux = gra.get()
		gra.clear()
		gra.image(aux, 0, 0, p.width, p.height)
		gra.filter(p.BLUR, 1)
		gra.image(aux, 0, 0, p.width, p.height)
		p.image(gra, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "crucesitas",
	})
}

new p5(sketch)
