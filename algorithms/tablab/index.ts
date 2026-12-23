import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let unit = 1
	let desc = 0
	let detc = 0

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
		p.background(getRandomColor(p, colors))

		unit = p.min(p.width, p.height) / 960
		p.strokeWeight(unit)

		const cc = p.floor(p.random(6, 8) * 10)
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)

		p.stroke(0, 10)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cc; i++) {
				p.fill(getRandomColor(p, colors))
				p.ellipse(i * ss, j * ss, ss * 0.2, ss * 0.2)
			}
		}

		const des = p.random(1000)
		const det = p.random(0.002, 0.004) * 3
		desc = p.random(1000)
		detc = p.random(0.01)

		const snap = (v: number): number => v - (v % ss)
		for (let i = 0; i < cc * 40; i++) {
			const x1 = snap(p.random(p.width + ss))
			const y1 = snap(p.random(p.height + ss))

			const n = p.noise(des + (x1 / unit) * det, des + (y1 / unit) * det)
			const dis = ss * p.floor(1 + p.pow(n, 1.3) * 24)

			const x2 = snap(x1 + p.random(-dis, dis))
			const y2 = snap(y1 + p.random(-dis, dis))
			const x3 = snap(x1 + p.random(-dis, dis))
			const y3 = snap(y1 + p.random(-dis, dis))
			tl(x1, y1, x2, y2, x3, y3)
			tl(x2, y2, x3, y3, x1, y1)
			tl(x3, y3, x1, y1, x2, y2)
		}
	}

	const tl = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		x3: number,
		y3: number,
	): void => {
		const cc = p.floor(
			(p.min(p.dist(x1, y1, x2, y2), p.dist(x1, y1, x3, y3)) / unit) *
				p.random(0.18, 0.3),
		)
		// The original divides by zero when cc is 0 and draws nothing
		if (cc === 0) return
		for (let i = 0; i <= cc; i++) {
			const v = i / cc
			const nx1 = p.lerp(x1, x2, v)
			const ny1 = p.lerp(y1, y2, v)
			const nx2 = p.lerp(x1, x3, v)
			const ny2 = p.lerp(y1, y3, v)
			const n = p.noise(desc + (nx1 / unit) * detc, desc + (ny1 / unit) * detc)
			const col = getColor(n * 2)
			col.setAlpha(80)
			p.stroke(col)
			p.line(nx1, ny1, nx2, ny2)
		}
	}

	// This sketch maps v to the palette through v % 1, unlike the shared helper
	const getColor = (value: number): p5.Color => {
		const v = p.abs(value) % 1
		const ind1 = p.floor(v * colors.length)
		const ind2 = (ind1 + 1) % colors.length
		return p.lerpColor(
			p.color(colors[ind1]),
			p.color(colors[ind2]),
			(v * colors.length) % 1,
		)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tablab",
	})
}

new p5(sketch)
