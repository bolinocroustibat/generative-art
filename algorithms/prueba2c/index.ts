import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// prueba2c (2014): ten translucent pie slices sharing one center; every few seconds
// each one eases to a new size, opening and color
// The Processing sketch was 800 x 600 and built its colors in HSB (0 to 256)
const BASE_W = 800
const BASE_H = 600

type Hsba = [number, number, number, number]

type Arco = {
	tiempo: number
	tam: number
	ang1: number
	ang2: number
	col: Hsba
	otam: number
	oang1: number
	oang2: number
	ocol: Hsba
	objetivo: number
}

const sketch = (p: p5) => {
	let seed: number
	let cx = 0
	let cy = 0
	const dim = 420
	let arcos: Arco[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const randomColor = (): Hsba => [
		p.random(255),
		p.random(180, 255),
		p.random(240, 255),
		256 - p.random(1) * p.random(200),
	]

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit
		cx = w * p.random(0.2, 0.8)
		cy = h * p.random(0.2, 0.8)
		arcos = []
		for (let i = 0; i < 10; i++) {
			const tiempo = p.floor(p.random(400))
			const tam = p.random(dim * 0.08, dim)
			const ang1 = p.random(p.TWO_PI)
			const ang2 = p.random(p.TWO_PI)
			const col = randomColor()
			// The original left the targets at zero, so every slice vanished on the
			// first frame until its first change; the port starts them as they are
			arcos.push({
				tiempo,
				tam,
				ang1,
				ang2,
				col,
				otam: tam,
				oang1: ang1,
				oang2: ang2,
				ocol: col,
				objetivo: 0,
			})
		}
	}

	const cambiar = (a: Arco): void => {
		a.otam = p.random(dim * 0.08, dim)
		a.oang1 = p.random(p.TWO_PI) + p.TWO_PI
		a.oang2 = p.random(p.TWO_PI) + p.TWO_PI
		if (a.oang1 > a.oang2) a.oang2 += p.TWO_PI
		a.ocol = randomColor()
		a.tiempo = p.floor(p.random(60, 600))
		a.objetivo = 1
	}

	// Processing draws nothing when stop <= start, and a full disc past a whole turn
	const arc = (d: number, start: number, stop: number): void => {
		if (!(stop > start) || d <= 0) return
		if (stop - start >= p.TWO_PI) p.circle(cx, cy, d)
		else p.arc(cx, cy, d, d, start, stop, p.PIE)
	}

	const fill = (c: Hsba): void => {
		p.fill(c[0], c[1], c[2], p.min(c[3], 256))
	}

	p.draw = (): void => {
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		p.background("#171535")
		p.push()
		p.scale(unit)
		p.colorMode(p.HSB, 256)
		p.noStroke()
		for (const a of arcos) {
			a.tiempo--
			if (a.tiempo <= 0) cambiar(a)
			a.objetivo -= p.random(0.01, 0.05)
			if (a.objetivo <= 0) {
				a.tam = a.otam
				a.ang1 = a.oang1
				a.ang2 = a.oang2
				a.col = a.ocol
				fill(a.col)
				arc(a.tam, a.ang1, a.ang2)
			} else {
				const t = a.objetivo
				fill([
					a.ocol[0] + (a.col[0] - a.ocol[0]) * t,
					a.ocol[1] + (a.col[1] - a.ocol[1]) * t,
					a.ocol[2] + (a.col[2] - a.ocol[2]) * t,
					a.ocol[3] + (a.col[3] - a.ocol[3]) * t,
				])
				arc(
					p.map(t, 0, 1, a.otam, a.tam),
					p.map(t, 0, 1, a.oang1, a.ang1),
					p.map(t, 0, 1, a.oang2, a.ang2),
				)
			}
		}
		p.colorMode(p.RGB, 255)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "prueba2c",
	})
}

new p5(sketch)
