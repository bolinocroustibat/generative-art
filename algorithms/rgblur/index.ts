import p5 from "p5"
import brushUrl from "../../data/images/brush/brush.png?url"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import blurSource from "./blur.frag?raw"

// Wide tinted brush strokes, then blur passes whose strength per color channel
// comes from a mask of random colored strokes
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let blur: p5.Shader
	let brush: p5.Image

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		brush = await p.loadImage(brushUrl)
		blur = p.createFilterShader(blurSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	// Unseeded: the mask changes on every generation
	const makeMask = (): p5.Graphics => {
		const mask = p.createGraphics(p.width, p.height)
		mask.pixelDensity(1)
		mask.noStroke()
		mask.imageMode(p.CENTER)
		mask.background(20)
		const rnd = (max: number): number => Math.random() * max
		for (let i = 0; i < 100; i++) {
			const xx = rnd(p.width)
			const yy = rnd(p.height)
			const ss = p.width * rnd(0.8) * rnd(1)
			mask.tint(rnd(255), rnd(255), rnd(255), rnd(255))
			mask.image(brush, xx, yy, ss, ss)
		}
		return mask
	}

	const generate = (): void => {
		const mask = makeMask()
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())
		p.push()
		// Drawn with the origin at the top-left corner
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		p.imageMode(p.CENTER)
		const ic = p.random(colors.length)
		const ac = p.random(0.2, 1.2)
		for (let i = 0; i < 1000; i++) {
			const xx = p.random(p.width)
			const val = p.random(1) * p.random(1)
			const yy = p.height * val
			const ww = p.width * p.random(0.7, 1.4)
			const hh = p.height * p.random(0.1, 0.5) * p.random(0.5 + val)
			const tint = getColor(i * ac + ic)
			tint.setAlpha(p.random(255))
			p.tint(tint)
			const blend =
				p.random(1) < 0.2 ? p.ADD : p.random(1) < 0.2 ? p.DARKEST : p.BLEND
			p.blendMode(blend)
			if (blend === p.DARKEST) {
				// The minimum ignores alpha, so it darkens the whole brush rectangle to the tint color
				p.fill(p.red(tint), p.green(tint), p.blue(tint))
				p.rect(xx - ww / 2, yy - hh / 2, ww, hh)
			} else p.image(brush, xx, yy, ww, hh)
		}
		p.blendMode(p.BLEND)
		p.noTint()
		p.pop()

		blur.setUniform("mask", mask)
		// Two draws kept so the vertical blur amounts follow the same random sequence
		p.random(100)
		p.random(0.01)
		for (let i = 0; i < 8; i++) {
			const blurAmp = 0.0001 + i * 0.0004
			blur.setUniform("direction", [blurAmp, 0])
			p.filter(blur)
			blur.setUniform("direction", [0, blurAmp * p.random(0.5, 1)])
			p.filter(blur)
		}
		mask.remove()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rgblur",
	})
}

new p5(sketch)
