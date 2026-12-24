import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A ring of additive colored dots, drawn in a 960 x 960 space scaled to cover the canvas.
// The 1.2 million dots are drawn in chunks over several frames.
const TOTAL = 1200000
const CHUNK = 60000

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let drawn = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background(0)
		drawn = 0
	}

	p.draw = (): void => {
		if (colors.length === 0 || drawn >= TOTAL) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const size = p.min(p.width, p.height)
		const k = size / 960
		const radius = 960
		p.push()
		p.blendMode(p.ADD)
		const end = Math.min(TOTAL, drawn + CHUNK)
		for (let i = drawn; i < end; i++) {
			const ang = p.random(p.TWO_PI)
			let amp = p.random(p.random(0.4), 0.5) * p.random(0.2, 1) * radius
			amp -= ((amp + ang * 0.1) % 60) * p.random(1)
			amp *= 1 + p.cos(ang * 20) * 0.2
			const x = p.width * 0.5 + p.cos(ang) * amp * k
			const y = p.height * 0.5 + p.sin(ang) * amp * k
			const s = p.random(1.4) * k
			const alp = (p.random(100, 250) * 0.6) / 255
			ctx.globalAlpha = alp
			ctx.fillStyle = colors[p.floor(p.random(colors.length))]
			ctx.fillRect(x - s * 0.5, y - s * 0.5, s, s)
		}
		ctx.globalAlpha = 1
		p.pop()
		drawn = end
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "points",
	})
}

new p5(sketch)
