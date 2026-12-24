import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Rects per immediate-mode batch
const BATCH = 20000

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// The Processing sketch was 960 x 960
		const unit = p.min(p.width, p.height) / 960

		// Processing's default perspective camera
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.perspective(p.PI / 3, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)

		p.push()
		p.translate(0, 0, -200 * unit)
		const ax = p.PI * p.random(0.0, 0.3)
		p.rotateX(ax)
		p.rotateZ(p.PI * p.random(0.2, 0.4))
		// lights(): ambient 128 plus a directional 128 along -z; every tile faces +z
		const shade = 0.5 + 0.5 * p.cos(ax)

		// The Processing ArrayList of rects, kept in insertion order. Removed slots stay
		// in place and a Fenwick tree over live slots finds the n-th rect of the list.
		const sub = p.floor(p.random(4, 800000))
		const capacity = 1 + 4 * sub
		const rx = new Float64Array(capacity)
		const ry = new Float64Array(capacity)
		const rw = new Float64Array(capacity)
		const rh = new Float64Array(capacity)
		const tree = new Int32Array(capacity + 1)
		let top = 1
		while (top * 2 <= capacity) top *= 2
		let slots = 0
		let count = 0

		const addTree = (slot: number, delta: number): void => {
			for (let i = slot + 1; i <= capacity; i += i & -i) tree[i] += delta
		}
		// Slot of the rect at list index k (0-based)
		const nth = (k: number): number => {
			let pos = 0
			let rest = k + 1
			for (let step = top; step > 0; step >>= 1) {
				const next = pos + step
				if (next <= capacity && tree[next] < rest) {
					pos = next
					rest -= tree[next]
				}
			}
			return pos
		}
		const add = (x: number, y: number, w: number, h: number): void => {
			rx[slots] = x
			ry[slots] = y
			rw[slots] = w
			rh[slots] = h
			addTree(slots, 1)
			slots++
			count++
		}

		add(0, 0, p.width * 3, p.height * 3)

		const minSide = 4 * unit
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(count * p.random(0.6, 1)))
			const slot = nth(ind)
			const x = rx[slot]
			const y = ry[slot]
			const w = rw[slot]
			const h = rh[slot]
			if (w < minSide || h < minSide) continue
			const w1 = w * p.random(0.4, 0.6)
			const w2 = w - w1
			const h1 = h * p.random(0.4, 0.6)
			const h2 = h - h1
			add(x - w * 0.5 + w1 * 0.5, y - h * 0.5 + h1 * 0.5, w1, h1)
			add(x + w * 0.5 - w2 * 0.5, y - h * 0.5 + h1 * 0.5, w2, h1)
			add(x + w * 0.5 - w2 * 0.5, y + h * 0.5 - h2 * 0.5, w2, h2)
			add(x - w * 0.5 + w1 * 0.5, y + h * 0.5 - h2 * 0.5, w1, h2)
			addTree(slot, -1)
			rx[slot] = Number.NaN
			count--
		}

		const det = p.random(0.01)
		const des = p.random(1000)
		const gap = 2 * unit
		p.noStroke()
		let batched = 0
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < slots; i++) {
			const x = rx[i]
			if (Number.isNaN(x)) continue
			const y = ry[i]
			const w = rw[i]
			const h = rh[i]
			const n = p.noise(des + (x / unit) * det, des + (y / unit) * det)
			const hh = p.min(w, h) * p.pow(n, 1.4) * 10
			const base = getInterpolatedColor(p, colors, p.random(colors.length))
			const c = p.lerpColor(base, p.color(0), p.random(1))
			p.fill(p.red(c) * shade, p.green(c) * shade, p.blue(c) * shade)
			const x0 = x - (w - gap) * 0.5
			const x1 = x + (w - gap) * 0.5
			const y0 = y - (h - gap) * 0.5
			const y1 = y + (h - gap) * 0.5
			const z = hh * 0.5
			p.vertex(x0, y0, z)
			p.vertex(x1, y0, z)
			p.vertex(x1, y1, z)
			p.vertex(x0, y0, z)
			p.vertex(x1, y1, z)
			p.vertex(x0, y1, z)
			batched++
			if (batched >= BATCH) {
				p.endShape()
				p.beginShape(p.TRIANGLES)
				batched = 0
			}
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ttttt",
	})
}

new p5(sketch)
