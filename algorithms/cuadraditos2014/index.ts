import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// cuadraditos (2014): rows of tiny "logos", 8 x 2 blocks of small light squares with
// about a third missing, on a dark grain
// The Processing sketch was 600 x 800 with 7 x 24 logos; the port keeps the spacing
// and fills the canvas with as many as fit
const BASE_W = 600
const BASE_H = 800

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const logito = (
		x: number,
		y: number,
		cw: number,
		ch: number,
		t: number,
		esp: number,
	): void => {
		p.noStroke()
		p.fill(200, 180)
		for (let j = 0; j < ch; ++j) {
			for (let i = 0; i < cw; ++i) {
				if (p.random(100) < 30) continue
				p.rect(x + (t + esp) * i, y + (t + esp) * j, t, t)
			}
		}
	}

	const noisee = (): void => {
		p.loadPixels()
		const pixels = p.pixels
		for (let i = 0; i < pixels.length; i += 4) {
			const bri = p.random(10)
			pixels[i] += bri
			pixels[i + 1] += bri
			pixels[i + 2] += bri
		}
		p.updatePixels()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit
		p.background("#181818")
		// Logos are 68 x 14 on an 80 x 30 grid, with margins of 30 and 40
		const cols = p.floor((w - 60 + 12) / 80)
		const rows = p.floor((h - 80 + 16) / 30)
		const ox = (w - (cols * 80 - 12)) / 2
		const oy = (h - (rows * 30 - 16)) / 2
		p.push()
		p.scale(unit)
		for (let j = 0; j < rows; ++j) {
			for (let i = 0; i < cols; ++i) {
				logito(ox + i * 80, oy + j * 30, 8, 2, 5, 4)
			}
		}
		p.pop()
		noisee()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cuadraditos2014",
	})
}

new p5(sketch)
