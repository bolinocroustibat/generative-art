import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 800 x 800
const DESIGN_SIZE = 800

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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const mcol = (): p5.Color => p.lerpColor(rcol(), rcol(), p.random(1))

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		// Same density as the original square
		const area = (p.width * p.height) / p.min(p.width, p.height) ** 2

		p.strokeCap(p.ROUND)
		p.background(mcol())
		const sep = p.floor(p.random(8, 30)) * unit
		p.strokeWeight(sep * p.random(0.2, 0.5))
		p.stroke(255, 80)
		for (let i = -p.random(sep); i < p.width + p.height; i += sep) {
			p.line(-2, i, i, -2)
		}

		for (let j = 0; j < 220 * area; j++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const d = p.random(10, p.random(80, 420) * p.random(1)) * unit
			p.noFill()
			p.stroke(0, 8)
			for (let i = 5; i >= 1; i--) {
				p.strokeWeight(i * unit)
				p.ellipse(x, y, d, d)
			}
			p.noStroke()
			p.fill(p.random(220, 240))
			p.ellipse(x, y, d, d)

			p.stroke(0, 40)
			p.strokeWeight(d * 0.005)
			p.line(x - d * 0.34, y - d * 0.34, x + d * 0.34, y + d * 0.34)
			p.line(x + d * 0.34, y - d * 0.34, x - d * 0.34, y + d * 0.34)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.TWO_PI)
			p.stroke(0)
			p.strokeWeight(d * 0.01)
			p.arc(x, y, d * 0.92, d * 0.92, a1, a2)
			p.stroke(255)
			p.arc(x, y, d * 0.92, d * 0.92, a2, a1 + p.TWO_PI)
			const cc = p.floor(p.random(3, 9))
			const ang = p.PI * 1.5
			const da = p.TWO_PI / cc
			p.strokeCap(p.SQUARE)
			p.noFill()
			const r1 = p.random(0.56, 0.72)
			for (let i = 0; i < cc; i++) {
				p.stroke(rcol())
				p.strokeWeight(d * p.random(0.04, 0.12))
				p.arc(x, y, d * r1, d * r1, da * i + ang, da * (i + 1) + ang)
			}
			p.noStroke()
			p.fill(0, 20)
			p.ellipse(x, y, d * 0.4, d * 0.4)
			p.fill(mcol())
			p.ellipse(x, y, d * 0.35, d * 0.35)
			p.fill(255, 80)
			p.ellipse(x + d * 0.05, y - d * 0.05, d * 0.13, d * 0.13)
			p.ellipse(x + d * 0.05, y - d * 0.05, d * 0.08, d * 0.08)
		}

		for (let i = 0; i < 100 * area; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const d = p.random(3, 20) * unit
			const a = p.random(p.TWO_PI)
			const s = p.random(0.2, 0.5)
			p.noFill()
			p.stroke(0, 8)
			for (let j = 5; j >= 1; j--) {
				p.strokeWeight(j * unit)
				cross(x, y, d, a, s)
			}
			p.noStroke()
			p.fill(rcol())
			cross(x, y, d, a, s)
		}
	}

	const cross = (
		x: number,
		y: number,
		d: number,
		a: number,
		s: number,
	): void => {
		const r = d * 0.5
		const sep = r * s
		const r2 = p.dist(sep, 0, 0, sep)
		const da = p.TWO_PI / 4
		p.beginShape()
		for (let i = 0; i < 4; i++) {
			const ang = a + da * i
			p.vertex(x + p.cos(ang - p.PI / 4) * r2, y + p.sin(ang - p.PI / 4) * r2)
			const sx = p.cos(ang - p.PI / 2) * sep
			const sy = p.sin(ang - p.PI / 2) * sep
			const xx = x + p.cos(ang) * r
			const yy = y + p.sin(ang) * r
			p.vertex(xx + sx, yy + sy)
			p.vertex(xx - sx, yy - sy)
		}
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "amoaluciana",
	})
}

new p5(sketch)
