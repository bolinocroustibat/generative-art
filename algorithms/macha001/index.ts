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
		p.background(0)

		// One square covering the canvas, split again and again near the front of the list
		const quads: Quad[] = [{ x: 0, y: 0, s: p.max(p.width, p.height) }]
		const sub = p.floor(p.random(8000))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(quads.length * p.random(0.1)))
			const q = quads[ind]
			const cc = p.floor(p.random(2, 5))
			const ms = q.s / cc
			for (let dy = 0; dy < cc; dy++) {
				for (let dx = 0; dx < cc; dx++) {
					quads.push({ x: q.x + dx * ms, y: q.y + dy * ms, s: ms })
				}
			}
			quads.splice(ind, 1)
		}

		p.noStroke()
		for (const q of quads) {
			p.random(1) // the original picks black or white, then overrides it
			p.fill(getRandomColor(p, colors))
			p.rect(q.x, q.y, q.s, q.s)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "macha001",
	})
}

new p5(sketch)
