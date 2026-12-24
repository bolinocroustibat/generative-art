import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn 960 units high, scaled to the canvas; the strips span the whole width
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Bands of wavy strips: the back ones flatten toward the middle line at the edges,
	// the front ones flatten toward it at the center
	const strips = (cc: number, det: number, towardCenter: boolean): void => {
		const w = Math.round(p.width / (p.height / SPACE))
		const ss = w / cc
		const osc1 = p.random(1) * p.random(1)
		const osc2 = p.random(0.2) * p.random(1)
		const pwr1 = p.random(8, 12)
		const ampNoi = p.random(10)
		p.noStroke()
		for (let i = 1; i < cc; i++) {
			p.fill(getRandomColor(p, colors))
			p.beginShape(p.QUAD_STRIP)
			for (let j = 0; j < w; j++) {
				const n = (simplexNoise(j * det, i * det) * 2 - 1) * ss * ampNoi
				let y1 = (Math.cos(i * osc1 + j * osc2 + n) * 0.5 + 0.5) * SPACE
				let y2 = (Math.cos(i * osc1 + (j + 1) * osc2 + n) * 0.5 + 0.5) * SPACE
				const v = Math.abs((j * 2) / w - 1)
				const t = (towardCenter ? 1 - v : v) ** pwr1
				y1 = p.lerp(y1, SPACE * 0.5, t)
				y2 = p.lerp(y2, SPACE * 0.5, t)
				p.vertex(j, y1)
				p.vertex(j, y2)
			}
			p.endShape()
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(0)
		p.scale(p.height / SPACE)

		strips(
			Math.trunc(Math.trunc(p.random(120, 180)) / 10),
			p.random(0.004),
			false,
		)
		p.random(120, 180)
		strips(20, p.random(0.001), true)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "noiiiii",
	})
}

new p5(sketch)
