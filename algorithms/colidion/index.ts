import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Cell = { x: number; y: number; s: number; n: number; brothers: Cell[] }

// Time spent drawing cells per frame, in milliseconds
const FRAME_BUDGET = 50
// Side of the squares used to find close cells
const GRID = 32

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let cells: Cell[] = []
	let cursor = 0
	// The drawing transform, set again each frame because the frame resets it
	let view = new DOMMatrix()

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): Rgb => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = colors[Math.floor(v) % n]
		const c2 = colors[Math.floor(v + 1) % n]
		const t = (v % 1) ** 1.2
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const rgba = (c: Rgb, a: number): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a / 255})`

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a space whose shorter side is 960, scaled to the canvas
		const unit = Math.min(p.width, p.height) / 960
		const vw = p.width / unit
		const vh = p.height / unit
		const density = ctx.canvas.width / p.width
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "rgb(250,250,250)"
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		ctx.setTransform(unit * density, 0, 0, unit * density, 0, 0)
		view = ctx.getTransform()
		ctx.lineWidth = 1

		cells = []
		const detSize = p.random(0.0008, 0.001) * 3
		const maxSize = 960 * 0.5
		const area = (vw * vh) / (960 * 960)

		// Noise-sized cells that may overlap a little
		const firstTries = Math.round(10000 * area)
		for (let i = 0; i < firstTries; i++) {
			const x = p.random(vw)
			const y = p.random(vh)
			let n = p.noise(x * detSize, y * detSize, seed * 0.01) * p.random(0.8, 1)
			n = n ** 1.8
			const s = n * maxSize
			if (s < 2) continue
			let add = true
			for (const o of cells) {
				const radius = o.s + s
				if (p.dist(o.x, o.y, x, y) < radius * (0.4 - (n + o.n) * 0.1)) {
					add = false
					break
				}
			}
			if (add) cells.push({ x, y, s, n, brothers: [] })
		}

		// Then random cells fill the gaps. Each cell is filed in the grid squares its
		// disc of radius 0.4 * s covers: two cells too close have discs that share a square
		const cols = Math.ceil(vw / GRID) + 1
		const rows = Math.ceil(vh / GRID) + 1
		const grid: Cell[][] = Array.from({ length: cols * rows }, () => [])
		const span = (v: number, r: number, max: number): [number, number] => [
			Math.max(0, Math.floor((v - r) / GRID)),
			Math.min(max - 1, Math.floor((v + r) / GRID)),
		]
		const insert = (c: Cell): void => {
			const [gx0, gx1] = span(c.x, c.s * 0.4, cols)
			const [gy0, gy1] = span(c.y, c.s * 0.4, rows)
			for (let gy = gy0; gy <= gy1; gy++) {
				for (let gx = gx0; gx <= gx1; gx++) grid[gy * cols + gx].push(c)
			}
		}
		const collides = (
			list: Cell[],
			x: number,
			y: number,
			s: number,
		): boolean => {
			for (const o of list) {
				const dx = o.x - x
				const dy = o.y - y
				const r = (o.s + s) * 0.4
				if (dx * dx + dy * dy < r * r) return true
			}
			return false
		}
		for (const c of cells) insert(c)

		const secondTries = Math.round(1000000 * area)
		for (let i = 0; i < secondTries; i++) {
			const x = p.random(vw)
			const y = p.random(vh)
			const n = p.random(1) * p.random(0.5, 1)
			const s = n * maxSize
			if (s < 2) continue
			const cx = Math.min(cols - 1, Math.floor(x / GRID))
			const cy = Math.min(rows - 1, Math.floor(y / GRID))
			let hit = collides(grid[cy * cols + cx], x, y, s)
			if (!hit) {
				const [gx0, gx1] = span(x, s * 0.4, cols)
				const [gy0, gy1] = span(y, s * 0.4, rows)
				search: for (let gy = gy0; gy <= gy1; gy++) {
					for (let gx = gx0; gx <= gx1; gx++) {
						if (collides(grid[gy * cols + gx], x, y, s)) {
							hit = true
							break search
						}
					}
				}
			}
			if (!hit) {
				const c: Cell = { x, y, s, n, brothers: [] }
				cells.push(c)
				insert(c)
			}
		}

		for (let i = 0; i < cells.length; i++) {
			const a = cells[i]
			for (let j = i + 1; j < cells.length; j++) {
				const b = cells[j]
				const dx = a.x - b.x
				const dy = a.y - b.y
				const r = a.s + b.s
				if (dx * dx + dy * dy < r * r) {
					a.brothers.push(b)
					b.brothers.push(a)
				}
			}
		}

		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// A cell squeezed by its neighbors, outlined and filled with colored dots
	const drawCell = (c: Cell): void => {
		const col = c.s * 0.02
		const res = Math.floor(c.s * Math.PI) + 2
		const da = p.TAU / res
		const r = c.s * 0.5
		const dist: number[] = new Array(res)

		ctx.beginPath()
		for (let j = 0; j < res; j++) {
			const a = da * j
			const ox = c.x + Math.cos(a) * r * 0.9
			const oy = c.y + Math.sin(a) * r * 0.9
			let x = c.x + Math.cos(a) * r * 0.82
			let y = c.y + Math.sin(a) * r * 0.82
			for (const b of c.brothers) {
				const dis = p.dist(x, y, b.x, b.y)
				const ang = Math.atan2(y - b.y, x - b.x)
				if (dis < b.s * 0.5) {
					x = p.lerp(x, b.x + Math.cos(ang) * b.s * 0.5, 0.45)
					y = p.lerp(y, b.y + Math.sin(ang) * b.s * 0.5, 0.45)
				}
			}
			const xx = p.lerp(x, ox, 0.12)
			const yy = p.lerp(y, oy, 0.12)
			dist[j] = p.dist(xx, yy, c.x, c.y)
			if (j === 0) ctx.moveTo(xx, yy)
			else ctx.lineTo(xx, yy)
		}
		ctx.closePath()
		ctx.fillStyle = rgba(getColor(col), 255)
		ctx.fill()
		ctx.strokeStyle = "rgba(0,0,0,0.235)"
		ctx.stroke()

		const ccc = Math.floor(r * r * Math.PI * 0.4)
		for (let j = 0; j < ccc; j++) {
			const ang = p.random(p.TAU)
			const max = dist[Math.min(res - 1, Math.floor((ang / p.TAU) * res))] - 0.5
			const des = max * Math.sqrt(p.random(p.random(1), 1))
			const val = des / max
			const x = c.x + Math.cos(ang) * des
			const y = c.y + Math.sin(ang) * des
			ctx.fillStyle = rgba(getColor(col + val ** 1.8 * 2.2), 220)
			ctx.fillRect(x - 0.5, y - 0.5, 1, 1)
		}
	}

	p.draw = (): void => {
		if (cursor >= cells.length) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		ctx.setTransform(view)
		ctx.lineWidth = 1
		const start = performance.now()
		while (cursor < cells.length && performance.now() - start < FRAME_BUDGET) {
			drawCell(cells[cursor])
			cursor++
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "colidion",
	})
}

new p5(sketch)
