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
		p.noiseSeed(seed)
		p.background(0)

		// Work in the 960 px coordinates of the Processing sketch, stretched to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit

		const rects: Rect[] = [
			{ x: -width, y: -height, w: width * 2, h: height * 2 },
		]
		const sub = p.floor(p.random(300) * p.random(0.1, 1))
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
			// The original sets this fill but no longer draws the base rect
			rcol()

			const ss = 8
			const h = p.min(r.w, r.h) * p.random(1, 8) * 0.5
			const cz = p.floor(h / ss)
			const cy = p.floor(r.h / ss)
			const cx = p.floor(r.w / ss)
			const det = p.random(0.02)
			const des = p.random(1000)
			for (let z = 0; z < cz; z++) {
				for (let y = 0; y < cy; y++) {
					if (z !== 0 && z !== cz - 1 && y !== 0 && y !== cy - 1) continue
					for (let x = 0; x < cx; x++) {
						const strokeColor = rcol()
						const filled = p.random(1) < 0.01
						const fillColor = filled ? rcol() : null
						const noi =
							p.noise(des + x * det, des + y * det, des + z * det) * 30
						const bx = r.x + ss * (x + 0.5)
						const by = r.y + ss * (y + 0.5)
						const bz = ss * (z + 0.5 + noi)
						if (fillColor) batch.fill(bx, by, bz, ss, ss, ss, fillColor)
						batch.stroke(bx, by, bz, ss, ss, ss, [
							strokeColor[0],
							strokeColor[1],
							strokeColor[2],
							60 / 255,
						])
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
		algorithmName: "reretete2b",
	})
}

new p5(sketch)
