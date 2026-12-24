import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for lines whose color blends between their two ends
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Palette as a continuous gradient, eased toward each next color
	const getColor = (value: number, alpha: number): p5.Color => {
		const v = p.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		const c = p.lerpColor(c1, c2, p.pow(v % 1, 1.8))
		c.setAlpha(p.constrain(alpha, 0, 255))
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(rcol())

		// Drawn in a 960 px space (along the short side), scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)
		p.strokeWeight(1)
		p.noFill()
		const width = p.width / unit
		const height = p.height / unit

		p.random(1000)
		p.random(0.002, 0.003)
		p.random(1000)
		p.random(0.002, 0.003)

		for (let i = 0; i < 20; i++) {
			let x1 = p.random(width)
			let y1 = p.random(height)
			let x2 = p.random(width)
			let y2 = p.random(height)

			x1 = p.lerp(x1, width * 0.5, p.random(0.5, 1.2))
			y1 = p.lerp(y1, height * 0.5, p.random(0.5, 1.2))
			x2 = p.lerp(x2, width * 0.5, p.random(0.5, 1.2))
			y2 = p.lerp(y2, height * 0.5, p.random(0.5, 1.2))

			const cx = p.lerp(x1, x2, 0.5)
			const cy = p.lerp(y1, y2, 0.5)

			p.random(0.1, 1)
			const mul = p.random(0.1, 0.4)
			x1 = p.lerp(x1, cx, mul)
			x2 = p.lerp(x2, cx, mul)
			y1 = p.lerp(y1, cy, mul)
			y2 = p.lerp(y2, cy, mul)

			const det1 = p.random(0.002) * p.random(1)
			const des1 = p.random(1000)
			const det2 = p.random(0.002) * p.random(1)
			const des2 = p.random(1000)

			const ic1 = p.random(colors.length)
			let dc1 = p.random(0.01) * p.random(1)
			const va1 = p.random(0.1) * p.random(0.2, 1)

			const ic2 = p.random(colors.length)
			let dc2 = p.random(0.01) * p.random(1)
			const va2 = p.random(0.1) * p.random(0.2, 1)

			const vel = p.random(p.random(1, 2), 2)

			const md1 = p.random(1, p.random(1, 1.005))
			const md2 = p.random(1, p.random(1, 1.005))

			const lar = p.random(300, 500) * 0.5
			p.random(p.TWO_PI)
			p.random(p.TWO_PI)

			p.beginShape(p.LINES)
			for (let k = 0; k < lar; k++) {
				dc1 *= md1
				dc2 *= md2

				p.stroke(getColor(ic1 + dc1 * k, p.cos(k * va1) * 128 + 100))
				p.vertex(x1, y1)
				p.stroke(getColor(ic2 + dc2 * k, p.cos(k * va2) * 128 + 100))
				p.vertex(x2, y2)

				const a1 = p.noise(des1 + x1 * det1, des1 + y1 * det1) * p.TWO_PI * 10
				const a2 = p.noise(des2 + x2 * det2, des2 + y2 * det2) * p.TWO_PI * 10

				x1 += p.cos(a1) * vel
				y1 += p.sin(a1) * vel
				x2 += p.cos(a2) * vel
				y2 += p.sin(a2) * vel
			}
			p.endShape()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "plapla",
	})
}

new p5(sketch)
