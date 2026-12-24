import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the short side of the canvas.
const SPACE = 960

type Rect = { x: number; y: number; w: number; h: number }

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

	const rcol = (): p5.Color => p.color(getRandomColor(p, colors))

	const getColor = (value: number): p5.Color => {
		const v = p.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, v % 1)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.clear()
		const k = p.min(p.width, p.height) / SPACE

		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			-SPACE * 20,
			SPACE * 20,
		)
		p.ambientLight(120, 120, 120)
		p.directionalLight(10, 20, 30, 0, -0.5, -1)
		p.directionalLight(180, 160, 160, -0.8, 0.5, -1)

		// Background gradient behind everything
		p.push()
		p.noStroke()
		p.translate(0, 0, -SPACE * 10)
		p.beginShape()
		p.fill(rcol())
		p.vertex(-p.width / 2, -p.height / 2)
		p.vertex(p.width / 2, -p.height / 2)
		p.fill(rcol())
		p.vertex(p.width / 2, p.height / 2)
		p.vertex(-p.width / 2, p.height / 2)
		p.endShape(p.CLOSE)
		p.pop()

		p.push()
		p.scale(k)
		p.rotateX(p.PI * 0.1 + p.random(-0.1, 0.1))
		p.rotateZ(p.PI * 0.25)
		p.scale(1.8 + p.random(0.2))

		const rects: Rect[] = [{ x: -SPACE, y: -SPACE, w: SPACE * 2, h: SPACE * 2 }]
		for (let i = 0; i < 4000; i++) {
			const index = p.floor(p.random(rects.length * 0.1))
			const r = rects[index]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			if (mw < 2 || mh < 2) continue
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
			rects.splice(index, 1)
		}

		const points = rects.map((r) => {
			rcol()
			rcol()
			rcol()
			return { x: r.x + r.w * 0.5, y: r.y + r.h * 0.5 }
		})
		const triangles = triangulatePoints(points)

		const des = p.random(1000)
		const det = p.random(0.0005)

		p.stroke(0, 220)
		p.strokeWeight(0.2)
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of triangles) {
			const cx = (a.x + b.x + c.x) * 3
			const cy = (a.y + b.y + c.y) * 3
			p.fill(getColor(p.noise(des + cx * det, des + cy * det) * 40))
			p.vertex(a.x, a.y)
			p.vertex(b.x, b.y)
			p.vertex(c.x, c.y)
		}
		p.endShape()

		// Transparent layers stay above the colored mesh
		p.translate(0, 0, 0.5)
		p.stroke(0, 80)
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of triangles) {
			if (p.random(1) < 0.2) continue
			p.fill(0, 40)
			p.vertex(a.x, a.y)
			p.fill(0, 0)
			p.vertex(b.x, b.y)
			p.vertex(c.x, c.y)
		}
		p.endShape()

		p.translate(0, 0, 0.5)
		p.stroke(0, 20)
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of triangles) {
			const cx = (a.x + b.x + c.x) / 3
			const cy = (a.y + b.y + c.y) / 3
			p.fill(255, 20)
			p.vertex(cx, cy)
			p.vertex(a.x, a.y)
			p.vertex(b.x, b.y)
			p.fill(0, 20)
			p.vertex(cx, cy)
			p.vertex(b.x, b.y)
			p.vertex(c.x, c.y)
		}
		p.endShape()

		p.noStroke()
		p.translate(0, 0, 6)
		for (const r of rects) {
			p.fill(rcol())
			p.ellipse(r.x, r.y, r.w * 0.2, r.h * 0.2, 16)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mante",
	})
}

new p5(sketch)
