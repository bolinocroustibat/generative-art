import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Three square sheets on graph paper: wherever two overlap, the overlap is cut out and
// dropped elsewhere on the grid, until nothing overlaps (or 100 rounds pass).
// Drawn in a 960 x 960 space, scaled to fit the canvas
const SPACE = 960

type Rect = {
	x: number
	y: number
	w: number
	h: number
	col: string
	block: boolean
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const intersection = (a: Rect, b: Rect): Rect | null => {
		const x = Math.max(a.x, b.x)
		const y = Math.max(a.y, b.y)
		const w = Math.min(a.x + a.w, b.x + b.w) - x
		const h = Math.min(a.y + a.h, b.y + b.h) - y
		if (w < 0 || h < 0) return null
		return { x, y, w, h, col: a.col, block: false }
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(240)
		const s = Math.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * s) / 2, (p.height - SPACE * s) / 2)
		p.scale(s)

		// Graph paper over the whole canvas
		const grid = 60
		p.stroke(0, 30)
		p.strokeWeight(1 / s)
		const x0 = -Math.ceil((p.width - SPACE * s) / 2 / s / grid) * grid
		const y0 = -Math.ceil((p.height - SPACE * s) / 2 / s / grid) * grid
		for (let i = x0; i < SPACE - x0; i += grid) p.line(i, y0, i, SPACE - y0)
		for (let i = y0; i < SPACE - y0; i += grid) p.line(x0, i, SPACE - x0, i)

		const size = 480
		const rects: Rect[] = []
		for (let i = 0; i < 3; i++) {
			let x = p.random(SPACE - size)
			let y = p.random(SPACE - size)
			x -= x % grid
			y -= y % grid
			rects.push({
				x,
				y,
				w: size,
				h: size,
				col: colors[i % colors.length],
				block: false,
			})
		}

		let news: Rect[] = [...rects]
		let over = true
		let iter = 0
		while (over) {
			over = false
			const aux: Rect[] = []
			for (let i = 0; i < rects.length; i++) {
				const a = rects[i]
				const init = iter === 0 ? i + 1 : 0
				for (let j = init; j < news.length; j++) {
					const b = news[j]
					if (a === b) continue
					const inter = intersection(a, b)
					if (!inter) continue
					over = true
					if (a.block) {
						news.splice(j, 1)
						j--
						let nx = p.random(SPACE - b.w + 20)
						let ny = p.random(SPACE - b.h + 20)
						nx -= nx % grid
						ny -= ny % grid
						b.x = nx
						b.y = ny
						aux.push(b)
					} else {
						let nx = p.random(SPACE - inter.w + 20)
						let ny = p.random(SPACE - inter.h + 20)
						nx -= nx % grid
						ny -= ny % grid
						aux.push({ ...inter, x: nx, y: ny })
						a.block = true
					}
				}
			}
			news.push(...aux)
			news = news.filter((r) => !rects.includes(r))
			rects.push(...news)
			iter++
			if (iter > 100) over = false
		}

		// Each sheet with a faint shadow
		p.noStroke()
		for (const r of rects) {
			p.fill(0, 10)
			p.rect(r.x + 1, r.y + 1, r.w, r.h)
			p.fill(r.col)
			p.rect(r.x, r.y, r.w, r.h)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "trespapeles",
	})
}

new p5(sketch)
