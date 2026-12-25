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

const sketch = (p: p5) => {
	let seed: number
	let colors: p5.Color[] = []
	let brushes: p5.Image[] = []
	let brush: p5.Image
	let blur: p5.Shader
	let mask: p5.Graphics

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = (await getColorPalette()).map((c) => p.color(c))
		brushes = await loadImages(p, [brush01, brush02, brush03, brush04])
		brush = await p.loadImage(brushUrl)
		blur = p.createFilterShader(blurSource)
		mask = p.createGraphics(p.width, p.height)
		mask.pixelDensity(1)
		seed = p.floor(p.random(999999))
		generate()
	}

	// Brush stamps and bands whose color drives the blur strength of each channel
	const buildMask = (): void => {
		const unit = p.min(p.width, p.height) / 960
		const cc = p.floor(p.random(6, 16))
		const ss = p.width / cc
		mask.noStroke()
		mask.imageMode(p.CENTER)
		mask.background(0)
		for (let i = 0; i < 40; i++) {
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			xx -= xx % ss
			yy -= yy % ss
			let s = p.width * p.random(1.8) * p.random(0.2, 1) * p.random(0.5, 1)
			s *= p.random(4) * p.random(0.2, 1)
			mask.tint(
				p.random(10, 255),
				p.random(10, 255),
				p.random(10, 255),
				p.random(255),
			)
			mask.push()
			mask.translate(xx, yy)
			mask.rotate(p.random(p.TAU))
			const aux = p.random(1) < 0.5 ? brush : brushes[p.floor(p.random(4))]
			mask.image(aux, 0, 0, s * p.random(0.8, 2), s * p.random(0.8, 2))
			mask.pop()
			if (p.random(1) < 0.2) {
				const y = p.random(p.height)
				mask.fill(255, p.random(200))
				mask.rect(0, y, p.width, p.random(150) * p.random(1) * unit)
			}
			if (p.random(1) < 0.7) {
				const x = p.random(p.width)
				mask.fill(0, p.random(200))
				mask.rect(x, 0, p.random(150) * p.random(1) * unit, p.height)
			}
		}
		for (let i = 0; i < 10; i++) {
			const yy = p.random(p.height)
			mask.fill(255, p.random(200))
			mask.rect(0, yy, p.width, p.random(150) * p.random(1) * unit)
		}
		for (let i = 0; i < 100; i++) {
			const xx = p.random(p.width)
			mask.fill(0, p.random(240))
			mask.rect(xx, 0, p.random(150) * p.random(1) * unit, p.height)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		buildMask()
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		const ic = p.random(colors.length)
		const ac = p.random(0.2, 1.2)

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.imageMode(p.CENTER)
		for (let i = 0; i < 600; i++) {
			const xx = p.random(p.width)
			const val = p.random(1) * p.random(0.6, 1)
			const yy = p.height * val
			let ww = p.width * p.random(0.7, 1.4) * p.random(1) * p.random(0.2, 1)
			let hh = p.height * p.random(0.1, 0.5) * p.random(0.4 + val * 0.4) * 2
			const min = p.min(ww, hh) * 2
			ww = p.lerp(ww, min, p.random(1))
			hh = p.lerp(hh, min, p.random(1))
			if (p.random(1) < 0.2) p.blendMode(p.ADD)
			else p.blendMode(p.BLEND)
			p.tint(
				withAlpha(
					p,
					getPaletteColor(p, colors, i * ac + ic, 0.6),
					p.random(260),
				),
			)
			const aux = p.random(1) < 0.5 ? brush : brushes[p.floor(p.random(4))]
			p.push()
			p.translate(xx, yy)
			p.rotate(p.random(p.TAU))
			p.image(aux, 0, 0, ww, hh)
			p.pop()
		}
		p.blendMode(p.BLEND)
		p.pop()
		p.noTint()

		blur.setUniform("mask", mask)
		const it = p.random(100)
		const dt = p.random(0.01)
		for (let i = 0; i < 80; i++) {
			blur.setUniform("time", it + i * dt)
			const ang = p.random(p.TAU)
			const blurAmp = 0.0001 + i * 0.004
			blur.setUniform("direction", [blurAmp * p.cos(ang), blurAmp * p.sin(ang)])
			p.filter(blur)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cirul",
	})
}

new p5(sketch)
