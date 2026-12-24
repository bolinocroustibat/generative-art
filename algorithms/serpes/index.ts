import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A hundred wandering hexagonal rings of small discs, split into red, green and blue
// channels with slight offsets and combined by keeping the darkest value.
// Drawn in a 960 x 960 space scaled to the canvas.

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let steps: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (v: number): p5.Color => {
		v = Math.abs(v) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 5.8)
	}

	const generate = (): void => {
		steps = paint()
		;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
			"false"
		p.loop()
	}

	// Paints one trail per step, so the work spreads over frames
	function* paint(): Generator<void> {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const scale = p.min(p.width, p.height) / 960
		const spaceW = p.width / scale
		const spaceH = p.height / scale

		p.blendMode(p.BLEND)
		p.background(255)
		// Darkest keeps the per-channel minimum whatever the alpha, so discs are opaque
		p.noStroke()
		const div = 6
		const da = p.TWO_PI / div
		for (let k = 0; k < 100; k++) {
			p.blendMode(p.DARKEST)
			p.push()
			p.scale(scale)
			let ic = p.random(colors.length)
			const v1 = p.random(2) * p.random(1)
			const v2 = p.random(2) * p.random(1)
			const o1 = p.random(1)
			const o2 = p.random(1)
			let xx = spaceW * p.random(1)
			let yy = spaceH * p.random(1)
			let a = p.random(p.TWO_PI)
			const ia = p.random(p.TWO_PI)
			const ss = p.random(20)
			const rr = p.random(60)
			const offset = (): number => p.random(-2, 2) * p.random(1) * p.random(1)
			const dx1 = offset()
			const dy1 = offset()
			const dx2 = offset()
			const dy2 = offset()
			const dx3 = offset()
			const dy3 = offset()
			for (let i = 0; i < 400; i++) {
				const vc1 = p.map(Math.cos(i * o1), -1, 1, v1, v2)
				const vc2 = p.map(Math.cos(i * o2), -1, 1, v1, v2)
				const vel = (vc1 + vc2) * 0.005
				ic += vel
				const col = getColor(ic)
				const r = p.red(col)
				const g = p.green(col)
				const b = p.blue(col)
				for (let j = 0; j < div; j++) {
					const dx = Math.cos(ia + da * j) * rr
					const dy = Math.sin(ia + da * j) * rr
					p.fill(r, 255, 255)
					p.ellipse(xx + dx + dx1, yy + dy + dy1, ss, ss)
					p.fill(255, g, 255)
					p.ellipse(xx + dx + dx2, yy + dy + dy2, ss, ss)
					p.fill(255, 255, b)
					p.ellipse(xx + dx + dx3, yy + dy + dy3, ss, ss)
				}
				a += vel * 2
				xx += Math.cos(a)
				yy += Math.sin(a)
			}
			p.pop()
			p.blendMode(p.BLEND)
			yield
		}
	}

	p.draw = (): void => {
		if (!steps) return
		const start = performance.now()
		while (performance.now() - start < 40) {
			if (steps.next().done) {
				steps = null
				p.noLoop()
				;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
					"true"
				return
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "serpes",
	})
}

new p5(sketch)
