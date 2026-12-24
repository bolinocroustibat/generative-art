import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Pixels of a canvas region, where millions of 1 px points are blended by hand
type PointLayer = {
	image: ImageData
	x0: number
	y0: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let density = 2
	let layer: PointLayer | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		density = p.pixelDensity()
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

		const back = rcol()
		p.background(
			p.lerp(240, back[0], 0.2),
			p.lerp(240, back[1], 0.2),
			p.lerp(240, back[2], 0.2),
		)

		// The original was 960 x 960
		const span = p.min(p.width, p.height)
		const unit = span / 960

		const cc = p.floor(p.random(20, 29))
		const ss = span / cc
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		const c1 = rcol()
		const c2 = rcol()
		p.noStroke()
		p.rectMode(p.CENTER)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cols; i++) {
				p.fill(c1[0], c1[1], c1[2])
				p.rect(i * ss, j * ss, ss - 2 * unit, ss - 2 * unit, 3 * unit)
				p.fill(c2[0], c2[1], c2[2])
				if (p.random(1) < 0.1) p.ellipse(i * ss, j * ss, ss * 0.4, ss * 0.4)
			}
		}

		beginPoints(0, 0, p.width, p.height)
		for (let i = 0; i < p.width * p.height; i++) {
			const v = p.random(256)
			const alpha = p.random(16)
			point(p.random(p.width), p.random(p.height), [v, v, v], alpha)
		}
		endPoints()

		for (let i = 0; i < 30; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const w = span * p.random(0.04, p.random(0.2))
			const h = span * p.random(0.04, p.random(0.2))
			const rot = p.random(p.TAU)
			const cr = p.cos(rot)
			const sr = p.sin(rot)
			p.push()
			p.translate(x, y)
			p.rotate(rot)
			p.noStroke()
			const col = rcol()
			p.fill(col[0], col[1], col[2])
			p.rect(0, 0, w, h)
			p.pop()
			const reach = (w + h) * 0.5 + 2
			beginPoints(x - reach, y - reach, reach * 2, reach * 2)
			for (let j = 0; j < w * h * 2; j++) {
				const xx = w * p.random(-0.5, 0.5)
				const yy = h * p.random(-0.5, 0.5)
				const dot = rcol()
				point(x + xx * cr - yy * sr, y + xx * sr + yy * cr, dot, p.random(20))
			}
			endPoints()
		}

		for (let i = 0; i < 5; i++) {
			let cx = p.random(p.width)
			let cy = p.random(p.height)

			cx -= cx % ss
			cy -= cy % ss

			const s = span * p.random(0.05, 0.2)
			const col = rcol()

			p.noStroke()
			p.fill(col[0], col[1], col[2])
			p.ellipse(cx, cy, s, s)
			arc2(cx, cy, s, s * 1.6, [0, 0, 0], 12, 0)
			arc2(cx, cy, s, s * 1.1, [0, 0, 0], 4, 0)

			const area = s * s * 0.5 * p.PI
			beginPoints(cx - s - 2, cy - s - 2, s * 2 + 4, s * 2 + 4)
			for (let j = 0; j < area; j++) {
				const a = p.random(p.TAU)
				const r1 = p.sqrt(p.random(p.random(p.random(0.5), 1), 1))
				const d = s * r1 * 0.5
				point(cx + p.cos(a) * d, cy + p.sin(a) * d, [0, 0, 0], p.random(40))
			}

			for (let j = 0; j < area * 0.6; j++) {
				const a = p.random(p.TAU)
				const r1 = 1 + (1 - p.sqrt(p.random(1))) * 0.5
				const d = s * r1 * 0.5
				point(cx + p.cos(a) * d, cy + p.sin(a) * d, col, p.random(40))
			}
			endPoints()
		}
	}

	// Ring between diameters s1 and s2, fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alp1))
		gradient.addColorStop(1, rgba(col, alp2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, p.max(r1, r2), 0, p.TAU)
		ctx.arc(x, y, p.min(r1, r2), p.TAU, 0, true)
		ctx.fill()
	}

	const beginPoints = (x: number, y: number, w: number, h: number): void => {
		const cw = p.width * density
		const chh = p.height * density
		const x0 = p.constrain(Math.floor(x * density), 0, cw - 1)
		const y0 = p.constrain(Math.floor(y * density), 0, chh - 1)
		const x1 = p.constrain(Math.ceil((x + w) * density), x0 + 1, cw)
		const y1 = p.constrain(Math.ceil((y + h) * density), y0 + 1, chh)
		layer = { image: ctx.getImageData(x0, y0, x1 - x0, y1 - y0), x0, y0 }
	}

	const endPoints = (): void => {
		if (!layer) return
		ctx.putImageData(layer.image, layer.x0, layer.y0)
		layer = null
	}

	// A 1 px point, density x density device pixels, blended over the layer
	const point = (x: number, y: number, col: Rgb, alpha: number): void => {
		if (!layer) return
		const { image, x0, y0 } = layer
		const t = alpha / 255
		const px = Math.round(x * density - density * 0.5) - x0
		const py = Math.round(y * density - density * 0.5) - y0
		const data = image.data
		for (let dy = 0; dy < density; dy++) {
			const yy = py + dy
			if (yy < 0 || yy >= image.height) continue
			for (let dx = 0; dx < density; dx++) {
				const xx = px + dx
				if (xx < 0 || xx >= image.width) continue
				const index = (yy * image.width + xx) * 4
				data[index] += (col[0] - data[index]) * t
				data[index + 1] += (col[1] - data[index + 1]) * t
				data[index + 2] += (col[2] - data[index + 2]) * t
			}
		}
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "diario",
	})
}

new p5(sketch)
