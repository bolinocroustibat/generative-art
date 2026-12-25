import p5 from "p5"
import brushUrl from "../../data/images/brush/brush2.png?url"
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
} from "../../helpers/index.ts"
import blurSource from "./blur.frag?raw"
import brush05 from "./brush05.png?url"
import brush06 from "./brush06.png?url"

const PASSES = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: p5.Color[] = []
	let brushes: p5.Image[] = []
	let brush: p5.Image
	let blur: p5.Shader
	let mask: p5.Graphics
	let canvas: HTMLCanvasElement
	let it = 0
	let dt = 0
	let pass = PASSES

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		canvas = p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
			.elt as HTMLCanvasElement
		p.pixelDensity(2)
		colors = (await getColorPalette()).map((c) => p.color(c))
		brushes = await loadImages(p, [
			brush01,
			brush02,
			brush03,
			brush04,
			brush05,
			brush06,
		])
		brush = await p.loadImage(brushUrl)
		blur = p.createFilterShader(blurSource)
		mask = p.createGraphics(p.width, p.height)
		mask.pixelDensity(1)
		seed = p.floor(p.random(999999))
		generate()
	}

	// Brush stamps whose color drives the blur strength of each channel; not seeded
	const buildMask = (): void => {
		const cc = p.floor(p.random(6, 16))
		const ss = p.width / cc
		mask.noStroke()
		mask.imageMode(p.CENTER)
		mask.background(0)
		for (let i = 0; i < 30; i++) {
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			xx -= xx % ss
			yy -= yy % ss
			let s = p.width * p.random(0.4, 1.4) * p.random(0.2, 1) * p.random(0.5, 1)
			s *= p.random(1, 3) * p.random(0.5, 1)
			const bri = p.random(255)
			mask.tint(
				bri * p.random(0.7, 1.3),
				bri * p.random(0.7, 1.3),
				bri * p.random(0.7, 1.3),
				p.random(255),
			)
			mask.push()
			mask.translate(xx, yy)
			mask.rotate(p.random(p.TAU))
			const aux = p.random(1) < 0.1 ? brush : brushes[p.floor(p.random(6))]
			mask.image(aux, 0, 0, s * p.random(0.8, 2), s * p.random(0.8, 2))
			mask.pop()
		}
		const unit = p.min(p.width, p.height) / 960
		for (let i = 0; i < 30; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(100, 350) * p.random(0.5, 1) * 4 * unit
			const aux = p.random(1) < 0.5 ? brush : brushes[p.floor(p.random(6))]
			let bri = p.random(255)
			if (p.random(1) < 0.5) bri = p.lerp(0, bri, p.random(1) * p.random(1))
			else bri = p.lerp(255, bri, p.random(1) * p.random(1))
			mask.tint(
				bri * p.random(0.9, 1.1),
				bri * p.random(0.9, 1.1),
				bri * p.random(0.9, 1.1),
				p.random(255),
			)
			mask.image(aux, x, y, s * p.random(0.8, 1.2), s * p.random(0.8, 1.2))
		}
	}

	const generate = (): void => {
		buildMask()
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		const detCol = p.random(0.04) * (960 / p.width)

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.imageMode(p.CENTER)
		for (let i = 0; i < 100; i++) {
			const xx = p.random(p.width)
			const val = p.random(1) * p.random(0.6, 1)
			const yy = p.height * val
			const ww =
				p.width *
				p.random(0.7, 1.4) *
				p.random(1) *
				p.random(0.2, 1) *
				p.random(0.6, 2.4)
			const hh = ww * p.random(0.7, 1.3)
			p.tint(
				withAlpha(
					p,
					getPaletteColor(
						p,
						colors,
						p.noise(xx * detCol, yy * detCol) * colors.length * 3,
						0.6,
					),
					p.random(80, 260) * 0.6,
				),
			)
			const aux = p.random(1) < 0.3 ? brush : brushes[p.floor(p.random(6))]
			p.push()
			p.translate(xx, yy)
			p.rotate(p.random(p.TAU))
			p.image(aux, 0, 0, ww, hh)
			p.pop()
		}
		p.pop()
		p.noTint()

		blur.setUniform("mask", mask)
		it = p.random(100)
		dt = p.random(0.01)
		pass = 0
		canvas.dataset.done = "false"
		p.loop()
	}

	// One blur pass per frame
	p.draw = (): void => {
		if (pass >= PASSES) {
			if (p.isLooping()) {
				p.noLoop()
				canvas.dataset.done = "true"
			}
			return
		}
		blur.setUniform("mask", mask)
		blur.setUniform("time", it + pass * dt)
		const ang = p.random(p.TAU)
		const blurAmp = 0.0001 + pass * 0.02
		blur.setUniform("direction", [ang, blurAmp])
		p.filter(blur)
		pass++
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ciruela",
	})
}

new p5(sketch)
