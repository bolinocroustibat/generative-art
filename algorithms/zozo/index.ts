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
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, (v % 1) ** 0.8)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Drawn in a space 960 units across the shorter side, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit
		p.resetMatrix()
		p.scale(unit)
		p.background("#D4C8B8")

		const cc = p.floor(p.random(20, 50))
		const ss = w / cc
		const rows = p.floor(h / ss)
		const bb = 1

		p.strokeWeight(1)
		for (let i = bb; i < cc - bb + 1; i++) {
			p.stroke(0, p.random(20, 40) * 0.9)
			p.line(i * ss, ss * bb, i * ss, rows * ss - ss * bb)
		}
		for (let i = bb; i < rows - bb + 1; i++) {
			p.stroke(0, p.random(20, 40) * 0.9)
			p.line(ss * bb, i * ss, w - ss * bb, i * ss)
		}

		const cellX = (): number => p.floor(p.random(bb, cc - bb)) * ss
		const cellY = (): number => p.floor(p.random(bb, rows - bb)) * ss

		const ctx = p.drawingContext as CanvasRenderingContext2D
		p.noStroke()
		for (let i = 0; i < 100; i++) {
			let x1 = cellX()
			let y1 = cellY()
			let x2 = cellX()
			let y2 = cellY()
			;[x1, x2] = [p.min(x1, x2), p.max(x1, x2)]
			;[y1, y2] = [p.min(y1, y2), p.max(y1, y2)]
			let alp1 = 8 / 255
			let alp2 = 0
			if (p.random(1) < 0.5) {
				alp2 = alp1
				alp1 = 0
			}
			// Vertical fade of a light rectangle
			const g = ctx.createLinearGradient(0, y1, 0, y2)
			g.addColorStop(0, `rgba(227,222,218,${alp1})`)
			g.addColorStop(1, `rgba(227,222,218,${alp2})`)
			ctx.fillStyle = g
			ctx.fillRect(x1, y1, x2 - x1, y2 - y1)
		}

		const det1 = p.random(0.01)
		const det2 = p.random(0.01)
		p.noFill()
		const vel = p.random(0.5, 3)
		for (let i = 0; i < 4; i++) {
			let x1 = cellX()
			let y1 = cellY()
			let x2 = cellX()
			let y2 = cellY()
			const ic = p.random(1)
			const c = getColor(ic + 2 / 100)
			c.setAlpha(100)
			for (let j = 0; j < ss * 5; j++) {
				const a1 = p.noise(x1 * det1, y1 * det1) * p.TWO_PI
				const a2 = p.noise(x1 * det2, y1 * det2) * p.TWO_PI
				p.line(x1, y1, x2, y2)
				p.stroke(c)
				x1 += p.cos(a1) * vel
				y1 += p.sin(a1) * vel
				x2 += p.cos(a2) * vel
				y2 += p.sin(a2) * vel
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "zozo",
	})
}

new p5(sketch)
