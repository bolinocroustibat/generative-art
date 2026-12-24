import p5 from "p5"
import { createBrushTinter, loadBrushes2020 } from "../../helpers/brush2020.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { mixRgb, type Rgb, toRgb } from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960
const COUNT = 1000000
const DIV = 8
const CELLS = 8
// Time spent drawing strokes per frame, in milliseconds
const FRAME_BUDGET = 60

type Tile = { base: Rgb; over: Rgb; alpha: number }

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let brushes: HTMLImageElement[] = []
	let tint: ReturnType<typeof createBrushTinter>
	let tiles: Tile[] = []
	let cursor = COUNT
	let detAng = 0
	let desAng = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		rgb = toRgb(p, await getColorPalette())
		brushes = await loadBrushes2020()
		tint = createBrushTinter(brushes, 64)
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgb[p.floor(p.random(rgb.length))]

	// Color of the hidden checkered tile map; black outside it
	const getCol = (x: number, y: number): Rgb => {
		const px = Math.trunc(x)
		const py = Math.trunc(y)
		if (px < 0 || py < 0 || px >= SIZE || py >= SIZE) return [0, 0, 0]
		const ss = SIZE / DIV
		const i = Math.floor(px / ss)
		const j = Math.floor(py / ss)
		const tile = tiles[j * DIV + i]
		const l = Math.floor((px - i * ss) / (ss / CELLS))
		const k = Math.floor((py - j * ss) / (ss / CELLS))
		if ((l + k + i + j) % 2 === 0) return tile.base
		return mixRgb(tile.base, tile.over, tile.alpha / 255)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(20)

		tiles = []
		for (let j = 0; j < DIV; j++) {
			for (let i = 0; i < DIV; i++) {
				const base = rcol()
				const over = rcol()
				tiles.push({ base, over, alpha: 200 + p.random(55) })
			}
		}
		detAng = p.random(0.02) * p.random(0.2, 1)
		desAng = p.random(10000)

		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// One short stroke oriented by noise and by the brightness of the color under it
	const stroke = (): void => {
		const ss = SIZE / DIV
		const xx = p.random(SIZE)
		const yy = p.random(SIZE)
		const ww = p.random(4, 12) * p.random(1)
		p.random(20)
		p.random(1)
		const hh = ww * p.random(0.1, 0.3)
		const col = getCol(
			xx + ss * p.random(-0.02, 0.02),
			yy + ss * p.random(-0.02, 0.02),
		)
		const brig = Math.max(col[0], col[1], col[2]) / 255
		const alpha = (p.random(255) * p.random(1)) / 255
		const add = p.random(1) < 0.1
		const tx = xx + p.random(-2, 2)
		const ty = yy + p.random(-2, 2)
		const rot =
			p.noise(desAng + xx * detAng, desAng + yy * detAng) * p.TWO_PI * 10 +
			brig * 8 +
			p.random(-0.2, 0.2)
		let sca = 2 + brig + p.random(2)
		sca *= p.random(0.4, 1)
		const brush = Math.trunc(p.random(4))
		const w = ww * sca
		const h = hh * sca
		ctx.globalCompositeOperation = add ? "lighter" : "source-over"
		ctx.globalAlpha = alpha
		ctx.save()
		ctx.translate(tx, ty)
		ctx.rotate(rot)
		ctx.drawImage(tint(brush, col[0], col[1], col[2]), -w / 2, -h / 2, w, h)
		ctx.restore()
	}

	p.draw = (): void => {
		if (cursor >= COUNT) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const unit = Math.max(p.width, p.height) / SIZE
		ctx.save()
		ctx.translate((p.width - SIZE * unit) / 2, (p.height - SIZE * unit) / 2)
		ctx.scale(unit, unit)
		const start = performance.now()
		while (cursor < COUNT && performance.now() - start < FRAME_BUDGET) {
			for (let i = 0; i < 500 && cursor < COUNT; i++, cursor++) stroke()
		}
		ctx.restore()
		ctx.globalAlpha = 1
		ctx.globalCompositeOperation = "source-over"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lana",
	})
}

new p5(sketch)
