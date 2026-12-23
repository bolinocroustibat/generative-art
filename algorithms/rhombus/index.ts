import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Line = { x1: number; y1: number; x2: number; y2: number }

// The shadows fade with per-vertex fills, which only WEBGL interpolates, so the sketch draws on a
// WEBGL canvas with the Processing top-left origin and the 960 px original scaled to the canvas.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(rcol())

		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)
		p.noStroke()

		for (let j = 0; j < 100; j++) {
			const s = p.random(0.5)
			const lines: Line[] = [{ x1: -s, y1: 0, x2: s, y2: 0 }]
			const sub = 10
			for (let i = 0; i < sub; i++) {
				lines.push(nextLine(lines[lines.length - 1]))
			}

			p.push()
			p.translate(p.random(w), p.random(h))
			p.rotate(p.random(p.TAU))
			let acol = rcol()
			for (let i = lines.length - 1; i >= 0; i--) {
				let col = rcol()
				while (colors.length > 1 && acol === col) col = rcol()
				drawRhombus(lines[i], col)
				acol = col
			}
			p.pop()
		}
		p.pop()
	}

	const nextLine = (l: Line): Line => {
		const cx = (l.x1 + l.x2) * 0.5
		const cy = (l.y1 + l.y2) * 0.5
		const h = p.dist(l.x1, l.y1, l.x2, l.y2)
		const ang = p.atan2(l.y2 - l.y1, l.x2 - l.x1)
		const des = h * p.sqrt(4 / 5)
		return {
			x1: cx + p.cos(ang + p.HALF_PI) * des,
			y1: cy + p.sin(ang + p.HALF_PI) * des,
			x2: cx + p.cos(ang - p.HALF_PI) * des,
			y2: cy + p.sin(ang - p.HALF_PI) * des,
		}
	}

	const drawRhombus = (l: Line, col: string): void => {
		const { x1, y1, x2, y2 } = l
		const cx = (x1 + x2) * 0.5
		const cy = (y1 + y2) * 0.5
		const h = p.dist(x1, y1, x2, y2)
		const ang = p.atan2(y2 - y1, x2 - x1)
		const des = h * p.sqrt(4 / 5)
		const shw = h * 0.8
		const alp = 100

		// Shadows around the four sides, fading from alp to transparent
		for (const side of [1, -1]) {
			const na = ang + side * p.HALF_PI
			const tipX = cx + p.cos(na) * des
			const tipY = cy + p.sin(na) * des
			const farX = cx + p.cos(na) * (des + shw)
			const farY = cy + p.sin(na) * (des + shw)
			for (const end of [-1, 1]) {
				const ex = end < 0 ? x1 : x2
				const ey = end < 0 ? y1 : y2
				p.beginShape()
				p.fill(0, alp)
				p.vertex(tipX, tipY)
				p.vertex(ex, ey)
				p.fill(0, 0)
				p.vertex(ex + end * p.cos(ang) * shw, ey + end * p.sin(ang) * shw)
				p.vertex(farX, farY)
				p.endShape(p.CLOSE)
			}
		}
		// The original draws one more triangle here with the transparent fill left by the shadows

		const upX = cx + p.cos(ang + p.HALF_PI) * des
		const upY = cy + p.sin(ang + p.HALF_PI) * des
		const downX = cx + p.cos(ang - p.HALF_PI) * des
		const downY = cy + p.sin(ang - p.HALF_PI) * des
		p.fill(col)
		p.beginShape()
		p.vertex(upX, upY)
		p.vertex(x2, y2)
		p.vertex(x1, y1)
		p.endShape(p.CLOSE)
		p.beginShape()
		p.vertex(x2, y2)
		p.vertex(x1, y1)
		p.vertex(downX, downY)
		p.endShape(p.CLOSE)
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rhombus",
	})
}

new p5(sketch)
