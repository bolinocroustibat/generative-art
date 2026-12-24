import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 800
const BASE_W = 800
const BASE_H = 800
const FRAMES = 400 * 40
// Time spent simulating per frame, in milliseconds
const FRAME_BUDGET = 40
const LUT_SIZE = 32

// The sketch's .cube color LUTs, stored as 1024 x 32 PNGs (x = r + 32 * b, y = g)
const lutUrls = Object.values(
	import.meta.glob<string>("./luts/*.png", {
		eager: true,
		query: "?url",
		import: "default",
	}),
)

type Parti = {
	x: number
	y: number
	ang: number
	vel: number
	col: [number, number, number, number]
	lfo1: number
	lfo2: number
	remove: boolean
}

// lutFirst (2015): gray particles wander from the center, sometimes blooming into
// rings, polygons or smiling faces; then grain, a vignette and a random film LUT.
// The simulation runs over several frames.
const sketch = (p: p5) => {
	let seed: number
	let ready = false
	let unit = 1
	let w = BASE_W
	let h = BASE_H
	let luts: Float32Array[] = []
	let partis: Parti[] = []
	let frame = FRAMES

	// Read by scripts/smoke.ts: "false" while drawing, "true" when finished
	const setDone = (value: "true" | "false"): void => {
		const canvas = (p.drawingContext as CanvasRenderingContext2D).canvas
		canvas.dataset.done = value
	}

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		const images = await Promise.all(lutUrls.map((url) => p.loadImage(url)))
		luts = images.map(readLut)
		seed = p.floor(p.random(999999))
		generate()
		ready = true
	}

	// Flattened [r][g][b] table of RGB triples in 0..1, indexed (r + 32 g + 1024 b) * 3
	const readLut = (img: p5.Image): Float32Array => {
		img.loadPixels()
		const lut = new Float32Array(LUT_SIZE ** 3 * 3)
		for (let b = 0; b < LUT_SIZE; b++) {
			for (let g = 0; g < LUT_SIZE; g++) {
				for (let r = 0; r < LUT_SIZE; r++) {
					const src = (g * LUT_SIZE * LUT_SIZE + r + LUT_SIZE * b) * 4
					const dst = (r + LUT_SIZE * g + LUT_SIZE * LUT_SIZE * b) * 3
					lut[dst] = img.pixels[src] / 255
					lut[dst + 1] = img.pixels[src + 1] / 255
					lut[dst + 2] = img.pixels[src + 2] / 255
				}
			}
		}
		return lut
	}

	const newParti = (x: number, y: number): Parti => {
		const ang = p.random(p.TWO_PI)
		const vel = p.random(2)
		// Processing's random(low, high) returns low when high <= low
		const low = p.random(100)
		const high = p.random(255)
		const cc = high <= low ? low : p.random(low, high)
		const blue = cc + p.random(2) + p.random(1)
		const alpha = p.random(100) * p.random(p.random(0.8, 2))
		return {
			x,
			y,
			ang,
			vel,
			col: [cc, cc, blue, alpha],
			lfo1: p.random(0.002),
			lfo2: p.random(0.5),
			remove: false,
		}
	}

	const poly = (
		x: number,
		y: number,
		d: number,
		c: number,
		a: number,
	): void => {
		const r = d * 0.5
		const da = p.TWO_PI / c
		p.beginShape()
		for (let i = 0; i < c; i++) {
			p.vertex(x + p.cos(da * i + a) * r, y + p.sin(da * i + a) * r)
		}
		p.endShape(p.CLOSE)
	}

	const show = (q: Parti): void => {
		let d =
			p.random(1) < 0.003 / partis.length
				? p.random(10, 40) * p.random(2)
				: p.random(1, 2)
		if (d > 3) {
			partis.push(newParti(q.x, q.y))
			partis.push(newParti(q.x, q.y))
		}
		const [r, g, b, a] = q.col
		p.fill(r, g, b, a)
		p.ellipse(q.x, q.y, d, d)
		if (d <= 4) return
		const ran = p.random(1)
		if (ran < 0.4) {
			const c = p.floor(p.random(3, 10))
			const ang = p.random(p.TWO_PI)
			const t = p.random(2, 8)
			d /= 2
			for (let i = 0; i < d; i++) {
				p.fill(i % 2 === 0 ? r : 255 - r)
				poly(q.x, q.y, t * d - i * t, c, ang)
			}
		} else if (ran > 0.9) {
			// A smiling face
			d = p.pow(d, 1.3)
			p.fill(0)
			p.ellipse(q.x, q.y, d, d)
			p.fill(255)
			p.ellipse(q.x - d * 0.2, q.y - d * 0.18, d * 0.18, d * 0.18)
			p.ellipse(q.x + d * 0.2, q.y - d * 0.18, d * 0.18, d * 0.18)
			p.arc(
				q.x,
				q.y - d * 0.01,
				d * 0.78,
				d * 0.78,
				p.PI * 0.05,
				p.PI * 0.95,
				p.OPEN,
			)
		} else {
			while (d > 4) {
				d--
				p.ellipse(q.x, q.y, d, d)
			}
		}
	}

	const update = (q: Parti): void => {
		q.ang += p.random(-0.1, 0.1) + p.cos(q.lfo1) * p.sin(q.lfo2) * 0.01
		q.x += p.cos(q.ang) * q.vel
		q.y += p.sin(q.ang) * q.vel
		show(q)
		if (q.x < 0 || q.x > w || q.y < 0 || q.y > h) q.remove = true
	}

	const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

	// Grain, vignette and LUT, on the device pixels
	const postProcess = (): void => {
		p.loadPixels()
		const px = p.pixels
		const density = p.pixelDensity()
		const pw = p.width * density
		const ph = p.height * density
		const cx = pw / 2
		const cy = ph / 2
		const diag = cx * cx + cy * cy
		const lut = luts[p.floor(p.random(luts.length))]
		const at = (r: number, g: number, b: number): number =>
			(r + LUT_SIZE * g + LUT_SIZE * LUT_SIZE * b) * 3
		for (let j = 0; j < ph; j++) {
			for (let i = 0; i < pw; i++) {
				const k = (j * pw + i) * 4
				// IPnoise(0.05): gray grain
				const n = p.random(255)
				let r = lerp(px[k], n, 0.05)
				let g = lerp(px[k + 1], n, 0.05)
				let b = lerp(px[k + 2], n, 0.05)
				// IPvignette(0.6): toward black with the squared distance
				const v = (((cx - i) ** 2 + (cy - j) ** 2) / diag) * 0.6
				r = Math.trunc(lerp(r, 0, v))
				g = Math.trunc(lerp(g, 0, v))
				b = Math.trunc(lerp(b, 0, v))
				// LutFilter.apply(0.6), with the original's diagonal interpolation
				const lr = Math.min(r >> 3, 30)
				const lg = Math.min(g >> 3, 30)
				const lb = Math.min(b >> 3, 30)
				const s = at(lr, lg, lb)
				const e = at(lr + 1, lg + 1, lb + 1)
				const nr = (lut[s] + ((r % 8) / 8) * (lut[e] - lut[s])) * 255
				const ng =
					(lut[s + 1] + ((g % 8) / 8) * (lut[e + 1] - lut[s + 1])) * 255
				const nb =
					(lut[s + 2] + ((b % 8) / 8) * (lut[e + 2] - lut[s + 2])) * 255
				px[k] = lerp(r, nr, 0.6)
				px[k + 1] = lerp(g, ng, 0.6)
				px[k + 2] = lerp(b, nb, 0.6)
				px[k + 3] = 255
			}
		}
		p.updatePixels()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit
		p.background(20)
		partis = []
		for (let i = 0; i < 80; i++) partis.push(newParti(w / 2, h / 2))
		frame = 0
		setDone("false")
		p.loop()
	}

	p.draw = (): void => {
		if (!ready || frame >= FRAMES) return
		const start = performance.now()
		p.push()
		p.scale(unit)
		p.noStroke()
		while (frame < FRAMES && performance.now() - start < FRAME_BUDGET) {
			for (let i = 0; i < partis.length; i++) {
				const q = partis[i]
				update(q)
				if (q.remove) partis.splice(i--, 1)
			}
			frame++
		}
		p.pop()
		if (frame >= FRAMES) {
			postProcess()
			p.noLoop()
			setDone("true")
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lutfirst",
	})
}

new p5(sketch)
