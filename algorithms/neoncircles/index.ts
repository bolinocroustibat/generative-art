import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// neonCircles (2014): concentric rings, whole, dashed in powers of two or broken
// into random arcs, drawn once, blurred into a glow, then drawn again sharp on top
// The Processing sketch was 600 x 600
const BASE = 600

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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const generate = (): void => {
		const unit = p.min(p.width, p.height) / BASE
		p.background("#322A2A")
		p.randomSeed(seed)
		circulos(unit)
		p.filter(p.BLUR, 3 * unit)
		p.randomSeed(seed)
		circulos(unit)
	}

	const circulos = (unit: number): void => {
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(unit)
		p.strokeCap(p.SQUARE)
		const dim = BASE * p.random(0.5, 0.9)
		p.noFill()
		const tt = p.random(28, 50)
		for (let i = dim; i > 0; i -= tt) {
			p.strokeWeight(tt / p.random(3, 20))
			p.stroke(rcol())
			const t = p.floor(p.random(3))
			if (t === 0) p.circle(0, 0, i)
			if (t === 1) {
				const c = 2 ** p.floor(p.random(6))
				const da = p.TWO_PI / (c * 2)
				for (let j = 0; j < c; j++) {
					p.stroke(rcol())
					p.arc(0, 0, i, i, da * 2 * j, da * 2 * j + da, p.OPEN)
				}
			}
			if (t === 2) {
				const ang = p.random(p.TWO_PI)
				let da = 0
				let da2 = p.random(p.PI * 0.75)
				p.stroke(rcol())
				while (da < p.TWO_PI) {
					p.strokeWeight(tt / p.random(3, 20))
					p.arc(0, 0, i, i, da + ang, da2 + ang, p.OPEN)
					da = da2
					da2 += p.random(p.PI * 0.75)
				}
			}
		}
		p.pop()
		p.strokeCap(p.ROUND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "neoncircles",
	})
}

new p5(sketch)
