import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

// The Processing sketch was 960 x 540, seen by a PeasyCam 400 px away
const BASE_WIDTH = 960
const BASE_HEIGHT = 540

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999999))
	}

	// The subdivision and the box sizes follow noise over time, so it is redrawn every frame
	p.draw = (): void => {
		if (colors.length === 0) return
		const time = p.millis() * 0.001
		const unit = p.width / BASE_WIDTH

		// Processing's default perspective (60 degrees vertical), keeping the original horizontal framing
		const halfTan = (BASE_WIDTH / BASE_HEIGHT) * Math.tan(p.PI / 6)
		const fovy = 2 * Math.atan((halfTan * p.height) / p.width)
		const distance = 400 * unit
		p.perspective(fovy, p.width / p.height, distance / 10, distance * 10)
		p.camera(0, 0, distance, 0, 0, 0, 0, 1, 0)
		// Stands in for PeasyCam: drag to orbit, scroll to zoom
		p.orbitControl()

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(1)

		const size = BASE_WIDTH * unit
		const rects: Rect[] = [{ x: -size / 2, y: -size / 2, w: size, h: size }]
		const div = p.floor(p.random(100, 2000))
		for (let i = 0; i < div; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const val = p.noise(i, time * p.random(-0.5, 0.5) * p.random(1))
			const hor = p.random(1) < 0.5
			if (hor) {
				const nw = r.w * val
				rects.push({ x: r.x, y: r.y, w: nw, h: r.h })
				rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: r.h })
			} else {
				const nh = r.h * val
				rects.push({ x: r.x, y: r.y, w: r.w, h: nh })
				rects.push({ x: r.x, y: r.y + nh, w: r.w, h: r.h - nh })
			}
			rects.splice(ind, 1)
		}

		p.background(colors[0])
		p.noStroke()
		for (const r of rects) {
			const d = p.min(r.w, r.h) * 0.1
			const c1 = getInterpolatedColor(
				p,
				colors,
				p.noise(time * p.random(1) * p.random(0.4, 1)) * colors.length * 3,
			)
			// Second color of a commented-out gradient: drawn only to keep the random sequence
			p.noise(time * p.random(1) * p.random(0.4, 1))
			p.push()
			p.translate(r.x + r.w * 0.5, r.y + r.h * 0.5)
			p.fill(c1)
			const sca = p.noise(time * p.random(1)) ** 0.2
			p.box(r.w * sca, r.h * sca, d * sca)
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999999))
		},
		algorithmName: "rectssss",
	})
}

new p5(sketch)
