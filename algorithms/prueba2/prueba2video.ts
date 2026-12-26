import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 600
const BASE_W = 800
const BASE_H = 600

// Hue, saturation, brightness, alpha, each 0..1 (Processing colorMode(HSB, 256))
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

type Circulo = { x: number; y: number; dim: number; arcos: Arco[] }

// prueba2video (2014): the video version of prueba2. A wider grid of pie-slice discs
// that start tiny and keep growing as their slices morph. The original saved every
// frame and quit after two minutes; here it keeps running.
const sketch = (p: p5) => {
	let seed: number
	let circulos: Circulo[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		p.noStroke()
		seed = p.floor(p.random(999999))
		generate()
	}

	const randomColor = (): Hsba => [
		p.random(255) / 256,
		p.random(180, 255) / 256,
		p.random(240, 255) / 256,
		(256 - p.random(1) * p.random(256)) / 256,
	]

	// Processing's lerpColor in HSB mode takes the short way around the hue circle
	const lerpHsba = (a: Hsba, b: Hsba, t: number): Hsba => {
		let h1 = a[0]
		let h2 = b[0]
		if (Math.abs(h1 - h2) > 0.5) {
			if (h1 > h2) h2 += 1
			else h1 += 1
		}
		return [
			(h1 + (h2 - h1) * t) % 1,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t,
			a[3] + (b[3] - a[3]) * t,
		]
	}

	const fillHsba = ([h, s, b, a]: Hsba): void => {
		const hh = Math.min(h, 1) * 6
		const i = Math.floor(hh) % 6
		const f = hh - Math.floor(hh)
		const v = Math.min(b, 1) * 255
		const ss = Math.min(s, 1)
		const pp = v * (1 - ss)
		const q = v * (1 - ss * f)
		const t = v * (1 - ss * (1 - f))
		const rgb = [
			[v, t, pp],
			[q, v, pp],
			[pp, v, t],
			[pp, q, v],
			[t, pp, v],
			[v, pp, q],
		][i]
		p.fill(rgb[0], rgb[1], rgb[2], Math.min(a, 1) * 255)
	}

	const newArco = (dim: number): Arco => {
		const tiempo = p.floor(p.random(400))
		const tam = p.random(dim * 0.08, dim)
		const ang1 = p.random(p.TWO_PI)
		const ang2 = p.random(p.TWO_PI)
		const col = randomColor()
		return {
			tiempo,
			tam,
			ang1,
			ang2,
			col,
			otam: 0,
			oang1: 0,
			oang2: 0,
			ocol: col,
			objetivo: 0,
		}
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

	// Processing draws nothing when the stop angle is before the start angle
	const arc = (
		x: number,
		y: number,
		d: number,
		a1: number,
		a2: number,
	): void => {
		if (a2 < a1) return
		p.arc(x, y, d, d, a1, a2)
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
			fillHsba(a.col)
			arc(c.x, c.y, a.tam, a.ang1, a.ang2)
		} else {
			fillHsba(lerpHsba(a.ocol, a.col, a.objetivo))
			const t = a.objetivo
			arc(
				c.x,
				c.y,
				p.lerp(a.otam, a.tam, t),
				p.lerp(a.oang1, a.ang1, t),
				p.lerp(a.oang2, a.ang2, t),
			)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		circulos = []
		for (let j = 0; j < 6; j++) {
			for (let i = 0; i < 8; i++) {
				const dim = 10
				const arcos: Arco[] = []
				for (let k = 0; k < 10; k++) arcos.push(newArco(dim))
				circulos.push({ x: 62 + i * 95, y: 65 + j * 95, dim, arcos })
			}
		}
	}

	p.draw = (): void => {
		p.background("#171535")
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		p.push()
		p.translate((p.width - BASE_W * unit) / 2, (p.height - BASE_H * unit) / 2)
		p.scale(unit)
		for (const c of circulos) {
			for (const a of c.arcos) act(c, a)
			c.dim += p.random(0.01, 0.05)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "prueba2/prueba2video",
	})
}

new p5(sketch)
