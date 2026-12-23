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
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		fill(rcol())
		ctx.fillRect(0, 0, p.width, p.height)

		// Ball sizes halve from width / 4 down to width / 128, snapped to their own grid
		const cc = p.floor(p.random(10000) * p.random(0.1, 1))
		for (let i = 0; i < cc; i++) {
			// Reading a pixel flushes the canvas; a long backlog of queued fills stalls Chrome
			if (i % 200 === 0) ctx.getImageData(0, 0, 1, 1)
			const level = p.floor(p.map(p.map(i, 0, cc, 0, 1) ** 0.8, 0, 1, 2, 8))
			const ss = p.width / 2 ** level
			let xx = p.random(p.width * 1.5)
			let yy = p.random(p.height * 1.5)
			xx -= xx % ss
			yy -= yy % ss
			shadow(xx, yy, ss, ss * 1.5)

			const r = ss * 0.5
			const rnd = p.floor(p.random(5))
			if (rnd === 1) {
				wedge(xx, yy, r, 0, p.PI)
				wedge(xx, yy, r, p.PI, p.TWO_PI)
			} else if (rnd === 2) {
				wedge(xx, yy, r, -p.PI * 0.5, p.PI * 0.5)
				wedge(xx, yy, r, p.PI * 0.5, p.PI * 1.5)
			} else if (rnd === 3) {
				wedge(xx, yy, r, 0, p.PI * 0.5)
				wedge(xx, yy, r, p.PI * 0.5, p.PI)
				wedge(xx, yy, r, p.PI, p.PI * 1.5)
				wedge(xx, yy, r, p.PI * 1.5, p.TWO_PI)
			} else {
				wedge(xx, yy, r, 0, p.TWO_PI)
			}
		}
	}

	// Pie slice in a fresh palette color
	const wedge = (
		x: number,
		y: number,
		r: number,
		a1: number,
		a2: number,
	): void => {
		fill(rcol())
		ctx.beginPath()
		ctx.moveTo(x, y)
		ctx.arc(x, y, r, a1, a2)
		ctx.closePath()
		ctx.fill()
	}

	// Black ring fading from alpha 8 at diameter s1 to transparent at diameter s2
	const shadow = (x: number, y: number, s1: number, s2: number): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, `rgba(0,0,0,${8 / 255})`)
		gradient.addColorStop(1, "rgba(0,0,0,0)")
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TAU)
		ctx.arc(x, y, r1, p.TAU, 0, true)
		ctx.fill()
	}

	const fill = (col: Rgb): void => {
		ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bbballs",
	})
}

new p5(sketch)
