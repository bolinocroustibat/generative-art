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
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		p.push()
		// Processing origin at the top-left
		p.translate(-p.width / 2, -p.height / 2)

		const size = p.min(p.width, p.height)
		const unit = size / 960
		const cc = p.floor(p.random(4, 13))
		const ss = size / (cc + 1)
		const rr = ss * 0.5
		// Center the square grid on any canvas
		p.translate((p.width - size) / 2, (p.height - size) / 2)

		p.noStroke()
		for (let j = 0; j < cc - 1; j++) {
			for (let i = 0; i < cc - 1; i++) {
				const xx = (i + 1) * ss
				const yy = (j + 1) * ss
				const rnd = p.floor(p.random(4))
				p.fill(rcol())
				if (rnd === 0) p.rect(xx, yy, ss, ss)
				if (rnd === 1) p.ellipse(xx + rr, yy + rr, ss, ss, 64)
			}
		}

		p.strokeWeight(2 * unit)
		p.strokeCap(p.SQUARE)
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const xx = (i + 1) * ss
				const yy = (j + 1) * ss
				const rnd = p.floor(p.random(3))
				p.stroke(rcol())
				p.fill(rcol())
				if (rnd === 0) {
					p.noStroke()
					p.ellipse(xx, yy, ss, ss, 64)
				}
				if (p.random(1) < 0.6) {
					const a1 = p.floor(p.random(4)) * p.HALF_PI
					const a2 = a1 + p.floor(p.random(4)) * p.HALF_PI
					p.noFill()
					// Processing draws nothing when both angles match
					if (a2 > a1) p.arc(xx, yy, ss, ss, a1, a2, p.OPEN)
				}
				if (rnd === 2) {
					p.beginShape()
					p.vertex(xx - rr, yy)
					p.vertex(xx, yy - rr)
					p.vertex(xx + rr, yy)
					p.vertex(xx, yy + rr)
					p.endShape(p.CLOSE)
				}

				if (p.random(1) < 0.2) {
					p.rect(xx - rr, yy - rr, ss, ss)
				}

				if (p.random(1) < 0.9) {
					if (p.random(1) < 0.6) p.line(xx + rr, yy, xx, yy)
					if (p.random(1) < 0.6) p.line(xx, yy + rr, xx, yy)
					if (p.random(1) < 0.6) p.line(xx - rr, yy, xx, yy)
					if (p.random(1) < 0.6) p.line(xx, yy - rr, xx, yy)
				}

				if (p.random(1) < 0.4) {
					p.fill(rcol())
					p.rect(xx - rr * 0.5, yy - rr * 0.5, rr, rr)
				}

				p.fill(rcol())
				p.ellipse(xx, yy, ss * 0.05, ss * 0.05)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mmggmm",
	})
}

new p5(sketch)
