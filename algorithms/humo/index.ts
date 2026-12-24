import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const rgba = (hex: string, alpha: number): string => {
		const c = p.color(hex)
		return `rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`
	}

	// Ring fading from alpha1 at the inner diameter to alpha2 at the outer one
	const glow = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: string,
		alpha1: number,
		alpha2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alpha1))
		gradient.addColorStop(1, rgba(col, alpha2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TWO_PI)
		ctx.arc(x, y, r1, 0, p.TWO_PI, true)
		ctx.fill()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// Drawn in a 960 x 960 space, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit
		p.push()
		p.scale(unit)
		p.noStroke()
		for (let i = 0; i < 100; i++) {
			let x = p.random(w)
			let y = p.random(h)
			const s = 2 ** p.floor(p.random(6)) * 10
			x -= x % 10
			y -= y % 10

			p.fill(rcol())
			p.ellipse(x, y, s, s)
			glow(x, y, s, s * 6, rcol(), 80, 0)
			glow(x, y, s, s * 3, rcol(), 80, 0)

			p.fill(250)
			p.ellipse(x, y, s * 0.1, s * 0.1)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "humo",
	})
}

new p5(sketch)
