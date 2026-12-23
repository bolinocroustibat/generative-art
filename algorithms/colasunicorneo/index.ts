import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// The original is a P3D sketch that only draws flat shapes at z = 0, so it is ported in 2D.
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
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	let rgbColors: Rgb[] = []

	// Same as getInterpolatedColor, on precomputed channels (called tens of thousands of times)
	const getColor = (v: number, alpha = 255): string => {
		const n = rgbColors.length
		const value = Math.abs(v) % n
		const a = rgbColors[Math.floor(value) % n]
		const b = rgbColors[Math.floor(value + 1) % n]
		const t = value % 1
		const r = a[0] + (b[0] - a[0]) * t
		const g = a[1] + (b[1] - a[1]) * t
		const bl = a[2] + (b[2] - a[2]) * t
		return `rgba(${r}, ${g}, ${bl}, ${alpha / 255})`
	}

	const disc = (x: number, y: number, d: number): void => {
		ctx.beginPath()
		ctx.arc(x, y, d * 0.5, 0, p.TAU)
		ctx.fill()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))
		p.noStroke()

		// The original was 960 x 960: sizes follow the height
		const size = p.height
		const unit = size / 960
		const blobs = p.round((80 * p.width) / p.height)
		for (let k = 0; k < blobs; k++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			let s = size * p.random(0.1, 0.3)
			let ic = p.random(colors.length)
			const dc = p.random(0.02)
			let ang = p.random(p.TAU)
			const vel = 0.02
			while (s > 0.5 * unit) {
				ang += p.random(-0.1, 0.1)
				x += p.cos(ang) * s * vel
				y += p.sin(ang) * s * vel
				ic += dc
				ctx.fillStyle = getColor(ic, 250)
				disc(x, y, s)
				if (p.random(100) < 0.2) {
					const c1 = p.random(colors.length)
					const c2 = c1 + p.random(colors.length) * p.random(1) * 0.5
					ring(x, y, s * 1.2, s * 1.3, c1, c2)
				}
				s *= 0.99
			}

			const cc = Math.trunc(p.random(-2, 4))
			for (let i = 0; i < cc; i++) {
				const xx = p.random(p.width)
				const yy = p.random(p.height)
				const ss = size * p.random(0.001, 0.02)
				const c1 = p.random(colors.length)
				const c2 = c1 + p.random(2) * p.random(1)
				const amp = p.random(0.05, 0.4)
				ctx.fillStyle = getColor(c1)
				disc(xx, yy, ss * amp)
				ring(xx, yy, ss * 1, ss * 0.9, c1, c2)
			}
		}
	}

	// Ring whose color moves from c1 to c2 and back around the circle
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		c1: number,
		c2: number,
	): void => {
		const res = p.floor(p.max(8, p.PI * p.max(s1, s2)))
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const rot = p.random(p.TAU)
		const da = p.TAU / res
		for (let i = 0; i < res; i++) {
			const a1 = rot + da * i
			// Overlap the next segment slightly to hide antialiasing seams
			const a2 = rot + da * (i + 1.3)
			const vc = p.map(p.abs(p.cos(da * (i + 0.5))), 0, 1, c1, c2)
			const c = getColor(vc)
			ctx.fillStyle = `rgb(${p.red(c)}, ${p.green(c)}, ${p.blue(c)})`
			ctx.beginPath()
			ctx.moveTo(x + p.cos(a1) * r1, y + p.sin(a1) * r1)
			ctx.lineTo(x + p.cos(a1) * r2, y + p.sin(a1) * r2)
			ctx.lineTo(x + p.cos(a2) * r2, y + p.sin(a2) * r2)
			ctx.lineTo(x + p.cos(a2) * r1, y + p.sin(a2) * r1)
			ctx.closePath()
			ctx.fill()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "colasunicorneo",
	})
}

new p5(sketch)
