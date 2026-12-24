import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 600
const BASE = 600

// Three dashed black circles with thick square-capped dashes on a grainy off-white page.
const sketch = (p: p5) => {
	let seed: number

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	// Per-pixel brightness grain
	const grain = (cant: number): void => {
		p.loadPixels()
		const px = p.pixels
		for (let i = 0; i < px.length; i += 4) {
			const bri = p.random(-cant, cant)
			px[i] += bri
			px[i + 1] += bri
			px[i + 2] += bri
		}
		p.updatePixels()
	}

	const circuloPunteado = (
		x: number,
		y: number,
		dim: number,
		cant: number,
		sep: number,
		ang: number,
	): void => {
		const s = p.constrain(sep, 0, 1)
		const da = p.TWO_PI / cant
		for (let i = 0; i < cant; i++) {
			p.arc(x, y, dim, dim, da * i + ang, da * (i + s) + ang)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE, p.height / BASE)
		const width = p.width / unit
		const height = p.height / unit
		p.background(250)
		grain(5)
		p.filter(p.BLUR, 1)
		p.push()
		p.scale(unit)
		p.noFill()
		p.stroke(0)
		p.strokeCap(p.PROJECT)
		for (let i = 0; i < 3; i++) {
			const xx = p.random(width)
			const yy = p.random(height)
			const dd = p.random(20, 400)
			const cant = p.floor(p.random(3, 20))
			const sep = p.random(0.6)
			const ang = p.random(p.TWO_PI)
			p.strokeWeight(p.max(dd * p.random(0.2), 2))
			circuloPunteado(xx, yy, dd, cant, sep, ang)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "minimalcirculines",
	})
}

new p5(sketch)
