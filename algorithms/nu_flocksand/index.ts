import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"
import { SplatBuffer } from "../../helpers/sandsea.ts"

// The trails of a flock poured as sand. A few hundred boids, in one to three flocks, steer
// by separation, alignment and cohesion (neighbours found through a hash grid), turn softly
// away from the edges and drift along a slow noise field. At every step each boid drops a
// few faint grains across its path, colored by its flock and heading along the palette, so
// the flock's wake builds up into braided ribbons of sand. Drawn over many frames.

const DENSITY = 2
const STEPS_PER_FRAME = 6

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let buffer: SplatBuffer | null = null
	let context: CanvasRenderingContext2D

	// Boid state
	let count = 0
	let px = new Float32Array(0)
	let py = new Float32Array(0)
	let vx = new Float32Array(0)
	let vy = new Float32Array(0)
	let flock = new Uint8Array(0)
	let width = new Float32Array(0)
	let flockBase: number[] = []
	let inks: Rgb[] = []

	// Parameters
	let u = 1
	let radius = 40
	let sepDist = 14
	let maxSpeed = 2.4
	let maxForce = 0.06
	let wSep = 1.6
	let wAli = 1
	let wCoh = 0.7
	let wNoise = 0.4
	let noiseDet = 0.002
	let noiseOff = 0
	let hueSpread = 1
	let grains = 4
	let alpha = 0.06
	let totalSteps = 600
	let step = 0

	// Hash grid
	let gridCols = 1
	let gridRows = 1
	let head = new Int32Array(0)
	let next = new Int32Array(0)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(DENSITY)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		u = p.height / 960
		const rgb = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkGround = p.random(1) < 0.65
		const ground = darkGround ? rgb[0] : rgb[rgb.length - 1]
		// On a light ground only the darker inks show
		inks = darkGround
			? rgb.slice(1)
			: rgb.slice(0, Math.max(1, Math.ceil((rgb.length - 1) / 2)))
		if (inks.length === 0) inks = [darkGround ? [255, 255, 255] : [0, 0, 0]]
		inks = p.shuffle(inks)

		buffer = new SplatBuffer(p.width * DENSITY, p.height * DENSITY, 0)
		buffer.point(
			(p.width * DENSITY) / 2,
			(p.height * DENSITY) / 2,
			Math.max(p.width, p.height) * DENSITY,
			ground[0],
			ground[1],
			ground[2],
			1,
			false,
		)

		radius = p.random(30, 55) * u
		sepDist = radius * p.random(0.3, 0.45)
		maxSpeed = p.random(2, 3) * u
		maxForce = maxSpeed * p.random(0.025, 0.05)
		wSep = p.random(1.3, 2)
		wAli = p.random(1, 1.6)
		wCoh = p.random(0.8, 1.4)
		wNoise = p.random(0.2, 0.6)
		noiseDet = p.random(0.001, 0.003) / u
		noiseOff = p.random(1000)
		hueSpread = p.random(0.25, 0.6)
		grains = p.floor(p.random(2, 4))
		alpha = darkGround ? p.random(0.14, 0.22) : p.random(0.16, 0.24)
		totalSteps = p.floor(p.random(350, 550))
		step = 0

		// Flocks, each starting as a cluster with a shared heading
		const area = (p.width * p.height) / (1500 * 960 * u * u)
		count = p.floor(p.random(300, 700) * Math.min(1.2, Math.max(0.6, area)))
		const flocks = p.random([1, 2, 2, 3, 3])
		flockBase = []
		for (let f = 0; f < flocks; f++)
			flockBase.push((f * inks.length) / flocks + p.random(0.3))
		px = new Float32Array(count)
		py = new Float32Array(count)
		vx = new Float32Array(count)
		vy = new Float32Array(count)
		flock = new Uint8Array(count)
		width = new Float32Array(count)
		const centers: [number, number, number][] = []
		for (let f = 0; f < flocks; f++) {
			centers.push([
				p.random(0.2, 0.8) * p.width,
				p.random(0.2, 0.8) * p.height,
				p.random(p.TWO_PI),
			])
		}
		const spread = p.random(80, 200) * u
		for (let i = 0; i < count; i++) {
			const f = i % flocks
			const [cx, cy, a] = centers[f]
			flock[i] = f
			px[i] = cx + p.randomGaussian(0, spread)
			py[i] = cy + p.randomGaussian(0, spread)
			const h = a + p.randomGaussian(0, 0.6)
			vx[i] = Math.cos(h) * maxSpeed
			vy[i] = Math.sin(h) * maxSpeed
			width[i] = p.random(0.5, 2.2) * u
		}

		gridCols = Math.ceil(p.width / radius) + 1
		gridRows = Math.ceil(p.height / radius) + 1
		head = new Int32Array(gridCols * gridRows)
		next = new Int32Array(count)

		context.canvas.dataset.done = "false"
		p.loop()
	}

	const limit = (x: number, y: number, m: number): [number, number] => {
		const l = Math.hypot(x, y)
		if (l > m && l > 0) return [(x / l) * m, (y / l) * m]
		return [x, y]
	}

	const simulate = (): void => {
		if (!buffer) return
		// Fill the hash grid
		head.fill(-1)
		for (let i = 0; i < count; i++) {
			const gx = Math.min(gridCols - 1, Math.max(0, Math.floor(px[i] / radius)))
			const gy = Math.min(gridRows - 1, Math.max(0, Math.floor(py[i] / radius)))
			const c = gy * gridCols + gx
			next[i] = head[c]
			head[c] = i
		}
		const r2 = radius * radius
		const s2 = sepDist * sepDist
		const margin = 130 * u
		const ax = new Float32Array(count)
		const ay = new Float32Array(count)
		for (let i = 0; i < count; i++) {
			const x = px[i]
			const y = py[i]
			const gx = Math.floor(x / radius)
			const gy = Math.floor(y / radius)
			let sx = 0
			let sy = 0
			let alx = 0
			let aly = 0
			let cx = 0
			let cy = 0
			let n = 0
			for (let oy = -1; oy <= 1; oy++) {
				const yy = gy + oy
				if (yy < 0 || yy >= gridRows) continue
				for (let ox = -1; ox <= 1; ox++) {
					const xx = gx + ox
					if (xx < 0 || xx >= gridCols) continue
					for (let j = head[yy * gridCols + xx]; j !== -1; j = next[j]) {
						if (j === i) continue
						const dx = px[j] - x
						const dy = py[j] - y
						const d2 = dx * dx + dy * dy
						if (d2 > r2) continue
						if (d2 < s2 && d2 > 0) {
							sx -= dx / d2
							sy -= dy / d2
						}
						if (flock[j] === flock[i]) {
							alx += vx[j]
							aly += vy[j]
							cx += dx
							cy += dy
							n++
						}
					}
				}
			}
			let fx = 0
			let fy = 0
			// Separation
			if (sx !== 0 || sy !== 0) {
				const l = Math.hypot(sx, sy)
				const [tx, ty] = limit(
					(sx / l) * maxSpeed - vx[i],
					(sy / l) * maxSpeed - vy[i],
					maxForce,
				)
				fx += tx * wSep
				fy += ty * wSep
			}
			if (n > 0) {
				// Alignment
				const al = Math.hypot(alx, aly) || 1
				const [tx, ty] = limit(
					(alx / al) * maxSpeed - vx[i],
					(aly / al) * maxSpeed - vy[i],
					maxForce,
				)
				fx += tx * wAli
				fy += ty * wAli
				// Cohesion
				const cl = Math.hypot(cx, cy) || 1
				const [kx, ky] = limit(
					(cx / cl) * maxSpeed - vx[i],
					(cy / cl) * maxSpeed - vy[i],
					maxForce,
				)
				fx += kx * wCoh
				fy += ky * wCoh
			}
			// Noise steering: a sideways push, so the flock curls without drifting
			const bend = simplexNoise(
				noiseOff + x * noiseDet,
				noiseOff + y * noiseDet,
				step * 0.004,
			)
			const sp = Math.hypot(vx[i], vy[i]) || 1
			fx += (-vy[i] / sp) * bend * maxForce * wNoise * 2
			fy += (vx[i] / sp) * bend * maxForce * wNoise * 2
			// Soft turn at the edges
			const turn = maxForce * 3
			if (x < margin) fx += turn * (1 - x / margin)
			if (x > p.width - margin) fx -= turn * (1 - (p.width - x) / margin)
			if (y < margin) fy += turn * (1 - y / margin)
			if (y > p.height - margin) fy -= turn * (1 - (p.height - y) / margin)
			ax[i] = fx
			ay[i] = fy
		}

		const d = DENSITY
		for (let i = 0; i < count; i++) {
			let nvx = vx[i] + ax[i]
			let nvy = vy[i] + ay[i]
			;[nvx, nvy] = limit(nvx, nvy, maxSpeed)
			// Keep a minimum speed so the flock keeps flowing
			const sp = Math.hypot(nvx, nvy)
			if (sp < maxSpeed * 0.5 && sp > 0) {
				nvx *= (maxSpeed * 0.5) / sp
				nvy *= (maxSpeed * 0.5) / sp
			}
			vx[i] = nvx
			vy[i] = nvy
			const x0 = px[i]
			const y0 = py[i]
			px[i] += nvx
			py[i] += nvy

			// Grains spread across the path
			const heading = Math.atan2(nvy, nvx)
			const col = gradientColor(
				inks,
				flockBase[flock[i]] + (0.5 - 0.5 * Math.cos(heading)) * hueSpread,
				2,
			)
			const l = Math.hypot(nvx, nvy) || 1
			const nx = -nvy / l
			const ny = nvx / l
			for (let g = 0; g < grains; g++) {
				const t = p.random(1)
				const o = p.randomGaussian(0, width[i])
				const gxp = x0 + nvx * t + nx * o
				const gyp = y0 + nvy * t + ny * o
				buffer.point(
					gxp * d,
					gyp * d,
					p.random(0.8, 1.8) * d,
					col[0],
					col[1],
					col[2],
					alpha,
					false,
				)
			}
		}
		step++
	}

	p.draw = (): void => {
		if (!buffer) return
		for (let k = 0; k < STEPS_PER_FRAME && step < totalSteps; k++) simulate()
		buffer.flush(context)
		if (step >= totalSteps) {
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_flocksand",
	})
}

new p5(sketch)
