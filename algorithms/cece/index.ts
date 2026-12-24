import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5): void => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	const rgba = (c: Rgb, a: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${a})`

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a 960 x 960 space, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit

		p.background(0)
		p.push()
		p.scale(unit)
		p.rectMode(p.CENTER)

		// Buildings snapped to a 40 unit grid, drawn from back to front
		const rects: Rect[] = []
		for (let i = 0; i < 100; i++) {
			let x = p.random(width)
			let y = p.random(height)
			x -= x % 40
			y -= y % 40
			const w = 80 + p.floor(p.random(4)) * 40
			const h = 80 + p.floor(p.random(8)) * 40
			rects.push({ x, y, w, h })
		}
		rects.sort((a, b) => Math.trunc(a.y + a.h * 0.5 - (b.y + b.h * 0.5)))

		for (const r of rects) {
			p.noStroke()
			const col = rcol()
			p.fill(col[0], col[1], col[2])
			p.rect(r.x, r.y, r.w, r.h)

			// Shade from the top edge fading out at 70 % of the height
			const top = r.y - r.h * 0.5
			const bottom = r.y + r.h * 0.2
			const gradient = ctx.createLinearGradient(0, top, 0, bottom)
			gradient.addColorStop(0, rgba(rcol(), 1))
			gradient.addColorStop(1, rgba(rcol(), 0))
			ctx.fillStyle = gradient
			ctx.fillRect(r.x - r.w * 0.5, top, r.w, bottom - top)

			const div = p.floor(p.random(p.random(20, 30), 40))
			const divW = p.floor(r.w / div)
			const ww = r.w / divW
			const divH = p.floor(r.h / div)
			const hh = r.h / divH

			if (p.random(1) < 0.6) {
				const type = p.floor(p.random(4))
				for (let j = 0; j < divH - 1; j++) {
					for (let k = 0; k < divW - 1; k++) {
						const xx = r.x + ww * (k + 1) - r.w * 0.5
						const yy = r.y + hh * (j + 1) - r.h * 0.5
						windows(xx, yy, ww * 0.4, hh * 0.5, type)
					}
				}
			}
		}
		p.pop()
	}

	const windows = (
		x: number,
		y: number,
		w: number,
		h: number,
		type: number,
	): void => {
		p.stroke(255)
		p.strokeWeight(1.2)
		p.fill(0)
		p.rect(x, y, w, h)
		if (type > 0) p.line(x, y - h * 0.5, x, y + h * 0.5)
		if (type === 1) p.line(x - w * 0.5, y, x + w * 0.5, y)
		if (type === 2 || type === 3) {
			p.line(x - w * 0.5, y - h * 0.3, x + w * 0.5, y - h * 0.3)
		}
		if (type === 3) p.line(x - w * 0.5, y + h * 0.3, x + w * 0.5, y + h * 0.3)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cece",
	})
}

new p5(sketch)
