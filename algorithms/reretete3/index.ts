import p5 from "p5"
import { BoxBatch, drawBoxes, type Rgba } from "../../helpers/boxRenderer.ts"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgba[] = []
	let post: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		post = createProcessingFilter(p, postSource)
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
		p.noiseSeed(seed)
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
			mw -= mw % 4
			mh -= mh % 4
			if (mw < max || mh < max || r.w - mw < max || r.h - mh < max) continue
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
			rects.splice(ind, 1)
		}

		// ambientLight(128) and directionalLight(128) along (0, 0.5, -1), set after the rotations
		const batch = new BoxBatch({
			width,
			height,
			translateZ: -1000,
			rotateX: -p.PI / 6,
			rotateY: p.PI * 0.2,
			ambient: 128 / 255,
			diffuse: 128 / 255,
			lightDirection: [0, 0.5, -1],
		})
		for (const r of rects) {
			const rectColor = rcol()
			batch.fill(r.x + r.w / 2, r.y + r.h / 2, 0, r.w, r.h, 0, rectColor)

			const ss = 4
			const h = p.min(r.w, r.h) * p.random(1, 8) * 0.5
			const cz = p.floor(h / ss)
			const cy = p.floor(r.h / ss)
			const cx = p.floor(r.w / ss)
			const det = p.random(0.02)
			const des = p.random(1000)
			const rndColor = p.random(1) < 0.4

			// Without random colors every box keeps the fill of the base rect
			let col = rectColor
			for (let z = 0; z < cz; z++) {
				for (let y = 0; y < cy; y++) {
					if (z !== 0 && z !== cz - 1 && y !== 0 && y !== cy - 1) continue
					if (rndColor) col = rcol()
					for (let x = 0; x < cx; x++) {
						if (rndColor && p.random(1) < 0.12) col = rcol()
						const noi =
							p.noise(des + x * det, des + y * det, des + z * det) * 30
						batch.fill(
							r.x + ss * (x + 0.5),
							r.y + ss * (y + 0.5),
							ss * (z + 0.5 + noi),
							ss - 1,
							ss - 1,
							ss - 1,
							col,
						)
					}
				}
			}
		}

		drawBoxes(p, batch)

		applyProcessingFilter(p, post)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "reretete3",
	})
}

new p5(sketch)
