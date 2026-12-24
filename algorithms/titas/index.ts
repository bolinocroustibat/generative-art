import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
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
		seed = p.floor(p.random(99999))
		generate()
	}

	const getColor = (v: number): p5.Color => {
		const value = Math.abs(v) % colors.length
		const c1 = p.color(colors[Math.floor(value) % colors.length])
		const c2 = p.color(colors[Math.floor(value + 1) % colors.length])
		return p.lerpColor(c1, c2, (value % 1) ** 1.8)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)

		// Drawn in a space where the short side of the canvas is 960 units
		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit
		p.scale(unit)
		p.noStroke()

		const dc = p.random(0.004)
		const ds = p.random(0.004)
		const cc = p.floor((30000 * w) / 960)
		for (let i = 0; i < cc; i++) {
			const x = p.random(w)
			const y = h * (i / cc)
			const s =
				p.random(4) *
				p.random(1) *
				(p.random(1, 1.4) + p.noise(x * ds, y * ds) * 4)
			const c = getColor(p.noise(x * dc, y * dc) * colors.length * 2)
			p.fill(p.red(c), p.green(c), p.blue(c), p.random(90) * p.random(2))
			p.push()
			p.translate(x, y)
			const ww = s * 0.4 * p.random(p.random(1, 8))
			const hh = s * p.random(6) * p.random(1, p.random(p.random(12)))
			p.rotate(p.PI * p.random(-0.08, 0.08) * p.random(1))
			if (p.random(1) < 0.6) p.rect(-ww * 0.5, -hh * 0.5, ww, hh)
			else p.rect(-hh * 0.5, -ww * 0.5, hh, ww)
			p.pop()
		}
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999))
			generate()
		},
		algorithmName: "titas",
	})
}

new p5(sketch)
