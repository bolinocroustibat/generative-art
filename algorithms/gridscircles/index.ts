import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

// Sizes are set in an 800 x 800 space, scaled to fit the canvas
const BASE = 800

// A grainy two-color gradient with concentric black and white rings and small checkered
// tiles snapped to a grid, mirrored left to right, through a slight chromatic aberration,
// scanline and vignette pass. Colors are random RGB.
const sketch = (p: p5) => {
	let seed: number
	let post: p5.Shader

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE, p.height / BASE)
		const width = p.width / unit
		const height = p.height / unit

		// Vertical gradient with per-pixel grain
		const c1 = [p.random(256), p.random(256), p.random(256)]
		const c2 = [p.random(256), p.random(256), p.random(256)]
		p.loadPixels()
		const px = p.pixels
		const pw = p.width * p.pixelDensity()
		const ph = p.height * p.pixelDensity()
		for (let j = 0; j < ph; j++) {
			const t = j / ph
			const r = c1[0] + (c2[0] - c1[0]) * t
			const g = c1[1] + (c2[1] - c1[1]) * t
			const b = c1[2] + (c2[2] - c1[2]) * t
			for (let i = 0; i < pw; i++) {
				const n = Math.random() * 10 - 5
				const k = (j * pw + i) * 4
				px[k] = r + n
				px[k + 1] = g + n
				px[k + 2] = b + n
				px[k + 3] = 255
			}
		}
		p.updatePixels()

		p.push()
		p.scale(unit)
		p.noFill()
		for (let i = 0; i < 10; i++) {
			const tt = p.random(BASE * 0.8)
			p.stroke(255 * p.floor(p.random(2)))
			p.strokeWeight(p.max(2, tt * p.random(0.2) * p.random(1)))
			p.ellipse(width / 2, height / 2, tt, tt)
		}

		p.noStroke()
		for (let c = 0; c < 50; c++) {
			const t = p.floor(5 * p.pow(2, p.floor(p.random(1, 4))))
			let x = p.random(width)
			x -= x % t
			let y = p.random(height)
			y -= y % t
			p.fill(10, 240)
			p.rect(x, y, t, t)
			p.fill(250, 240)
			for (let j = 0; j < 8; j++) {
				for (let i = 0; i < 8; i++) {
					const tt = t / 10
					if ((i + j) % 2 === 0)
						p.rect(x + tt * (i + 1), y + tt * (j + 1), tt, tt)
				}
			}
		}
		p.pop()

		// Mirror the right half onto the left half
		p.loadPixels()
		const mirror = p.pixels
		for (let j = 0; j < ph; j++) {
			const row = j * pw
			for (let i = 0; i < pw / 2; i++) {
				const dst = (row + i) * 4
				const src = (row + pw - 1 - i) * 4
				mirror[dst] = mirror[src]
				mirror[dst + 1] = mirror[src + 1]
				mirror[dst + 2] = mirror[src + 2]
				mirror[dst + 3] = mirror[src + 3]
			}
		}
		p.updatePixels()

		applyProcessingFilter(p, post, {
			iResolution: [p.width, p.height],
			// A fixed time, so a seed always gives the same scanlines
			iGlobalTime: 0,
		})
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gridscircles",
	})
}

new p5(sketch)
