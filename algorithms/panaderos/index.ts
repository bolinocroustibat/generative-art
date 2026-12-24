import p5 from "p5"
import { drawDiente, getDienteColor } from "../../helpers/dientes.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Packed teeth on black: large white ones, then a million tries at small tinted ones
// that do not overlap, drawn in a 960 x 960 space scaled to the canvas
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	const CELL = 48

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(p.max(p.width, p.height) / 960)
		p.translate(-480, -480)
		const white = p.color(255)

		const big: number[][] = []
		const detSca = p.random(0.01)
		for (let i = 0; i < 1000; i++) {
			const x = p.random(960)
			const y = p.random(960)
			const s =
				960 *
				p.noise(x * detSca, y * detSca) *
				0.9 *
				p.random(0.8, 1) *
				p.random(1)
			let add = true
			for (const o of big) {
				const max = Math.max(Math.max(s, o[2]) * 0.5, s + o[2]) * 0.5
				if (Math.hypot(x - o[0], y - o[1]) < max) {
					add = false
					break
				}
			}
			if (add) {
				p.push()
				p.translate(x, y)
				p.rotate(p.random(p.TAU))
				drawDiente(p, s * 1.16, s * 1.16, white, 255, false)
				drawDiente(p, s, s, white, 255, false)
				drawDiente(p, s * 0.6, s * 0.6, white, 255, false)
				p.pop()
				big.push([x, y, s])
			}
		}

		// Small teeth live in a grid; their size stays under 96, two cells reach any overlap
		const grid = new Map<number, number[][]>()
		const key = (cx: number, cy: number): number => cx * 1000 + cy
		const fits = (x: number, y: number, s: number): boolean => {
			for (const o of big) {
				if (Math.hypot(x - o[0], y - o[1]) < (s + o[2]) * 0.5) return false
			}
			const gx = Math.floor(x / CELL)
			const gy = Math.floor(y / CELL)
			for (let i = gx - 2; i <= gx + 2; i++) {
				for (let j = gy - 2; j <= gy + 2; j++) {
					const cell = grid.get(key(i, j))
					if (!cell) continue
					for (const o of cell) {
						if (Math.hypot(x - o[0], y - o[1]) < (s + o[2]) * 0.5) return false
					}
				}
			}
			return true
		}
		for (let i = 0; i < 1000000; i++) {
			let x = p.random(960)
			x = p.lerp(x, 480, p.random(p.random(1), 1))
			let y = p.random(960)
			y = p.lerp(y, 480, p.random(p.random(1), 1))
			const s =
				960 *
				p.noise(x * detSca, y * detSca) *
				0.1 *
				p.random(0.8, 1) *
				p.random(1)
			if (fits(x, y, s)) {
				p.push()
				p.translate(x, y)
				p.rotate(p.random(p.TAU))
				drawDiente(
					p,
					s,
					s,
					getDienteColor(p, colors, s * 0.08 + 2, 0.1),
					255,
					false,
				)
				p.pop()
				const k = key(Math.floor(x / CELL), Math.floor(y / CELL))
				const cell = grid.get(k)
				if (cell) cell.push([x, y, s])
				else grid.set(k, [[x, y, s]])
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "panaderos",
	})
}

new p5(sketch)
