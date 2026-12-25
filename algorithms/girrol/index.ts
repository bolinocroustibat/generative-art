import p5 from "p5"
import brush01 from "../../data/images/brush/brush01.png?url"
import brush02 from "../../data/images/brush/brush02.png?url"
import brush03 from "../../data/images/brush/brush03.png?url"
import brush04 from "../../data/images/brush/brush04.png?url"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const loadImage = async (url: string): Promise<HTMLImageElement> => {
	const img = new Image()
	img.src = url
	await img.decode()
	return img
}

// The brushes are white with soft alpha: a tinted copy is the brush shape filled with the color.
// Copies are cached by brush, resolution and color rounded to 5 bits per channel.
class TintCache {
	brushes: HTMLImageElement[]
	cache = new Map<string, HTMLCanvasElement>()

	constructor(brushes: HTMLImageElement[]) {
		this.brushes = brushes
	}

	get(index: number, resolution: number, color: Rgb): HTMLCanvasElement {
		const q = color.map((v) => Math.round(Math.min(255, Math.max(0, v)) / 8))
		const key = `${index}:${resolution}:${q.join(",")}`
		const cached = this.cache.get(key)
		if (cached) return cached
		const canvas = document.createElement("canvas")
		canvas.width = resolution
		canvas.height = resolution
		const ctx = canvas.getContext("2d")
		if (!ctx) return canvas
		ctx.drawImage(this.brushes[index], 0, 0, resolution, resolution)
		ctx.globalCompositeOperation = "source-in"
		ctx.fillStyle = `rgb(${q.map((v) => Math.min(255, v * 8)).join(",")})`
		ctx.fillRect(0, 0, resolution, resolution)
		this.cache.set(key, canvas)
		return canvas
	}
}

// Dark brush clouds, then two hundred thousand small tinted brush strokes combed by noise
const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let tints: TintCache

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = (await getColorPalette()).map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		const brushes = await Promise.all(
			[brush01, brush02, brush03, brush04].map(loadImage),
		)
		tints = new TintCache(brushes)
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % colors.length
		const c1 = colors[Math.floor(v) % colors.length]
		const c2 = colors[Math.floor(v + 1) % colors.length]
		return lerpRgb(c1, c2, (v % 1) ** 0.6)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		// Drawn in a 960 x 960 space, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit
		ctx.save()
		ctx.scale(unit, unit)
		const base = ctx.getTransform()

		const stamp = (
			brush: HTMLCanvasElement,
			x: number,
			y: number,
			angle: number,
			w: number,
			h: number,
		): void => {
			ctx.setTransform(base)
			ctx.translate(x, y)
			ctx.rotate(angle)
			ctx.drawImage(brush, -w / 2, -h / 2, w, h)
		}

		for (let i = 0; i < 100; i++) {
			const color = lerpRgb([0, 0, 0], rcol(), p.random(0.18))
			const x = p.random(width)
			const y = p.random(height)
			const angle = p.random(p.TAU)
			const sca = width * p.random(0.5, 1.2)
			const index = p.floor(p.random(4))
			ctx.globalAlpha = 1
			stamp(tints.get(index, 512, color), x, y, angle, sca, sca)
		}

		const detAng = p.random(0.008)
		const desAng = p.random(10000)
		const detAmp = p.random(0.002)
		const detCol1 = p.random(0.0008, 0.002) * 0.5
		const detCol2 = p.random(0.0008, 0.002) * 0.5

		for (let i = 0; i < 200000; i++) {
			let xx = p.random(-0.2, 1.2) * width
			let yy = p.random(-0.2, 1.2) * height
			const ww = p.random(4, 12) * p.random(1) * 0.2
			const hh = ww * p.random(0.4, p.random(0.5, 1.2)) * p.random(0.4, 1.2)
			xx -= (p.noise(xx * 0.01, yy * 0.01, 100) * 2 - 1) * 20
			yy -= (p.noise(yy * 0.01, 100, xx * 0.01) * 2 - 1) * 20

			const amp =
				simplexNoise(xx * detAmp, yy * detAmp, seed * detAmp) * 0.5 + 0.5
			const cn1 =
				simplexNoise(xx * detCol1, yy * detCol1, seed * 0.01 * detCol1) * 0.5 +
				0.5
			const cn2 =
				simplexNoise(xx * detCol2, yy * detCol2, 20 + seed * 0.01 * detCol2) *
					0.5 +
				0.5
			const color = getColor(
				p.random(2) * p.random(1) +
					(cn1 + cn2) * colors.length * (2 * (1 - amp) ** 3),
			)
			const alpha = (p.random(255) * p.random(1)) / 255
			const x = xx + p.random(-2, 2)
			const y = yy + p.random(-2, 2)
			const angle =
				p.HALF_PI +
				(p.noise(desAng + xx * detAng, desAng + yy * detAng) * 2 - 1) *
					p.TAU *
					0.2
			let sca = 3 + p.random(1)
			sca *= p.random(16, 24) * 1.4
			sca *= amp
			const index = p.floor(p.random(4))
			ctx.globalAlpha = alpha
			stamp(tints.get(index, 128, color), x, y, angle, ww * sca, hh * sca)
		}

		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "girrol",
	})
}

new p5(sketch)
