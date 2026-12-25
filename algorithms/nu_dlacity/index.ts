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

// A city grown by diffusion-limited aggregation. On a square grid, walkers wander at random
// until they touch the cluster and stick, linked to the cell they touched; growth starts
// from one seed in the middle or from several scattered ones. Each cell of the cluster then
// becomes a tower as tall as the log of the number of cells that hang from it, so the trunks
// rise into a skyline and the tips stay low. Towers are colored along the palette by their
// distance from the seed, under a roof of another color, on a ground of thin tiles, all
// seen from above at an angle.

const NEIGHBOURS: Array<[number, number]> = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1],
]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let state = 1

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
	// Fast generator for the walks, seeded with the picture
	const rand = (): number => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0
		return state / 4294967296
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		state = seed + 7
		// Drawn in a space 960 units high
		const unit = p.height / 960
		const width = p.width / unit
		const height = 960

		const g = p.floor(p.random(110, 150))
		const grid = new Int32Array(g * g).fill(-1)
		const px: number[] = []
		const py: number[] = []
		const parent: number[] = []
		const attach = (x: number, y: number, from: number): void => {
			grid[y * g + x] = px.length
			px.push(x)
			py.push(y)
			parent.push(from)
		}
		const radial = p.random(1) < 0.55
		if (radial) attach(g >> 1, g >> 1, -1)
		else {
			const seeds = p.floor(p.random(3, 8))
			for (let s = 0; s < seeds; s++) {
				attach(
					p.floor(p.random(g * 0.15, g * 0.85)),
					p.floor(p.random(g * 0.15, g * 0.85)),
					-1,
				)
			}
		}
		const budget = Math.floor(g * g * p.random(0.12, 0.2))
		const center = g / 2
		let radius = 2
		// A walker touching the cluster sticks to the first neighbour it finds
		const touching = (x: number, y: number): number => {
			for (const [dx, dy] of NEIGHBOURS) {
				const nx = x + dx
				const ny = y + dy
				if (nx < 0 || ny < 0 || nx >= g || ny >= g) continue
				const k = grid[ny * g + nx]
				if (k >= 0) return k
			}
			return -1
		}
		let attempts = 0
		while (px.length < budget && attempts < budget * 40) {
			attempts++
			let x: number
			let y: number
			if (radial) {
				const a = rand() * Math.PI * 2
				const r = Math.min(center - 2, radius + 4)
				x = Math.floor(center + Math.cos(a) * r)
				y = Math.floor(center + Math.sin(a) * r)
			} else {
				// Near a random cell of the cluster, so few walks are lost
				const from = Math.floor(rand() * px.length)
				const a = rand() * Math.PI * 2
				x = Math.floor(px[from] + Math.cos(a) * 8)
				y = Math.floor(py[from] + Math.sin(a) * 8)
				if (x < 0 || y < 0 || x >= g || y >= g) continue
			}
			if (grid[y * g + x] >= 0) continue
			const sx = x
			const sy = y
			for (let s = 0; s < 3000; s++) {
				const k = touching(x, y)
				if (k >= 0) {
					attach(x, y, k)
					radius = Math.max(radius, Math.hypot(x - center, y - center))
					break
				}
				const d = NEIGHBOURS[Math.floor(rand() * 4)]
				x += d[0]
				y += d[1]
				if (x < 0 || y < 0 || x >= g || y >= g) break
				if (radial && Math.hypot(x - center, y - center) > radius + 12) break
				if (!radial && Math.abs(x - sx) + Math.abs(y - sy) > 24) break
			}
			if (radial && radius > center - 3) break
		}

		// Cells hanging from each cell, and the distance from its seed
		const n = px.length
		const carried = new Float32Array(n).fill(1)
		for (let i = n - 1; i > 0; i--) {
			if (parent[i] >= 0) carried[parent[i]] += carried[i]
		}
		const depth = new Float32Array(n)
		let maxDepth = 1
		for (let i = 0; i < n; i++) {
			depth[i] = parent[i] >= 0 ? depth[parent[i]] + 1 : 0
			maxDepth = Math.max(maxDepth, depth[i])
		}
		let maxCarried = 1
		for (let i = 0; i < n; i++) maxCarried = Math.max(maxCarried, carried[i])

		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const ground = sorted[0]
		const towers = p.shuffle(sorted.slice(1))
		if (towers.length === 0) towers.push([255, 255, 255])
		const roof = towers.length > 2 ? (towers.pop() ?? towers[0]) : towers[0]
		p.background(ground[0], ground[1], ground[2])

		const tilt = p.random(0.9, 1.1)
		const batch = new BoxBatch({
			width,
			height,
			translateZ: -1000,
			rotateX: -tilt,
			rotateY: 0,
			ambient: 0.45,
			diffuse: 0.7,
			lightDirection: [0.6, 0.7, -1],
		})
		// The grid spans the diagonal of the screen seen on the tilted ground
		const size = (Math.hypot(width, height / Math.cos(tilt)) * 1.02) / g
		const turn = p.random(p.TWO_PI)
		const ct = Math.cos(turn)
		const st = Math.sin(turn)
		const place = (i: number, j: number): [number, number] => {
			const lx = (i - g / 2 + 0.5) * size
			const ly = (j - g / 2 + 0.5) * size
			return [lx * ct - ly * st, lx * st + ly * ct]
		}
		const tile = rgba(gradientColor([ground, towers[0]], 0.18, 1))
		const tileDark = rgba(gradientColor([ground, towers[0]], 0.1, 1))
		for (let j = 0; j < g; j++) {
			for (let i = 0; i < g; i++) {
				if (grid[j * g + i] >= 0) continue
				const [x, y] = place(i, j)
				batch.fill(
					x,
					y,
					0,
					size * 0.94,
					size * 0.94,
					1,
					(i + j) % 2 === 0 ? tile : tileDark,
				)
			}
		}
		const tallest = size * p.random(4, 8)
		const logMax = Math.log(maxCarried + 1)
		for (let k = 0; k < n; k++) {
			const [x, y] = place(px[k], py[k])
			const t = Math.log(carried[k] + 1) / logMax
			const top = Math.max(size * 0.6, tallest * t ** 1.4)
			const c = gradientColor(
				towers,
				(depth[k] / maxDepth) * (towers.length - 1) * 0.999,
				1,
			)
			const cap = size * 0.25
			batch.fill(
				x,
				y,
				(top - cap) / 2,
				size * 0.86,
				size * 0.86,
				top - cap,
				rgba(c),
			)
			batch.fill(x, y, top - cap / 2, size * 0.92, size * 0.92, cap, rgba(roof))
		}
		drawBoxes(p, batch)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_dlacity",
	})
}

new p5(sketch)
