import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 600
const BASE = 600

// Growing regular polygons, each turned a little more than the last, drawn in faint
// black lines until they spiral out past the corners.
// Enter lays another spiral over the current one; f veils the canvas in white, as in the original.
const sketch = (p: p5) => {
	let seed: number
	let unit = 1
	let w = BASE
	let h = BASE

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const figura = (
		x: number,
		y: number,
		dim: number,
		cant: number,
		ang: number,
	): void => {
		const rad = dim / 2
		const da = p.TWO_PI / cant
		for (let i = 0; i < cant; i++) {
			p.line(
				x + p.cos(ang + da * i) * rad,
				y + p.sin(ang + da * i) * rad,
				x + p.cos(ang + da * (i - 1)) * rad,
				y + p.sin(ang + da * (i - 1)) * rad,
			)
		}
	}

	const generar = (): void => {
		p.push()
		p.scale(unit)
		p.stroke(0, 20)
		p.strokeWeight(1)
		let ang = p.random(p.TWO_PI)
		const des = p.random(0.001, 0.1)
		const cant = p.floor(p.random(3, 16))
		const diag = p.dist(0, 0, w, h)
		for (let i = 0; i < diag; i++) {
			figura(w / 2, h / 2, i, cant, ang)
			ang += des
		}
		p.pop()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width / BASE, p.height / BASE)
		w = p.width / unit
		h = p.height / unit
		p.background(255)
		generar()
	}

	const veil = (): void => {
		p.noStroke()
		p.fill(p.random(240, 256), p.random(200))
		p.rect(0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "espirales",
		customHandlers: { enter: generar, f: veil },
	})
}

new p5(sketch)
