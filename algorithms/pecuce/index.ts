import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Quad = { x: number; y: number; s: number }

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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))

		// The original starts from one square the size of the 960 x 960 canvas:
		// tile the canvas with squares of its shorter side
		const span = p.min(p.width, p.height)
		const quads: Quad[] = []
		for (let y = 0; y < p.height; y += span) {
			for (let x = 0; x < p.width; x += span) {
				quads.push({ x, y, s: span })
			}
		}

		const div = p.floor(p.random(10, 120))
		for (let i = 0; i < div; i++) {
			const ind = p.floor(p.random(quads.length * p.random(1)))
			const q = quads[ind]
			const ms = q.s * 0.5
			quads.push({ x: q.x, y: q.y, s: ms })
			quads.push({ x: q.x + ms, y: q.y, s: ms })
			quads.push({ x: q.x + ms, y: q.y + ms, s: ms })
			quads.push({ x: q.x, y: q.y + ms, s: ms })
			quads.splice(ind, 1)
		}

		p.noStroke()
		for (const q of quads) {
			const sub = 8
			const ss = q.s / sub
			const sel = p.floor(p.random(4))
			for (let j = 0; j < sub; j++) {
				p.fill(getRandomColor(p, colors))
				const mm = j * ss
				const side = q.s - mm
				if (sel === 0) p.rect(q.x, q.y, side, side)
				if (sel === 1) p.rect(q.x + mm, q.y, side, side)
				if (sel === 2) p.rect(q.x + mm, q.y + mm, side, side)
				if (sel === 3) p.rect(q.x, q.y + mm, side, side)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pecuce",
	})
}

new p5(sketch)
