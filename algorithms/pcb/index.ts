import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Cell = { x: number; y: number }
type Resistor = { x1: number; y1: number; x2: number; y2: number }

// A printed circuit board: traces wander over a grid between resistors and chips
const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	// Processing int(random(a, b)) truncates toward zero
	const irandom = (a: number, b: number): number => Math.trunc(p.random(a, b))

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.rectMode(p.CENTER)
		p.background(10)

		const cc = irandom(20, 100)
		const ss = p.min(p.width, p.height) / (cc + 2)
		// Grid fills the canvas with the same cell size on any aspect ratio
		const cols = p.max(cc, p.floor(p.width / ss) - 2)
		const rows = p.max(cc, p.floor(p.height / ss) - 2)
		const area = cols * rows

		p.push()
		p.translate(
			(p.width - (cols - 1) * ss) * 0.5,
			(p.height - (rows - 1) * ss) * 0.5,
		)
		p.strokeWeight(ss * 0.15)

		const used: boolean[][] = Array.from({ length: cols }, () =>
			new Array<boolean>(rows).fill(false),
		)
		const lines: Cell[][] = []
		const components: Resistor[] = []

		const walk = (line: Cell[], sx: number, sy: number): void => {
			let x = sx
			let y = sy
			let ccc = 2
			let mx = irandom(-2, 2)
			let my = irandom(-2, 2)
			while (ccc >= 0) {
				if (
					x + mx < 0 ||
					x + mx >= cols ||
					y + my < 0 ||
					y + my >= rows ||
					used[x + mx][y + my]
				) {
					mx = irandom(-2, 2)
					my = irandom(-2, 2)
					ccc--
				} else {
					x += mx
					y += my
					line.push({ x, y })
					used[x][y] = true
				}
			}
		}

		if (p.random(1) < 0.995) {
			let c = Math.trunc(area * p.random(0.04))
			let tries = 0
			for (let i = 0; i < c && tries < 100000; i++, tries++) {
				let w = 1
				let h = 1
				let dw = 0
				let dh = 0
				if (p.random(1) < 0.5) {
					dw = 1
					w = 4
				} else {
					dh = 1
					h = 4
				}
				const x = irandom(0, cols - w)
				const y = irandom(0, rows - h)
				let busy = false
				for (let yy = y; yy < y + h + dh; yy++) {
					for (let xx = x; xx < x + w + dw; xx++) {
						if (used[xx][yy]) busy = true
					}
				}
				if (busy) {
					i--
					continue
				}
				for (let yy = y; yy < y + h + dh; yy++) {
					for (let xx = x; xx < x + w + dw; xx++) {
						used[xx][yy] = true
					}
				}
				lines.push([{ x, y }])
				lines.push([{ x: x + w * dw, y: y + h * dh }])
				components.push({
					x1: x * ss,
					y1: y * ss,
					x2: x * ss + w * ss * dw,
					y2: y * ss + h * ss * dh,
				})
			}

			c = Math.trunc(area * p.random(0.02))
			tries = 0
			for (let i = 0; i < c && tries < 100000; i++, tries++) {
				let w = 3
				let h = 3
				let dw = 0
				let dh = 0
				if (p.random(1) < 0.5) {
					dw = 1
					w = irandom(3, 10)
				} else {
					dh = 1
					h = irandom(3, 10)
				}
				const x = irandom(0, cols - w)
				const y = irandom(0, rows - h)
				let busy = false
				for (let yy = y; yy <= y + h; yy++) {
					for (let xx = x; xx <= x + w; xx++) {
						if (used[xx][yy]) busy = true
					}
				}
				if (busy) {
					i--
					continue
				}
				for (let yy = y; yy <= y + h; yy++) {
					for (let xx = x; xx <= x + w; xx++) {
						used[xx][yy] = true
					}
				}
				for (let k = 0; k <= p.max(w, h); k++) {
					lines.push([{ x: x + dw * k, y: y + dh * k }])
					lines.push([{ x: x + dw * k + w * dh, y: y + dh * k + h * dw }])
				}
				// Chip body
				p.noStroke()
				p.fill(140)
				const ww = (w + dw) * ss
				const hh = (h + dh) * ss
				p.rect(
					x * ss + ww * 0.5 - ss * 0.5 * dw,
					y * ss + hh * 0.5 - ss * 0.5 * dh,
					ww,
					hh,
					ss * 0.2,
				)
			}

			// Grow traces from the pins
			if (lines.length > 0) {
				for (let i = 0; i < 10000; i++) {
					const l = lines[p.floor(p.random(lines.length))]
					const last = l[l.length - 1]
					walk(l, last.x, last.y)
				}
			}
		} else {
			// Rare variant: traces fill the whole board
			let free = area
			for (const col of used) for (const u of col) if (u) free--
			while (free > 0) {
				const x = p.floor(p.random(cols))
				const y = p.floor(p.random(rows))
				if (!used[x][y]) {
					const l: Cell[] = [{ x, y }]
					used[x][y] = true
					walk(l, x, y)
					lines.push(l)
					free = 0
					for (const col of used) for (const u of col) if (!u) free++
				}
			}
		}

		p.stroke(250)
		p.noFill()
		for (const l of lines) {
			const first = l[0]
			p.ellipse(first.x * ss, first.y * ss, ss * 0.5, ss * 0.5)
			if (l.length > 1) {
				const last = l[l.length - 1]
				p.ellipse(last.x * ss, last.y * ss, ss * 0.5, ss * 0.5)
				p.beginShape()
				for (const pt of l) p.vertex(pt.x * ss, pt.y * ss)
				p.endShape()
			}
		}

		for (const r of components) {
			const s = p.max(p.abs(r.x1 - r.x2), p.abs(r.y1 - r.y2))
			const x = (r.x1 + r.x2) / 2
			const y = (r.y1 + r.y2) / 2
			let w = s * 0.65
			let h = s * 0.65
			if (p.abs(r.x1 - r.x2) < p.abs(r.y1 - r.y2)) w = s * 0.18
			else h = s * 0.18
			p.stroke(140)
			p.strokeWeight(s * 0.05)
			p.line(r.x1, r.y1, r.x2, r.y2)
			p.noStroke()
			p.fill(250, 220, 160)
			p.rect(x, y, w, h, s * 0.1)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pcb",
	})
}

new p5(sketch)
