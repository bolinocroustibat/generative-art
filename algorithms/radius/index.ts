import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// radius (2015): discs of six sizes with soft shadows over diagonal hatching, a few
// rows of crosses, a thick border, outlined squares and five round glows
// The Processing sketch was 600 x 600
const BASE = 600

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (alpha = 255): p5.Color => {
		const c = p.color(colors[p.floor(p.random(colors.length))])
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
		p.stroke(rcol(80))
		p.strokeWeight(1)
		const tt = p.floor(p.random(5, 10))
		for (let i = -p.floor(p.random(tt)); i < w + h; i += tt) {
			p.line(-2, i, i, -2)
		}

		const area = (w * h) / (BASE * BASE)
		for (let c = 0; c < 6; c++) {
			for (let i = 0; i < p.round(40 * area); i++) {
				const x = p.random(w)
				const y = p.random(h)
				const t = 10 + c * 20
				p.stroke(0, 5)
				p.noFill()
				for (let j = 6 + c; j >= 1; j--) {
					p.strokeWeight(j)
					p.circle(x, y, t)
				}
				p.noStroke()
				p.fill(rcol())
				p.circle(x, y, t)
			}
		}

		const c = p.floor(p.random(20))
		p.strokeCap(p.SQUARE)
		for (let i = 0; i < c; i++) {
			const cc = p.floor(p.random(1, 4))
			const x = p.floor(p.random(w))
			const y = p.floor(p.random(h))
			const t = p.floor(p.random(4, 20))
			p.stroke(rcol())
			for (let j = 0; j < cc; j++) {
				cruz(x + t * 1.4 * j, y, t)
			}
		}

		p.stroke(rcol())
		p.noFill()
		p.strokeWeight(16)
		p.rect(0, 0, w, h)

		p.strokeWeight(8)
		for (let i = 0; i < 5; i++) {
			const ttt = p.floor(p.random(60, 300))
			const x = p.random(w - ttt)
			const y = p.random(h - ttt)
			p.rect(x, y, ttt, ttt)
		}
		p.strokeCap(p.ROUND)

		for (let i = 0; i < 5; i++) {
			const x = p.floor(p.random(w))
			const y = p.floor(p.random(h))
			const t = p.floor(p.random(100, 400))
			degrade(x, y, t, rcol())
		}
		p.pop()
	}

	// A disc whose opacity falls from full at the center to none at its edge,
	// as 1 - (distance / radius)^2
	const degrade = (x: number, y: number, size: number, col: p5.Color): void => {
		const t = p.floor(size / 2)
		const [r, g, b] = [p.red(col), p.green(col), p.blue(col)]
		const gradient = ctx.createRadialGradient(x, y, 0, x, y, t)
		for (let k = 0; k <= 16; k++) {
			const d = k / 16
			gradient.addColorStop(d, `rgba(${r}, ${g}, ${b}, ${1 - d * d})`)
		}
		ctx.fillStyle = gradient
		ctx.fillRect(x - t, y - t, t * 2, t * 2)
	}

	const cruz = (x: number, y: number, size: number): void => {
		const t = size / 2
		p.strokeWeight(t * p.random(0.3, 0.7))
		p.line(x - t, y - t, x + t, y + t)
		p.line(x + t, y - t, x - t, y + t)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "radius",
	})
}

new p5(sketch)
