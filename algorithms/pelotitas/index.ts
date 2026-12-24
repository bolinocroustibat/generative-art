import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// pelotitas (2014): a grid of round badges, each with a ring and a small random
// polyline on a fine diagonal hatching with grain. Colors are weighted: the first
// palette color is rare, the next three common, the fifth is the background.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const paletteColor = (i: number): string => colors[i % colors.length]

	const rcol = (): string => {
		const r = p.random(100)
		if (r < 8) return paletteColor(0)
		if (r < 40) return paletteColor(1)
		if (r < 75) return paletteColor(2)
		return paletteColor(3)
	}

	// A color different from the given ones, if the palette has one
	const otherColor = (...used: string[]): string => {
		let c = rcol()
		for (let tries = 0; tries < 200 && used.includes(c); tries++) c = rcol()
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		// The Processing sketch was 600 x 800
		const unit = p.min(p.width / 600, p.height / 800)
		const width = p.width / unit
		const height = p.height / unit
		p.push()
		p.scale(unit)
		p.background(paletteColor(4))
		lineas(width, height, p.random(4, 18))
		p.pop()
		grain()
		p.push()
		p.scale(unit)
		const tam = p.random(10, 600 - 40)
		const bb = tam * p.random(0.1, 0.2)
		const cw = width / (tam + bb) - 1
		const ch = height / (tam + bb) - 1
		for (let j = -Math.trunc(ch / 2); j < ch / 2; j++) {
			for (let i = -Math.trunc(cw / 2); i < cw / 2; i++) {
				logo(width / 2 + (tam + bb) * i, height / 2 + (tam + bb) * j, tam)
			}
		}
		p.pop()
	}

	const logo = (x: number, y: number, tam: number): void => {
		const body = rcol()
		const line = otherColor(body)
		const accent = otherColor(body, line)

		p.strokeWeight(tam / 30)
		p.stroke(accent)
		p.fill(body)
		p.ellipse(x, y, tam, tam)

		p.strokeCap(p.SQUARE)
		p.stroke(line)
		p.fill(accent)
		const points = [
			[x - tam * 0.25, y - tam * 0.25],
			[x + tam * 0.25, y - tam * 0.25],
			[x + tam * 0.25, y + tam * 0.25],
			[x - tam * 0.25, y + tam * 0.25],
			[x, y],
		]
		const count = p.floor(p.random(2, 6))
		p.beginShape()
		for (let i = 0; i < count; i++) {
			const index = p.floor(p.random(points.length))
			p.vertex(points[index][0], points[index][1])
			points.splice(index, 1)
		}
		p.endShape()
	}

	const lineas = (width: number, height: number, tt: number): void => {
		const c = p.color(rcol())
		c.setAlpha(50)
		p.stroke(c)
		p.strokeWeight(1)
		const diag = p.dist(0, 0, width, height) * 2
		for (let i = -p.floor(p.random(tt)); i < diag; i += tt) {
			p.line(-2, i, i, -2)
		}
	}

	const grain = (): void => {
		p.loadPixels()
		const pixels = p.pixels
		for (let i = 0; i < pixels.length; i += 4) {
			const bri = p.random(5)
			pixels[i] += bri
			pixels[i + 1] += bri
			pixels[i + 2] += bri
		}
		p.updatePixels()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pelotitas",
	})
}

new p5(sketch)
