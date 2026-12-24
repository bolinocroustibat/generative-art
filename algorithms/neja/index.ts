import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas. WEBGL keeps per-vertex gradients.
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		// Flat 2D layering: later shapes always cover earlier ones
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	p.draw = (): void => {
		if (p.frameCount % 360 === 0) generate()
	}

	const rcol = (): p5.Color => p.color(getRandomColor(p, colors))
	const withAlpha = (c: p5.Color, a: number): p5.Color => {
		const out = p.color(c)
		out.setAlpha(a)
		return out
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(rcol())
		p.translate(-p.width / 2, -p.height / 2)
		const sc = p.max(p.width, p.height) / SPACE
		p.scale(sc)
		const width = p.width / sc
		const height = p.height / sc
		p.rectMode(p.CENTER)

		const desBor = p.random(10000)
		const detBor = p.random(0.001)
		p.random(6)
		let grid = 60
		p.random(-1, 1)
		p.random(-1, 1)
		const dx = 8
		const dy = 8

		p.noStroke()
		for (let i = 0; i < 600; i++) {
			let xx = p.random(width + grid)
			let yy = p.random(height + grid)
			const s = grid * 2 ** p.floor(p.random(5))
			xx -= xx % (grid * 0.5)
			yy -= yy % (grid * 0.5)
			const noi = simplexNoise(desBor + xx * detBor, desBor + yy * detBor)
			const ss = s - 2 * Math.trunc(noi * 10)
			p.push()
			if (p.random(1) < 0.4) p.translate(dx, dy)

			p.fill(0, 40)
			p.rect(xx + dx, yy + dy, ss, ss)

			if (p.random(1) < 0.2) {
				const col = rcol()
				p.beginShape()
				let ang = p.PI * (p.random(1) < 0.5 ? 0.75 : 1.75)
				if (p.random(1) < 0.5) {
					p.fill(withAlpha(col, 50))
					p.vertex(xx, yy)
					p.vertex(xx + s, yy + s)
					p.fill(withAlpha(col, 0))
					p.vertex(xx + s + p.cos(ang) * s * 5, yy + s + p.sin(ang) * s * 5)
					p.vertex(xx + p.cos(ang) * s * 5, yy + p.sin(ang) * s * 5)
				} else {
					ang += p.HALF_PI
					p.fill(withAlpha(col, 50))
					p.vertex(xx + s, yy)
					p.vertex(xx, yy + s)
					p.fill(withAlpha(col, 0))
					p.vertex(xx + p.cos(ang) * s * 5, yy + s + p.sin(ang) * s * 5)
					p.vertex(xx + s + p.cos(ang) * s * 5, yy + p.sin(ang) * s * 5)
				}
				p.endShape(p.CLOSE)
			}

			if (p.random(1) < 0.4) {
				p.fill(rcol())
				p.rect(xx, yy, ss, ss)
			} else {
				p.beginShape()
				p.fill(withAlpha(rcol(), p.random(120, 255)))
				p.vertex(xx, yy)
				p.vertex(xx + s, yy)
				p.fill(withAlpha(rcol(), p.random(120, 255)))
				p.vertex(xx + s, yy + s)
				p.vertex(xx, yy + s)
				p.endShape(p.CLOSE)
			}

			p.noStroke()
			p.fill(withAlpha(rcol(), 250))
			p.ellipse(xx, yy, ss * 0.1, ss * 0.1)
			p.pop()
		}

		grid = 30
		for (let i = 0; i < 20; i++) {
			let x = p.random(width + grid)
			let y = p.random(height + grid)
			const ss = grid * 0.5 * p.floor(p.random(1, 5))
			x -= x % ss
			y -= y % ss
			if (p.random(1) < 0.2) {
				x += dx
				y += dy
			}
			p.noStroke()
			if (p.random(1) < 0.04) {
				p.fill(withAlpha(rcol(), 40))
				p.rect(x, y, ss, ss)
			}
			const s = p.random(24) * p.random(0.2, 1) ** 1.2
			p.fill(rcol())
			p.rect(x, y, s, s)
			if (p.random(1) < 0.1) {
				p.stroke(withAlpha(rcol(), 240))
				p.noFill()
				p.rect(x, y, ss * 4, ss * 4)
				p.noStroke()
				p.fill(withAlpha(rcol(), 40))
				p.rect(x, y, ss * 4 - 5, ss * 4 - 5)
				p.fill(rcol())
				p.ellipse(x, y, ss * 0.5, ss * 0.5)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "neja",
	})
}

new p5(sketch)
