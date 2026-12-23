import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): Rgb => {
		const v = value % colors.length
		const c1 = colors[p.floor(v % colors.length)]
		const c2 = colors[p.floor((v + 1) % colors.length)]
		const m = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * m,
			c1[1] + (c2[1] - c1[1]) * m,
			c1[2] + (c2[2] - c1[2]) * m,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		// The original is 960 x 960: sizes follow the short side
		const unit = p.min(p.width, p.height) / 960
		p.random(0.6, 1.4)
		p.random(0.0, 0.3)
		const r1 = 960 * 1.5 * unit
		const r2 = 0
		const s = (r1 - r2) * 0.5
		const r = (r1 + r2) * 0.5

		const cc = p.floor(3 + p.pow(p.random(30), p.random(0.5, 2)))
		const sub = 360
		const da = p.TWO_PI / cc
		const dc = p.floor(p.random(1, p.random(1, 40 * p.random(1))))
		const d = (sub / cc) * p.floor(p.random(0, 30))
		const da2 = p.TWO_PI / sub

		ctx.save()
		ctx.translate(p.width / 2, p.height / 2)
		ctx.lineWidth = 1
		for (let i = 0; i < cc; i++) {
			const x = Math.cos(da * i) * r * 0.5
			const y = Math.sin(da * i) * r * 0.5
			for (let j = 0; j < sub; j++) {
				const a = da2 * j
				const col = getColor(
					p.map((j + i * d) % sub, 0, sub, 0, colors.length * dc),
				)
				ctx.strokeStyle = `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${240 / 255})`
				ctx.beginPath()
				ctx.arc(x, y, s * 0.5, a, a + da2)
				ctx.stroke()
			}
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circlesincircles",
	})
}

new p5(sketch)
