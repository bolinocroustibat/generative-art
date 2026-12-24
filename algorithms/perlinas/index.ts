import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	mixRgb,
	paletteRgb,
	type Rgb,
	rgbaString,
	toRgb,
} from "../../helpers/rgbPalette.ts"

// Packed clouds of dust, each a disc of shaded points, drawn in a 960 x 960
// space centered on the canvas over several frames
const SPACE = 960
const TRIES = 1400
const WHITE: Rgb = [255, 255, 255]
const BLACK: Rgb = [0, 0, 0]

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let tries = TRIES
	let desCol = 0
	let detSize = 0
	let detAmp = 0
	let points: Array<{ x: number; y: number; s: number }> = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		rgb = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const setDone = (value: string): void => {
		;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done = value
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		points = []
		p.background(rgbaString(rgb[Math.floor(p.random(rgb.length))]))
		desCol = p.random(rgb.length)
		detSize = p.random(0.04)
		detAmp = p.random(0.03)
		tries = 0
		setDone("false")
	}

	// One candidate: kept if it overlaps no earlier cloud, then drawn
	const tryCloud = (ctx: CanvasRenderingContext2D, px: number): void => {
		const x = p.random(SPACE)
		const y = p.random(SPACE)
		let ns = simplexNoise(x * detSize, y * detSize) * 0.5 + 0.3
		// Below zero the size is undefined and the candidate draws nothing
		if (ns < 0) return
		ns = ns ** 1.8 + 0.2
		ns *= p.noise(x * detAmp, y * detAmp) ** 0.8 * 4
		const s = ns * 9 * Math.floor(p.random(4, p.random(12) * p.random(0.2, 1)))
		for (const o of points) {
			if (Math.hypot(x - o.x, y - o.y) < (s + o.s) * 0.5) return
		}
		points.push({ x, y, s })

		let col = mixRgb(
			WHITE,
			paletteRgb(rgb, desCol + Math.sqrt(s), 1.8),
			p.random(1),
		)
		col = mixRgb(BLACK, col, p.random(0.5, 1))
		const r = s * p.random(0.5, p.random(p.random(1, 4)))
		const cc = Math.floor(r * r * Math.PI)
		for (let k = 0; k < cc * 4; k++) {
			ctx.globalCompositeOperation =
				p.random(1) < 0.2 ? "lighter" : "source-over"
			const ang = p.random(Math.PI * 2)
			const dis = r * Math.sqrt(p.random(1) * p.random(0.5, 1))
			const da = Math.sin(ang + Math.PI * 0.3) * 0.5 + 0.5
			ctx.fillStyle = rgbaString(
				mixRgb(col, BLACK, da * 0.4),
				p.random(p.random(100), 180),
			)
			ctx.fillRect(
				x + Math.cos(ang) * dis - px / 2,
				y + Math.sin(ang) * dis - px / 2,
				px,
				px,
			)
		}
		ctx.globalCompositeOperation = "source-over"
	}

	p.draw = (): void => {
		if (tries >= TRIES) return
		const scale = Math.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * scale) / 2, (p.height - SPACE * scale) / 2)
		p.scale(scale)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		// One point covers one unit of the 960 space, and at least one canvas pixel
		const px = Math.max(1, 1 / scale)
		const begin = performance.now()
		while (tries < TRIES && performance.now() - begin < 40) {
			tryCloud(ctx, px)
			tries++
		}
		p.pop()
		if (tries >= TRIES) setDone("true")
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "perlinas",
	})
}

new p5(sketch)
