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
		// The Processing sketch was P3D but only drew flat ellipses at z = 0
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
		p.background(...rcol())

		// The Processing sketch was 960 x 960: noise runs in its units
		const size = p.min(p.width, p.height)
		const unit = size / 960
		const des = p.random(1000)
		const det = p.random(0.006)
		for (let i = 0; i < 100000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const z = p.random(size)
			const nx = des + (x / unit) * det
			const ny = des + (y / unit) * det
			const s = p.random(size * 0.01) * p.noise(nx, ny, des + (z / unit) * det)
			// The original reads des + z + det here, not des + z * det
			const [cr, cg, cb] = getColor(
				p.noise(nx, ny, des + z / unit + det) * 12.2,
			)
			disc(x, y, s * 4, `rgba(${cr},${cg},${cb},${100 / 255})`)
			const [r, g, b] = rcol()
			disc(x, y, s, `rgb(${r},${g},${b})`)
		}
	}

	const disc = (x: number, y: number, d: number, fill: string): void => {
		if (d <= 0) return
		ctx.fillStyle = fill
		ctx.beginPath()
		ctx.arc(x, y, d * 0.5, 0, Math.PI * 2)
		ctx.fill()
	}

	// getColor of the original: lerp between neighboring palette colors
	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % rgbColors.length
		const c1 = rgbColors[Math.floor(v)]
		const c2 = rgbColors[Math.floor(v + 1) % rgbColors.length]
		const t = v % 1
		return [
			Math.round(c1[0] + (c2[0] - c1[0]) * t),
			Math.round(c1[1] + (c2[1] - c1[1]) * t),
			Math.round(c1[2] + (c2[2] - c1[2]) * t),
		]
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "vomito",
	})
}

new p5(sketch)
