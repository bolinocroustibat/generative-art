import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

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

	const generate = (): void => {
		const grid = 20
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#241B15")

		const k = p.max(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)
		const width = SPACE
		const height = SPACE

		p.rectMode(p.CENTER)
		p.noStroke()
		p.fill(255, 14)
		for (let j = grid; j < height; j += grid) {
			for (let i = grid; i < width; i += grid) {
				p.rect(i, j, 2, 2)
			}
		}

		for (let i = 0; i < 60; i++) {
			const s1 = grid * Math.trunc(p.random(1, 10))
			const s2 = grid * Math.trunc(p.random(1, 10))
			let x1 = p.random(s1, width - s1 * 0.5)
			let y1 = p.random(s1, height - s1 * 0.5)
			let x2 = p.random(s2, width - s2 * 0.5)
			let y2 = p.random(s2, height - s2 * 0.5)
			x1 -= x1 % s1
			y1 -= y1 % s1
			x2 -= x2 % s2
			y2 -= y2 % s2

			const maxAlp = p.random(160, 220) * 0.8
			p.noFill()
			const col = p.color(rcol())
			col.setAlpha(180)
			p.stroke(col)
			// The sweep runs far past the second square, growing outward
			for (let j = 0; j <= 700; j++) {
				const vv = p.pow(p.map(j, 0, 20, 0, 1), 0.6)
				const xx = p.lerp(x1, x2, vv)
				const yy = p.lerp(y1, y2, vv)
				const ss = p.lerp(s1, s2, vv)
				p.rect(xx, yy, ss, ss)
			}

			// Keeps the random sequence of the unused square fill
			rcol()
			p.random(maxAlp)

			p.noStroke()
			p.fill(255, 60)
			p.rect(x1, y1, 2, 2)
			p.rect(x2, y2, 2, 2)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bebo",
	})
}

new p5(sketch)
