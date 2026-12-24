import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas. Rebuilt every frame: the city
// turns slowly and its towers sway with time.
const SPACE = 960

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.draw = (): void => {
		if (colors.length === 0) return
		const time = p.millis() * 0.001
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(20)
		p.noStroke()

		const k = p.min(p.width, p.height) / SPACE
		const eyeZ = (SPACE / 2 / p.tan(p.PI / 6)) * k
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.ambientLight(128)
		p.directionalLight(128, 128, 128, 0, 0, -1)
		p.ambientLight(60)

		p.push()
		p.scale(k)
		p.translate(0, SPACE * 0.2)
		const fov = p.PI / p.random(1.2, 3)
		const cameraZ = SPACE / 2 / p.tan(fov / 2)
		p.perspective(
			fov,
			p.width / p.height,
			(cameraZ * k) / 100,
			cameraZ * k * 100,
		)
		p.rotateX(p.HALF_PI * p.random(0.4, 0.9))
		p.rotateZ(p.random(p.TWO_PI) + time * p.random(-0.1, 0.1))

		// Recursive split of a large ground plane into blocks
		const rects: Rect[] = [
			{ x: 0, y: 0, w: SPACE * 3 - 100, h: SPACE * 3 - 100 },
		]
		for (let i = 0; i < 500; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			if (r.w < 4 || r.h < 4) continue
			const w1 = r.w * 0.5
			const w2 = r.w - w1
			const h1 = r.h * 0.5
			const h2 = r.h - h1
			rects.push({
				x: r.x - r.w * 0.5 + w1 * 0.5,
				y: r.y - r.h * 0.5 + h1 * 0.5,
				w: w1,
				h: h1,
			})
			rects.push({
				x: r.x + r.w * 0.5 - w2 * 0.5,
				y: r.y - r.h * 0.5 + h1 * 0.5,
				w: w2,
				h: h1,
			})
			rects.push({
				x: r.x + r.w * 0.5 - w2 * 0.5,
				y: r.y + r.h * 0.5 - h2 * 0.5,
				w: w2,
				h: h2,
			})
			rects.push({
				x: r.x - r.w * 0.5 + w1 * 0.5,
				y: r.y + r.h * 0.5 - h2 * 0.5,
				w: w1,
				h: h2,
			})
			rects.splice(ind, 1)
		}

		p.noiseDetail(2)
		// Each block becomes a stack of floor slabs held by tiny pillars
		for (const r of rects) {
			p.fill(rcol())
			let hh = p.max(r.w, r.h) * p.random(0.5, p.random(1, 10))
			hh *= p.random(1)
			const div = p.floor(p.random(hh / 80, hh / 120))
			const h = hh / div
			const rx =
				p.random(-0.2, 0.2) *
				p.random(1) *
				p.noise(time * p.random(0.2) * p.random(1), 203)
			const ry =
				p.random(-0.2, 0.2) *
				p.random(1) *
				p.noise(time * p.random(0.2) * p.random(1), 100)
			const rz =
				p.random(-0.2, 0.2) *
				p.random(1) *
				p.noise(time * p.random(0.2) * p.random(1), 532)
			p.push()
			p.translate(r.x, r.y, 0)
			for (let j = 0; j < div * 2; j++) {
				if (j % 2 === 0) p.box(r.w, r.h, h * 0.05)
				else p.box(h * 0.02, h * 0.02, h * 0.02)
				p.translate(0, 0, h)
				p.rotateX(rx)
				p.rotateY(ry)
				p.rotateY(rz)
			}
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "demolision",
	})
}

new p5(sketch)
