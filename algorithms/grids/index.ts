import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px square
const BASE = 960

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

	// Processing's random(low, high) returns low without drawing when high <= low
	const prandom = (low: number, high: number): number =>
		low >= high ? low : p.random(low, high)

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const unit = p.min(p.width, p.height) / BASE
		const W = p.width / unit
		const H = p.height / unit

		p.push()
		p.scale(unit)
		p.background(rcol())

		for (let i = 0; i < 10000; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const r = p.random(60)
			const a = p.random(p.TWO_PI)
			p.noStroke()
			p.fill(rcol())
			p.beginShape()
			const da = p.TWO_PI / 3
			for (let j = 0; j < 3; j++) {
				p.vertex(x + p.cos(a + da * j) * r, y + p.sin(a + da * j) * r)
			}
			p.endShape(p.CLOSE)
		}

		const cc = p.floor(p.random(1, 7))
		const sss = BASE / cc
		const cols = p.ceil(W / sss - 0.001)
		const rows = p.ceil(H / sss - 0.001)
		p.noStroke()
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				p.fill(rcol())
				p.ellipse(sss * (i + 0.5), sss * (j + 0.5), sss, sss)
			}
		}

		for (let i = 0; i < 10000; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = p.random(20)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.HALF_PI)
			p.stroke(rcol())
			p.strokeWeight(1)
			p.noFill()
			p.arc(x, y, s, s, a1, a2)
		}

		const inner = prandom(10, 200 * p.random(1) * p.random(1))
		const sub = Math.trunc(Math.trunc(prandom(2, inner)) / 2) * 2 + 1
		const s = BASE / sub
		const dd = s
		p.strokeWeight(s * p.random(0.18))

		const des = p.random(10000)
		const det = p.random(0.1 * p.random(1))

		const subX = p.ceil(W / dd)
		const subY = p.ceil(H / dd)

		const sr = p.random(0.7, 0.94)
		const sr2 = p.random(0.1, 1)
		for (let j = 0; j <= subY; j++) {
			for (let i = 0; i <= subX; i++) {
				const x = i * dd
				const y = j * dd
				p.noStroke()
				p.fill(rcol())
				const ss = s * (0.4 + p.noise(des + x * det, des + y * det) * 0.8)
				rrect(
					x + (dd - ss * sr) * 0.5,
					y + (dd - ss * sr) * 0.5,
					ss * sr,
					ss * sr,
					0.2,
				)
				p.fill(rcol())
				rrect(
					x + (dd - ss * sr2) * 0.5,
					y + (dd - ss * sr2) * 0.5,
					ss * sr2,
					ss * sr2,
					0.2,
				)
			}
		}

		const sc1 = (1 - sr * 0.5) * p.random(0.7, 0.9)
		const sc2 = p.random(0.01, 0.2)
		for (let j = 0; j <= subY; j++) {
			for (let i = 0; i <= subX; i++) {
				const x = i * dd
				const y = j * dd
				const ss = s * p.noise(des + x * det, des + y * det)
				p.noStroke()
				p.fill(rcol())
				p.ellipse(x, y, ss * sc2, ss * sc2)
				p.noFill()
				p.stroke(rcol())
				p.ellipse(x, y, ss * sc1, ss * sc1)
			}
		}
		p.pop()
	}

	// Rectangle with cut corners
	const rrect = (
		x: number,
		y: number,
		w: number,
		h: number,
		amp: number,
	): void => {
		const mm = p.min(w, h) * amp
		p.beginShape()
		p.vertex(x, y + mm)
		p.vertex(x + mm, y)
		p.vertex(x + w - mm, y)
		p.vertex(x + w, y + mm)
		p.vertex(x + w, y + h - mm)
		p.vertex(x + w - mm, y + h)
		p.vertex(x + mm, y + h)
		p.vertex(x, y + h - mm)
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "grids",
	})
}

new p5(sketch)
