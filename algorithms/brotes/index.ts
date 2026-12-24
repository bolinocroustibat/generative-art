import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 1920 x 1920 space centered on the origin, scaled to fit the canvas.
const SPACE = 1920

type Line = {
	x1: number
	y1: number
	x2: number
	y2: number
	divide: boolean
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

	let trees = 30

	// Thirty trees take a while: draw one per frame.
	p.draw = (): void => {
		if (trees >= 30) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		p.push()
		p.translate(p.width * 0.5, p.height * 0.5)
		p.scale(p.min(p.width, p.height) / SPACE)
		// Unused draws keep the random sequence of every tree.
		p.random(-0.35, 0.35)
		p.random(1)
		p.random(0.35, 0.45)
		p.random(-0.35, 0.35)
		p.random(1)
		p.random(-0.45, -0.25)
		const x1 = SPACE * p.random(-0.65, 0.65)
		const y1 = SPACE * p.random(-0.65, 0.65)
		const x2 = SPACE * p.random(-0.65, 0.65)
		const y2 = SPACE * p.random(-0.65, 0.65)
		tree(x1, y1, x2, y2)
		p.pop()
		ctx.globalCompositeOperation = "source-over"
		trees++
		if (trees >= 30) ctx.canvas.dataset.done = "true"
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#0A0A15")
		;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
			"false"
		trees = 0
	}

	const newLine = (x1: number, y1: number, x2: number, y2: number): Line => ({
		x1,
		y1,
		x2,
		y2,
		divide: false,
	})

	const grow = (x1: number, y1: number, x2: number, y2: number): Line[] => {
		const lines: Line[] = [newLine(x1, y1, x2, y2)]
		const ampAng = 1.4
		for (let i = 0; i < 90000; i++) {
			const ind = p.floor(p.random(lines.length) * p.random(0.8, 1))
			const l = lines[ind]
			const ang = Math.atan2(l.y2 - l.y1, l.x2 - l.x1)
			const dis = Math.hypot(l.x2 - l.x1, l.y2 - l.y1)
			if (dis < 4) continue

			if (!l.divide) {
				const mul = p.random(p.random(0.6, 0.7), p.random(0.8))
				const nx = p.lerp(l.x1, l.x2, mul)
				const ny = p.lerp(l.y1, l.y2, mul)
				l.x2 = nx
				l.y2 = ny

				const ampAng1 = p.random(1.2) * p.random(0.2, 1) * ampAng
				const ampAng2 = p.random(1.2) * p.random(0.2, 1) * ampAng
				p.random(1)

				const des1 = dis * (1 - mul) * p.random(0.9, 1.2)
				const des2 = dis * (1 - mul) * p.random(0.9, 1.2)
				const des3 = dis * (1 - mul) * p.random(0.9, 1.2)

				const a1 = ang + ampAng1
				const a2 = ang - ampAng2
				const a3 = ang + p.random(-0.1, 0.1)
				l.divide = true

				const sel = p.floor(p.random(3))
				if (sel === 1) {
					lines.push(
						newLine(nx, ny, nx + Math.cos(a1) * des1, ny + Math.sin(a1) * des1),
					)
					lines.push(
						newLine(nx, ny, nx + Math.cos(a2) * des2, ny + Math.sin(a2) * des2),
					)
				} else if (sel === 2) {
					lines.push(
						newLine(nx, ny, nx + Math.cos(a3) * des3, ny + Math.sin(a3) * des3),
					)
				}
			} else {
				const mul = p.random(p.random(0.6, 0.7), p.random(0.8)) * 0.4
				const nx = p.lerp(l.x1, l.x2, mul)
				const ny = p.lerp(l.y1, l.y2, mul)

				const l2 = newLine(nx, ny, l.x2, l.y2)
				l2.divide = true
				l.x2 = nx
				l.y2 = ny
				lines.push(l2)

				const desAng = p.random(0.1, 0.4) * (p.random(1) < 0.5 ? -1 : 1) * 2
				const des = dis * (1 - mul) * p.random(0.9, 1.1)
				lines.push(
					newLine(
						nx,
						ny,
						nx + Math.cos(ang + desAng) * des,
						ny + Math.sin(ang + desAng) * des,
					),
				)
			}
		}
		return lines
	}

	const tree = (x1: number, y1: number, x2: number, y2: number): void => {
		const lines = grow(x1, y1, x2, y2)

		const tints: [number, number, number][] = []
		for (let i = 0; i < 100; i++) {
			tints.push(
				[p.random(256), p.random(256), p.random(256)].map(Math.floor) as [
					number,
					number,
					number,
				],
			)
		}
		const css = (c: [number, number, number], alpha: number): string =>
			`rgba(${c[0]},${c[1]},${c[2]},${alpha / 255})`

		// Each segment fades between two random tints.
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.lineWidth = 1.4
		ctx.lineCap = "round"
		const alp = 60
		for (const l of lines) {
			ctx.globalCompositeOperation =
				p.random(1) < 0.2 ? "lighter" : "source-over"
			const c1 = tints[p.floor(p.random(tints.length))]
			const c2 = tints[p.floor(p.random(tints.length))]
			const gradient = ctx.createLinearGradient(l.x1, l.y1, l.x2, l.y2)
			gradient.addColorStop(0, css(c1, alp))
			gradient.addColorStop(1, css(c2, alp * 0.9))
			ctx.strokeStyle = gradient
			ctx.beginPath()
			ctx.moveTo(l.x1, l.y1)
			ctx.lineTo(l.x2, l.y2)
			ctx.stroke()
		}

		// Buds, blended like the last segment at a few branch tips.
		p.noStroke()
		for (const l of lines) {
			if (l.divide) continue
			if (p.random(1) < 0.95) continue
			p.fill(getRandomColor(p, colors))
			const ps = p.random(0.5, p.random(2, 5))
			p.ellipse(l.x2, l.y2, ps, ps)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "brotes",
	})
}

new p5(sketch)
