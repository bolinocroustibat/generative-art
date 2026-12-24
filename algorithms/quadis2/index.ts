import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 800
const BASE = 800

// Layers of grid-snapped squares, each layer half the size of the one before, some split
// into two triangles, each square with a faint shadow, on Processing's default gray.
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
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE, p.height / BASE)
		const width = p.width / unit
		const height = p.height / unit
		p.background(204)
		p.push()
		p.scale(unit)
		const capas = p.floor(p.random(10))
		const ccc = p.random(2, 200)
		for (let i = 1; i <= capas; i++) {
			const cc = p.floor((capas - 1) * ccc) + 1
			const tt = BASE / p.pow(2, i - 1)
			for (let j = 0; j < cc; j++) {
				const xx = p.floor(p.random(width / tt)) * tt
				const yy = p.floor(p.random(height / tt)) * tt
				p.stroke(0, 2)
				p.noFill()
				for (let k = 6; k > 0; k--) {
					p.strokeWeight(k)
					p.rect(xx, yy, tt, tt)
				}
				p.noStroke()
				p.fill(rcol())
				const r = p.random(10)
				if (r < 6) {
					p.rect(xx, yy, tt, tt)
				} else if (r < 8) {
					p.fill(rcol())
					p.rect(xx, yy, tt, tt)
					p.fill(rcol())
					p.triangle(xx + tt, yy + tt, xx + tt, yy, xx, yy + tt)
				} else {
					p.fill(rcol())
					p.rect(xx, yy, tt, tt)
					p.fill(rcol())
					p.triangle(xx, yy, xx, yy + tt, xx + tt, yy + tt)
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
		algorithmName: "quadis2",
	})
}

new p5(sketch)
