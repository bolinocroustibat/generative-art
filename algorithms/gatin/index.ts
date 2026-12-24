import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Grid of diamonds whose colors slide along the palette with a slow noise field
const sketch = (p: p5) => {
	let seed: number
	let colors: p5.Color[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = (await getColorPalette()).map((c) => p.color(c))
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => colors[p.floor(p.random(colors.length))]

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = colors[Math.floor(v) % colors.length]
		const c2 = colors[Math.floor(v + 1) % colors.length]
		return p.lerpColor(c1, c2, v % 1)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a 960 x 960 space, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit

		p.push()
		p.scale(unit)
		p.background(rcol())

		const cw = Math.trunc(p.random(12, 18) * 0.3) * 22
		const sw = width / cw
		const ch = Math.trunc(p.random(12, 18) * 0.3) * 22
		const sh = height / ch

		const detCol = p.random(0.001)

		p.noStroke()
		for (let j = 0; j <= ch; j++) {
			for (let i = 0; i <= cw; i++) {
				const xx = i * sw
				const yy = j * sh
				const noi = p.noise(200 + xx * detCol, 100 + yy * detCol, seed * detCol)
				p.fill(getColor(((i + j) % 2) + noi * colors.length * 4))
				p.beginShape()
				p.vertex(xx - sw * 0.5, yy)
				p.vertex(xx, yy - sh * 0.5)
				p.vertex(xx + sw * 0.5, yy)
				p.vertex(xx, yy + sh * 0.5)
				p.endShape(p.CLOSE)
			}
		}

		// Sparse dots on a coarse lattice, in the color of the last diamond
		for (let j = 0; j <= ch; j++) {
			for (let i = 0; i <= cw; i++) {
				p.ellipse(i * cw, j * ch, cw * 0.1, ch * 0.1)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gatin",
	})
}

new p5(sketch)
