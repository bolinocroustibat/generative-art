import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 800
const BASE_W = 600
const BASE_H = 800
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif'
const PALABRAS = ["trash", "amor", "hola", "viejo", "modern", "happy"]

// triangulitos (2014): stacked grids of colored triangles, diagonal bands of
// triangles, and a few words written with tiny translucent triangles. Helvetica Bold
// is a CSS font stack. Drawn in stages over a few frames.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let unit = 1
	let w = BASE_W
	let h = BASE_H
	let stage = 10

	// Read by scripts/smoke.ts: "false" while drawing, "true" when finished
	const setDone = (value: "true" | "false"): void => {
		const canvas = (p.drawingContext as CanvasRenderingContext2D).canvas
		canvas.dataset.done = value
	}

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
		ready = true
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const forma = (
		x: number,
		y: number,
		dim: number,
		cant: number,
		ang: number,
	): void => {
		const r = dim / 2
		const da = p.TWO_PI / cant
		p.beginShape()
		for (let i = 0; i < cant; i++) {
			p.vertex(x + p.cos(da * i + ang) * r, y + p.sin(da * i + ang) * r)
		}
		p.endShape(p.CLOSE)
	}

	const grilla = (
		x: number,
		y: number,
		gw: number,
		gh: number,
		tam: number,
	): void => {
		const dw = (p.sqrt(3) * tam) / 2
		const dh = (p.sqrt(3) / 2) * dw
		const dx = x + p.random(-dw, 0)
		const dy = y + p.random(-dh, 0)
		for (let j = dy; j < y + gh + dh; j += dh) {
			for (let i = dx; i < x + gw + dw; i += dw) {
				p.fill(rcol())
				forma(i, j, tam, 3, (p.PI / 2) * 3)
			}
		}
	}

	const linea = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		gro: number,
		c1: string,
		c2: string,
	): void => {
		p.stroke(c1)
		p.strokeWeight(gro)
		p.line(x1, y1, x2, y2)
		const ang = p.atan2(y2 - y1, x2 - x1)
		const dist = p.dist(x1, y1, x2, y2)
		const dd = gro / (p.sqrt(3) / 2)
		p.noStroke()
		p.fill(c2)
		for (let i = 0; i < dist; i += dd) {
			forma(x1 + p.cos(ang) * i, y1 + p.sin(ang) * i, gro, 3, ang + p.PI / 2)
		}
	}

	const lineas = (): void => {
		p.stroke(rcol())
		const cant = p.floor(p.random(1, 50))
		const dd = p.random(10, 50)
		const gro = p.random(10, 20)
		for (let i = 0; i < cant; i++) {
			linea(-10, i * dd, i * dd, -10, gro, rcol(), rcol())
		}
	}

	// Words drawn black on white; tiny triangles land only on pure black pixels
	const palabras = (): void => {
		const aux = p.createGraphics(Math.ceil(w), Math.ceil(h))
		aux.pixelDensity(1)
		aux.background(255)
		aux.textAlign(p.LEFT, p.TOP)
		aux.textFont(FONT)
		aux.textStyle(p.BOLD)
		aux.textSize(100)
		aux.noStroke()
		aux.fill(0)
		const c = p.floor(p.random(1, 5))
		for (let i = 0; i < c; i++) {
			aux.text(PALABRAS[p.floor(p.random(PALABRAS.length))], 80, 60 + i * 100)
		}
		aux.loadPixels()
		const px = aux.pixels
		const aw = aux.width
		const ah = aux.height
		const fill = p.color(rcol())
		fill.setAlpha(120)
		p.noStroke()
		p.fill(fill)
		// The original's sample count was for a 600 x 800 canvas
		const samples = 200000 * ((w * h) / (BASE_W * BASE_H))
		for (let i = 0; i < samples; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tam = p.random(1, 8)
			const ang = p.random(p.TWO_PI)
			const xi = Math.trunc(x)
			const yi = Math.trunc(y)
			if (xi >= aw || yi >= ah) continue
			const k = (yi * aw + xi) * 4
			if (px[k] === 0 && px[k + 1] === 0 && px[k + 2] === 0) {
				forma(x, y, tam, 3, ang)
			}
		}
		aux.remove()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit
		p.background(0)
		stage = 0
		setDone("false")
		p.loop()
	}

	// Stages 0-7: one triangle grid each; 8: bands; 9: words
	p.draw = (): void => {
		if (!ready) return
		if (stage >= 10) {
			if (p.isLooping()) {
				p.noLoop()
				setDone("true")
			}
			return
		}
		p.push()
		p.scale(unit)
		p.noStroke()
		if (stage < 8) grilla(0, 0, w, h, p.random(3, 20))
		else if (stage === 8) lineas()
		else palabras()
		p.pop()
		stage++
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "triangulitos",
	})
}

new p5(sketch)
