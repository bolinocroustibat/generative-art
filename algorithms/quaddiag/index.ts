import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// quadDiag: a square split into quarters again and again; now and then a square is drawn and
// replaced by a smaller one turned 45 degrees. The root square covered the 960 x 960 canvas;
// here it covers the longer side.

type Quad = { x: number; y: number; s: number; a: number }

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

	const show = (q: Quad): void => {
		p.push()
		p.translate(q.x, q.y)
		p.rotate(q.a)
		p.fill(getRandomColor(p, colors))
		p.rect(0, 0, q.s, q.s)
		p.pop()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(200)
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.rectMode(p.CENTER)
		p.noStroke()

		const quads: Quad[] = [{ x: 0, y: 0, s: p.max(p.width, p.height), a: 0 }]
		for (let i = 0; i < 1000; i++) {
			const ind = p.floor(p.random(quads.length * p.random(1)))
			const q = quads[ind]
			if (p.random(1) < 0.2) {
				quads.push({
					x: q.x,
					y: q.y,
					s: q.s * p.sqrt(2) * 0.5,
					a: q.a + p.HALF_PI / 2,
				})
				show(q)
			} else {
				const ms = q.s * 0.5
				for (let j = 0; j < 4; j++) {
					const ang = p.HALF_PI * (j + 0.5) + q.a
					const dx = p.cos(ang) * ms * 0.5 * p.sqrt(2)
					const dy = p.sin(ang) * ms * 0.5 * p.sqrt(2)
					quads.push({ x: q.x + dx, y: q.y + dy, s: ms, a: q.a })
				}
			}
			quads.splice(ind, 1)
		}
		for (const q of quads) show(q)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "quaddiag",
	})
}

new p5(sketch)
