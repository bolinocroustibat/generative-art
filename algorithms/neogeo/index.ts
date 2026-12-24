import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import logoSource from "./neogeo.svg?raw"

type Rect = { x: number; y: number; w: number; h: number }

// Size of the logo's viewBox
const LOGO_SIZE = 960

// The logo's paths, centered on the origin like the original SVG
const logoPaths: Path2D[] = [
	...new DOMParser()
		.parseFromString(logoSource, "image/svg+xml")
		.querySelectorAll("path"),
].map((path) => new Path2D(path.getAttribute("d") ?? ""))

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
		p.background(250)

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const sub = p.floor(p.random(400) * p.random(1))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const nw = r.w * p.random(0.4, 0.6)
			const nh = r.h * p.random(0.4, 0.6)
			rects.push(
				{ x: r.x, y: r.y, w: nw, h: nh },
				{ x: r.x + nw, y: r.y, w: r.w - nw, h: nh },
				{ x: r.x + nw, y: r.y + nh, w: r.w - nw, h: r.h - nh },
				{ x: r.x, y: r.y + nh, w: nw, h: r.h - nh },
			)
			rects.splice(ind, 1)
		}

		const ctx = p.drawingContext as CanvasRenderingContext2D
		p.stroke(0, 10)
		for (const r of rects) {
			p.fill(0)
			p.rect(r.x, r.y, r.w, r.h)

			// One vertex per pixel: the high frequency aliases into a moire
			const freq = p.random(p.random(5), 20)
			const hor = p.random(1) < 0.5
			p.fill(255)
			p.beginShape()
			if (hor) {
				for (let j = 0; j < r.w; j++) {
					const yy = (p.cos(freq * j) * 0.5 + 0.5) * r.h
					p.vertex(r.x + j, r.y + yy)
				}
			} else {
				for (let j = 0; j < r.h; j++) {
					const xx = (p.cos(freq * j) * 0.5 + 0.5) * r.w
					p.vertex(r.x + xx, r.y + j)
				}
			}
			p.endShape(p.CLOSE)

			const shade = p.floor(p.random(1.1)) * 255
			const amp = p.random(0.7, 0.9)
			ctx.save()
			ctx.translate(r.x + r.w * 0.5, r.y + r.h * 0.5)
			ctx.scale((r.w * amp) / LOGO_SIZE, (r.h * amp) / LOGO_SIZE)
			ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`
			for (const path of logoPaths) ctx.fill(path)
			ctx.restore()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "neogeo",
	})
}

new p5(sketch)
