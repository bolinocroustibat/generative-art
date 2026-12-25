import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { createLine, paletteColor } from "../../helpers/tesse.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (v?: number): p5.Color =>
		paletteColor(p, colors, v ?? p.random(colors.length))

	// Stroke sizes are drawn for a 960 px canvas, scaled to the canvas
	const unit = (): number => p.min(p.width, p.height) / 960

	// Vertical two-color gradient with numbered corner markers of the offset cells
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const top = getColor()
		const bottom = getColor()
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const gradient = ctx.createLinearGradient(0, 0, 0, p.height)
		gradient.addColorStop(0, top.toString())
		gradient.addColorStop(1, bottom.toString())
		ctx.fillStyle = gradient
		ctx.fillRect(0, 0, p.width, p.height)

		const sw = p.floor(p.random(2, 6) * 2)
		const ww = p.width / sw
		const sh = p.floor(p.random(2, 6) * 2)
		const hh = p.height / sh

		p.random(4, 50)
		p.random(0.8, 1)
		p.random(4, 50)
		p.random(0.8, 1)
		const aw = p.random(0.9)
		const ah = p.random(0.9)

		p.noiseDetail(2, 0.5)
		const opts = { detMax: 0.04, ampMin: 0.8, ampMul: 6.6 }
		createLine(p, 0, 0, ww, 0, 10, opts)
		createLine(p, 0, 0, ww, 0, 10, opts)

		const u = unit()
		p.strokeWeight(0.2 * u)
		p.stroke(0, 20)
		p.textSize(12 * u)
		for (let j = -3; j < sh + 2; j++) {
			for (let i = -3; i < sw + 2; i++) {
				if (Math.abs(i) % 2 < 1) continue
				const x = (i + 0.5) * ww - ww * 0.5
				const y = (j + 0.5) * hh - hh * 0.5
				const dw = Math.abs(j) % 2 >= 1 ? -1 : 1
				const dx = ww * aw * dw
				const dy = hh * ah
				drawPoint(x - dx, y - dy, "1", u)
				drawPoint(x + ww - dx, y - dy, "2", u)
				drawPoint(x + ww - dx, y + hh - dy, "3", u)
				drawPoint(x - dx, y + hh - dy, "4", u)
			}
		}
	}

	const drawPoint = (x: number, y: number, label: string, u: number): void => {
		p.fill(220)
		p.ellipse(x, y, 4 * u, 4 * u)
		p.fill(0)
		p.text(label, x + 5 * u, y + 5 * u)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tesse/tesse006",
	})
}

new p5(sketch)
