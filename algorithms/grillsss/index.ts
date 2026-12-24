import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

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

	const rcol = (alpha = 255): p5.Color => {
		const c = p.color(colors[p.floor(p.random(colors.length))])
		c.setAlpha(alpha)
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		const s = p.max(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * s) / 2, (p.height - SPACE * s) / 2)
		p.scale(s)
		p.strokeWeight(1)

		const cc = p.floor(p.random(40, 120) * 0.5)
		const dd = SPACE / (cc + 2)

		p.fill(rcol())
		p.noStroke()
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				let ss = dd * 0.12 * 2
				if (p.random(1) < 0.5) continue
				if (p.random(1) < 0.08) ss *= 4
				p.ellipse(dd * (i + 1.5), dd * (j + 1.5), ss, ss)
			}
		}

		p.stroke(rcol())
		for (let i = 0; i < cc; i++) {
			let x1 = dd * (p.floor(p.random(cc)) + 1.5)
			let y1 = dd * (p.floor(p.random(cc)) + 1.5)
			const x2 = dd * (p.floor(p.random(cc)) + 1.5)
			const y2 = dd * (p.floor(p.random(cc)) + 1.5)
			if (p.random(1) < 0.4) x1 = x2
			else y1 = y2
			p.line(x1, y1, x2, y2)
		}

		p.rectMode(p.CENTER)
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const xx = dd * (i + 1.5)
				const yy = dd * (j + 1.5)
				let ss = dd * 0.12
				if (p.random(1) < p.random(0.03)) continue

				p.noStroke()
				p.fill(0)
				if (p.random(1) < 0.08) ss *= 4
				p.ellipse(xx, yy, ss, ss)

				if (p.random(1) < 0.016) {
					p.ellipse(xx + 0.5, yy + 0.5, ss * 10, ss * 10)
					p.fill(250)
					p.ellipse(xx, yy, ss, ss)
				}
				if (p.random(1) < 0.01) {
					p.fill(0, 10)
					p.ellipse(xx, yy, ss * 20, ss * 20)
				}
				if (p.random(1) < 0.08) {
					p.fill(0, 20)
					p.ellipse(xx, yy, ss * 2, ss * 2)
				}
				if (p.random(1) < 0.01) {
					p.fill(rcol())
					const sss = dd * p.floor(p.random(2, 10))
					p.noStroke()
					p.rect(xx - 0.5, yy - 0.5, sss, sss)
				}
				if (p.random(1) < 0.01) {
					p.noFill()
					p.stroke(0, 80)
					const sss = dd * p.floor(p.random(2, 10))
					p.ellipse(xx - 0.5, yy - 0.5, sss, sss)
				}
			}
		}
		p.rectMode(p.CORNER)

		const bb = p.random(20, 50)
		p.noStroke()
		const points: { x: number; y: number }[] = []
		for (let i = 0; i < 90; i++) {
			const ss = p.floor(p.random(10, p.random(20, 50))) * 10
			let xx = p.random(bb + ss * 0.5, SPACE - bb - ss * 0.5)
			let yy = p.random(bb + ss * 0.5, SPACE - bb - ss * 0.5)
			xx -= xx % 10
			yy -= yy % 10
			const col = rcol()
			p.random(40, 50)
			p.fill(col)
			if (p.random(1) < 0.2) p.ellipse(xx, yy, ss * 0.5, ss * 0.5)
			p.fill(255, 180)
			p.ellipse(xx, yy, ss * 0.11, ss * 0.11)
			p.fill(rcol())
			p.ellipse(xx, yy, ss * 0.1, ss * 0.1)
			p.fill(rcol())
			p.ellipse(xx, yy, ss * 0.02, ss * 0.02)
			points.push({ x: xx, y: yy })
		}

		for (let i = 0; i < 20; i++) {
			const p1 = points[p.floor(p.random(points.length))]
			const p2 = points[p.floor(p.random(points.length))]
			p.noFill()
			p.stroke(rcol())
			lineNoise(p1.x, p1.y, p2.x, p2.y)
		}
		p.pop()
	}

	// A noise-driven walk, rotated and stretched so it joins the two points
	const lineNoise = (x1: number, y1: number, x2: number, y2: number): void => {
		const lar = p.floor(p.dist(x1, y1, x2, y2))
		const newAng = p.atan2(y2 - y1, x2 - x1)
		let ix = 0
		let iy = 0
		const det = p.random(0.01)
		const des = p.random(1000)
		const pts: p5.Vector[] = [p.createVector(ix, iy)]
		for (let k = 0; k < lar; k++) {
			const ang =
				(simplexNoise(des + ix * det, des + iy * det) * 2 - 1) * p.PI * 3.8
			ix += p.cos(ang)
			iy += p.sin(ang)
			pts.push(p.createVector(ix, iy))
		}
		const first = pts[0]
		const last = pts[pts.length - 1]
		const ang = p.atan2(last.y - first.y, last.x - first.x)
		const dis = first.dist(last)
		for (const v of pts) {
			v.rotate(-ang + newAng)
			if (dis > 0) v.mult(lar / dis)
		}
		p.strokeWeight(p.random(1, p.random(1, 6)))
		for (let k = 0; k + 1 < pts.length; k += 2) {
			p.line(x1 + pts[k].x, y1 + pts[k].y, x1 + pts[k + 1].x, y1 + pts[k + 1].y)
		}
		p.strokeWeight(1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "grillsss",
	})
}

new p5(sketch)
