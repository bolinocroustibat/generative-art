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

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Two different palette colors (the same one if the palette has only one)
	const pair = (): [string, string] => {
		const a = rcol()
		let b = rcol()
		if (new Set(colors).size > 1) while (a === b) b = rcol()
		return [a, b]
	}

	// A checkerboard of nested squares with four-petal stars on the grid corners.
	// Negative remainders keep the previous fill, like the remainder of a negative index.
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))
		const cc = Math.trunc(p.random(2, 6)) * 2
		const ss = p.min(p.width, p.height) / cc
		const ci = Math.ceil(p.width / ss)
		const cj = Math.ceil(p.height / ss)
		const [col1, col2] = pair()
		const [col3, col4] = pair()
		const pick = (v: number, even: string, odd: string): void => {
			if (v % 2 === 0) p.fill(even)
			if (v % 2 === 1) p.fill(odd)
		}

		p.noStroke()
		for (let j = -1; j <= cj; j++) {
			for (let i = -1; i <= ci; i++) {
				pick(i + j + 1, col1, col2)
				p.rect(i * ss, j * ss, ss, ss)
			}
		}

		p.rectMode(p.CENTER)
		for (let j = -1; j <= cj; j++) {
			for (let i = -1; i <= ci; i++) {
				const val = i + j
				for (let k = 0; k < 9; k++) {
					pick(val + k, col1, col2)
					const amp = (9 - k) * 0.1
					p.rect(i * ss + ss * 0.5, j * ss + ss * 0.5, ss * amp, ss * amp)
				}
			}
		}
		p.rectMode(p.CORNER)

		const a1 = ss * 0.3
		const a2 = ss * 0.3
		p.random(1)
		const quad = (pts: number[]): void => {
			p.beginShape()
			for (let k = 0; k < pts.length; k += 2) p.vertex(pts[k], pts[k + 1])
			p.endShape(p.CLOSE)
		}
		for (let j = -1; j <= cj; j++) {
			for (let i = -1; i <= ci; i++) {
				const xx = i * ss
				const yy = j * ss
				const val = i + j
				pick(val, col2, col1)
				p.ellipse(xx + ss * 0.5, yy + ss * 0.5, ss * 0.05, ss * 0.05)
				pick(val + 2, col4, col3)
				quad([xx + a1, yy + a1, xx, yy + a2, xx - a1, yy + a1, xx, yy])
				quad([xx, yy, xx + a1, yy - a1, xx, yy - a2, xx - a1, yy - a1])
				pick(val + 1, col4, col3)
				quad([xx, yy, xx + a1, yy + a1, xx + a2, yy, xx + a1, yy - a1])
				quad([xx, yy, xx - a1, yy + a1, xx - a2, yy, xx - a1, yy - a1])
				pick(val + 1, col2, col1)
				p.ellipse(xx, yy, ss * 0.25, ss * 0.25)
				pick(val, col2, col1)
				p.ellipse(xx, yy, ss * 0.125, ss * 0.125)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "vaop",
	})
}

new p5(sketch)
