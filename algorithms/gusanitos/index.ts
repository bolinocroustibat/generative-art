import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 720 x 720
const DESIGN_SIZE = 720

// Two layers of rows of colored strips lifted in z by summed sine waves and
// shaded with a translucent gradient, the second layer turned a quarter turn
const sketch = (p: p5) => {
	let seed: number
	let colors: p5.Color[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const palette = await getColorPalette()
		colors = palette.map((hex) => p.color(hex))
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const v = p.abs(value) % colors.length
		const c1 = colors[p.floor(v % colors.length)]
		const c2 = colors[p.floor((v + 1) % colors.length)]
		return p.lerpColor(c1, c2, v % 1)
	}

	const createSine = (
		freq: number,
		phase: number,
		amount: number,
	): number[] => {
		const aux: number[] = []
		const df = (p.TWO_PI / amount) * freq
		const ph = phase * p.TWO_PI
		for (let i = 0; i < amount; i++) aux.push(p.sin(ph + df * i))
		return aux
	}

	const operation = (v1: number[], v2: number[], op: number): number[] =>
		v1.map((a, i) => {
			if (op === 0) return a * 0.5 + v2[i] * 0.5
			if (op === 1) return a * 0.5 - v2[i] * 0.5
			return a * v2[i]
		})

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(20)

		// A square of the larger side keeps the canvas covered after rotating
		const size = p.max(p.width, p.height)
		// Heights follow the canvas height, like the default camera distance
		const unit = p.height / DESIGN_SIZE

		p.push()
		p.noStroke()
		for (let k = 0; k < 2; k++) {
			p.rotate(p.HALF_PI)
			p.push()
			p.translate(-size / 2, -size / 2)
			const divs = p.floor(p.random(1, p.random(2, 100)))
			const sub = p.floor(p.random(40, p.random(40, 600)))
			const sd = size / divs
			const amp = p.random(300) * p.random(1) * unit
			const ampf = p.random(1)
			p.beginShape(p.QUADS)
			for (let j = 0; j < divs; j++) {
				const freq1 = createSine(
					p.floor(p.random(sub * 0.02) * ampf),
					p.random(1),
					sub + 1,
				)
				const freq2 = createSine(
					p.floor(p.random(sub * 0.2) * ampf),
					p.random(1),
					sub + 1,
				)
				const freq3 = createSine(
					p.floor(p.random(sub * 0.1) * ampf),
					p.random(1),
					sub + 1,
				)
				let values = operation(freq1, freq2, p.floor(p.random(3)))
				values = operation(values, freq3, p.floor(p.random(3)))
				const ss = size / sub
				const inter = p.floor(p.random(colors.length))
				const dc = p.random(0.05) * p.random(1)
				const ic = p.random(colors.length)
				const y0 = j * sd
				const y1 = (j + 1) * sd
				for (let i = 0; i < sub; i++) {
					const h1 = values[i] * amp
					const h2 = values[i + 1] * amp
					const x0 = i * ss
					const x1 = (i + 1) * ss
					p.fill(getColor(i * dc + (i % 2) * inter + ic))
					p.vertex(x0, y0, h1)
					p.vertex(x1, y0, h2)
					p.vertex(x1, y1, h2)
					p.vertex(x0, y1, h1)

					p.fill(0, 0)
					p.vertex(x0, y0, h1)
					p.vertex(x1, y0, h2)
					p.fill(0, 80)
					p.vertex(x1, y1, h2)
					p.fill(0, 30)
					p.vertex(x0, y1, h1)
				}
			}
			p.endShape()
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gusanitos",
	})
}

new p5(sketch)
