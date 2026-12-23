import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

type Square = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let post: p5.Shader
	let rects: Square[] = []
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(240)

		// The Processing sketch was 960 x 960
		const span = p.min(p.width, p.height)
		unit = span / 960

		// The original split one canvas-sized square; wider canvases start with a row of them, centered and fully visible
		rects = []
		const cols = p.max(1, p.floor(p.width / span))
		const rows = p.max(1, p.floor(p.height / span))
		const ox = (p.width - cols * span) * 0.5
		const oy = (p.height - rows * span) * 0.5
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				rects.push({ x: ox + i * span, y: oy + j * span, s: span })
			}
		}

		const sub = p.floor(p.random(80) * cols * rows)
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const div = p.floor(p.random(2, 4))
			const ms = r.s / div
			for (let dy = 0; dy < div; dy++) {
				for (let dx = 0; dx < div; dx++) {
					rects.push({ x: r.x + dx * ms, y: r.y + dy * ms, s: ms })
				}
			}
			rects.splice(ind, 1)
		}

		// Millions of faint points: they accumulate in a transmittance buffer, one cell per pixel
		const w = p.ceil(p.width)
		const h = p.ceil(p.height)
		const transmittance = new Float32Array(w * h).fill(1)
		const dot = (x: number, y: number, keep: number): void => {
			const ix = Math.floor(x)
			const iy = Math.floor(y)
			if (ix < 0 || iy < 0 || ix >= w || iy >= h) return
			transmittance[iy * w + ix] *= keep
		}

		const bb = 4 * unit
		for (const r of rects) {
			const xx = r.x + bb * 0.5
			const yy = r.y + bb * 0.5
			const ww = r.s - bb
			const hh = r.s - bb
			p.strokeWeight(unit)
			p.stroke(0, 6)
			p.fill(248, 220)
			p.rect(xx, yy, ww, hh)

			// Point counts follow the 960 px original
			const area = (ww / unit) * (hh / unit)

			for (let j = 0; j < area * 0.8; j++) {
				dot(
					xx + ww * (0.5 + p.random(-0.5, 0.5) * p.random(0.1, 1)),
					yy + hh * (0.5 + p.random(-0.5, 0.5) * p.random(0.1, 1)),
					1 - 4 / 255,
				)
			}

			const da1 = p.random(0.01) * p.random(1)
			const da2 = p.random(0.01) * p.random(1)
			const res = p.floor(area * p.random(0.8, 2))
			for (let j = 0; j < res; j++) {
				const x = (0.1 + (Math.cos(j * da1) * 0.5 + 0.5)) * ww * 0.8
				const y = (0.1 + (Math.sin(j * da2) * 0.5 + 0.5)) * ww * 0.8
				dot(xx + x, yy + y, 1 - 6 / 255)
			}
		}

		const ink = document.createElement("canvas")
		ink.width = w
		ink.height = h
		const inkCtx = ink.getContext("2d")
		if (inkCtx) {
			const image = inkCtx.createImageData(w, h)
			for (let i = 0; i < transmittance.length; i++) {
				image.data[i * 4 + 3] = Math.round((1 - transmittance[i]) * 255)
			}
			inkCtx.putImageData(image, 0, 0)
			const ctx = p.drawingContext as CanvasRenderingContext2D
			ctx.drawImage(ink, 0, 0, w, h)
		}

		applyProcessingFilter(p, post)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pencildata",
	})
}

new p5(sketch)
