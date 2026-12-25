import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A four-stop color ramp, its colors drawn from the palette, sampled into a mirrored grid of squares, then a fine white grain.
// The original's triangle branch is behind random(1) > 1, so it never runs and is left out.

type Stop = { col: p5.Color; pos: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// The original ColorRamp, insertion quirks included
	const addColor = (stops: Stop[], col: p5.Color, pos: number): void => {
		const value = p.constrain(pos, 0, 1)
		let ind = 0
		for (let i = 0; i < stops.length; i++) {
			ind = i
			if (value >= stops[i].pos) break
		}
		stops.splice(ind, 0, { col, pos: value })
	}

	const rampColor = (stops: Stop[], pos: number): p5.Color => {
		const value = p.constrain(pos, 0, 1)
		let col = stops.length > 0 ? stops[0].col : p.color(0)
		for (let i = 1; i < stops.length; i++) {
			if (value >= stops[i].pos) {
				col = p.lerpColor(
					stops[i - 1].col,
					stops[i].col,
					p.constrain(p.map(value, stops[i - 1].pos, stops[i].pos, 0, 1), 0, 1),
				)
				break
			}
		}
		return col
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const stops: Stop[] = []
		// Four palette colors, all different when the palette has four or more
		const shuffled = p.shuffle(colors)
		const stopColor = (k: number): p5.Color =>
			p.color(shuffled[k % shuffled.length])
		addColor(stops, stopColor(0), 0)
		addColor(stops, stopColor(1), 1)
		addColor(stops, stopColor(2), p.random(1))
		addColor(stops, stopColor(3), p.random(1))

		// The ramp itself, one line per row (the squares then cover it)
		for (let i = 0; i < p.height; i++) {
			p.stroke(rampColor(stops, i / p.height))
			p.line(0, i, p.width, i)
		}
		p.random(1)

		// The original is 640 x 640: the grid is sized on the long side and mirrored around the center
		const size = p.max(p.width, p.height)
		p.noStroke()
		p.rectMode(p.CENTER)
		const cc = p.floor(p.random(3, 100 * p.random(1)))
		const tt = size / cc
		const cx = p.width / 2
		const cy = p.height / 2
		for (let j = -2; j < cc / 2 + 1; j++) {
			for (let i = -2; i < cc / 2 + 1; i++) {
				p.fill(rampColor(stops, p.random(1)))
				const x = i * tt - tt
				const y = j * tt - tt
				p.rect(cx + x, cy + y, tt, tt)
				p.rect(cx - x, cy + y, tt, tt)
				p.rect(cx + x, cy - y, tt, tt)
				p.rect(cx - x, cy - y, tt, tt)
			}
		}

		// point(i, j) in white with a random alpha on every pixel
		const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
		const data = image.data
		const density = p.pixelDensity()
		const w = ctx.canvas.width
		for (let j = 0; j < p.height; j++) {
			for (let i = 0; i < p.width; i++) {
				const a = (p.random(22) * p.random(1)) / 255
				for (let dy = 0; dy < density; dy++) {
					for (let dx = 0; dx < density; dx++) {
						const index = ((j * density + dy) * w + i * density + dx) * 4
						data[index] += (255 - data[index]) * a
						data[index + 1] += (255 - data[index + 1]) * a
						data[index + 2] += (255 - data[index + 2]) * a
					}
				}
			}
		}
		ctx.putImageData(image, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "triangleramp",
	})
}

new p5(sketch)
