import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)
		// The original square canvas used width * 1.42, just over its diagonal
		const diagonal = p.sqrt(p.width * p.width + p.height * p.height)
		circle(p.width / 2, p.height / 2, diagonal * 1.004)
	}

	const circle = (x: number, y: number, s: number): void => {
		const scale = p.min(p.width, p.height) / 960
		const r = s * 0.5
		const da = p.random(p.TWO_PI) * p.random(1)
		const div = p.floor(p.random(2, 10))
		const cc = p.floor((s * p.PI) / div)
		p.noStroke()
		for (let i = 0; i < cc; i++) {
			const dd = p.map(i, 0, cc, 0, r)
			const ss = ((160 * dd) / s) * scale
			for (let j = 0; j < div; j++) {
				p.fill((i + j) % 2 === 0 ? 0 : 255)
				const a = da * i + (p.TWO_PI / div) * j
				const xx = x + p.cos(a) * dd
				const yy = y + p.sin(a) * dd
				tri(xx, yy, a, ss * 2)
			}
		}
	}

	const tri = (x: number, y: number, a: number, ss: number): void => {
		const spread = p.HALF_PI * 0.25
		p.beginShape()
		p.vertex(x, y)
		p.vertex(x + p.cos(a - spread) * ss, y + p.sin(a - spread) * ss)
		p.vertex(x + p.cos(a + spread) * ss, y + p.sin(a + spread) * ss)
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "op/op_011",
	})
}

new p5(sketch)
