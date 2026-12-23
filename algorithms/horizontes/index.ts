import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px wide
const DESIGN_SIZE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const width = p.width / unit
		const height = p.height / unit

		p.push()
		p.scale(unit)
		p.noStroke()

		const cc = p.floor(p.random(6, 40))
		const dc = p.random(600) * p.random(1)
		const ic = p.random(colors.length)
		for (let i = 0; i < cc; i++) {
			const col = p.map(i, 0, cc - 1, 0, 1) ** 0.7
			const hh = p.map(i, 0, cc - 1, 0, 1) ** 1.2

			const amp = p.random(1 / cc, 2 / cc)

			const det = p.random(0.001, 0.008)
			const des = p.random(10000)

			const det2 = p.random(0.0001, 0.001)
			const des2 = p.random(10000)

			const det3 = p.random(0.0001, 0.001)
			const des3 = p.random(10000)

			p.fill(getColor(ic + col * colors.length * dc))
			const ampw = p.random(100)
			p.beginShape()
			for (let j = -ampw; j <= width + ampw; j++) {
				const x = j
				const y = i + height * hh
				p.noiseDetail(2)
				const dx = p.noise(des2 + x * det2, des2 + y * det2) * ampw - ampw * 0.5
				p.noiseDetail(4)
				let dy = p.noise(des + x * det, des + y * det) * amp * height
				p.noiseDetail(1)
				dy *= p.noise(des3 + x * det3, des3 + y * det3) ** 0.2
				p.vertex(x + dx, y + dy)
			}
			p.vertex(width, height)
			p.vertex(0, height)
			p.endShape(p.CLOSE)
		}
		p.pop()
	}

	const getColor = (v: number): p5.Color => {
		const value = Math.abs(v) % colors.length
		const c1 = p.color(colors[p.floor(value) % colors.length])
		const c2 = p.color(colors[p.floor(value + 1) % colors.length])
		return p.lerpColor(c1, c2, value % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "horizontes",
	})
}

new p5(sketch)
