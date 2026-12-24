import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const random2 = (x: number, y: number): number => {
	const d = x * 12.9898 + y * 78.233
	return Math.abs(Math.sin(d) * 43758.5453123) % 1
}

const noise2 = (x: number, y: number): number => {
	const ix = Math.floor(x)
	const iy = Math.floor(y)
	const fx = x % 1
	const fy = y % 1
	const a = random2(ix, iy)
	const b = random2(ix + 1, iy)
	const c = random2(ix, iy + 1)
	const d = random2(ix + 1, iy + 1)
	const ux = fx * fx * (3 - 2 * fx)
	const uy = fy * fy * (3 - 2 * fy)
	return a + (b - a) * ux + (c - a) * uy * (1 - ux) + (d - b) * ux * uy
}

const fbm = (x: number, y: number): number => {
	let val = 0
	let amp = 0.5
	for (let i = 0; i < 6; i++) {
		val += amp * noise2(x, y)
		x *= 2
		y *= 2
		amp *= 0.5
	}
	return val
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	// Strokes still to draw, spread over frames
	let remaining = 0
	let step: () => void = () => {}

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, (v % 1) ** 0.8)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Drawn in a space 960 units across the shorter side, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit
		p.blendMode(p.BLEND)
		p.background(0)

		const det1 = p.random(0.002, 0.003) * 0.6
		const det2 = p.random(0.002, 0.003) * 0.6
		const detCol1 = p.random(0.006, 0.01) * 0.1
		const detCol2 = p.random(0.006, 0.01) + 0.4
		const vel = 2
		const ctx = p.drawingContext as CanvasRenderingContext2D

		const lar = p.floor(p.random(40, 50) * 0.8)
		remaining = 24000
		ctx.canvas.dataset.done = "false"
		p.loop()
		step = (): void => {
			let xx = width * p.random(-0.06, 1.06)
			let yy = height * p.random(-0.06, 1.06)
			const detCol = p.random(1) < 0.4 ? detCol2 : detCol1
			const c = getColor(
				fbm(xx * detCol, yy * detCol + seed) ** 1.4 * colors.length * 3,
			)
			ctx.fillStyle = `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${40 / 255})`
			const lim = p.floor(lar * p.random(0.45, 0.55))
			ctx.beginPath()
			for (let j = 0; j < lar; j++) {
				const ang =
					j < lim
						? fbm(xx * det1 + seed, yy * det1 + seed) * p.TWO_PI * 4
						: fbm(xx * det2 + seed, yy * det2 + seed) * p.TWO_PI * 8
				xx += p.cos(ang) * vel
				yy += p.sin(ang) * vel
				if (j === 0) ctx.moveTo(xx, yy)
				else ctx.lineTo(xx, yy)
			}
			ctx.closePath()
			ctx.fill()
		}
	}

	p.draw = (): void => {
		if (remaining <= 0) return
		const start = performance.now()
		p.push()
		p.scale(p.min(p.width, p.height) / 960)
		p.blendMode(p.ADD)
		while (remaining > 0 && performance.now() - start < 40) {
			step()
			remaining--
		}
		p.blendMode(p.BLEND)
		p.pop()
		if (remaining <= 0) {
			p.noLoop()
			;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
				"true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "venalas",
	})
}

new p5(sketch)
