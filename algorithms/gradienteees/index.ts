import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// gradienteees (2014): eighty gradient pieces on Processing's default gray: discs
// with a sweep gradient around their center, and corner triangles hatched with
// diagonal lines fading between two palette colors
// The Processing sketch was 800 x 800
const BASE = 800

type Rgb = [number, number, number]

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

	const rgb = (hex: string): Rgb => {
		const c = p.color(hex)
		return [p.red(c), p.green(c), p.blue(c)]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / BASE
		const w = p.width / unit
		const h = p.height / unit
		p.push()
		p.scale(unit)
		// Processing's default background
		p.background(204)
		for (let i = 0; i < 80; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const d = p.random(20, 300)
			const r = p.floor(p.random(4)) * p.PI * 0.5
			const c1 = rcol()
			let c2 = rcol()
			while (colors.length > 1 && c1 === c2) c2 = rcol()
			if (p.random(1) < 0.5) cubito(x, y, d, c1, c2)
			else pelotita(x, y, d, r, c1, c2)
		}
		p.pop()
	}

	// A disc whose color sweeps from c1 to c2 around its center, starting at ang
	const pelotita = (
		x: number,
		y: number,
		dim: number,
		ang: number,
		c1: string,
		c2: string,
	): void => {
		const gradient = ctx.createConicGradient(ang, x, y)
		gradient.addColorStop(0, c1)
		gradient.addColorStop(1, c2)
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, dim / 2, 0, p.TWO_PI)
		ctx.fill()
	}

	const cubito = (
		x: number,
		y: number,
		t: number,
		c1: string,
		c2: string,
	): void => {
		const cant = p.floor(p.dist(0, 0, t, t))
		const tipo = p.floor(p.random(4))
		const a = rgb(c1)
		const b = rgb(c2)
		ctx.lineWidth = 1
		ctx.lineCap = "round"
		for (let i = 0; i < cant; i += 0.5) {
			const k = i / cant
			ctx.strokeStyle = `rgb(${a[0] + (b[0] - a[0]) * k}, ${a[1] + (b[1] - a[1]) * k}, ${a[2] + (b[2] - a[2]) * k})`
			ctx.beginPath()
			if (tipo === 0) {
				ctx.moveTo(x, y + i)
				ctx.lineTo(x + i, y)
			} else if (tipo === 1) {
				ctx.moveTo(x + t, y + t - i)
				ctx.lineTo(x + t - i, y + t)
			} else if (tipo === 2) {
				ctx.moveTo(x, y + t - i)
				ctx.lineTo(x + i, y + t)
			} else {
				ctx.moveTo(x + t, y + i)
				ctx.lineTo(x + t - i, y)
			}
			ctx.stroke()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gradienteees",
	})
}

new p5(sketch)
