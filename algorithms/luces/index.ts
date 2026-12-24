import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 800
const BASE_W = 600
const BASE_H = 800

// A fanned gradient under stripes, big hexagons, thick X marks, a scatter of triangles
// with soft shadows, and small glowing dots.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(9999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const withAlpha = (c: p5.Color, alpha: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), alpha)

	const poly = (
		x: number,
		y: number,
		d: number,
		cant: number,
		ang: number,
	): void => {
		const r = d / 2
		const da = p.TWO_PI / cant
		p.beginShape()
		for (let i = 0; i < cant; i++) {
			p.vertex(x + p.cos(ang + da * i) * r, y + p.sin(ang + da * i) * r)
		}
		p.endShape(p.CLOSE)
	}

	// Lines fanning from the left edge to the top-right corner, and from the right edge to
	// the bottom-left corner, shading from one color to the other
	const degrade = (c1: p5.Color, c2: p5.Color, w: number, h: number): void => {
		p.strokeWeight(2)
		for (let i = 0; i < h; i++) {
			p.stroke(p.lerpColor(c1, c2, i / h))
			p.line(0, i, w, 0)
			p.line(w, h - i, 0, h)
		}
	}

	const hexagons = (w: number, h: number, maxSize: number): void => {
		for (let i = 0; i < 3; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tam = p.random(30, maxSize)
			const col = rcol()
			p.strokeWeight(1)
			p.stroke(col)
			p.fill(withAlpha(col, 240))
			poly(x, y, tam, 6, 0)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit
		p.push()
		p.scale(unit)
		p.strokeCap(p.ROUND)
		degrade(rcol(), rcol(), w, h)

		let des = p.floor(p.random(4, 9))
		if (p.random(2) < 1) {
			p.stroke(withAlpha(rcol(), 200))
			for (let i = -p.floor(p.random(des)); i < w; i += des) {
				p.line(i, 0, i, h)
			}
		} else {
			p.stroke(withAlpha(rcol(), 200))
			p.strokeWeight(2)
			des = p.floor(p.random(5, 14))
			for (let i = -p.floor(p.random(des)); i < w + h; i += des) {
				p.line(i, -2, -2, i)
			}
		}
		hexagons(w, h, 900)

		p.strokeCap(p.SQUARE)
		for (let i = 0; i < 120; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const t = p.random(3, 30)
			const gro = t * p.random(0.2, 0.4)
			for (let j = 0; j < gro - 2; j += 4) {
				p.stroke(rcol())
				p.strokeWeight(gro - j)
				p.line(x - t / 2, y - t / 2, x + t / 2, y + t / 2)
				p.line(x + t / 2, y - t / 2, x - t / 2, y + t / 2)
			}
		}
		hexagons(w, h, 700)

		const ttt = p.random(2.3, 9)
		for (let i = 0; i < 60; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tam = p.random(30, 90) * ttt
			const ang = p.floor(p.random(6)) * (p.TWO_PI / 12)
			p.stroke(0, 6)
			p.noFill()
			for (let j = 5; j > 0; j--) {
				p.strokeWeight(j)
				poly(x, y, tam, 3, ang)
			}
			// The original picked a stroke color here and never used it
			rcol()
			p.noStroke()
			p.fill(rcol())
			poly(x, y, tam, 3, ang)
		}

		p.noStroke()
		for (let i = 0; i < 40; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tam = p.random(5, 20)
			const umb = p.random(1.15, 1.3)
			p.fill(255, 30)
			p.ellipse(x, y, tam * umb, tam * umb)
			p.fill(rcol())
			p.ellipse(x, y, tam, tam)
		}
		for (let i = 0; i < 20; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tam = p.random(20, 60)
			const umb = p.random(1.15, 1.3)
			p.fill(255, 30)
			p.ellipse(x, y, tam * umb, tam * umb)
			p.fill(255)
			p.ellipse(x, y, tam, tam)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			generate()
		},
		algorithmName: "luces",
	})
}

new p5(sketch)
