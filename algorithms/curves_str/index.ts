import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Vertices per unit of length along each strip
const RESOLUTION = 2

type Bump = { x: number; y: number; r: number }

const sketch = (p: p5) => {
	let seed: number
	let canvasEl: HTMLElement
	let colors: string[] = []
	let bumps: Bump[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		canvasEl = p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
			.elt as HTMLElement
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		layer = p.createFramebuffer()
		generate()
	}

	let steps: Generator<void> | null = null
	// Keeps its depth buffer across frames, so strips drawn later still weave under earlier ones
	let layer: p5.Framebuffer

	// The strips are drawn over several frames
	p.draw = (): void => {
		if (!steps) return
		layer.begin()
		const start = performance.now()
		while (performance.now() - start < 30) {
			if (steps.next().done) {
				steps = null
				layer.end()
				p.image(layer, -p.width / 2, -p.height / 2)
				p.noLoop()
				canvasEl.dataset.done = "true"
				return
			}
		}
		layer.end()
		p.image(layer, -p.width / 2, -p.height / 2)
	}

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		const c = p.lerpColor(c1, c2, (v % 1) ** 0.8)
		c.setAlpha(250)
		return c
	}

	const generate = (): void => {
		canvasEl.dataset.done = "false"
		steps = build()
		p.loop()
	}

	function* build(): Generator<void> {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		layer.begin()
		p.clear()
		p.background(0)
		layer.end()
		// Drawn in a space 960 units tall with a top-left origin, scaled to the canvas
		const unit = p.height / 960
		const w = p.width / unit
		const h = 960
		bumps = []
		for (let i = 0; i < 20; i++) {
			bumps.push({ x: p.random(w), y: p.random(h), r: p.random(60, 380) })
		}
		yield* flower(w * 0.5, h * 0.5, Math.max(w, h), unit)
	}

	// Woven grid of strips pushed away from the bumps
	function* flower(
		cx: number,
		cy: number,
		s: number,
		unit: number,
	): Generator<void> {
		const x = cx - s * 0.5
		const y = cy - s * 0.5
		const detStr = p.random(0.001)
		const sep = 10
		const cc = Math.trunc(s / sep)
		p.noStroke()
		const strr = p.random(0.6, 0.8) * 12.0
		const ampD = 0.1
		const oscZ = 1 / (s / cc)
		const ic = p.random(colors.length)
		const dc = p.random(0.003) * p.random(1) * p.random(1)
		const div = Math.trunc(s * RESOLUTION)
		const dd = s / div
		for (let i = 0; i <= cc; i++) {
			p.push()
			p.translate(-p.width / 2, -p.height / 2)
			p.scale(unit)
			const band = Math.trunc(i / 2) % 2
			p.beginShape(p.QUAD_STRIP)
			for (let j = 0; j < div; j++) {
				const yy = y + j * dd
				const xx = x + i * sep
				const vv =
					1 - Math.min(Math.abs((i / cc) * 2 - 1), Math.abs((j / div) * 2 - 1))
				const str = (0.6 + 0.4 * simplexNoise(xx * detStr, yy * detStr)) * strr
				const p1 = def(xx - str, yy, vv)
				const p2 = def(xx + str, yy, vv)
				const z =
					Math.sin((yy * oscZ - p.HALF_PI) * p.PI + ((i + 1) % 2) * p.PI) * ampD
				p.fill(getColor(ic + j * dc + band))
				p.vertex(p1[0], p1[1], z)
				p.vertex(p2[0], p2[1], z)
			}
			p.endShape()
			p.beginShape(p.QUAD_STRIP)
			for (let j = 0; j <= div; j++) {
				const xx = x + j * dd
				const yy = y + i * sep
				const vv =
					1 - Math.min(Math.abs((i / cc) * 2 - 1), Math.abs((j / div) * 2 - 1))
				const str = (0.6 + 0.4 * simplexNoise(xx * detStr, yy * detStr)) * strr
				const p1 = def(xx, yy - str, vv)
				const p2 = def(xx, yy + str, vv)
				const z =
					Math.sin((xx * oscZ - p.HALF_PI) * p.PI + (i % 2) * p.PI) * ampD
				p.fill(getColor(ic + j * dc + band))
				p.vertex(p1[0], p1[1], z)
				p.vertex(p2[0], p2[1], z)
			}
			p.endShape()
			p.pop()
			yield
		}
	}

	const def = (x: number, y: number, v: number): [number, number] => {
		let nx = x
		let ny = y
		for (const b of bumps) {
			const dis = p.dist(nx, ny, b.x, b.y)
			if (dis < b.r) {
				const push = dis * (1 - dis / b.r) ** 1.3 * v * 1.4
				const ang = Math.atan2(ny - b.y, nx - b.x)
				nx += Math.cos(ang) * push
				ny += Math.sin(ang) * push
			}
		}
		return [nx, ny]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "curves_str",
	})
}

new p5(sketch)
