import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	mixRgb,
	paletteRgb,
	type Rgb,
	toRgb,
} from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let tile = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgb = toRgb(p, colors)
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): number => p.floor(p.random(colors.length))

	const getColor = (v: number): Rgb => paletteRgb(rgb, v, 1.8)

	const mix = (c: Rgb, target: number, t: number): Rgb =>
		mixRgb(c, [target, target, target], t)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(colors[rcol()])
		tile = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// One tile per frame; the random state carries over between frames
	p.draw = (): void => {
		if (tile >= 30) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		tile++
		const unit = Math.max(p.width, p.height) / SIZE
		const ox = (p.width - SIZE * unit) / 2
		const oy = (p.height - SIZE * unit) / 2
		p.resetMatrix()
		p.translate(ox, oy)
		p.scale(unit)
		const sep = 6
		const ss = SIZE / (sep - 1)
		p.rectMode(p.CENTER)
		{
			let x = p.random(ss, SIZE)
			let y = p.random(ss, SIZE)
			x -= x % ss
			y -= y % ss
			rcol()
			const back = rcol()
			let col = rcol()
			while (col === back) col = rcol()
			p.fill(colors[back])
			p.strokeWeight(1)
			p.stroke(0, 20)
			p.rect(x, y, ss * 0.98, ss * 0.98)
			const da = p.random(0.2)
			const da2 = p.random(0.8)
			const dd = ss * p.random(0.4, 0.8) * 0.05
			p.random(4, 10)
			const ang = p.random(p.TWO_PI)
			const ddd = ss * p.random(0.00003)

			// Twenty thousand thin rotating bars spun around the tile center
			const cc = 20000
			const velCol = p.random(3)
			for (let j = 0; j < cc; j++) {
				const amp = p.map(j, 0, cc, 2.4, 0)
				const tx = x + Math.cos(da * j) * dd + Math.cos(ang) * ddd * j
				const ty = y + Math.sin(da * j) * dd + Math.sin(ang) * ddd * j
				const add = p.random(1) < 0.05
				let c = getColor(Math.cos(j * 0.0001) * velCol)
				if (p.random(1) < 0.2) c = mix(c, 0, p.random(p.random(1)))
				if (p.random(1) < 0.2) c = mix(c, 255, p.random(p.random(1)))
				const alpha = (p.random(255) * p.random(1)) / 255
				const w = p.random(1, 2) * p.random(0.2, 0.5)
				const h = p.random(ss) * p.random(0.2, 0.4) * amp
				const a = da2 * j
				const cos = Math.cos(a) * unit
				const sin = Math.sin(a) * unit
				ctx.setTransform(
					cos * p.pixelDensity(),
					sin * p.pixelDensity(),
					-sin * p.pixelDensity(),
					cos * p.pixelDensity(),
					(ox + tx * unit) * p.pixelDensity(),
					(oy + ty * unit) * p.pixelDensity(),
				)
				ctx.globalCompositeOperation = add ? "lighter" : "source-over"
				ctx.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`
				ctx.fillRect(-w / 2, -h / 2, w, h)
			}
			ctx.globalCompositeOperation = "source-over"
			p.resetMatrix()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gusi2020",
	})
}

new p5(sketch)
