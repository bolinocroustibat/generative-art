import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		p.rectMode(p.CENTER)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		const points: { x: number; y: number }[] = []

		const dw = p.floor(p.random(2, p.random(20)))
		const dh = p.floor(p.random(2, p.random(20)))

		for (let j = 0; j <= dh; j++) {
			const yy = p.map(j, 0, dh, 0, p.height)
			for (let i = 0; i <= dw; i++) {
				const xx = p.map(i, 0, dw, 0, p.width)
				points.push({ x: xx, y: yy })
			}
		}

		p.stroke(255, 40)
		for (let i = 0; i <= dw; i++) {
			const xx = p.map(i, 0, dw, 0, p.width)
			p.line(xx, 0, xx, p.height)
		}
		for (let i = 0; i <= dh; i++) {
			const yy = p.map(i, 0, dh, 0, p.height)
			p.line(0, yy, p.width, yy)
		}

		const sw = p.width / dw
		const sh = p.height / dh

		p.noFill()
		const maxStroke = p.random(p.random(256))
		const c = p.floor(p.random(80) * p.random(0.1, 1))
		for (let i = 0; i < c; i++) {
			const pt = points[p.floor(p.random(points.length))]
			const x = pt.x
			const y = pt.y
			const s =
				p.random(1) < 0.5
					? sw * p.floor(p.random(1, dw))
					: sh * p.floor(p.random(1, dh))
			const cc = p.floor(p.random(5, 10))
			p.stroke(255, p.random(maxStroke) * p.random(1))
			const col = getRandomColor(p, colors)
			col.setAlpha(20)
			p.fill(col)
			for (let j = 0; j < cc; j++) {
				const ss = s * p.map(j, 0, cc, 1, 0)
				p.ellipse(x, y, ss, ss)
				p.ellipse(p.width - x, y, ss, ss)
				p.ellipse(p.width - x, p.height - y, ss, ss)
				p.ellipse(x, p.height - y, ss, ss)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circlesalpha",
	})
}

new p5(sketch)
