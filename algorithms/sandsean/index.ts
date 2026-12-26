import p5 from "p5"
import palettes from "../../data/palettes/algorithms/sandsean.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { hexToRgb } from "../../helpers/pointBatch.ts"
import { paletteColor, SplatBuffer } from "../../helpers/sandsea.ts"

// Eight million grains pushed through two alternating simplex warps. A noise mask picks
// between two palettes. Drawn in a 960 x 960 space scaled to the canvas, a slice per frame.

const DENSITY = 2
const PER_FRAME = 60000

type Warp = {
	desAng: number
	detAng: number
	desDes: number
	detDes: number
	desAmp: number
	detAmp: number
	reach: number
	min: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let buffer: SplatBuffer
	let context: CanvasRenderingContext2D
	let scale = 1
	let spaceW = 960
	let spaceH = 960
	let total = 0
	let done = 0
	let rgb1: [number, number, number][] = []
	const rgb2 = palettes.sandsean_mask.map(hexToRgb)
	let warp1: Warp
	let warp2: Warp
	let des1 = 0
	let det1 = 0
	let des2 = 0
	let det2 = 0
	let des3 = 0
	let det3 = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(DENSITY)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const desform = (w: Warp, x: number, y: number): [number, number] => {
		const ang =
			simplexNoise(w.desAng + x * w.detAng, w.desAng + y * w.detAng) *
			p.TWO_PI *
			2
		const amp = simplexNoise(w.desAmp + x * w.detAmp, w.desAmp + y * w.detAmp)
		const des =
			simplexNoise(w.desDes + x * w.detDes, w.desDes + y * w.detDes) *
			w.reach *
			amp *
			p.random(w.min, 1)
		return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
	}

	const makeWarp = (ampScale: number, reach: number, min: number): Warp => ({
		desAng: p.random(1000),
		detAng: p.random(0.007, 0.01) * p.random(0.4, 1) * 0.2,
		desDes: p.random(1000),
		detDes: p.random(0.006, 0.01) * 0.08,
		desAmp: p.random(1000),
		detAmp: p.random(0.006, 0.01) * ampScale,
		reach,
		min,
	})

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		scale = p.min(p.width, p.height) / 960
		spaceW = p.width / scale
		spaceH = p.height / scale
		buffer = new SplatBuffer(p.width * DENSITY, p.height * DENSITY, 50)
		rgb1 = colors.map(hexToRgb)

		warp1 = makeWarp(0.8, 80, 0.5)
		warp2 = makeWarp(10, 3, 0.4)
		des1 = p.random(1000)
		det1 = p.random(0.001, 0.002)
		des2 = p.random(1000)
		det2 = p.random(0.001, 0.002) * p.random(0.4, 0.5) * 0.5
		des3 = p.random(1000)
		det3 = p.random(0.001, 0.002) * p.random(0.4, 0.5) * 3

		total = Math.round((8000000 * spaceW * spaceH) / (960 * 960))
		done = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (!buffer) return
		const toDevice = scale * DENSITY
		const end = Math.min(total, done + PER_FRAME)
		for (; done < end; done++) {
			const add = p.random(1) < 0.01
			const xx = spaceW * p.random(-0.2, 1.2)
			const yy = spaceH * p.random(-0.2, 1.2)
			const amp1 = p.noise(des1 + xx * det1, des1 + yy * det1)
			const ss = p.lerp(2, 4, amp1) * 0.6
			const mask =
				p.noise(des3 + xx * det3, des3 + yy * det3) +
				p.random(-0.1, 0.1) * p.random(1)
			const palette = mask < 0.5 ? rgb1 : rgb2
			const valCol =
				p.noise(des2 + xx * det2, des2 + yy * det2) * palette.length * 3
			let pos = desform(warp1, xx, yy)
			pos = desform(warp2, pos[0], pos[1])
			pos = desform(warp1, pos[0], pos[1])
			pos = desform(warp2, pos[0], pos[1])
			if (p.random(1) < 0.4) pos = desform(warp1, pos[0], pos[1])
			const size = ss * p.random(0.5, 1)
			const base = paletteColor(valCol, palette, 1.1)
			const white = p.random(1) * p.random(1)
			const alpha = (p.random(200, 240) * 0.7 * 0.5) / 255
			const px = pos[0] + p.random(-1, 1) * p.random(1)
			const py = pos[1] + p.random(-1, 1) * p.random(1)
			buffer.point(
				px * toDevice,
				py * toDevice,
				size * toDevice,
				base[0] + (255 - base[0]) * white,
				base[1] + (255 - base[1]) * white,
				base[2] + (255 - base[2]) * white,
				alpha,
				add,
			)
		}
		buffer.flush(context)
		if (done >= total) {
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "sandsean",
	})
}

new p5(sketch)
