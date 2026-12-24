import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let canvasEl: HTMLElement
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		canvasEl = p.createCanvas(dimensions.width, dimensions.height, p.P2D)
			.elt as HTMLElement
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	let steps: Generator<void> | null = null

	// The picture is built over several frames
	p.draw = (): void => {
		if (!steps) return
		const start = performance.now()
		while (performance.now() - start < 30) {
			if (steps.next().done) {
				steps = null
				p.noLoop()
				canvasEl.dataset.done = "true"
				return
			}
		}
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const generate = (): void => {
		canvasEl.dataset.done = "false"
		steps = build()
		p.loop()
	}

	function* build(): Generator<void> {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#131C26")
		p.push()
		// Drawn in a space 960 units tall, scaled to the canvas
		const unit = p.height / 960
		p.scale(unit)
		const w = p.width / unit
		const h = 960
		p.noStroke()

		// Dots at least 4 units apart, found through a grid of 4-unit cells
		const cell = 4
		const cols = Math.ceil(w / cell) + 1
		const grid = new Map<number, [number, number][]>()
		const total = Math.round((10000 * w) / 960)
		let placed = 0
		while (placed < total) {
			const x = p.random(w)
			const y = p.random(h)
			const s = p.random(2, 3)
			const gx = Math.floor(x / cell)
			const gy = Math.floor(y / cell)
			let add = true
			for (let dy = -1; dy <= 1 && add; dy++) {
				for (let dx = -1; dx <= 1 && add; dx++) {
					const list = grid.get((gy + dy) * cols + gx + dx)
					if (!list) continue
					for (const [ox, oy] of list) {
						if (p.dist(x, y, ox, oy) < 4) {
							add = false
							break
						}
					}
				}
			}
			if (!add) continue
			p.fill(rcol())
			p.ellipse(x, y, s, s)
			const key = gy * cols + gx
			const list = grid.get(key) ?? []
			list.push([x, y])
			grid.set(key, list)
			placed++
			if (placed % 2000 === 0) {
				p.pop()
				yield
				p.push()
				p.scale(unit)
			}
		}

		const sub = 16
		const dd = 960 / sub
		const columns = Math.ceil(w / dd)
		for (let j = 0; j < sub; j++) {
			for (let i = 0; i < columns; i++) {
				p.noStroke()
				p.fill(rcol())
				p.rect(i * dd, j * dd, dd, dd)
				form((i + 0.5) * dd, (j + 0.5) * dd, dd * 0.5)
				p.pop()
				yield
				p.push()
				p.scale(unit)
			}
		}
		form(w * 0.5, h * 0.5, 960 * 0.8)
		p.pop()
	}

	const form = (cx: number, cy: number, size: number): void => {
		const count = 20
		p.noStroke()
		let amp = p.random(1, 2)
		const ma = p.random(0.95, 1.05)
		const h1 = size * p.random(0.3) * p.random(1)
		const h2 = size * p.random(0.3)
		for (let i = 1; i <= count; i++) {
			const v1 = 1 - i / count
			const s = size * (1 - v1) ** 0.8
			p.stroke(255, p.random(255) * p.random(0.4, 1))
			const fillColor = rcol()
			fillColor.setAlpha(p.random(250, 255))
			p.fill(fillColor)
			const w = s * v1 * amp
			const h = s
			const ay = p.lerp(cy + h1, cy - h2, v1)
			p.ellipse(cx, ay, w, h)
			const ss = Math.min(w, h)
			const ra = p.random(p.TWO_PI)
			const xx = cx + Math.cos(ra) * w * 0.5
			const yy = ay + Math.sin(ra) * h * 0.5
			if (p.random(1) < 0.8) {
				p.ellipse(xx, yy, ss, ss)
				p.fill(rcol())
				p.noStroke()
				p.ellipse(xx, yy, ss * 0.02, ss * 0.02)
				amp *= ma
				p.stroke(255, 60)
				const aaa = Math.atan2(yy - cy, xx - cx)
				const sss = ss * 0.25
				const x2 = xx + Math.cos(aaa) * sss
				const y2 = yy + Math.sin(aaa) * sss
				p.line(xx, yy, x2, y2)
				p.ellipse(x2, y2, ss * 0.4, ss * 0.4)
				// A cluster of small dots on the last satellite
				const r = ss * 0.4
				p.noStroke()
				p.fill(rcol())
				for (let k = 0; k < 100; k++) {
					const ang = p.random(p.TWO_PI)
					const dis = Math.acos(p.random(1)) * r * 0.4
					p.ellipse(
						x2 + Math.cos(ang) * dis,
						y2 + Math.sin(ang) * dis,
						r * 0.1,
						r * 0.1,
					)
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "comun",
	})
}

new p5(sketch)
