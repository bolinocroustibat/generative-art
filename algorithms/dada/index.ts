import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	// Processing sketch was 960 px wide
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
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
		p.background(0)
		unit = p.min(p.width, p.height) / 960
		p.strokeWeight(unit)
		// Processing's default stroke, only the first square keeps it
		p.stroke(0)

		const sub = p.floor(p.random(6, 15))
		const ss = p.width / sub
		// Same density of squares on any aspect ratio
		const cc = p.floor(sub * sub * p.random(0.4) * (p.height / p.width))
		for (let i = 0; i < cc; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % ss
			y -= y % ss
			const [r, g, b] = rcol()
			p.fill(r, g, b)
			// Also set on the context: p5 skips a fill() equal to its last one, and arc2() sets
			// its gradient on the context behind p5's back
			ctx.fillStyle = `rgb(${r},${g},${b})`
			p.rect(x, y, ss, ss)
			const sss = ss * p.floor(p.random(1, 8))
			p.stroke(255, 20)
			arc2(x + ss * 0.5, y + ss * 0.5, sss * 0.8, sss, rcol(), 0, 200)
		}
	}

	// Ring of quads fading from alpha1 inside to alpha2 outside, each quad stroked
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		rgb: Rgb,
		alpha1: number,
		alpha2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const [r, g, b] = rgb
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, `rgba(${r},${g},${b},${alpha1 / 255})`)
		gradient.addColorStop(1, `rgba(${r},${g},${b},${alpha2 / 255})`)
		ctx.fillStyle = gradient
		ctx.strokeStyle = `rgba(255,255,255,${20 / 255})`
		ctx.lineWidth = unit
		const cc = Math.max(2, Math.floor((Math.max(r1, r2) * Math.PI) / unit))
		const da = p.TWO_PI / cc
		for (let i = 0; i < cc; i++) {
			const ang = da * i
			const c1 = Math.cos(ang)
			const s1a = Math.sin(ang)
			const c2 = Math.cos(ang + da)
			const s2a = Math.sin(ang + da)
			ctx.beginPath()
			ctx.moveTo(x + c1 * r1, y + s1a * r1)
			ctx.lineTo(x + c2 * r1, y + s2a * r1)
			ctx.lineTo(x + c2 * r2, y + s2a * r2)
			ctx.lineTo(x + c1 * r2, y + s1a * r2)
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "dada",
	})
}

new p5(sketch)
