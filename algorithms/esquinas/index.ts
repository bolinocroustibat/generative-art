import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Quad = { x: number; y: number; z: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const v = value % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	// Fills a polygon with a linear gradient between two points
	const gradientShape = (
		points: [number, number][],
		from: [number, number],
		to: [number, number],
		rgb: number,
		alpha: number,
	): void => {
		const gradient = ctx.createLinearGradient(from[0], from[1], to[0], to[1])
		gradient.addColorStop(0, `rgba(${rgb}, ${rgb}, ${rgb}, ${alpha / 255})`)
		gradient.addColorStop(1, `rgba(${rgb}, ${rgb}, ${rgb}, 0)`)
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(points[0][0], points[0][1])
		for (const point of points.slice(1)) ctx.lineTo(point[0], point[1])
		ctx.closePath()
		ctx.fill()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)
		p.push()
		p.translate(p.width / 2, p.height / 2)

		// The original square fills its 960 x 960 canvas: here it covers the long side
		const quads: Quad[] = [{ x: 0, y: 0, z: p.max(p.width, p.height) }]
		const sub = p.floor(p.pow(10, p.random(1, p.random(1, 2))))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(quads.length))
			const q = quads[ind]
			const ms = q.z * 0.5
			quads.push({ x: q.x - ms * 0.5, y: q.y - ms * 0.5, z: ms })
			quads.push({ x: q.x + ms * 0.5, y: q.y - ms * 0.5, z: ms })
			quads.push({ x: q.x + ms * 0.5, y: q.y + ms * 0.5, z: ms })
			quads.push({ x: q.x - ms * 0.5, y: q.y + ms * 0.5, z: ms })
			quads.splice(ind, 1)
		}

		p.rectMode(p.CENTER)
		p.noStroke()
		for (const q of quads) {
			getColor(colors.length * p.random(2))
			const c2 = getColor(colors.length * p.random(2))
			p.random(0.2, 1)
			const ms = 0.25
			const dir = p.floor(p.random(4))
			const dx = (p.floor(dir / 2) % 2) * 2 - 1
			const dy = (dir % 2) * 2 - 1
			const dd = (q.z - q.z * ms) * 0.5
			const h = q.z * 0.5
			p.fill(c2)
			p.rect(q.x, q.y, q.z, q.z)
			p.rect(q.x + dd * dx, q.y + dd * dy, q.z * ms, q.z * ms)
			const d2 = h - dd * 2

			// Dark bevel: alpha 80 on the inner edge, fading to the outer edge
			gradientShape(
				[
					[q.x - dx * d2, q.y + dy * h],
					[q.x - dx * d2, q.y - dy * d2],
					[q.x - dx * h, q.y - dy * h],
					[q.x - dx * h, q.y + dy * h],
				],
				[q.x - dx * d2, 0],
				[q.x - dx * h, 0],
				0,
				80,
			)

			// Light bevel
			gradientShape(
				[
					[q.x - dx * d2, q.y - dy * d2],
					[q.x + dx * h, q.y - dy * d2],
					[q.x + dx * h, q.y - dy * h],
					[q.x - dx * h, q.y - dy * h],
				],
				[0, q.y - dy * d2],
				[0, q.y - dy * h],
				255,
				80,
			)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "esquinas",
	})
}

new p5(sketch)
