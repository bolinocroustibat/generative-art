import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Each cell is a quad whose left edge has one color and whose right edge another. Both edges are
// vertical, so Processing's per-vertex color interpolation is exactly a horizontal linear gradient.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const w = p.width
		const h = p.height

		const back = ctx.createLinearGradient(0, 0, 0, h)
		back.addColorStop(0, rcol())
		back.addColorStop(1, rcol())
		ctx.fillStyle = back
		ctx.fillRect(0, 0, w, h)

		const cc = p.floor(p.random(4, p.random(560)))

		const maxPow = p.random(80)
		let px1 = p.random(1, maxPow)
		if (p.random(1) < 0.5) px1 = p.random(1 / maxPow, 1)
		let px2 = p.random(1, maxPow)
		if (p.random(1) < 0.5) px2 = p.random(1 / maxPow, 1)

		let py1 = p.random(1, maxPow)
		if (p.random(1) < 0.5) py1 = p.random(1 / maxPow, 1)
		let py2 = p.random(1, maxPow)
		if (p.random(1) < 0.5) py2 = p.random(1 / maxPow, 1)

		// Unused in the original, kept so the random sequence matches
		p.random(0.01)
		p.random(1000)

		// A thin stroke of the same gradient hides the antialiasing seams between cells
		ctx.lineWidth = 0.6
		ctx.lineJoin = "round"
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const vx1 = i / cc
				const vx2 = (i + 1) / cc
				const vy1 = j / cc
				const vy2 = (j + 1) / cc

				const x1 = vx1 ** p.map(j, 0, cc, px1, px2) * w
				const x2 = vx2 ** p.map(j + 1, 0, cc, px1, px2) * w
				const y1 = vy1 ** p.map(i, 0, cc, py1, py2) * h
				const y2 = vy2 ** p.map(i + 1, 0, cc, py1, py2) * h
				const y3 = vy2 ** p.map(i, 0, cc, py1, py2) * h
				const y4 = vy1 ** p.map(i + 1, 0, cc, py1, py2) * h

				const c1 = rcol()
				const c2 = rcol()
				let style: string | CanvasGradient = c1
				if (c1 !== c2 && x2 !== x1) {
					const gradient = ctx.createLinearGradient(x1, 0, x2, 0)
					gradient.addColorStop(0, c1)
					gradient.addColorStop(1, c2)
					style = gradient
				}
				ctx.fillStyle = style
				ctx.strokeStyle = style
				ctx.beginPath()
				ctx.moveTo(x1, y1)
				ctx.lineTo(x1, y3)
				ctx.lineTo(x2, y2)
				ctx.lineTo(x2, y4)
				ctx.closePath()
				ctx.fill()
				ctx.stroke()
			}
		}
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rosas",
	})
}

new p5(sketch)
