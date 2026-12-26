import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was a resizable 200 x 200 window: the layout follows the canvas size,
// line weights and the wave period follow the shorter side
const DESIGN_SIZE = 200

// A ring, a scrolling sine wave across it and six orbiting dots
const sketch = (p: p5) => {
	let xoff = 0
	let start = 0
	// Palette: background, lines
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		start = p.frameCount
	}

	p.draw = (): void => {
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const w = p.width
		const h = p.height
		const frame = p.frameCount - start
		p.background(colors[0])
		xoff += 0.01
		p.strokeWeight((p.noise(xoff) * 2 + 1.5) * unit)
		p.stroke(colors[1 % colors.length])
		p.noFill()
		p.ellipse(w / 2, h / 2, w * 0.6, h * 0.6)
		const amp = w * 0.2
		const freq = 20 * unit
		const des = frame * 0.5 * unit
		p.beginShape()
		for (let i = 0; i < w; i++) {
			const ang = (p.TWO_PI / freq) * (i + des)
			p.vertex(i, h / 2 + p.cos(ang) * amp)
		}
		p.endShape()
		const da = p.TWO_PI / 6
		for (let i = 0; i < 6; i++) {
			const ang = (des / unit) * 0.08 + da * i
			const x = w / 2 + p.cos(ang) * w * 0.2
			const y = h / 2 + p.sin(ang) * h * 0.2
			p.ellipse(x, y, w * 0.05, w * 0.05)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			start = p.frameCount
			xoff = 0
		},
		algorithmName: "tildo",
	})
}

new p5(sketch)
