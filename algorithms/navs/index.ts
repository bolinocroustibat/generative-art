import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// The original picks interpolated palette colors
	const rcol = (): p5.Color =>
		getInterpolatedColor(p, colors, p.random(colors.length))

	const generate = (): void => {
		p.randomSeed(seed)
		p.noStroke()
		p.background(rcol())

		// The Processing sketch was 960 x 960
		const unit = p.height / 960
		const area = p.width / p.height

		const h = p.floor(p.height * p.random(0.6, 0.7))

		p.fill(rcol())
		p.rect(0, 0, p.width, h)

		// Unused star field count of the original (its branch is disabled)
		p.random(800 * p.random(1))
		p.random(1)

		let cc = p.floor(p.random(40) * p.random(1) * p.random(1))
		for (let i = 0; i < cc; i++) {
			p.fill(rcol())
			nube(p.random(p.width), p.random(h))
		}

		p.fill(rcol())
		const s = p.min(p.width, p.height) * p.random(0.2, 0.8)
		p.arc(p.width / 2, h, s, s, p.PI, p.TAU)

		cc = p.floor(p.random(1, p.random(1, 4)))
		for (let i = 0; i < cc; i++) {
			montains(0, h)
		}

		p.fill(rcol())
		p.rect(0, h, p.width, p.height - h)

		cc = p.floor(p.random(1000, 8000) * p.random(10) * area)
		p.fill(rcol())
		const pwr = p.random(3, 4)
		const ss = p.random(1, 5) * unit
		for (let i = 0; i < cc; i++) {
			const hh = p.random(1)
			const x = p.random(p.width)
			const y = h + (p.height - h) * hh ** pwr
			p.fill(rcol())
			p.ellipse(x, y, hh * ss, hh * ss)
		}

		p.fill(rcol())
		p.beginShape()
		p.vertex(p.width / 2, h)
		p.vertex(p.width * p.random(0.1, 0.5), p.height)
		p.vertex(p.width * p.random(0.5, 0.9), p.height)
		p.endShape(p.CLOSE)
	}

	const nube = (x: number, y: number): void => {
		const max = p.random(p.width)
		const points = [0, max]
		for (let i = 0; i < 10; i++) points.push(p.random(max))
		points.sort((a, b) => a - b)
		p.beginShape()
		for (let i = 0; i < points.length - 1; i++) {
			const hh = max * p.random(0.3) * p.random(1)
			p.vertex(x + points[i] - max * 0.5, y + hh)
		}
		p.endShape(p.CLOSE)
	}

	const montains = (x: number, y: number): void => {
		const points = [0, p.width]
		for (let i = 0; i < 10; i++) points.push(p.random(p.width))
		points.sort((a, b) => a - b)

		p.fill(rcol())
		p.beginShape()
		for (let i = 0; i < points.length - 1; i++) {
			const v1 = points[i]
			const v2 = points[i + 1]
			const m = p.lerp(v1, v2, p.random(0.2, 0.8))
			const hh = p.abs(v2 - v1)
			if (i === 0) p.vertex(x + v1, y)
			p.vertex(x + m, y - hh)
			p.vertex(x + v2, y)
		}
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "navs",
	})
}

new p5(sketch)
