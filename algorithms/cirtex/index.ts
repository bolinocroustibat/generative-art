import p5 from "p5"
import brush01 from "../../data/images/brush/brush01.png?url"
import brush02 from "../../data/images/brush/brush02.png?url"
import brush03 from "../../data/images/brush/brush03.png?url"
import brush04 from "../../data/images/brush/brush04.png?url"
import {
	getPaletteColor,
	loadImages,
	withAlpha,
} from "../../helpers/ciruela.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

const STROKES = 100000
// Time spent stamping strokes per frame, in milliseconds
const FRAME_BUDGET = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: p5.Color[] = []
	let brushes: p5.Image[] = []
	let canvas: HTMLCanvasElement
	let cursor = STROKES
	// Pixel sizes are given for a 960 px canvas and scaled by this unit
	let unit = 1
	let detAng = 0
	let desAng = 0
	let detAmp = 0
	let detCol = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		canvas = p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
			.elt as HTMLCanvasElement
		p.pixelDensity(2)
		colors = (await getColorPalette()).map((c) => p.color(c))
		brushes = await loadImages(p, [brush01, brush02, brush03, brush04])
		seed = p.floor(p.random(999999))
		generate()
	}

	const rbrush = (): p5.Image => brushes[p.floor(p.random(brushes.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960
		p.background(0)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.imageMode(p.CENTER)
		for (let i = 0; i < 100; i++) {
			const c = colors[p.floor(p.random(colors.length))]
			p.tint(p.lerpColor(p.color(0), c, p.random(0.3)))
			p.push()
			p.translate(p.random(p.width), p.random(p.height))
			p.rotate(p.random(p.TAU))
			const sca = p.width * p.random(0.5, 1.2)
			p.image(rbrush(), 0, 0, sca, sca)
			p.pop()
		}
		p.pop()
		detAng = p.random(0.005) / unit
		desAng = p.random(10000)
		detAmp = p.random(0.002) / unit
		detCol = p.random(0.0008, 0.002) / unit
		cursor = 0
		canvas.dataset.done = "false"
		p.loop()
	}

	// Small brush strokes, stamped over several frames
	p.draw = (): void => {
		if (cursor >= STROKES) {
			if (p.isLooping()) {
				p.noLoop()
				canvas.dataset.done = "true"
			}
			return
		}
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.imageMode(p.CENTER)
		p.noStroke()
		const start = performance.now()
		while (cursor < STROKES && performance.now() - start < FRAME_BUDGET) {
			let xx = p.random(-0.2, 1.2) * p.width
			let yy = p.random(-0.2, 1.2) * p.height
			const ww = p.random(4, 12) * p.random(1) * 0.2 * unit
			let hh = ww * p.random(0.1, p.random(0.3, 1.2)) * p.random(0.4, 1.2)
			const d = 0.01 / unit
			xx -= (p.noise(xx * d, yy * d, 100) * 2 - 1) * 500 * unit
			yy -= (p.noise(yy * d, 100, xx * d) * 2 - 1) * 500 * unit
			const col = getPaletteColor(
				p,
				colors,
				p.random(2) * p.random(1) +
					p.noise(xx * detCol, yy * detCol) * colors.length * 5,
				0.6,
			)
			p.tint(withAlpha(p, col, p.random(255) * p.random(1)))
			p.push()
			p.translate(xx + p.random(-2, 2) * unit, yy + p.random(-2, 2) * unit)
			p.rotate(
				p.HALF_PI +
					(p.noise(desAng + xx * detAng, desAng + yy * detAng) * 2 - 1) * p.TAU,
			)
			const amp = simplexNoise(xx * detAmp, yy * detAmp) + 1
			let sca = 3 + p.random(1)
			sca *= p.random(16, 24) * 1.4
			sca *= amp
			hh *= amp
			p.random(1)
			p.image(rbrush(), 0, 0, ww * sca, hh * sca)
			p.pop()
			cursor++
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cirtex",
	})
}

new p5(sketch)
