import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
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
		const c = p.color(getRandomColor(p, colors))
		c.setAlpha(alpha)
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#EF002C")
		p.push()
		const k = p.min(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)

		const ccc = p.floor(p.random(12, 69))
		const sss = SPACE / ccc
		p.noStroke()
		for (let j = 0; j < ccc; j++) {
			for (let i = 0; i < ccc; i++) {
				p.fill(255, p.random(255))
				p.rect(i * sss + 1, j * sss + 1, sss - 2, sss - 2, 2)
			}
		}

		p.strokeWeight(1)
		for (let i = 0; i < 80; i++) {
			const s = SPACE * p.random(0.2) * p.random(0.2, 1) * p.random(1) * 3
			const x = p.random(s, SPACE - s)
			const y = p.random(s, SPACE - s)
			let ss = s
			let as = s
			p.noStroke()
			while (ss > s * 0.1) {
				as = ss
				ss *= p.random(0.4, 0.9)
				const rnd = p.floor(p.random(3))
				p.stroke(0)
				if (p.random(1) < 0.5) p.noStroke()
				if (rnd === 0) {
					p.fill(rcol())
					p.ellipse(x, y, as, as)
				}
				// Every branch but 1 also draws the wide-gap arcs
				const thin = rnd === 1
				p.fill(rcol(p.random(250)))
				const sub = p.floor(p.random(3, 17))
				const ang = p.random(p.TWO_PI)
				const bb = thin ? p.random(0.06) : p.random(0.35, 0.46)
				let amp = p.TWO_PI
				if (p.random(1) < 0.5) amp = p.random(p.TWO_PI)
				const da = amp / sub
				for (let j = 0; j < sub; j++) {
					p.arc(x, y, as, as, ang + (j + bb) * da, ang + (j + 1 - bb) * da)
				}
			}
			p.fill(rcol())
			p.ellipse(x, y, s * 0.05, s * 0.05)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "maja",
	})
}

new p5(sketch)
