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
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const BLOCK_COUNT = 2000
	const FRAME_BUDGET = 40
	let cursor = BLOCK_COUNT
	let span = 0

	// Blocks are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (cursor >= BLOCK_COUNT) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (cursor < BLOCK_COUNT && performance.now() - start < FRAME_BUDGET) {
			block()
			cursor++
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		// The Processing sketch was 960 x 960: block sizes are powers of two of that side
		span = p.min(p.width, p.height)
		p.noStroke()
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const block = (): void => {
		const ww = span / p.pow(2, p.floor(p.random(2, 9)))
		const hh = span / p.pow(2, p.floor(p.random(2, 9)))
		let x = p.random(p.width + ww)
		let y = p.random(p.height + hh)
		x -= x % ww
		y -= y % hh

		const dd = p.min(ww, hh) * p.random(1)

		// Drop shadow on the right and below, fading away from the block
		let gradient = ctx.createLinearGradient(x + ww, 0, x + ww + dd, 0)
		gradient.addColorStop(0, black(50))
		gradient.addColorStop(1, black(0))
		quad(
			gradient,
			x + ww,
			y,
			x + ww,
			y + hh,
			x + ww + dd,
			y + hh + dd,
			x + ww + dd,
			y + dd,
		)

		gradient = ctx.createLinearGradient(0, y + hh, 0, y + hh + dd)
		gradient.addColorStop(0, black(50))
		gradient.addColorStop(1, black(0))
		quad(
			gradient,
			x,
			y + hh,
			x + ww,
			y + hh,
			x + ww + dd,
			y + hh + dd,
			x + dd,
			y + hh + dd,
		)

		ctx.fillStyle = rcol()
		ctx.fillRect(x, y, ww, hh)

		// Faint corner shading: dark at the bottom right, light at the top left
		rcol()
		gradient = ctx.createLinearGradient(x, y, x + ww, y + hh)
		gradient.addColorStop(0, black(0))
		gradient.addColorStop(1, black(6))
		ctx.fillStyle = gradient
		ctx.fillRect(x, y, ww, hh)

		rcol()
		gradient = ctx.createLinearGradient(x, y, x + ww, y + hh)
		gradient.addColorStop(0, "rgba(255,255,255,0.0235)")
		gradient.addColorStop(1, "rgba(255,255,255,0)")
		ctx.fillStyle = gradient
		ctx.fillRect(x, y, ww, hh)

		const cw = p.floor(p.random(1, 20))
		const ch = p.floor(p.random(1, 20))
		const w = ww / cw
		const h = hh / ch
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				ctx.fillStyle = rcol()
				ctx.fillRect(x + w * i, y + h * j, w, h)
			}
		}

		// Alternating vertical and horizontal shade on the cells
		const shw = p.random(200) * p.random(1)
		for (let i = 0; i < cw; i++) {
			const s1 = i % 2 === 0 ? 0 : shw
			const s2 = i % 2 === 0 ? shw : 0
			gradient = ctx.createLinearGradient(0, y, 0, y + hh)
			gradient.addColorStop(0, black(s1))
			gradient.addColorStop(1, black(s2))
			ctx.fillStyle = gradient
			ctx.fillRect(x + w * i, y, w, hh)
		}
		for (let i = 0; i < ch; i++) {
			const s1 = i % 2 === 0 ? 0 : shw
			const s2 = i % 2 === 0 ? shw : 0
			gradient = ctx.createLinearGradient(x, 0, x + ww, 0)
			gradient.addColorStop(0, black(s1))
			gradient.addColorStop(1, black(s2))
			ctx.fillStyle = gradient
			ctx.fillRect(x, y + h * i, ww, h)
		}
	}

	const quad = (
		style: CanvasGradient,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		x3: number,
		y3: number,
		x4: number,
		y4: number,
	): void => {
		ctx.fillStyle = style
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.lineTo(x3, y3)
		ctx.lineTo(x4, y4)
		ctx.closePath()
		ctx.fill()
	}

	const black = (alpha: number): string => {
		return `rgba(0,0,0,${alpha / 255})`
	}

	const rcol = (): string => {
		return colors[p.floor(p.random(colors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ccss",
	})
}

new p5(sketch)
