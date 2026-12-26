import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of discos: the same record cut in two, its sixty half rings above and
// sixty below each breathing in and out on its own phase while the target dots, specks and
// hatched ground stay put. At time 0 it is the still's picture; it loops seamlessly.
// Drawn in a 600 x 600 space, scaled to the canvas
const BASE = 600
// How far a half ring's diameter swings either side of the still's, in that space
const PULSE = 36
// Phase step between successive half rings (the golden angle), so neighbours never move together
const GOLDEN = 2.39996

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let phase = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		ready = true
	}

	// The still's picture, redrawn every frame from the same seed with each half ring resized
	p.draw = (): void => {
		if (!ready) return
		phase = loopPhase(p)
		generate()
	}

	// A half ring's diameter at this point of the loop: the still's at time 0, then a swing
	// of one or two cycles per loop, never below its own stroke weight
	const pulse = (dim: number, rl: number, i: number): number => {
		const offset = i * GOLDEN
		const cycles = i % 3 === 0 ? 2 : 1
		const swing = Math.sin(phase * cycles + offset) - Math.sin(offset)
		return Math.max(rl, dim + PULSE * swing)
	}

	const rcol = (alpha = 255): p5.Color => {
		const c = getRandomColor(p, colors)
		return p.color(p.red(c), p.green(c), p.blue(c), alpha)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / BASE
		const w = p.width / unit
		const h = p.height / unit
		p.push()
		p.scale(unit)
		p.background(rcol())
		let cant = p.floor(p.dist(0, 0, w, h) / 5)
		p.strokeWeight(0.5)
		for (let i = 0; i < cant; i++) {
			p.stroke(0, 10)
			p.line(i * 10 - 10, -10, -10, i * 10 - 10)
			p.stroke(255, 20)
			p.line(i * 10 - 11, -11, -11, i * 10 - 11)
		}
		const specks = (y0: number, y1: number): void => {
			p.noStroke()
			for (let i = 0; i < 20; i++) {
				const col = rcol(240)
				const tam = p.random(1, 4)
				const xx = p.random(w)
				const yy = p.random(y0, y1)
				p.fill(col)
				p.circle(xx, yy, tam)
			}
		}
		const x = w / 2
		const y = h / 2
		const maxDim = BASE - 40
		p.noFill()
		p.strokeCap(p.SQUARE)
		for (let i = 0; i < 60; i++) {
			const rl = p.random(1, 50)
			p.strokeWeight(rl)
			p.stroke(rcol(p.random(120, 255)))
			const dim = pulse(p.random(rl, maxDim), rl, i)
			p.arc(x, y, dim, dim, p.PI, p.TWO_PI, p.OPEN)
		}
		cant = p.floor(p.random(4))
		p.noStroke()
		for (let i = 0; i < cant; i++) {
			let tam = p.random(100)
			const dis = p.random(tam / 2 + 10, maxDim / 2 - tam / 2)
			const ang = p.TWO_PI - (p.PI / 4) * (p.random(3) + 1)
			const xx = x + p.cos(ang) * dis
			const yy = y + p.sin(ang) * dis
			while (tam > 0) {
				p.fill(rcol())
				p.circle(xx, yy, tam)
				tam -= p.random(4, 20)
			}
		}
		specks(0, h / 2)

		p.noFill()
		p.strokeCap(p.SQUARE)
		for (let i = 0; i < 60; i++) {
			const rl = p.random(1, 50)
			p.strokeWeight(rl)
			p.stroke(rcol(p.random(80, 240)))
			const dim = pulse(p.random(rl, maxDim), rl, i + 60)
			p.arc(x, y, dim, dim, 0, p.PI, p.OPEN)
		}

		cant = p.floor(p.random(4))
		p.strokeWeight(1)
		for (let i = 0; i < cant; i++) {
			let tam = p.random(30, 100)
			const dis = p.random(tam / 2 + 10, maxDim / 2 - tam / 2)
			const ang = (p.PI / 4) * (p.random(3) + 1)
			const xx = x + p.cos(ang) * dis
			const yy = y + p.sin(ang) * dis
			rcol()
			p.noStroke()
			while (tam > 0) {
				p.fill(rcol())
				p.circle(xx, yy, tam)
				tam -= p.random(4, 16)
			}
		}
		specks(h / 2, h)
		p.pop()
		p.strokeCap(p.ROUND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "discos/discos_motion",
	})
}

new p5(sketch)
