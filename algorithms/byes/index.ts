import p5 from "p5"
import eye1Url from "../../data/images/eyes/eye1.png?url"
import eye2Url from "../../data/images/eyes/eye2.png?url"
import eye3Url from "../../data/images/eyes/eye3.png?url"
import eye4Url from "../../data/images/eyes/eye4.png?url"
import eye5Url from "../../data/images/eyes/eye5.png?url"
import eye6Url from "../../data/images/eyes/eye6.png?url"
import eye7Url from "../../data/images/eyes/eye7.png?url"
import eye8Url from "../../data/images/eyes/eye8.png?url"
import eye9Url from "../../data/images/eyes/eye9.png?url"
import eye10Url from "../../data/images/eyes/eye10.png?url"
import eye11Url from "../../data/images/eyes/eye11.png?url"
import eye12Url from "../../data/images/eyes/eye12.png?url"
import eye13Url from "../../data/images/eyes/eye13.png?url"
import eye14Url from "../../data/images/eyes/eye14.png?url"
import eye15Url from "../../data/images/eyes/eye15.png?url"
import eye16Url from "../../data/images/eyes/eye16.png?url"
import eye17Url from "../../data/images/eyes/eye17.png?url"
import eye18Url from "../../data/images/eyes/eye18.png?url"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import blurSource from "./blur.frag?raw"

const EYE_URLS = [
	eye1Url,
	eye2Url,
	eye3Url,
	eye4Url,
	eye5Url,
	eye6Url,
	eye7Url,
	eye8Url,
	eye9Url,
	eye10Url,
	eye11Url,
	eye12Url,
	eye13Url,
	eye14Url,
	eye15Url,
	eye16Url,
	eye17Url,
	eye18Url,
]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let blur: p5.Shader
	let eyes: p5.Image[] = []
	let mask: p5.Graphics

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		eyes = await Promise.all(EYE_URLS.map((url) => p.loadImage(url)))
		blur = p.createFilterShader(blurSource)
		mask = p.createGraphics(p.width, p.height)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		// Blur strength map: tinted eyes on a dark ground, one amount per channel
		mask.clear()
		mask.noStroke()
		mask.imageMode(p.CENTER)
		mask.background(20)
		for (let i = 0; i < 200; i++) {
			const xx = p.random(p.width)
			const yy = p.random(p.height)
			const ss = p.width * p.random(0.8) * p.random(1) * p.random(1)
			mask.tint(p.random(255), p.random(255), p.random(255), p.random(255))
			mask.image(eyes[p.floor(p.random(eyes.length))], xx, yy, ss, ss)
		}

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())
		p.push()
		// Drawn with the origin at the top-left corner
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		const ic = p.random(colors.length)
		const ac = p.random(0.2, 1.2)
		const cc = 1000
		p.imageMode(p.CENTER)
		for (let i = 0; i < cc; i++) {
			const xx = p.random(p.width)
			const val = p.random(1) * p.random(1)
			const yy = p.height * val
			const ww = p.width * p.random(0.7, 1.4)
			const hh = p.height * p.random(0.1, 0.5) * p.random(0.2 + val)
			const addRoll = p.random(1)
			if (addRoll < 0.2) p.blendMode(p.ADD)
			else {
				const darkRoll = p.random(1)
				p.blendMode(darkRoll < 0.2 ? p.DARKEST : p.BLEND)
			}
			const c = getColor(i * ac + ic)
			c.setAlpha(p.random(180))
			p.tint(c)
			p.image(eyes[p.floor(p.random(eyes.length))], xx, yy, ww, hh)
		}
		p.blendMode(p.BLEND)
		p.noTint()
		p.pop()

		blur.setUniform("mask", mask)
		const it = p.random(100)
		const dt = p.random(0.01)
		for (let i = 0; i < 8; i++) {
			blur.setUniform("time", it + i * dt)
			const blurAmp = 0.0001 + i * 0.002
			blur.setUniform("direction", [blurAmp, 0])
			p.filter(blur)
			blur.setUniform("direction", [0, blurAmp * p.random(0.5, 1)])
			p.filter(blur)
		}
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "byes",
	})
}

new p5(sketch)
