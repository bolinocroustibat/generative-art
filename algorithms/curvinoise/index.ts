import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// The original is a P3D sketch that only writes pixels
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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const [br, bg, bb] = getColor(p.random(10))
		p.background(br, bg, bb)

		const des = p.random(1000)
		const det = p.random(0.0008, 0.001)
		const desa = p.random(1)
		const desd = p.random(1)

		// Noise is sampled per device pixel, as the original did at pixelDensity(2) on 960 px
		const pixelWidth = ctx.canvas.width
		const pixelHeight = ctx.canvas.height
		const step = det * (1920 / p.min(pixelWidth, pixelHeight))
		const image = ctx.createImageData(pixelWidth, pixelHeight)
		const data = image.data
		for (let j = 0; j < pixelHeight; j++) {
			for (let i = 0; i < pixelWidth; i++) {
				let x = des + i * step
				let y = des + j * step

				const deta = 0.005 + 0.0001 * simplexNoise(x, y)
				const detd = deta

				const ang = simplexNoise(desa + x * deta, desa + y * deta) * p.TWO_PI
				const dis = simplexNoise(desd + x * detd, desd + y * detd) * 80

				x += Math.cos(ang) * dis
				y += Math.sin(ang) * dis

				const [r, g, b] = getColor(simplexNoise(x, y) * 9)
				const index = (j * pixelWidth + i) * 4
				data[index] = r
				data[index + 1] = g
				data[index + 2] = b
				data[index + 3] = 255
			}
		}
		ctx.putImageData(image, 0, 0)
	}

	// Palette position with a squared blend between neighbor colors
	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = (v % 1) ** 2
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "curvinoise",
	})
}

new p5(sketch)
