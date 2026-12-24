import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// hsbsdde (2014): stacks of thick rings sliding in one direction while their hue
// drifts, on a dusty pink ground scratched with faint short strokes
// The Processing sketch was 600 x 600 and built its colors in HSB (0 to 255)
const BASE = 600

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / BASE
		const w = p.width / unit
		const h = p.height / unit
		p.push()
		p.scale(unit)
		p.background("#D3C4C7")
		p.colorMode(p.HSB, 255)
		p.noFill()
		const cant = p.floor(p.random(4, 30))
		for (let i = 0; i < cant; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tam = p.random(20, 120)
			const des = p.random(0.1, 0.2)
			const ang = p.random(p.TWO_PI)
			const dx = p.cos(ang) * tam * des
			const dy = p.sin(ang) * tam * des
			const col = p.random(360)
			// Unused by the ring style the sketch kept
			p.random(3, 10)
			p.random(p.TWO_PI)
			const can = p.floor(p.random(4, 30))
			const dcol = p.random(1, 3)
			p.strokeWeight(tam / 4)
			for (let j = 0; j < can; j++) {
				// Processing clamps hues above 255 to 255
				p.stroke(p.min((col + j * dcol) % 360, 255), 120, 180)
				p.circle(x + dx * j, y + dy * j, tam)
			}
		}
		p.colorMode(p.RGB, 255)
		textura(w, h)
		p.pop()
	}

	const textura = (w: number, h: number): void => {
		p.strokeWeight(1)
		const count = p.round((40000 * w * h) / (BASE * BASE))
		for (let i = 0; i < count; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const ang = p.random(p.TWO_PI)
			const lar = p.random(2, 4)
			const dx = p.cos(ang) * lar * 0.5
			const dy = p.sin(ang) * lar * 0.5
			p.stroke(p.random(256), 4)
			p.line(x - dx, y - dy, x + dx, y + dy)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "hsbsdde",
	})
}

new p5(sketch)
