import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The original is a P3D sketch that only draws flat rectangles, so it runs in 2D here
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
		p.background(rcol())

		p.noStroke()
		const cc = p.floor(p.random(200) * p.random(0.3, 1))
		for (let i = 0; i < cc; i++) {
			const h = p.height * p.random(1) * p.random(0.1)
			const y = p.random(p.height)
			const col = p.lerpColor(
				rcol(),
				getColor(),
				p.random(1) * p.random(0.2, 1),
			)
			const sub = p.floor(p.random(120))
			const ss = p.width / sub
			for (let j = 0; j < sub; j++) {
				p.fill(p.lerpColor(col, getColor(), p.random(1)))
				p.rect(ss * j, y, ss, h)
			}
		}
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (): p5.Color => {
		const v = p.random(colors.length) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "hori02",
	})
}

new p5(sketch)
