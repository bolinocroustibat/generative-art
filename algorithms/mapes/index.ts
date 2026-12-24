import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a space whose short side is 960, scaled to the canvas.
const BASE = 960
let W = BASE
let H = BASE

const sketch = (p: p5) => {
	let seed: number
	let palette: string[] = []
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		palette = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const withAlpha = (hex: string, alpha: number): p5.Color => {
		const c = p.color(hex)
		c.setAlpha(alpha)
		return c
	}

	const snap = (v: number, grid: number): number => v - (v % grid)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// A random subset of the palette, repeats allowed
		colors = palette
		const subset: string[] = []
		const count = p.floor(p.random(3, 6))
		for (let i = 0; i < count; i++) subset.push(rcol())
		colors = subset

		p.push()
		p.resetMatrix()
		p.background(rcol())
		const k = p.min(p.width, p.height) / BASE
		W = p.width / k
		H = p.height / k
		p.scale(k)
		p.blendMode(p.BLEND)
		p.noStroke()
		p.rectMode(p.CENTER)

		let grid = 10
		for (let i = 0; i < 600; i++) {
			const x = snap(p.random(W + grid), grid)
			const y = snap(p.random(H + grid), grid)
			const s = 2 ** p.floor(p.random(1, p.random(2, 4)))
			p.fill(rcol())
			p.rect(x, y, s, s)
		}

		grid = 40
		for (let i = 0; i < 100; i++) {
			const x = snap(p.random(W + grid), grid)
			const y = snap(p.random(H + grid), grid)
			const s = grid * p.random(1) * p.random(1) * p.random(1) * 0.6
			p.fill(rcol())
			p.ellipse(x, y, s, s)
			if (p.random(1) < 0.1) {
				p.fill(withAlpha(rcol(), 50))
				p.ellipse(x, y, s * 4, s * 4)
			}
		}

		for (let i = 0; i < 100; i++) {
			const x = snap(p.random(W + grid), grid) + grid * 0.5
			const y = snap(p.random(H + grid), grid) + grid * 0.5
			const s = grid * p.random(0.8, 1) * 0.9
			p.fill(rcol())
			p.rect(x, y, s, s)
		}

		for (let pass = 0; pass < 2; pass++) {
			for (let i = 0; i < 100; i++) {
				let x1 = snap(p.random(W + grid), grid)
				let y1 = snap(p.random(H + grid), grid)
				const x2 = snap(p.random(W + grid), grid)
				const y2 = snap(p.random(H + grid), grid)
				if (p.random(1) < 0.5) x1 = x2
				else y1 = y2
				p.stroke(rcol())
				p.line(x1, y1, x2, y2)
			}
		}

		// Black flow-field strands
		p.noStroke()
		rcol()
		{
			const det = p.random(0.001)
			const des = p.random(1000)
			p.fill(0)
			for (let i = 0; i < 1000; i++) {
				let x = p.random(W)
				let y = p.random(H)
				p.beginShape()
				for (let k = 0; k < 120; k++) {
					const a = simplexNoise(des + x * det, des + y * det) * p.TWO_PI * 2
					x += p.cos(a)
					y += p.sin(a)
					p.vertex(x, y)
				}
				p.endShape()
			}
		}

		for (let i = 0; i < 200; i++) {
			let x1 = p.random(W + grid)
			let y1 = p.random(H + grid)
			let x2 = x1 + p.random(-150, 150)
			let y2 = y1 + p.random(-150, 150)
			x1 = snap(x1, grid)
			y1 = snap(y1, grid)
			x2 = snap(x2, grid)
			y2 = snap(y2, grid)

			const lar = p.floor(p.dist(x1, y1, x2, y2))
			let ix = 0
			let iy = 0
			const det = p.random(0.1)
			const des = p.random(1000)
			const points: p5.Vector[] = [p.createVector(ix, iy)]
			for (let k = 0; k < lar; k++) {
				const ang =
					(p.noise(des + ix * det, des + iy * det) * 2 - 1) * p.PI * 3.8
				ix += p.cos(ang)
				iy += p.sin(ang)
				points.push(p.createVector(ix, iy))
			}
			const first = points[0]
			const last = points[points.length - 1]
			const ang = p.atan2(last.y - first.y, last.x - first.x)
			const dis = first.dist(last)
			const factor = dis > 0 ? lar / dis : 1
			for (const pt of points) {
				pt.rotate(-ang)
				pt.mult(factor)
			}

			p.noStroke()
			p.fill(rcol())
			p.beginShape()
			for (const pt of points) p.vertex(x1 + pt.x, y1 + pt.y)
			p.endShape()

			if (p.random(1) < 0.5) x1 = x2
			else y1 = y2
			p.stroke(0)
			p.line(x1, y1, x2, y2)
		}

		const gg = grid / 4
		const detPass = p.random(0.01)
		for (let j = 0; j < W; j += gg) {
			for (let i = 0; i < H; i += gg) {
				if (p.random(1) < 0.001 || p.noise(i * detPass, j * detPass) > 0.55)
					continue
				if (p.random(1) < 0.1) p.fill(255)
				else p.fill(0)
				p.rect(i, j, gg * 0.08, gg * 0.08)
			}
		}

		const nodes: p5.Vector[] = []
		for (let i = 0; i < 40; i++) {
			const x = snap(p.random(W + grid), grid) + grid * 0.5
			const y = snap(p.random(H + grid), grid) + grid * 0.5
			const s = grid * 2
			nodes.push(p.createVector(x, y))
			p.noStroke()
			p.fill(withAlpha(rcol(), 30))
			p.ellipse(x, y, s, s)
			p.ellipse(x, y, s * 0.95, s * 0.95)
			p.fill(255)
			p.ellipse(x, y, s * 0.1, s * 0.1)
		}

		for (let j = 0; j < nodes.length; j++) {
			for (let i = j + 1; i < nodes.length; i++) {
				p.stroke(rcol())
				if (nodes[j].dist(nodes[i]) < 100) {
					p.line(nodes[j].x, nodes[j].y, nodes[i].x, nodes[i].y)
				}
			}
		}

		p.noStroke()
		for (let i = 0; i < 100; i++) {
			const x = snap(p.random(W + grid), grid) + grid * 0.5
			const y = snap(p.random(H + grid), grid) + grid * 0.5
			const s = grid * 0.1
			p.fill(rcol())
			p.rect(x, y, s, s)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mapes",
	})
}

new p5(sketch)
