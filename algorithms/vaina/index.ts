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
	// Blocks still to draw, spread over frames
	let remaining = 0
	let step: () => void = () => {}

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// CSS color string of the palette gradient at v with an alpha in 0..255
	const getColor = (value: number, alpha = 255): string => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		const c = p.lerpColor(c1, c2, (v % 1) ** 3.8)
		return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`
	}

	const gradient = (
		x0: number,
		y0: number,
		x1: number,
		y1: number,
		from: string,
		to: string,
	): CanvasGradient => {
		const g = ctx.createLinearGradient(x0, y0, x1, y1)
		g.addColorStop(0, from)
		g.addColorStop(1, to)
		return g
	}

	const quad = (pts: number[]): void => {
		ctx.beginPath()
		ctx.moveTo(pts[0], pts[1])
		for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
		ctx.closePath()
		ctx.fill()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Drawn in a space 960 units across the shorter side, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit
		p.resetMatrix()
		p.background(0)
		p.push()
		p.scale(unit)

		const sub = 1000
		for (let k = 0; k < 4; k++) {
			const ic1 = p.random(colors.length)
			const dc1 = p.random(0.01) * p.random(0.4, 1)
			const ic2 = p.random(colors.length)
			const dc2 = p.random(0.01) * p.random(0.4, 1)
			const pwr = p.random(1, 3)
			for (let i = 0; i < sub; i++) {
				const y1 = (i / sub) ** pwr * height
				const y2 = ((i + 1) / sub) ** pwr * height
				ctx.fillStyle = gradient(
					0,
					0,
					width,
					0,
					getColor(ic1 + dc1 * (i + 0.5), 180),
					getColor(ic2 + dc2 * (i + 0.5), 180),
				)
				ctx.fillRect(0, y1, width, y2 - y1 + 0.5)
			}
		}
		p.pop()

		const bb = 20
		remaining = 500
		ctx.canvas.dataset.done = "false"
		p.loop()
		step = (): void => {
			let w = p.floor(p.random(12, 30) * p.random(0.5, 1)) * 10
			let h = p.floor(p.random(9, 20) * p.random(0.7, 1)) * 10
			w -= w % 40
			h -= h % 40
			const x = p.random(bb, width - bb - w)
			let y = p.random(bb, height - bb - h)
			y += h
			y -= y % 80
			y -= h - 80 + bb
			build(
				x,
				y,
				w,
				h,
				p.floor(p.random(8, 30) * 0.5),
				p.floor(p.random(8, 30) * 0.5),
				p.floor(p.random(8, 30) * 0.5),
			)
		}
	}

	p.draw = (): void => {
		if (remaining <= 0) return
		const start = performance.now()
		p.push()
		p.scale(p.min(p.width, p.height) / 960)
		while (remaining > 0 && performance.now() - start < 40) {
			step()
			remaining--
		}
		p.pop()
		if (remaining <= 0) {
			p.noLoop()
			ctx.canvas.dataset.done = "true"
		}
	}

	const build = (
		x: number,
		y: number,
		w: number,
		h: number,
		c1: number,
		c2: number,
		c3: number,
	): void => {
		let col = p.floor(p.random(colors.length))
		ctx.fillStyle = gradient(
			0,
			y,
			0,
			y + h,
			getColor(col, 200),
			getColor(col + 0.1, 200),
		)
		ctx.fillRect(x, y, w, h)

		const hh = h / (c1 + 1)
		const col1 = p.random(colors.length)
		const col2 = p.random(colors.length)
		const val = p.random(1)
		const rndCol = p.random(1) < 0.8

		for (let i = 0; i < c1; i++) {
			const xx = x + 1
			const yy = y + 1 + hh * (i + 0.5)
			const cc = i % 2 === 0 ? c2 : c3
			const ww = w / cc
			const ric = p.random(colors.length)
			const acd = p.random(colors.length) * p.random(0.5, 1)
			for (let j = 0; j < cc; j++) {
				const coco = p.random(1) < val ? col1 : col2
				const xxx = xx + ww * j
				const www = ww - 2
				const hhh = hh - 2
				const top = rndCol ? getColor(ric + p.random(acd)) : getColor(coco)
				const bottom = rndCol
					? getColor(ric + p.random(acd))
					: getColor(coco + 0.2)
				ctx.fillStyle = gradient(0, yy, 0, yy + hhh, top, bottom)
				ctx.fillRect(xxx, yy, www, hhh)
				ctx.fillStyle = "rgba(0,0,0,0.706)"
				ctx.fillRect(xxx, yy, www, hh * 0.4 - 2)
			}
		}

		p.random(colors.length)
		col = colors.length - 1
		const d = w * 0.5
		const shd = p.random(p.random(160, 250), 250)
		// Cast shadows below and to the right of the block
		ctx.fillStyle = gradient(
			0,
			y + h,
			0,
			y + h + d,
			getColor(col, shd),
			getColor(col - 0.1, 0),
		)
		quad([x, y + h, x + w, y + h, x + w + d, y + h + d, x + d, y + h + d])
		ctx.fillStyle = gradient(
			x + w,
			0,
			x + w + d,
			0,
			getColor(col, shd),
			getColor(col + 0.1, 0),
		)
		quad([x + w, y, x + w, y + h, x + w + d, y + h + d, x + w + d, y + d])
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "vaina",
	})
}

new p5(sketch)
