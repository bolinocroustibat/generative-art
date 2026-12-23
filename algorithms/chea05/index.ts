import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Points per layer, as in the original
const POINTS = 1000000
const LAYERS = 4

// The original draws 4 million points with point(). They are blended into the pixel buffer by
// hand, each one covering one logical pixel.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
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

		const density = p.pixelDensity()
		const bufferWidth = Math.floor(p.width * density)
		const bufferHeight = Math.floor(p.height * density)
		const dot = Math.max(1, Math.round(density))
		const centerX = p.width * 0.5
		const centerY = p.height * 0.5
		// The original sphere radius is 0.4 of a 960 px square canvas
		const span = p.min(p.width, p.height)

		p.loadPixels()
		const pixels = p.pixels
		for (let j = 0; j < LAYERS; j++) {
			const r = span * 0.4 * p.map(j, 0, LAYERS, 1, 0)
			for (let i = 0; i < POINTS; i++) {
				const a1 = p.random(p.TAU)
				const a2 = p.random(p.TAU)
				const x = centerX + Math.cos(a1) * Math.cos(a2) * r
				const y = centerY + Math.sin(a1) * Math.cos(a2) * r
				const col = rcol()
				const alpha = p.random(255) / 255

				const px = Math.floor(x * density)
				const py = Math.floor(y * density)
				for (let dy = 0; dy < dot; dy++) {
					const yy = py + dy
					if (yy < 0 || yy >= bufferHeight) continue
					for (let dx = 0; dx < dot; dx++) {
						const xx = px + dx
						if (xx < 0 || xx >= bufferWidth) continue
						const index = (yy * bufferWidth + xx) * 4
						pixels[index] += (col[0] - pixels[index]) * alpha
						pixels[index + 1] += (col[1] - pixels[index + 1]) * alpha
						pixels[index + 2] += (col[2] - pixels[index + 2]) * alpha
					}
				}
			}
		}
		p.updatePixels()
	}

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "chea05",
	})
}

new p5(sketch)
