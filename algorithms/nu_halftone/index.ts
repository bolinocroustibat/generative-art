import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// A print in rotated screens. A hidden picture is made of soft discs, bands and noise; each
// ink reads it through its own mix of that picture and its own noise, and is printed as a
// screen of dots (or, now and then, of lines) turned to its own angle, the dot size growing
// with the ink's value. Inks multiply over the paper as on a risograph, each screen slightly
// out of register, and a fine grain covers the print. One screen per frame.

type Blob = { x: number; y: number; r: number; v: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let unit = 1
	let paper: Rgb = [255, 255, 255]
	let inks: Rgb[] = []
	let blobs: Blob[] = []
	let bands = { angle: 0, freq: 0, weight: 0 }
	let layer = 0
	let ox = 0
	let det = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, a = 1): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

	// The hidden picture, 0 to 1
	const picture = (x: number, y: number): number => {
		let v = 0
		for (const b of blobs) {
			const d = Math.hypot(x - b.x, y - b.y) / b.r
			v += b.v * Math.exp(-d * d * 2)
		}
		const along = x * Math.cos(bands.angle) + y * Math.sin(bands.angle)
		v += (Math.sin(along * bands.freq) * 0.5 + 0.5) * bands.weight
		v += simplexNoise(ox + x * det, ox + y * det) * 0.25
		return Math.max(0, Math.min(1, v))
	}

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(b) - luminance(a),
		)
		paper = sorted[0]
		inks = p.shuffle(sorted.slice(1))
		if (inks.length === 0) inks = [[0, 0, 0]]
		inks = inks.slice(0, p.floor(p.random(2, Math.min(5, inks.length + 1))))
		ox = p.random(1000)
		det = p.random(0.001, 0.003) / unit
		blobs = []
		const count = p.floor(p.random(3, 9))
		for (let i = 0; i < count; i++) {
			blobs.push({
				x: p.random(p.width),
				y: p.random(p.height),
				r: p.random(120, 420) * unit,
				v: p.random(0.4, 1),
			})
		}
		bands = {
			angle: p.random(p.TWO_PI),
			freq: p.random(0.004, 0.02) / unit,
			weight: p.random(1) < 0.5 ? p.random(0.1, 0.35) : 0,
		}
		context.globalCompositeOperation = "source-over"
		context.fillStyle = css(paper)
		context.fillRect(0, 0, p.width, p.height)
		layer = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	const screen = (ink: Rgb, index: number): void => {
		const spacing = p.random(7, 14) * unit
		const angle = p.random(p.TWO_PI)
		const ca = Math.cos(angle)
		const sa = Math.sin(angle)
		const own = p.random(1000)
		const ownDet = p.random(0.001, 0.004) / unit
		const share = p.random(0.4, 0.85)
		const invert = p.random(1) < 0.35
		const contrast = p.random(1, 2.2)
		const dx = p.random(-3, 3) * unit
		const dy = p.random(-3, 3) * unit
		const lines = index > 0 && p.random(1) < 0.2
		const cx = p.width / 2
		const cy = p.height / 2
		const reach = Math.hypot(p.width, p.height) / 2 + spacing
		context.globalCompositeOperation = "multiply"
		context.fillStyle = css(ink, 0.92)
		context.strokeStyle = css(ink, 0.92)
		for (let v = -reach; v < reach; v += spacing) {
			for (let u = -reach; u < reach; u += lines ? spacing * 0.5 : spacing) {
				const x = cx + u * ca - v * sa
				const y = cy + u * sa + v * ca
				if (x < -spacing || y < -spacing) continue
				if (x > p.width + spacing || y > p.height + spacing) continue
				let value =
					picture(x, y) * share +
					(simplexNoise(own + x * ownDet, own + y * ownDet) * 0.5 + 0.5) *
						(1 - share)
				if (invert) value = 1 - value
				value = Math.max(0, Math.min(1, (value - 0.5) * contrast + 0.5))
				if (value < 0.04) continue
				if (lines) {
					// A dash along the line, as thick as the value
					context.lineWidth = spacing * 0.9 * value
					context.beginPath()
					context.moveTo(
						x + dx - ca * spacing * 0.3,
						y + dy - sa * spacing * 0.3,
					)
					context.lineTo(
						x + dx + ca * spacing * 0.3,
						y + dy + sa * spacing * 0.3,
					)
					context.stroke()
				} else {
					const r = spacing * 0.62 * Math.sqrt(value)
					context.beginPath()
					context.arc(x + dx, y + dy, r, 0, p.TWO_PI)
					context.fill()
				}
			}
		}
		context.globalCompositeOperation = "source-over"
	}

	const grain = (): void => {
		const count = Math.floor((p.width * p.height) / (unit * unit) / 40)
		for (let i = 0; i < count; i++) {
			const light = p.random(1) < 0.5
			context.fillStyle = light ? css(paper, 0.25) : css(inks[0], 0.08)
			const s = p.random(0.5, 1.5) * unit
			context.fillRect(p.random(p.width), p.random(p.height), s, s)
		}
	}

	p.draw = (): void => {
		if (inks.length === 0) return
		if (layer < inks.length) {
			screen(inks[layer], layer)
			layer++
			return
		}
		grain()
		p.noLoop()
		context.canvas.dataset.done = "true"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_halftone",
	})
}

new p5(sketch)
