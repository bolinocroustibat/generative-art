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
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		p.rectMode(p.CENTER)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (alpha: number): p5.Color => {
		const c = p.color(colors[p.floor(p.random(colors.length))])
		return p.color(p.red(c), p.green(c), p.blue(c), alpha)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		// The original is 1920 x 1920
		const unit = p.min(p.width, p.height) / 1920

		p.background(0)
		p.push()
		p.translate(p.width / 2, p.height / 2)

		const diag = p.dist(0, 0, p.width, p.height)
		const ss = p.random(20, 200) * unit
		const cc = p.ceil(diag / ss) + 1
		const half = Math.trunc(cc / 2)
		p.rotate(p.random(p.TWO_PI))
		p.noStroke()
		for (let j = -half; j <= half; j++) {
			for (let i = -half; i <= half; i++) {
				const ccc = p.floor(p.random(1, 20))
				const dd = ss / ccc
				const sss = dd * p.random(0.5, 0.9)
				const mc = ccc * 0.5
				const rnd = p.random(1) < 0.5
				p.fill(rcol(p.random(256)))
				for (let dy = 0; dy < ccc; dy++) {
					for (let dx = 0; dx < ccc; dx++) {
						if (rnd) p.fill(rcol(p.random(256)))
						const x = i * ss + (dx - mc + 0.5) * dd
						const y = j * ss + (dy - mc + 0.5) * dd
						p.rect(x, y, sss, sss)
					}
				}
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cuadraditos",
	})
}

new p5(sketch)
