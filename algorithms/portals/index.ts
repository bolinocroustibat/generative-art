import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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
		p.background(25)

		const size = p.min(p.width, p.height)
		const xx = p.random(p.width)
		const yy = p.random(p.height)
		const ang = p.random(p.TWO_PI)
		const dis = size * p.random(0.1, 0.8) * p.random(0.8)
		const dx = p.cos(ang) * dis
		const dy = p.sin(ang) * dis
		drawLine(xx + dx, yy + dy, xx - dx, yy - dy, p.random(0.05, 0.4))
	}

	// Both ends wander and pull toward each other, leaving a ribbon of quads
	const drawLine = (
		startX1: number,
		startY1: number,
		startX2: number,
		startY2: number,
		s: number,
	): void => {
		let x1 = startX1
		let y1 = startY1
		let x2 = startX2
		let y2 = startY2
		let a1 = p.random(p.TWO_PI)
		let a2 = p.random(p.TWO_PI)
		let ic = p.random(colors.length)
		const dc = p.random(0.01, 0.1) * p.random(3)

		const ach = p.random(0.01, 0.02)
		const vel = p.random(0.01) * 2
		let dis = p.dist(x1, y1, x2, y2)
		p.noStroke()
		while (dis > 1) {
			const ang = p.atan2(y2 - y1, x2 - x1)
			ic += dc

			a1 += p.random(-0.1, 0.1)
			a2 += p.random(-0.1, 0.1)

			x1 += p.cos(a1) * vel * dis
			y1 += p.sin(a1) * vel * dis
			x2 += p.cos(a2) * vel * dis
			y2 += p.sin(a2) * vel * dis

			x1 += p.cos(ang) * dis * ach
			y1 += p.sin(ang) * dis * ach
			x2 -= p.cos(ang) * dis * ach
			y2 -= p.sin(ang) * dis * ach

			const r = dis * s
			const dx1 = p.cos(ang - p.HALF_PI * 0.5) * r
			const dy1 = p.sin(ang - p.HALF_PI * 0.5) * r
			const dx2 = p.cos(ang + p.HALF_PI * 0.5) * r
			const dy2 = p.sin(ang + p.HALF_PI * 0.5) * r
			p.fill(getInterpolatedColor(p, colors, ic))
			p.beginShape()
			p.vertex(x1 - dx1, y1 - dy1)
			p.vertex(x1 - dx2, y1 - dy2)
			p.vertex(x2 + dx1, y2 + dy1)
			p.vertex(x2 + dx2, y2 + dy2)
			p.endShape(p.CLOSE)

			dis = p.dist(x1, y1, x2, y2)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "portals",
	})
}

new p5(sketch)
