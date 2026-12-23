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
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const cw = p.floor(p.random(14, p.random(20, 40)))
		const ch = p.floor(p.random(14, p.random(20, 40)))
		const ww = p.width / cw
		const hh = p.height / ch

		p.noStroke()
		const c1 = p.lerpColor(getColor(), p.color(0), p.random(0.6, 1))
		const c2 = p.lerpColor(getColor(), p.color(255), p.random(0.6, 1))
		const c3 = getColor()
		const c4 = getColor()
		p.strokeCap(p.SQUARE)
		const rnd = p.floor(p.random(3))
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				if (rnd === 0) p.fill(i % 2 === 0 ? c1 : c2)
				if (rnd === 1) p.fill(j % 2 === 0 ? c1 : c2)
				if (rnd === 2) p.fill((i + j) % 2 === 0 ? c1 : c2)
				if (p.random(1) < 0.1) {
					p.fill(p.random(1) < 0.5 ? c1 : c2)
				}
				p.rect(i * ww, j * hh, ww, hh)
			}
		}

		const amp = p.random(0.1, 0.4)
		for (let j = -1; j < ch; j++) {
			for (let i = -1; i < cw; i++) {
				p.fill((i + j) % 2 === 0 ? c3 : c4)
				const xx = (i + 0.5) * ww
				const yy = (j + 0.5) * hh
				p.noStroke()
				p.rect(xx, yy, ww, hh, p.min(ww, hh) * amp)
			}
		}
	}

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
		algorithmName: "op/op_012",
	})
}

new p5(sketch)
