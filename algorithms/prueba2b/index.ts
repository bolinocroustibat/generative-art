import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 600
const BASE_W = 800
const BASE_H = 600

type Arco = {
	col: p5.Color
	ocol: p5.Color
	tam: number
	ang1: number
	ang2: number
	otam: number
	oang1: number
	oang2: number
	objetivo: number
	tiempo: number
}

type Circulo = { x: number; y: number; dim: number; arcos: Arco[] }

// A grid of 48 spots where ten translucent pie slices each grow, turn and change hue,
// easing toward a new random shape every few seconds. The spots start empty and fill in,
// as in the original.
const sketch = (p: p5) => {
	let seed: number
	let circulos: Circulo[] = []
	let unit = 1
	let w = BASE_W
	let h = BASE_H

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const randomColor = (): p5.Color =>
		p.color(
			p.random(255),
			p.random(180, 255),
			p.random(240, 255),
			256 - p.random(1) * p.random(256),
		)

	const newArco = (dim: number): Arco => ({
		tiempo: p.floor(p.random(400)),
		tam: p.random(dim * 0.08, dim),
		ang1: p.random(p.TWO_PI),
		ang2: p.random(p.TWO_PI),
		col: randomColor(),
		// Unset in the original until the first change: transparent black, size and angles 0
		ocol: p.color(0, 0, 0, 0),
		otam: 0,
		oang1: 0,
		oang2: 0,
		objetivo: 0,
	})

	const generate = (): void => {
		p.randomSeed(seed)
		p.colorMode(p.HSB, 256)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit
		// The original grid, centered on the canvas
		const ox = (w - BASE_W) / 2
		const oy = (h - BASE_H) / 2
		circulos = []
		for (let j = 0; j < 6; j++) {
			for (let i = 0; i < 8; i++) {
				const dim = 80
				const arcos: Arco[] = []
				for (let k = 0; k < 10; k++) arcos.push(newArco(dim))
				circulos.push({ x: ox + 62 + i * 95, y: oy + 65 + j * 95, dim, arcos })
			}
		}
	}

	// Processing's arc: nothing when stop < start, a full disc past a whole turn
	const arc = (
		x: number,
		y: number,
		d: number,
		start: number,
		stop: number,
	): void => {
		if (stop < start) return
		let a = start
		let b = stop
		while (a < 0) {
			a += p.TWO_PI
			b += p.TWO_PI
		}
		if (b - a >= p.TWO_PI) p.ellipse(x, y, d, d)
		else p.arc(x, y, d, d, a, b)
	}

	const cambiar = (a: Arco, dim: number): void => {
		a.otam = p.random(dim * 0.08, dim)
		a.oang1 = p.random(p.TWO_PI) + p.TWO_PI
		a.oang2 = p.random(p.TWO_PI) + p.TWO_PI
		if (a.oang1 > a.oang2) a.oang2 += p.TWO_PI
		a.ocol = randomColor()
		a.tiempo = p.floor(p.random(60, 600))
		a.objetivo = 1
	}

	const act = (c: Circulo, a: Arco): void => {
		a.tiempo--
		if (a.tiempo <= 0) cambiar(a, c.dim)
		a.objetivo -= p.random(0.01, 0.05)
		if (a.objetivo <= 0) {
			a.tam = a.otam
			a.ang1 = a.oang1
			a.ang2 = a.oang2
			a.col = a.ocol
			p.fill(a.col)
			arc(c.x, c.y, a.tam, a.ang1, a.ang2)
		} else {
			p.fill(p.lerpColor(a.ocol, a.col, a.objetivo))
			const atam = p.map(a.objetivo, 0, 1, a.otam, a.tam)
			const aang1 = p.map(a.objetivo, 0, 1, a.oang1, a.ang1)
			const aang2 = p.map(a.objetivo, 0, 1, a.oang2, a.ang2)
			arc(c.x, c.y, atam, aang1, aang2)
		}
	}

	p.draw = (): void => {
		p.background("#171535")
		p.noStroke()
		p.push()
		p.scale(unit)
		for (const c of circulos) {
			for (const a of c.arcos) act(c, a)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "prueba2b",
	})
}

new p5(sketch)
