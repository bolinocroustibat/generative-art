import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Little faces inside radiating halos over a starfield, drawn in a 960 x 960 space
// scaled to cover the canvas.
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

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const withAlpha = (col: string, alpha: number): string => {
		const c = p.color(col)
		return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`
	}

	// Annular sector between diameters s1 and s2, fading from alp1 inside to alp2 outside
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: string,
		alp1: number,
		alp2: number,
	): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r2 <= 0) return
		const grad = ctx.createRadialGradient(x, y, r1, x, y, r2)
		grad.addColorStop(0, withAlpha(col, alp1))
		grad.addColorStop(1, withAlpha(col, alp2))
		ctx.fillStyle = grad
		ctx.beginPath()
		ctx.arc(x, y, r2, a1, a2)
		ctx.arc(x, y, r1, a2, a1, true)
		ctx.closePath()
		ctx.fill()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const k = p.max(p.width, p.height) / 960
		p.push()
		p.translate((p.width - 960 * k) / 2, (p.height - 960 * k) / 2)
		p.scale(k)
		const W = 960
		const H = 960

		for (let i = 0; i < 10000; i++) {
			const c = p.color(rcol())
			c.setAlpha(p.random(200))
			p.stroke(c)
			p.point(p.random(W), p.random(H))
		}

		p.rectMode(p.CENTER)
		p.noStroke()
		const des = 5

		for (let i = 0; i < 400; i++) {
			let x = p.random(W + des)
			let y = p.random(H + des)
			const s =
				p.random(520) *
				p.random(1) *
				p.random(1 * p.random(1)) *
				p.random(0.5, 1)
			x -= x % des
			y -= y % des

			const ddd = p.floor(p.random(28, 65))
			const da = p.TWO_PI / ddd
			for (let j = 0; j < ddd; j++) {
				p.fill(rcol())
				arc2(x, y, s, s * 2, j * da, j * da + da * 0.8, rcol(), 200, 0)
			}

			p.noStroke()
			p.fill(rcol())
			p.ellipse(x, y, s, s)

			let a1 = p.random(p.TWO_PI)
			let amp = p.random(0.012) * 0.6
			arc2(x, y, s, s * 12, a1 - amp * 0.5, a1 + amp * 0.5, rcol(), 255, 0)

			a1 = p.random(p.TWO_PI)
			amp = p.random(0.012) * 4

			arc2(x, y, s, s * 8, 0, p.TWO_PI, rcol(), p.random(28) * p.random(1), 0)
			arc2(
				x,
				y,
				s * 0.4,
				s,
				0,
				p.TWO_PI,
				"#000000",
				p.random(50, 100) * p.random(1),
				0,
			)
			arc2(
				x,
				y,
				s * 0.4,
				s * 0.6,
				0,
				p.TWO_PI,
				"#000000",
				p.random(30, 40) * p.random(1),
				0,
			)

			const div = p.floor(p.random(8, 20))
			p.fill(rcol())
			for (let j = 0; j < div; j++) {
				p.push()
				p.translate(x, y)
				p.rotate((j * p.PI) / div)
				p.ellipse(0, 0, s * 0.5, s * 0.09)
				p.pop()
			}

			const inv = p.random(1) < 0.5

			p.fill(rcol())
			p.ellipse(x, y, s * 0.4, s * 0.4)
			p.fill(inv ? 255 : 0)
			p.ellipse(x, y, s * 0.32, s * 0.32)

			p.fill(inv ? 0 : 255)
			const dd = s * p.random(0.02, 0.12)
			const ss = s * p.random(0.02, 0.03)
			p.ellipse(x - dd, y - dd * 0.2, ss, ss)
			p.ellipse(x + dd, y - dd * 0.2, ss, ss)

			const d1 = dd * p.random(0.6, 0.9) * 0.8
			const d2 = dd * p.random(0.6, 0.9) * 0.8
			p.noFill()
			p.stroke(inv ? 0 : 255)
			p.strokeWeight(s * 0.006)

			if (p.random(1) < 0.4) {
				p.arc(x, y + dd * 0.1, d1, d2, 0, p.PI)
			} else {
				p.arc(x, y + dd * 0.1 + d2 * 0.5, d1, d2, p.PI, p.TWO_PI)
			}

			p.noStroke()
			p.fill(0, 20)
			p.ellipse(x, y + s * 0.3, s * 0.3, s * 0.05)

			p.stroke(inv ? 255 : 0)
			p.line(x - dd * 0.8, y + s * 0.1, x - dd * 0.8, y + s * 0.3)
			p.line(x + dd * 0.8, y + s * 0.1, x + dd * 0.8, y + s * 0.3)
		}
		p.strokeWeight(1)

		p.noStroke()
		for (let i = 0; i < 100; i++) {
			let x = p.random(W + des)
			let y = p.random(H + des)
			x -= x % (des * 0.5)
			y -= y % (des * 0.5)
			const s = p.random(4)
			const cc = p.floor(p.random(100) * p.random(1))
			for (let j = 0; j < cc; j++) {
				p.fill(rcol())
				p.rect(x + j * s * 0.25, y, s, s)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "popo",
	})
}

new p5(sketch)
