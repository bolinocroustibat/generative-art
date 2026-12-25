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

// A river map carved by rain. A fractal noise relief is sampled on a grid; drops fall at
// random and run downhill, each step picking a lower neighbour with a chance that grows with
// the drop in height, lowering the cell it leaves and counting its passage. Where many drops
// passed, the counts trace a river network. The relief is drawn in height bands with hill
// shading and thin contours, the sea below a level, then every cell with enough flow joins
// its downstream cell with a stroke as wide as the root of its flow. Carved over frames.

const FRAME_BUDGET_MS = 30
const NEIGHBOURS: Array<[number, number]> = [
	[-1, -1],
	[0, -1],
	[1, -1],
	[-1, 0],
	[1, 0],
	[-1, 1],
	[0, 1],
	[1, 1],
]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let gw = 0
	let gh = 0
	let cell = 2
	let heights = new Float32Array(0)
	let flow = new Float32Array(0)
	let down = new Int32Array(0)
	let sea = 0.25
	let bands = 10
	let land: Rgb[] = []
	let water: Rgb = [40, 80, 120]
	let ink: Rgb = [0, 0, 0]
	let drops = 0
	let done = 0
	let running = false
	let state = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, a = 1): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
	// Fast generator for the drops, seeded with the picture
	const rand = (): number => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0
		return state / 4294967296
	}

	const generate = (): void => {
		p.randomSeed(seed)
		state = seed + 1
		const unit = p.height / 960
		cell = 2.5 * unit
		gw = Math.ceil(p.width / cell) + 1
		gh = Math.ceil(p.height / cell) + 1

		// Water is the bluest color, the ink the darkest, the land the rest from low to high
		const rgb = paletteToRgb(p, colors)
		water = rgb.reduce((a, b) => (b[2] - b[0] > a[2] - a[0] ? b : a))
		const rest = rgb.filter((c) => c !== water)
		ink = rest.reduce((a, b) => (luminance(b) < luminance(a) ? b : a), rest[0])
		land = rest.filter((c) => c !== ink)
		if (land.length === 0) land = rgb
		if (p.random(1) < 0.5) land.reverse()

		// Fractal noise with a ridged octave, rescaled to 0..1
		const ox = p.random(1000)
		const oy = p.random(1000)
		const det = p.random(0.0011, 0.002) / unit
		const ridge = p.random(0.2, 0.6)
		heights = new Float32Array(gw * gh)
		let min = Number.POSITIVE_INFINITY
		let max = Number.NEGATIVE_INFINITY
		for (let j = 0; j < gh; j++) {
			for (let i = 0; i < gw; i++) {
				const x = i * cell
				const y = j * cell
				let h = 0
				let amp = 1
				let f = det
				for (let o = 0; o < 5; o++) {
					h += simplexNoise(ox + x * f, oy + y * f, o * 7) * amp
					amp *= 0.5
					f *= 2.05
				}
				h +=
					(1 - Math.abs(simplexNoise(oy + x * det * 2, ox + y * det * 2))) *
					ridge
				heights[j * gw + i] = h
				min = Math.min(min, h)
				max = Math.max(max, h)
			}
		}
		for (let k = 0; k < heights.length; k++) {
			heights[k] = (heights[k] - min) / (max - min)
		}
		flow = new Float32Array(gw * gh)
		down = new Int32Array(gw * gh).fill(-1)
		sea = p.random(0.12, 0.3)
		bands = p.floor(p.random(7, 14))
		drops = Math.round(gw * gh * p.random(0.35, 0.55))
		done = 0
		running = true
		renderRelief()
		context.canvas.dataset.done = "false"
		p.loop()
	}

	// One drop runs downhill until it reaches the sea, a pit or the edge
	const drop = (): void => {
		let i = 1 + Math.floor(rand() * (gw - 2))
		let j = 1 + Math.floor(rand() * (gh - 2))
		const choices = new Int32Array(8)
		const weights = new Float32Array(8)
		for (let step = 0; step < 600; step++) {
			const k = j * gw + i
			const h = heights[k]
			if (h < sea) return
			let count = 0
			let total = 0
			let lowest = h
			for (let n = 0; n < 8; n++) {
				const ni = i + NEIGHBOURS[n][0]
				const nj = j + NEIGHBOURS[n][1]
				if (ni < 0 || nj < 0 || ni >= gw || nj >= gh) return
				const nh = heights[nj * gw + ni]
				if (nh < h) {
					// Diagonal neighbours are farther
					const w = (h - nh) * (n % 2 === 0 ? 0.7 : 1)
					choices[count] = nj * gw + ni
					weights[count] = w * w
					total += w * w
					count++
					lowest = Math.min(lowest, nh)
				}
			}
			if (count === 0) {
				// A pit fills a little, so later drops spill over
				heights[k] += 0.002
				return
			}
			let pick = rand() * total
			let next = choices[0]
			for (let c = 0; c < count; c++) {
				pick -= weights[c]
				if (pick <= 0) {
					next = choices[c]
					break
				}
			}
			heights[k] = Math.max(lowest, h - 0.0006)
			flow[k] += 1
			down[k] = next
			i = next % gw
			j = Math.floor(next / gw)
		}
	}

	const renderRelief = (): void => {
		const image = new ImageData(gw, gh)
		const out = image.data
		const deep = gradientColor([water, ink], 0.45, 1)
		for (let j = 0; j < gh; j++) {
			for (let i = 0; i < gw; i++) {
				const k = j * gw + i
				const h = heights[k]
				const hx = heights[j * gw + Math.min(gw - 1, i + 1)] - h
				const hy = heights[Math.min(gh - 1, j + 1) * gw + i] - h
				let c: Rgb
				if (h < sea) {
					const t = Math.min(1, ((sea - h) / sea) * 2.5)
					c = gradientColor([water, deep], t, 1)
				} else {
					const v = (h - sea) / (1 - sea)
					const level = v * bands
					const band = Math.floor(level)
					c = gradientColor(land, (band / bands) * (land.length - 1), 1)
					// Light from the top left, then a darker contour at each band edge
					const shade = 1 + (-hx - hy) * 18
					c = [c[0] * shade, c[1] * shade, c[2] * shade]
					const right =
						((heights[j * gw + Math.min(gw - 1, i + 1)] - sea) / (1 - sea)) *
						bands
					const below =
						((heights[Math.min(gh - 1, j + 1) * gw + i] - sea) / (1 - sea)) *
						bands
					if (Math.floor(right) !== band || Math.floor(below) !== band) {
						c = gradientColor([c, ink], 0.35, 1)
					}
				}
				const o = k * 4
				out[o] = c[0]
				out[o + 1] = c[1]
				out[o + 2] = c[2]
				out[o + 3] = 255
			}
		}
		const small = document.createElement("canvas")
		small.width = gw
		small.height = gh
		small.getContext("2d")?.putImageData(image, 0, 0)
		context.save()
		context.imageSmoothingEnabled = true
		context.imageSmoothingQuality = "high"
		context.drawImage(small, 0, 0, gw * cell, gh * cell)
		context.restore()
	}

	const renderRivers = (): void => {
		const unit = p.height / 960
		const order: number[] = []
		for (let k = 0; k < flow.length; k++) {
			if (flow[k] >= 24 && down[k] >= 0) order.push(k)
		}
		order.sort((a, b) => flow[a] - flow[b])
		context.lineCap = "round"
		const river = gradientColor([water, ink], 0.2, 1)
		for (const k of order) {
			const f = flow[k]
			const n = down[k]
			const x1 = (k % gw) * cell
			const y1 = Math.floor(k / gw) * cell
			const x2 = (n % gw) * cell
			const y2 = Math.floor(n / gw) * cell
			context.strokeStyle = css(river, Math.min(1, 0.35 + f / 200))
			context.lineWidth = Math.min(7, 0.12 * Math.sqrt(f)) * unit
			context.beginPath()
			context.moveTo(x1, y1)
			context.lineTo(x2, y2)
			context.stroke()
		}
	}

	p.draw = (): void => {
		if (!running) return
		const start = performance.now()
		while (done < drops && performance.now() - start < FRAME_BUDGET_MS) {
			for (let b = 0; b < 200 && done < drops; b++, done++) drop()
		}
		if (done >= drops) {
			running = false
			renderRelief()
			renderRivers()
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_rivers",
	})
}

new p5(sketch)
