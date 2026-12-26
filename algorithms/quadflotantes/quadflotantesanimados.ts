import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 1280 x 720 at 30 frames per second
const BASE_W = 1280
const BASE_H = 720
const MAXX = 10

type RGB = [number, number, number]

type Quad = {
	x: number
	y: number
	t: number
	col: RGB
	nue: RGB
	time: number
	cambiarColor: number
	tiempoVida: number
	tiempoCambio: number
	eliminar: boolean
}

// Grid-snapped squares of power-of-two sizes keep appearing over a red ground, larger ones
// beneath smaller ones, each with a faint shadow; they drift from color to color and vanish
// after a few seconds, leaving their last color behind. Space scatters four thousand at once,
// as any key did in the original.
const sketch = (p: p5) => {
	let seed: number
	let colors: RGB[] = []
	let quads: Quad[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let w = BASE_W
	let h = BASE_H

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)] as RGB
		})
		seed = p.floor(p.random(999999))
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit
		p.randomSeed(seed)
		p.background(255, 0, 0)
	}

	const rcol = (): RGB => colors[p.floor(p.random(colors.length))]

	const newQuad = (x: number, y: number, t: number, col: RGB): Quad => ({
		x,
		y,
		t,
		col,
		nue: rcol(),
		time: 0,
		tiempoCambio: p.random(1, 2),
		cambiarColor: p.random(0, 5),
		tiempoVida: p.random(3, 10),
		eliminar: false,
	})

	const generar = (): void => {
		quads = []
		const cantidad = 4000
		let tt = p.floor(p.pow(2, MAXX))
		for (let j = 1; j <= MAXX + 1; j++) {
			for (let i = 0; i < p.floor(cantidad / tt); i++) {
				const x = p.floor(p.random(p.floor(w / tt) + 1)) * tt
				const y = p.floor(p.random(p.floor(h / tt) + 1)) * tt
				quads.push(newQuad(x, y, tt, rcol()))
			}
			tt = p.floor(tt / 2)
		}
	}

	// Larger squares sit before smaller ones, so they are drawn first
	const agregar = (): void => {
		const tt = p.floor(p.pow(2, p.floor(p.random(1, MAXX))))
		const x = p.floor(p.random(p.floor(w / tt) + 1)) * tt
		const y = p.floor(p.random(p.floor(h / tt) + 1)) * tt
		const q = newQuad(x, y, tt, rcol())
		const index = quads.findIndex((other) => other.t < tt)
		if (index >= 0) quads.splice(index, 0, q)
		else quads.push(q)
	}

	const update = (q: Quad): void => {
		q.time += 1 / 30
		if (q.time > q.cambiarColor) {
			const elapsed = q.time - q.cambiarColor
			const k = elapsed / q.tiempoCambio
			q.col = [
				q.col[0] + (q.nue[0] - q.col[0]) * k,
				q.col[1] + (q.nue[1] - q.col[1]) * k,
				q.col[2] + (q.nue[2] - q.col[2]) * k,
			]
			if (elapsed > q.tiempoCambio) {
				q.nue = rcol()
				q.cambiarColor = q.time + p.random(2, 5)
			}
		} else if (q.time > q.tiempoVida) {
			q.eliminar = true
		}
		ctx.strokeStyle = "rgba(0, 0, 0, 0.031)"
		for (let s = 3; s >= 1; s--) {
			ctx.lineWidth = s
			ctx.strokeRect(q.x, q.y, q.t, q.t)
		}
		ctx.fillStyle = `rgb(${q.col[0] | 0}, ${q.col[1] | 0}, ${q.col[2] | 0})`
		ctx.fillRect(q.x, q.y, q.t, q.t)
	}

	p.draw = (): void => {
		if (colors.length === 0) return
		for (let i = 0; i < 20; i++) agregar()
		p.push()
		p.scale(unit)
		for (const q of quads) update(q)
		p.pop()
		quads = quads.filter((q) => !q.eliminar)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			p.randomSeed(seed)
			generar()
		},
		algorithmName: "quadflotantes/quadflotantesanimados",
	})
}

new p5(sketch)
