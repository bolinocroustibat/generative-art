import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960; its stripes are one pixel wide
const DESIGN_SIZE = 960

type Square = { x: number; y: number; s: number }

// Ten layers of quadtree squares, each filled with one-pixel stripes running through the palette
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: p5.Color[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		palette = colors.map((c) => p.color(c))
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(90)

		// The square covers the whole canvas, like the 960 px square did
		const size = p.max(p.width, p.height)
		const unit = size / DESIGN_SIZE

		for (let j = 0; j < 10; j++) {
			const rects: Square[] = [{ x: 0, y: 0, s: size }]
			const sub = p.floor(p.random(200) * p.random(1))
			for (let i = 0; i < sub; i++) {
				const ind = p.floor(p.random(rects.length))
				const r = rects[ind]
				const ss = r.s * 0.5
				rects.push({ x: r.x, y: r.y, s: ss })
				rects.push({ x: r.x + ss, y: r.y, s: ss })
				rects.push({ x: r.x + ss, y: r.y + ss, s: ss })
				rects.push({ x: r.x, y: r.y + ss, s: ss })
				rects.splice(ind, 1)
			}

			p.noStroke()
			const dc = p.random(1)
			for (const r of rects) {
				p.fill(getColor(p.floor(p.random(colors.length)) + dc))
				if (p.random(1) < 0.0) p.rect(r.x, r.y, r.s, r.s)
				else if (p.random(1) < 0.8) {
					const ic = p.random(colors.length)
					const ddc =
						p.random(colors.length) *
						p.random(1) *
						p.random(1) *
						p.random(12) *
						p.random(0.1)
					let hor = p.random(1) < 0.5
					const pr = p.random(-0.1, 0.2)
					const lines = r.s / unit
					for (let k = 0; k < lines; k++) {
						p.fill(getColor(ic + ddc * k))
						if (hor) p.rect(r.x + k * unit, r.y, unit, r.s)
						else p.rect(r.x, r.y + k * unit, r.s, unit)
						if (p.random(1) < pr) hor = !hor
					}
				}
			}
		}
	}

	const getColor = (value: number): p5.Color => {
		const n = palette.length
		const v = p.abs(value) % n
		const c1 = palette[p.floor(v % n)]
		const c2 = palette[p.floor((v + 1) % n)]
		return p.lerpColor(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "dricula",
	})
}

new p5(sketch)
