import p5 from "p5"
import { createBrushTinter, loadBrushes2020 } from "../../helpers/brush2020.ts"
import { HeightField } from "../../helpers/heightField.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// A contour map painted with brushes. Strokes follow the contour lines of a smooth noise
// height field, each one a row of translucent textured dabs stretched along the line and
// colored by the height band it starts in. Strokes that start near a band edge are thin and
// dark, and draw the contours. Painted over frames.

const STROKES_PER_FRAME = 140

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let brushes: HTMLImageElement[] = []
	let tint: (
		index: number,
		r: number,
		g: number,
		b: number,
	) => HTMLCanvasElement
	let field: HeightField | null = null
	let bands = 8
	let bandColors: Rgb[] = []
	let ink: Rgb = [0, 0, 0]
	let unit = 1
	let total = 0
	let done = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		brushes = await loadBrushes2020()
		tint = createBrushTinter(brushes, 160)
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const paper = sorted[sorted.length - 1]
		ink = sorted[0]
		const middle = sorted.slice(1, -1)
		const pool = middle.length > 0 ? middle : sorted
		bands = p.floor(p.random(6, 12))
		// Neighbouring bands never share a color
		bandColors = []
		for (let b = 0; b < bands; b++) {
			let c = p.random(pool)
			for (
				let t = 0;
				t < 5 && pool.length > 1 && c === bandColors[b - 1];
				t++
			) {
				c = p.random(pool)
			}
			bandColors.push(c)
		}

		const ox = p.random(1000)
		const oy = p.random(1000)
		const det = p.random(0.0012, 0.0024) / unit
		field = new HeightField(p.width, p.height, 4 * unit, (x, y) => {
			const h =
				simplexNoise(ox + x * det, oy + y * det) +
				simplexNoise(oy + x * det * 2.3, ox + y * det * 2.3) * 0.35
			return p.constrain(h * 0.4 + 0.5, 0, 0.999)
		})

		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.fillStyle = `rgb(${paper[0]},${paper[1]},${paper[2]})`
		context.fillRect(0, 0, context.canvas.width, context.canvas.height)
		context.restore()

		total = Math.round(7000 * (p.width / p.height))
		done = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	const stroke = (): void => {
		if (!field) return
		let x = p.random(-0.05, 1.05) * p.width
		let y = p.random(-0.05, 1.05) * p.height
		const [h0] = field.sample(x, y)
		const level = h0 * bands
		const band = Math.floor(level)
		const edge = Math.min(level - band, 1 - (level - band))
		const contour = edge < 0.05
		const c = contour ? ink : bandColors[band]
		const brush = p.floor(p.random(brushes.length))
		const image = tint(brush, c[0], c[1], c[2])
		const length = (contour ? p.random(14, 24) : p.random(30, 70)) * unit
		const thick = (contour ? p.random(4, 7) : p.random(14, 30)) * unit
		const dabs = p.floor(p.random(8, 30))
		const dir = p.random(1) < 0.5 ? 1 : -1
		context.globalAlpha = contour ? 0.5 : p.random(0.12, 0.3)
		for (let d = 0; d < dabs; d++) {
			const [, dx, dy] = field.sample(x, y)
			const m = Math.hypot(dx, dy) || 1
			const tx = (-dy / m) * dir
			const ty = (dx / m) * dir
			context.save()
			context.translate(x, y)
			context.rotate(Math.atan2(ty, tx))
			context.drawImage(image, -length / 2, -thick / 2, length, thick)
			context.restore()
			x += tx * length * 0.35
			y += ty * length * 0.35
		}
		context.globalAlpha = 1
	}

	p.draw = (): void => {
		if (!field) return
		const end = Math.min(total, done + STROKES_PER_FRAME)
		for (; done < end; done++) stroke()
		if (done >= total) {
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_brushtopo",
	})
}

new p5(sketch)
