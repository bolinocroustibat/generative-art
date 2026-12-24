import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Rgba = [number, number, number, number]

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
		const back = rcol()
		p.background(back[0], back[1], back[2])

		// The original was 960 px wide: noise frequencies and sizes follow that scale
		const span = p.min(p.width, p.height)
		const unit = span / 960

		const des1 = p.random(1000)
		const det1 = p.random(0.01) / unit
		const des2 = p.random(1000)
		const det2 = p.random(0.006) / unit
		const des3 = p.random(1000)
		const det3 = p.random(0.01) / unit
		p.random(1000) // des4, unused in the original
		p.random(0.01) // det4, unused in the original

		const count = p.round((500 * p.width * p.height) / (span * span))
		p.noStroke()
		for (let i = 0; i < count; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const d = 1 + p.noise(des2 + x * det2, des2 + y * det2) * 10
			const n = p.noise(des1 + x * det1 * d, des1 + y * det1 * d) ** 2
			const s = span * p.map(n, 0, 1, 0.0, 0.4)
			const amp = 1 + p.noise(des3 + x * det3, des3 + y * det3) * 1.8
			const col = rcol()

			const a = p.noise(des2 + x * det2, des2 + y * det2) * p.TAU * 2

			const faint: Rgba = [255, 255, 255, 4]
			arc2(x, y, s, s * amp, a - 0.2, a + 0.2, rcol(), 20, 250, faint)
			const tip = rcol()
			p.stroke(255, 4)
			p.fill(tip[0], tip[1], tip[2])
			p.arc(x, y, s * amp, s * amp, a - 0.02, a + 0.02, p.PIE)

			arc2(x, y, s, s * amp, 0, p.TAU, col, 180, 0, faint)
			p.fill(col[0], col[1], col[2], 60)
			p.ellipse(x, y, s * 0.14, s * 0.14)
			p.fill(col[0], col[1], col[2])
			p.ellipse(x, y, s * 0.1, s * 0.1)

			const a1 = p.random(p.TAU)
			const a2 = a1 + p.HALF_PI * p.random(0.2, 1.2)
			const edgeColor = rcol()
			const edge: Rgba = [edgeColor[0], edgeColor[1], edgeColor[2], 40]
			arc2(x, y, s * 0.6, s * 0.95, a1, a2, rcol(), 200, 0, edge)
		}
		p.noStroke()
	}

	// Ring sector between diameters s1 and s2, fading from alpha alp1 to alp2.
	// The original built it from thin quads; with a stroke, their edges show as radial hatching.
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
		stroke: Rgba,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 <= 0 && r2 <= 0) return
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alp1))
		gradient.addColorStop(1, rgba(col, alp2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, a1, a2)
		ctx.arc(x, y, r1, a2, a1, true)
		ctx.closePath()
		ctx.fill()

		// Hatching: quad edges sit 2 px apart on the outer radius, closer inside.
		// Shared edges were stroked twice; draw their average coverage as a fill.
		const rMax = p.max(r1, r2)
		const doubled = 1 - (1 - stroke[3] / 255) ** 2
		const coverage = (r: number): number =>
			doubled * p.min(1, rMax / p.max(r, 0.5) / 2)
		const hatch = ctx.createRadialGradient(x, y, r1, x, y, r2)
		hatch.addColorStop(0, rgba(stroke, coverage(r1) * 255))
		hatch.addColorStop(1, rgba(stroke, coverage(r2) * 255))
		ctx.fillStyle = hatch
		ctx.fill()
		ctx.strokeStyle = rgba(stroke, stroke[3])
		ctx.lineWidth = 1
		ctx.stroke()
	}

	const rgba = (col: readonly number[], alpha: number): string => {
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
		algorithmName: "datitos",
	})
}

new p5(sketch)
