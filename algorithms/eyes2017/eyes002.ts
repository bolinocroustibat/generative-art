import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import eyeUrl from "./eye.png?url"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960

const sketch = (p: p5) => {
	let seed: number
	let eye: HTMLImageElement

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		// A plain image element: it is drawn straight on the 2D context
		eye = new Image()
		eye.src = eyeUrl
		await eye.decode()
		// The original never paints a background: Processing's default gray
		p.background(204)
		seed = p.floor(p.random(999999))
		generate()
	}

	// Drawn straight on the 2D context: p5's tint() re-tints the bitmap on every call,
	// far too slow for thousands of stamps; tint(255, a) is only an opacity
	const stamp = (
		x: number,
		y: number,
		angle: number,
		s: number,
		alpha = 255,
	): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const w = eye.width * s
		const h = eye.height * s
		ctx.save()
		ctx.globalAlpha = alpha / 255
		ctx.translate(x, y)
		ctx.rotate(angle)
		ctx.drawImage(eye, -w / 2, -h / 2, w, h)
		ctx.restore()
	}

	// Scattered eyes, then wandering trails of shrinking eyes, then rings of eyes.
	// Each generation paints over the previous one, as in the original.
	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const cx = p.width / 2
		const cy = p.height / 2
		p.noStroke()

		for (let i = 0; i < 300; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(0.1, 0.9) * p.random(1) * unit
			stamp(x, y, p.random(p.TWO_PI), s)
		}

		for (let i = 0; i < 120; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			let s = p.random(0.0, 0.9) * p.random(1) * unit
			let dir = p.random(p.TWO_PI)
			const vel = p.random(4) * unit
			const ss = p.random(0.94, 0.99)
			const ma = p.random(-0.03, 0.03)
			p.random(20, 300)
			const cc = p.floor(p.random(20, 300))
			for (let j = 0; j < cc; j++) {
				dir += ma
				x += p.cos(dir) * vel
				y += p.sin(dir) * vel
				s *= ss
				stamp(x, y, dir, s, p.map(j, 0, cc, 40, 240))
			}
		}

		for (let i = 0; i < 10; i++) {
			const s = p.random(0.0, 0.9) * p.random(1) * unit
			const cc = p.floor(p.random(3, 13))
			const da = p.TWO_PI / cc
			const dis = p.random(0.1, 0.6) * DESIGN_SIZE * unit
			const rot = p.random(p.HALF_PI, p.HALF_PI)
			for (let j = 0; j < cc; j++) {
				const xx = cx + p.cos(da * j) * dis
				const yy = cy + p.sin(da * j) * dis
				stamp(xx, yy, j * da + rot, s)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "eyes2017/eyes002",
	})
}

new p5(sketch)
