import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas, seen up close by a fixed camera.
const SPACE = 960

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const k = p.min(p.width, p.height) / SPACE
		const fov = p.PI / p.random(2, 3)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)
		p.camera(0, 0, 400 * k, 0, 0, 0, 0, 1, 0)
		p.background("#C9AF9B")
		p.rectMode(p.CENTER)
		p.noStroke()

		p.push()
		p.scale(k)
		p.translate(-SPACE * 0.5, -SPACE * 0.5)
		p.rotateX(p.PI * p.random(-0.1, 0.1))
		p.rotateY(p.PI * p.random(-0.1, 0.1))

		p.fill(255, 230, 50)
		for (let i = 0; i < 1000; i++) {
			const x = SPACE * p.random(0, 1)
			const y = SPACE * p.random(0, 1)
			const s = p.random(4)
			p.ellipse(x, y, s, s)
		}

		// Quadtree split, favoring the oldest cells
		const rects: Rect[] = [{ x: 0, y: 0, w: SPACE, h: SPACE }]
		for (let i = 0; i < 2000; i++) {
			const ind = p.floor(
				p.random(rects.length * 0.2, rects.length * p.random(1)) * 0.1,
			)
			const r = rects[ind]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: mw, h: mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: mh })
			rects.splice(ind, 1)
		}

		// Shadows, then plates with a small cube on each
		p.fill(10, 20, 120, 90)
		for (const r of rects) p.rect(r.x + 10, r.y + 10, r.w, r.h)
		for (const r of rects) {
			p.fill(220, 230, 240)
			p.push()
			p.translate(r.x, r.y, 0.01)
			p.rect(0, 0, r.w - 2, r.h - 2)
			p.translate(0, 0, r.w * 0.05)
			p.box(r.w * 0.1)
			p.pop()
			p.fill(255)
			p.push()
			p.translate(0, 0, 0.02)
			p.rect(r.x, r.y, 4, 4)
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "distancia",
	})
}

new p5(sketch)
