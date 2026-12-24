import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas.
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

	const getColor = (v: number, alpha = 255): p5.Color => {
		const c = getInterpolatedColor(p, colors, v)
		c.setAlpha(alpha)
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		p.background(
			p.lerpColor(p.color(0), getColor(p.random(colors.length)), p.random(0.1)),
		)

		p.push()
		const view = p.max(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * view) / 2, (p.height - SPACE * view) / 2)
		p.scale(view)

		p.stroke(255, 140)
		for (let j = 0; j <= SPACE; j += 10) {
			for (let i = 0; i <= SPACE; i += 10) {
				p.point(i, j)
			}
		}

		p.noStroke()
		for (let i = 0; i < 30; i++) {
			let x = SPACE * p.random(-0.2, 1.2)
			let y = SPACE * p.random(-0.2, 1.2)
			const scale = p.random(0.6, 2)
			const minSize = SPACE * p.random(0.04, 0.2) * scale
			const maxSize = SPACE * p.random(0.04, 0.2) * scale
			const des1 = p.random(10000)
			const det1 = p.random(0.001)
			const des2 = p.random(10000)
			const det2 = p.random(0.001)
			const ic = p.random(100)
			const dc = p.random(0.022) * p.random(1) * p.random(1)
			const da = p.random(-1, 1) * p.random(0.012, 0.02)

			const cc = 1200
			const ccc = p.floor(p.random(2, 10))
			const dd = p.TWO_PI / ccc
			const ia = p.random(p.TWO_PI)
			const rrr = p.random(0.2)

			for (let j = 0; j < cc; j++) {
				const a = p.noise(des1 + x * det1, des1 + y * det1) * 2 * p.TWO_PI
				const amp = 0.5 + p.sin((j * p.PI) / cc) ** 2 * 0.5
				const s =
					0.3 *
					p.lerp(minSize, maxSize, p.noise(des2 + x * det2, des2 + y * det2)) *
					amp
				p.fill(getColor(ic + dc * j, 250))
				p.ellipse(x, y, s, s)
				x += p.cos(a) * 0.4 * scale
				y += p.sin(a) * 0.4 * scale

				if (p.random(1) < 0.1) {
					const a2 = p.random(p.TWO_PI)
					const xx = x + p.cos(a2) * s
					const yy = y + p.sin(a2) * s
					p.stroke(getColor(ic + dc * j, 120))
					p.strokeWeight(s * 0.02)
					p.line(xx, yy, x, y)
					p.noStroke()
					p.ellipse(xx, yy, s * 0.16, s * 0.16)
				}
				p.strokeWeight(1)

				p.fill(getColor(ic + dc * j + 2, 240))
				for (let k = 0; k < ccc; k++) {
					const aa = ia + dd * k + da * j
					const r = s * (1 - rrr * 0.5) * 2 * scale
					p.ellipse(x + p.cos(aa) * r, y + p.sin(aa) * r, s * rrr, s * rrr)
				}
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bab",
	})
}

new p5(sketch)
