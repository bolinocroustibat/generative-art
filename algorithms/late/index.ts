import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960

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

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(0)
		const unit = Math.max(p.width, p.height) / SIZE
		p.translate((p.width - SIZE * unit) / 2, (p.height - SIZE * unit) / 2)
		p.scale(unit)
		const ctx = p.drawingContext as CanvasRenderingContext2D

		p.noStroke()
		p.rectMode(p.CENTER)
		const det = p.random(0.004, 0.01)
		for (let i = 0; i < 300; i++) {
			let x = p.random(SIZE)
			let y = p.random(SIZE)
			const s = p.noise(x * det, y * det) ** 2.4 * 320 * p.random(0.5, 1)
			x -= x % 8
			y -= y % 8

			// Soft shadow fading below the block
			const shadow = ctx.createLinearGradient(0, y + s * 0.5, 0, y + s * 1.5)
			shadow.addColorStop(0, "rgba(0,0,0,0.157)")
			shadow.addColorStop(1, "rgba(0,0,0,0)")
			ctx.fillStyle = shadow
			ctx.fillRect(x - s * 0.5, y + s * 0.5, s, s)

			p.fill(rcol())
			p.rect(x, y, s, s)
			p.fill(rcol())
			p.rect(x, y, s - 8, s - 8)

			// Grid of tiles with a random inner rectangle each, and rare dots
			const cc = Math.trunc(p.random(1, p.random(1, 14)))
			const ss = s / cc
			const bb = 2
			for (let k = 0; k < cc; k++) {
				for (let j = 0; j < cc; j++) {
					const cx = x + ss * (j - cc * 0.5 + 0.5)
					const cy = y + ss * (k - cc * 0.5 + 0.5)
					p.fill(rcol())
					p.rect(cx, cy, ss - bb, ss - bb)
					p.fill(rcol())
					p.rect(cx, cy, p.random(ss), p.random(ss))
					if (p.random(1) < 0.01) {
						const sss = p.random(10) * ss * p.random(1) * p.random(1)
						p.fill(rcol())
						p.ellipse(cx, cy, sss, sss)
						p.fill(rcol())
						p.ellipse(cx, cy, sss * 0.1, sss * 0.1)
					}
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "late",
	})
}

new p5(sketch)
