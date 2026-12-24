import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

type Rgb = [number, number, number]

// The Processing sketch was 960 x 560; depth offsets are in those pixels
const DESIGN_HEIGHT = 560

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let post: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
	}

	// The original redraws every frame: the strips drift and the view sways with time
	p.draw = (): void => {
		if (rgbColors.length === 0 || !post) return
		generate()
	}

	const generate = (): void => {
		const time = p.millis() * 0.001
		const swidth = p.width
		const unit = p.height / DESIGN_HEIGHT

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(...rcol())

		// Processing's default camera matches p5's; the origin is already centered
		p.push()
		p.translate(0, 0, -200 * unit)
		p.scale(1 + p.noise(time * p.random(0.2)))
		p.rotateX(p.noise(time * p.random(0.3) * p.random(0.2) - 0.1, 20))
		p.rotateY(p.noise(time * p.random(0.3) * p.random(0.2) - 0.1, 10))
		p.rotateZ(p.noise(time * p.random(0.3) * p.random(0.2) - 0.1, 50))

		p.noStroke()
		const cc = p.floor(p.random(200) * p.random(0.2, 1))
		p.translate(-p.width / 2, -p.height / 2)
		for (let i = 0; i < cc; i++) {
			const h = swidth * p.random(1) * p.random(0.14)
			const y = p.random(swidth)
			const sub = p.floor(p.random(120))
			const ss = swidth / sub
			const dc1 =
				p.random(100) * p.random(1) + time * p.random(-1, 1) * p.random(0.1)
			const dc2 =
				p.random(100) * p.random(1) + time * p.random(-1, 1) * p.random(0.1)
			const des = p.random(1000) + time * p.random(-0.1, 0.1)
			const det = p.random(0.06)
			const amp = h * p.random(10)
			if (sub === 0) continue
			p.beginShape(p.TRIANGLES)
			for (let j = 0; j < sub; j++) {
				const d1 = p.noise(des + j * det) * amp
				const d2 = p.noise(des + (j + 1) * det) * amp
				const top = getColor(dc1 * (j + i))
				const bottom = getColor(dc2 * (j + i))
				const x0 = ss * j
				const x1 = ss * (j + 1)
				p.fill(...top)
				p.vertex(x0, y, d1)
				p.vertex(x1, y, d2)
				p.fill(...bottom)
				p.vertex(x1, y + h, d2)
				p.fill(...top)
				p.vertex(x0, y, d1)
				p.fill(...bottom)
				p.vertex(x1, y + h, d2)
				p.vertex(x0, y + h, d1)
			}
			p.endShape()
		}
		p.pop()
		applyProcessingFilter(p, post)
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	const getColor = (v: number): Rgb => {
		const value = Math.abs(v) % rgbColors.length
		const c1 = rgbColors[p.floor(value) % rgbColors.length]
		const c2 = rgbColors[p.floor(value + 1) % rgbColors.length]
		const t = value % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "hori03",
	})
}

new p5(sketch)
