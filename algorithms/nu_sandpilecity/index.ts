import p5 from "p5"
import { BoxBatch, drawBoxes, type Rgba } from "../../helpers/boxRenderer.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// A city raised on an abelian sandpile. Thousands of grains are dropped on one, two or three
// cells of a square grid, and every cell holding four grains or more topples, sending a
// quarter of its sand to each neighbour, until the whole pile is stable. Each cell of the
// pile then becomes a tower as tall as its sand (0 to 3 grains), rising towards the middle,
// colored by its sand under a roof of another color, so the pile's mandala reads as districts
// of a city seen from above at an angle.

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

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const rgba = (c: Rgb): Rgba => [c[0] / 255, c[1] / 255, c[2] / 255, 1]

	// Topples the pile in bulk until every cell holds fewer than four grains. Sand is spread
	// in place, sweeping the bounding box of the pile back and forth; the order does not
	// change the stable pile.
	const topple = (sand: Int32Array, g: number): void => {
		let x0 = 1
		let y0 = 1
		let x1 = g - 2
		let y1 = g - 2
		let unstable = true
		while (unstable) {
			unstable = false
			let nx0 = g
			let ny0 = g
			let nx1 = 0
			let ny1 = 0
			for (let y = y0; y <= y1; y++) {
				const row = y * g
				for (let x = x0; x <= x1; x++) {
					const k = row + x
					const v = sand[k]
					if (v < 4) continue
					const q = v >> 2
					sand[k] = v & 3
					sand[k - 1] += q
					sand[k + 1] += q
					sand[k - g] += q
					sand[k + g] += q
					unstable = true
					if (x < nx0) nx0 = x
					if (x > nx1) nx1 = x
					if (y < ny0) ny0 = y
					if (y > ny1) ny1 = y
				}
			}
			x0 = Math.max(1, nx0 - 1)
			y0 = Math.max(1, ny0 - 1)
			x1 = Math.min(g - 2, nx1 + 1)
			y1 = Math.min(g - 2, ny1 + 1)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Drawn in a space 960 units high
		const unit = p.height / 960
		const width = p.width / unit
		const height = 960

		// Grains dropped on one to three cells, close enough for their piles to meet
		const grains = Math.round(2 ** p.random(13, 15.3))
		const sources = p.random([1, 1, 1, 2, 3])
		const share = grains / sources
		const radius = Math.sqrt(share / (2.1 * Math.PI))
		const spread = sources === 1 ? 0 : radius * p.random(0.55, 0.95)
		// The grid's edge swallows sand: it lies well beyond the pile, as wide as all the grains
		// in one pile
		const whole = Math.sqrt(grains / (2.1 * Math.PI))
		const g = Math.ceil((whole + spread) * 2.3) + 8
		const sand = new Int32Array(g * g)
		const start = p.random(p.TWO_PI)
		for (let s = 0; s < sources; s++) {
			const a = start + (s * p.TWO_PI) / sources
			const sx = Math.round(g / 2 + Math.cos(a) * spread)
			const sy = Math.round(g / 2 + Math.sin(a) * spread)
			sand[sy * g + sx] += Math.round(share)
		}
		topple(sand, g)

		// Bounds of the cells the sand reached
		let bx0 = g
		let by0 = g
		let bx1 = 0
		let by1 = 0
		for (let y = 0; y < g; y++) {
			for (let x = 0; x < g; x++) {
				if (sand[y * g + x] === 0) continue
				bx0 = Math.min(bx0, x)
				bx1 = Math.max(bx1, x)
				by0 = Math.min(by0, y)
				by1 = Math.max(by1, y)
			}
		}
		const cx = (bx0 + bx1 + 1) / 2
		const cy = (by0 + by1 + 1) / 2
		let reach = 0
		for (let y = by0; y <= by1; y++) {
			for (let x = bx0; x <= bx1; x++) {
				if (sand[y * g + x] === 0) continue
				reach = Math.max(reach, Math.hypot(x + 0.5 - cx, y + 0.5 - cy))
			}
		}
		reach = Math.max(reach, 1)

		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const ground = sorted[0]
		const rest = sorted.slice(1)
		const pool = rest.length > 0 ? p.shuffle(rest) : [[255, 255, 255] as Rgb]
		// One color per amount of sand, and a roof color for each
		// Three grains, the most common, take any color; one and two grains take the colors
		// furthest from it, so the pattern stands out
		const distance = (c1: Rgb, c2: Rgb): number =>
			Math.hypot(c1[0] - c2[0], c1[1] - c2[1], c1[2] - c2[2])
		const three = pool[0]
		const others = pool
			.slice(1)
			.sort((c1, c2) => distance(c2, three) - distance(c1, three))
		const one = others[0] ?? three
		const two = others[1] ?? one
		const levelColors: Rgb[] = [three, one, two, three]
		const light = sorted[sorted.length - 1]
		const roofColors: Rgb[] = levelColors.map((c) =>
			gradientColor([c, light], 0.35, 1),
		)
		p.background(ground[0], ground[1], ground[2])

		const tilt = p.random(0.55, 0.85)
		const batch = new BoxBatch({
			width,
			height,
			translateZ: -1000,
			rotateX: -tilt,
			rotateY: 0,
			ambient: 0.45,
			diffuse: 0.7,
			lightDirection: [0.5, 0.8, -1],
		})
		// The pile, seen on the tilted ground, fills most of the screen whatever its aspect
		const fit = Math.min(width * 0.46, (height * 0.44) / Math.cos(tilt))
		const size = fit / reach
		const turn = p.random([0, p.QUARTER_PI]) + p.random(-0.15, 0.15)
		const ct = Math.cos(turn)
		const st = Math.sin(turn)
		const place = (i: number, j: number): [number, number] => {
			const lx = (i + 0.5 - cx) * size
			const ly = (j + 0.5 - cy) * size
			return [lx * ct - ly * st, lx * st + ly * ct]
		}

		// Ground of thin tiles, covering the screen's diagonal however it is turned
		const cover = Math.hypot(width, height / Math.cos(tilt)) * 0.55
		const tiles = Math.ceil(cover / size)
		const groundColor = rgba(gradientColor([ground, pool[0]], 0.12, 1))
		const emptyColor = rgba(gradientColor([ground, pool[0]], 0.3, 1))
		const floorHeight = size * p.random(0.5, 0.9)
		const dome = p.random(1, 2.5)
		for (let j = Math.floor(cy - tiles); j <= cy + tiles; j++) {
			for (let i = Math.floor(cx - tiles); i <= cx + tiles; i++) {
				const [x, y] = place(i, j)
				const inside = i >= 0 && j >= 0 && i < g && j < g
				const k = j * g + i
				const v = inside ? sand[k] : 0
				const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / reach
				if (v === 0) {
					// Empty cells inside the pile are paler than the ground around it
					const near =
						inside &&
						i > 0 &&
						j > 0 &&
						i < g - 1 &&
						j < g - 1 &&
						sand[k - 1] + sand[k + 1] + sand[k - g] + sand[k + g] > 0
					const c = near ? emptyColor : groundColor
					batch.fill(x, y, 0, size * 0.92, size * 0.92, 1, c)
					continue
				}
				// Taller towards the middle of the pile
				const rise = 1 + dome * (1 - d) ** 2
				const h = floorHeight * v * rise
				const roof = Math.min(floorHeight * 0.35, h * 0.3)
				batch.fill(
					x,
					y,
					(h - roof) / 2,
					size * 0.86,
					size * 0.86,
					h - roof,
					rgba(levelColors[v]),
				)
				batch.fill(
					x,
					y,
					h - roof / 2,
					size * 0.92,
					size * 0.92,
					roof,
					rgba(roofColors[v]),
				)
			}
		}
		drawBoxes(p, batch)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_sandpilecity",
	})
}

new p5(sketch)
