import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 800
const BASE_W = 600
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

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit

		p.push()
		p.scale(unit)
		p.noStroke()
		p.background(colors[0])
		p.strokeWeight(1)
		p.strokeCap(p.ROUND)
		const des = p.floor(p.random(2, 8))
		for (let i = -des; i < w + h; i += des) {
			p.stroke(0, 50)
			p.line(i, -2, -2, i)
			p.stroke(240, 50)
			p.line(i + 1, -2, -2, i + 1)
		}

		// Drips: a soft halo and a thick round stroke fading to the bottom edge
		for (let i = 0; i < 20; i++) {
			const col = rcol()
			const x = p.random(w)
			const y = p.random(h)
			const tt = p.random(40, 70)
			p.noStroke()
			p.fill(p.red(col), p.green(col), p.blue(col), 40)
			p.ellipse(x, y, tt / 0.6, tt / 0.6)
			p.strokeWeight(tt)
			p.strokeCap(p.ROUND)
			const col2 = rcol()
			const len = h - y
			for (let j = 0; j < len; j++) {
				p.stroke(p.lerpColor(col, col2, j / len))
				p.line(x, y + j, x, y + j + 2)
			}
		}

		// Crosses
		p.noStroke()
		for (let i = 0; i < 80; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tt = p.random(2, 20)
			p.strokeWeight(tt * p.random(0.3, 0.6))
			p.stroke(rcol())
			p.strokeCap(p.SQUARE)
			p.line(x - tt, y - tt, x + tt, y + tt)
			p.line(x + tt, y - tt, x - tt, y + tt)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "violetica",
	})
}

new p5(sketch)
