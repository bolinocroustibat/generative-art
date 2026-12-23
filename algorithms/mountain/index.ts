import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const alpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		// The original canvas was 960 px: keep its noise scale and step length
		const unit = p.min(p.width, p.height) / 960

		const cc = 30
		const cg = 10
		const gs = p.width / (cc * cg)

		const bb = 0
		const tw = p.width - bb * 2
		const th = p.height - bb * 2
		const ss = th / cc

		p.stroke(0, 120)
		p.strokeWeight(unit)
		for (let j = 0; j < p.height; j += gs) {
			for (let i = 0; i < p.width; i += gs) {
				p.point(i, j)
			}
		}

		p.stroke(0, 40)
		p.fill(255, 4)
		p.rect(bb - 2 * unit, bb - 2 * unit, tw + 4 * unit, th + 4 * unit)
		p.noFill()
		let det = p.random(0.01)
		for (let i = 0; i < cc; i++) {
			p.stroke(0, 40)
			p.fill(255, p.random(8))
			p.rect(bb, bb + ss * i, tw, ss)
			p.line(bb, bb + (i + 0.5) * ss, p.width - bb, bb + (i + 0.5) * ss)

			const mountain: [number, number][] = []
			let lx = bb
			let ly = bb + (i + 0.5) * ss
			det *= p.random(0.99, 1.01)
			while (lx < p.width - bb) {
				const ang = p.map(
					p.noise((lx / unit) * det, (ly / unit) * det),
					0,
					1,
					p.PI * 1.5,
					p.PI * 2.5,
				)
				lx += p.cos(ang) * unit
				ly += p.sin(ang) * unit
				mountain.push([lx, ly])
			}

			p.noStroke()
			p.fill(alpha(rcol(), 220))
			p.beginShape()
			p.vertex(bb, p.height - bb)
			for (const [x, y] of mountain) {
				p.vertex(x, p.constrain(y, bb, p.height - bb))
			}
			p.vertex(p.width - bb, p.height - bb)
			p.endShape()

			p.fill(alpha(rcol(), 20))
			p.beginShape()
			p.vertex(bb, bb)
			for (const [x, y] of mountain) {
				p.vertex(x, p.constrain(y, bb, p.height - bb))
			}
			p.vertex(p.width - bb, bb)
			p.endShape()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mountain",
	})
}

new p5(sketch)
