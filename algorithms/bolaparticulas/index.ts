import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 800
const BASE_W = 800
const BASE_H = 800

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	// Scale from sketch units to pixels, and the canvas size in sketch units
	let unit = 1
	let w = BASE_W
	let h = BASE_H

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit

		p.push()
		p.scale(unit)
		p.background(230)
		p.stroke(236)
		p.strokeCap(p.ROUND)
		const sep = p.floor(p.random(10, 32))
		p.strokeWeight(sep / 3)
		for (let i = -p.floor(p.random(sep)); i < w + h; i += sep) {
			p.line(-2, i, i, -2)
		}

		// Particle trails wandering out of the center
		p.noStroke()
		for (let j = 0; j < 200; j++) {
			const c1 = p.color(rcol())
			const c2 = p.color(rcol())
			let x = w / 2
			let y = h / 2
			let a = p.random(p.TWO_PI)
			let t = p.random(20, 60)
			const vel = p.random(0.8, 2)
			const cc = p.floor(p.random(80, 220))
			for (let i = 0; i < cc; i++) {
				a += p.random(-0.1, 0.1)
				x += p.cos(a) * vel
				y += p.sin(a) * vel
				t *= p.random(0.98, 1)
				p.fill(p.lerpColor(c1, c2, i / cc))
				p.ellipse(x, y, t, t)
				if (t < 0.5) break
			}
		}

		// Small crossed markers
		p.strokeCap(p.SQUARE)
		for (let i = 0; i < 40; i++) {
			const ang = p.random(p.TWO_PI)
			const ss = ((p.noise(i) * w) / 2) * p.random(1)
			const xx = w / 2 + p.cos(ang) * ss
			const yy = h / 2 + p.sin(ang) * ss
			const tt = p.random(8)
			p.fill(120, 200)
			p.noStroke()
			p.ellipse(xx, yy, tt * 4, tt * 4)
			p.noFill()
			p.stroke(252)
			p.strokeWeight(tt * 0.2)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.TWO_PI)
			p.arc(xx, yy, tt * 4, tt * 4, a1, a2)
			p.strokeWeight(tt * 0.7)
			p.line(xx - tt, yy - tt, xx + tt, yy + tt)
			p.line(xx + tt, yy - tt, xx - tt, yy + tt)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bolaparticulas",
	})
}

new p5(sketch)
