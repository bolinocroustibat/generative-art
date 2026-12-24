import p5 from "p5"
import { BoxBatch, drawBoxes, type Rgba } from "../../helpers/boxRenderer.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgba[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const palette = await getColorPalette()
		colors = palette.map((hex) => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255, 1]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgba => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		// Work in the 960 px coordinates of the Processing sketch, stretched to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit

		const rects: Rect[] = [
			{ x: -width * 0.8, y: -height * 0.8, w: width * 1.6, h: height * 1.6 },
		]
		const sub = p.floor(p.random(200) * p.random(0.1, 1))
		const max = 20
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			let mw = p.floor(r.w * p.random(0.3, 0.7))
			let mh = p.floor(r.h * p.random(0.3, 0.7))
			mw -= mw % 5
			mh -= mh % 5
			if (mw < max || mh < max || r.w - mw < max || r.h - mh < max) continue
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
			rects.splice(ind, 1)
		}

		// lights(): ambient 128 and a directional 128 along -Z, set after the rotations
		const batch = new BoxBatch({
			width,
			height,
			translateZ: -1000,
			rotateX: -p.PI / 6,
			rotateY: p.PI * 0.2,
			ambient: 128 / 255,
			diffuse: 128 / 255,
			lightDirection: [0, 0, -1],
		})
		for (const r of rects) {
			batch.fill(r.x + r.w / 2, r.y + r.h / 2, 0, r.w, r.h, 0, rcol())

			const ss = 5
			const h = p.min(r.w, r.h) * p.random(1, 8) * 0.5
			const cz = p.floor(h / ss)
			const cy = p.floor(r.h / ss)
			const cx = p.floor(r.w / ss)
			for (let z = 0; z < cz; z++) {
				for (let y = 0; y < cy; y++) {
					if (z !== 0 && z !== cz - 1 && y !== 0 && y !== cy - 1) continue
					// A row of same-colored unstroked boxes looks like one long box
					if (cx > 0) {
						batch.fill(
							r.x + (ss * cx) / 2,
							r.y + ss * (y + 0.5),
							ss * (z + 0.5),
							ss * cx,
							ss,
							ss,
							rcol(),
						)
					} else {
						rcol()
					}
				}
			}
		}

		drawBoxes(p, batch)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "reretete",
	})
}

new p5(sketch)
