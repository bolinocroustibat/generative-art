import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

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

	// Palette position to color, eased between neighbours
	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 0.5)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(240)

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const subs = [0.25, 0.33333, 0.5, 0.66666, 0.75]
		for (let i = 0; i < 60; i++) {
			const ind = p.floor(
				p.random(rects.length * 0.2, rects.length * p.random(1)) * 0.1,
			)
			const r = rects[ind]
			const mw = r.w * subs[p.floor(p.random(subs.length))]
			const mh = r.h * subs[p.floor(p.random(subs.length))]
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
		}

		// Noise scale for colors, set for a 960 px canvas
		const detCol = p.random(0.002, 0.003) * (960 / p.min(p.width, p.height))
		p.noStroke()
		for (const r of rects) {
			const c = getColor(
				p.noise(r.x * detCol, r.y * detCol) * colors.length * 2,
			)
			c.setAlpha(p.random(255 * p.random(1), 255) * p.random(0.5, 1))
			p.fill(c)
			p.rect(r.x, r.y, r.w, r.h)

			p.fill(p.random(1) < 0.5 ? 0 : 255, 200)
			if (p.random(1) < 0.1) p.rect(r.x, r.y, r.w * 0.1, r.h)
			if (p.random(1) < 0.1) p.rect(r.x, r.y, r.w, r.h * 0.1)
			if (p.random(1) < 0.1) p.rect(r.x + r.w * 0.9, r.y, r.w * 0.1, r.h)
			if (p.random(1) < 0.1) p.rect(r.x, r.y + r.h * 0.9, r.w, r.h * 0.1)

			if (p.random(1) < 0.1) {
				const cc = p.floor(p.random(4, 11) * p.random(0.5, 1.8))
				const amp = p.random(0.1, 0.9)
				if (r.w > r.h) {
					const ss = r.w / cc
					for (let j = 0; j < cc; j++) p.rect(r.x + ss * j, r.y, ss * amp, r.h)
				} else {
					const ss = r.h / cc
					for (let j = 0; j < cc; j++) p.rect(r.x, r.y + ss * j, r.w, ss * amp)
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "llgg",
	})
}

new p5(sketch)
