import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }

type Line = {
	points: Point[]
	col: p5.Color
	x: number
	y: number
	des: number
}

// acuarelitas (2015): watercolor ribbons. Each ribbon is a short chain of points that
// eases after its head; every step fills the chain with a faint color, so the
// strokes pile up like washes. Twenty heads wander from the center on their own;
// dragging the mouse paints with ten more ribbons, as in the original.
const sketch = (p: p5) => {
	let seed: number
	let brush: Line[] = []
	// The Processing sketch was 1600 x 1600
	let unit = 1
	const maxCount = 12

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const createLine = (des: number): Line => ({
		points: [],
		col: p.color(p.random(256), p.random(256), p.random(256)),
		x: 0,
		y: 0,
		des,
	})

	const update = (line: Line): void => {
		line.points.unshift({ x: line.x, y: line.y })
		if (line.points.length > maxCount) line.points.length = maxCount
		for (let i = 0; i < line.points.length; i++) {
			const point = line.points[i]
			if (i === 0) {
				point.x += (line.x - point.x) * line.des
				point.y += (line.y - point.y) * line.des
			} else {
				const previous = line.points[i - 1]
				point.x += (previous.x - point.x) * line.des
				point.y += (previous.y - point.y) * line.des
				if (previous.x === point.x && previous.y === point.y) {
					line.points.splice(i--, 1)
				}
			}
		}
		show(line)
	}

	const show = (line: Line): void => {
		p.stroke(0, 10)
		p.fill(p.red(line.col), p.green(line.col), p.blue(line.col), 6)
		p.beginShape()
		for (const point of line.points) p.vertex(point.x, point.y)
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width, p.height) / 1600
		p.background(255)
		p.strokeWeight(1)
		brush = []
		for (let i = 0; i < 10; i++) brush.push(createLine((i + 1) / 10))

		const count = 20
		const lines: Line[] = []
		const centers: { x: number; y: number; a: number }[] = []
		for (let i = 0; i < count; i++) {
			lines.push(createLine((i + 1) / count))
			centers.push({ x: p.width / 2, y: p.height / 2, a: p.random(p.TWO_PI) })
		}
		for (let j = 0; j < 1000; j++) {
			for (let i = 0; i < lines.length; i++) {
				const center = centers[i]
				center.a += p.random(-0.8, 0.8)
				center.x += p.cos(center.a) * 20 * unit
				center.y += p.sin(center.a) * 20 * unit
				lines[i].x = center.x
				lines[i].y = center.y
				update(lines[i])
			}
		}
	}

	p.draw = (): void => {
		if (!p.mouseIsPressed || brush.length === 0) return
		for (const line of brush) {
			line.x = p.mouseX
			line.y = p.mouseY
			update(line)
		}
	}

	p.mouseReleased = (): void => {
		for (const line of brush) line.points = []
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "acuarelitas",
	})
}

new p5(sketch)
