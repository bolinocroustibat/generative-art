import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#A4A8A9")
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.push()
		// Top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()

		// Square grid sized from the shorter side, extended along the longer one
		const cc = p.floor(p.random(120, 160) * 0.2)
		const ss = p.min(p.width, p.height) / cc
		const cx = p.round(p.width / ss)
		const cy = p.round(p.height / ss)
		const cell = (from: number, to: number): number =>
			p.floor(p.random(from, to))

		for (let i = 0; i < 2000 * ((cx * cy) / (cc * cc)); i++) {
			const xx = cell(1, cx) * ss
			const yy = cell(1, cy) * ss
			const s = ss * 0.1
			p.fill(rcol())
			p.ellipse(xx, yy, s, s, 96)
		}

		for (let i = 0; i < 20; i++) {
			const xx = cell(5, cx - 4) * ss
			const yy = cell(5, cy - 4) * ss
			const s = ss * cell(1, 12)
			const c = rcol()
			c.setAlpha(220)
			p.fill(c)
			p.ellipse(xx, yy, s, s, 96)
		}

		for (let i = 0; i < 200; i++) {
			const xx = cell(2, cx - 1) * ss
			const yy = cell(2, cy - 1) * ss
			p.fill(0)
			p.rect(xx, yy, ss, ss)
			p.fill(255)
			p.rect(xx + ss * 0.42, yy + ss * 0.42, ss * 0.16, ss * 0.16)
			if (p.random(1) < 0.1) {
				p.fill(0)
				p.rect(xx - ss, yy - ss, ss * 3, ss * 3)
				p.fill(255)
				p.rect(xx + ss * 0.42, yy + ss * 0.42, ss * 0.16, ss * 0.16)
			}
			if (p.random(1) < 0.1) {
				p.fill(0)
				p.rect(xx - ss * 1.5, yy + ss * 0.42, ss * 4, ss * 0.16)
			}
			if (p.random(1) < 0.1) {
				p.fill(0)
				p.rect(xx + ss * 0.42, yy - ss * 1.5, ss * 0.16, ss * 4)
			}
		}

		for (let i = 0; i < 60; i++) {
			const xx = cell(1, cx * 2 - 1) * ss * 0.5
			const yy = cell(1, cy * 2 - 1) * ss * 0.5
			p.fill(rcol())
			p.ellipse(xx, yy, ss * 0.5, ss * 0.5)
		}

		p.strokeWeight(2 * (p.min(p.width, p.height) / 960))
		for (let i = 0; i < 5; i++) {
			const xx = cell(1, cx * 2 - 1) * ss * 0.5
			const yy = cell(1, cy * 2 - 1) * ss * 0.5
			p.stroke(rcol())
			const c = rcol()
			c.setAlpha(40)
			p.fill(c)
			p.ellipse(xx, yy, ss * 2.5, ss * 2.5)
		}

		p.pop()
		gl.enable(gl.DEPTH_TEST)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lalan",
	})
}

new p5(sketch)
