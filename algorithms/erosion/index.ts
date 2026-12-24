import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960
const DROPS = 100000
const DROPS_PER_FRAME = 10000

// A grayscale noise height map carved by 100000 random drops that each run
// downhill, lowering every pixel they cross. The original waited for the "e"
// key; here one erosion pass runs on its own after each generation.
// Keys: e erodes again, i inverts.
const sketch = (p: p5) => {
	let seed: number
	let heights: Int16Array = new Int16Array(0)
	let w = 0
	let h = 0
	let dropsLeft = 0
	let canvas: HTMLCanvasElement

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		const renderer = p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		canvas = renderer.elt as HTMLCanvasElement
		p.pixelDensity(1)
		w = p.width
		h = p.height
		seed = p.floor(p.random(999999))
		generate()
	}

	const sign = (v: number): number => (v < 0 ? -1 : v > 0 ? 1 : 0)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const scale = DESIGN_SIZE / p.min(w, h)
		const det1 = p.random(0.01) * scale
		const des1 = p.random(100000)
		const val1 = p.random(0.7, 1)
		const pow1 = p.random(0.7, 1)
		const det2 = p.random(0.06) * scale
		const des2 = p.random(100000)
		const val2 = p.random(-0.3, 0.3) * p.random(1)
		const pow2 = p.random(0.7, 1)
		const min = p.random(0.3)
		const max = p.random(0.8, 1)
		const lim = p.random(0.08) * p.random(1)
		heights = new Int16Array(w * h)
		for (let j = 0; j < h; j++) {
			for (let i = 0; i < w; i++) {
				let val = (p.noise(i * det1 + des1, j * det1 + des1) * val1) ** pow1
				val +=
					(p.noise(i * det2 + des2, j * det2 + des2) * p.abs(val2)) ** pow2 *
					sign(val2)
				if (val < min) val = p.map(val, 0, min, 0, lim)
				// The original maps from (0, min) here too, which pushes the highs to white
				else if (val > max) val = p.map(val, 0, min, 1 - lim, 1)
				else val = p.map(val, min, max, lim, 1 - lim)
				heights[j * w + i] = p.constrain(p.floor(val * 255), 0, 255)
			}
		}
		render()
		startErosion()
	}

	const startErosion = (): void => {
		dropsLeft = DROPS
		canvas.dataset.done = "false"
		p.loop()
	}

	const erodeDrop = (): void => {
		let x = p.floor(p.random(w))
		let y = p.floor(p.random(h))
		const px: number[] = []
		const py: number[] = []
		const pz: number[] = []
		let done = false
		let count = 0
		while (!done) {
			const val = heights[y * w + x]
			let prom = 0
			px.length = 0
			py.length = 0
			pz.length = 0
			for (let dy = 0; dy < 3; dy++) {
				for (let dx = 0; dx < 3; dx++) {
					const xx = x + dx - 1
					const yy = y + dy - 1
					if (xx < 0 || xx >= w || yy < 0 || yy >= h) continue
					const aux = heights[yy * w + xx]
					if (aux < val) {
						prom += val - aux
						px.push(xx)
						py.push(yy)
						pz.push(aux)
					}
				}
			}
			if (px.length > 0) {
				heights[y * w + x] = p.max(0, val - 1)
				let n = 0
				let sum = 0
				const rnd = p.random(prom)
				for (let i = 0; i < px.length; i++) {
					n = i
					sum += val - pz[i]
					if (sum > rnd) break
				}
				x = px[n]
				y = py[n]
			} else {
				done = true
			}
			count++
			if (count > 100) done = true
		}
	}

	const render = (): void => {
		p.loadPixels()
		const pixels = p.pixels
		for (let i = 0; i < w * h; i++) {
			const v = heights[i]
			pixels[i * 4] = v
			pixels[i * 4 + 1] = v
			pixels[i * 4 + 2] = v
			pixels[i * 4 + 3] = 255
		}
		p.updatePixels()
	}

	const invert = (): void => {
		for (let i = 0; i < heights.length; i++) heights[i] = 255 - heights[i]
		render()
	}

	p.draw = (): void => {
		if (dropsLeft <= 0) {
			canvas.dataset.done = "true"
			p.noLoop()
			return
		}
		const n = p.min(DROPS_PER_FRAME, dropsLeft)
		for (let c = 0; c < n; c++) erodeDrop()
		dropsLeft -= n
		render()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		customHandlers: {
			e: startErosion,
			i: invert,
		},
		algorithmName: "erosion",
	})
}

new p5(sketch)
