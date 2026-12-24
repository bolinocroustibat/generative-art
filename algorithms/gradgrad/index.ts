import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px square
const BASE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const rgba = (c: p5.Color, alpha: number): string => {
		const a = p.constrain(alpha, 0, 255) / 255
		return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${a})`
	}

	// Quad from (x1, y1) to (x2, y2) whose alpha fades from a1 at the top to a2 at the bottom,
	// like Processing's per-vertex fill
	const fadeRect = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		c: p5.Color,
		a1: number,
		a2: number,
	): void => {
		const gradient = ctx.createLinearGradient(0, y1, 0, y2)
		gradient.addColorStop(0, rgba(c, a1))
		gradient.addColorStop(1, rgba(c, a2))
		ctx.fillStyle = gradient
		ctx.fillRect(x1, y1, x2 - x1, y2 - y1)
	}

	const generate = (): void => {
		p.randomSeed(seed)

		const unit = p.min(p.width, p.height) / BASE
		const W = p.width / unit
		const H = p.height / unit

		p.push()
		p.scale(unit)
		p.background(rcol())

		p.noStroke()
		const diag = p.sqrt(W * W + H * H)
		for (let i = 0; i < 40; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const a = p.random(p.TWO_PI)
			const hh = BASE * 0.2 * p.random(0.1, 1)
			const col = rcol()
			const alp = p.random(500 * p.random(1))

			const cw = p.floor(p.random(6, 130))
			const ch = p.floor(p.random(6, 30))
			const sw = (diag * 2) / cw
			const sh = hh / ch

			p.push()
			p.translate(x, y)
			p.rotate(a)
			if (p.random(1) < 0.5) {
				fadeRect(-diag, -hh, diag, hh, col, 0, alp)
			} else {
				for (let k = 0; k < ch; k++) {
					for (let j = 0; j < cw; j++) {
						if ((j + k) % 2 === 0) continue
						const a1 = p.map(k, 0, ch, 0, alp)
						const a2 = p.map(k + 1, 0, ch, 0, alp)
						fadeRect(
							-diag + j * sw,
							-hh + k * sh,
							-diag + (j + 1) * sw,
							-hh + (k + 1) * sh,
							col,
							a1,
							a2,
						)
					}
				}
			}
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gradgrad",
	})
}

new p5(sketch)
