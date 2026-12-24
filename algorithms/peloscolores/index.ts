import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// A short line ("pelo", hair) every 0.8 px, angled, sized and colored by noise.
// Drawn row by row over several frames like the original's progress title.
const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	let row = -1
	let unit = 1
	let dl = 0
	let da = 0
	let dc = 0
	let maxLar = 0
	const d = 0.8

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999999))
		generate()
	}

	const getColor = (v: number): string => {
		const n = colors.length
		const m = v % 1
		const c1 = colors[p.floor(v) % n]
		const c2 = colors[p.ceil(v) % n]
		const r = Math.round(c1[0] + (c2[0] - c1[0]) * m)
		const g = Math.round(c1[1] + (c2[1] - c1[1]) * m)
		const b = Math.round(c1[2] + (c2[2] - c1[2]) * m)
		return `rgba(${r},${g},${b},${60 / 255})`
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.canvas.dataset.done = "false"
		p.loop()
		p.background(255)
		dl = p.random(0.0005, 0.01)
		da = p.random(0.0005, 0.01)
		dc = p.random(0.0002, 0.01)
		maxLar = p.random(6, 40)
		// The original is 960 x 960: work in its units
		unit = p.min(p.width, p.height) / 960
		row = 0
	}

	p.draw = (): void => {
		if (row < 0) return
		const w = p.width / unit
		const h = p.height / unit
		const start = performance.now()
		ctx.save()
		ctx.scale(unit, unit)
		ctx.lineWidth = 1
		while (performance.now() - start < 60) {
			const j = row * d
			if (j >= h) break
			for (let i = 0; i < w; i += d) {
				const ang = p.noise(i * da, j * da) * p.TWO_PI
				const lar = p.noise(i * dl + 500.4, j * dl + 67) * maxLar
				ctx.strokeStyle = getColor(p.noise(i * dc + 400, j * dc + 37) * 8)
				ctx.beginPath()
				ctx.moveTo(i + p.random(-d, d), j + p.random(-d, d))
				ctx.lineTo(i + Math.cos(ang) * lar, j + Math.sin(ang) * lar)
				ctx.stroke()
			}
			row++
		}
		ctx.restore()
		if (row * d >= h) {
			row = -1
			p.noLoop()
			ctx.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999999))
			generate()
		},
		algorithmName: "peloscolores",
	})
}

new p5(sketch)
