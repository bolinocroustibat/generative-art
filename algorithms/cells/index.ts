import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const color = p.color(hex)
			return [p.red(color), p.green(color), p.blue(color)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const background = rcol()
		p.background(background[0], background[1], background[2])

		// The original is 960 px square: sizes follow the short side, the count follows the area
		const span = p.min(p.width, p.height)
		const count = p.round((1000 * p.width * p.height) / (span * span))

		p.noStroke()
		for (let i = 0; i < count; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = span * p.random(0.4)
			const col = rcol()
			arc2(x, y, 0, s, col, p.random(250), 0)
		}
	}

	// Full ring between diameters s1 and s2, alpha fading from shd1 to shd2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		shd1: number,
		shd2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		if (outer <= inner) return
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 <= r2 ? shd1 : shd2))
		gradient.addColorStop(1, rgba(col, r1 <= r2 ? shd2 : shd1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, Math.PI * 2)
		if (inner > 0) {
			ctx.moveTo(x + inner, y)
			ctx.arc(x, y, inner, 0, Math.PI * 2, true)
		}
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string =>
		`rgba(${col[0]},${col[1]},${col[2]},${p.constrain(alpha, 0, 255) / 255})`

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cells",
	})
}

new p5(sketch)
