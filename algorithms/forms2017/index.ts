import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960 and drew a new composition every 30 frames
const REF = 960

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

	p.draw = (): void => {
		if (p.frameCount % 30 === 0) {
			seed = p.floor(p.random(999999))
			generate()
		}
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / REF
		const W = p.width / unit
		const H = p.height / unit

		p.background(rcol())
		p.push()
		p.scale(unit)
		p.rectMode(p.CORNER)
		// Processing's default fill, used by the grids until another shape sets one
		p.fill(255)

		const diag = p.dist(0, 0, W, H)
		const cc = p.floor(p.random(8, p.random(8, 30)))
		for (let c = 0; c < cc; c++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = p.random(60, 260)
			const a = p.random(p.TWO_PI)
			const rnd = p.floor(p.random(3))
			if (rnd === 0) {
				p.stroke(rcol())
				p.strokeWeight(s)
				p.strokeCap(p.SQUARE)
				p.line(x, y, x + p.cos(a) * diag, y + p.sin(a) * diag)
				p.noStroke()
				p.fill(rcol())
				p.ellipse(x, y, s, s)
			} else if (rnd === 1) {
				const c1 = rcol()
				let c2 = rcol()
				for (let k = 0; k < 100 && c1 === c2; k++) c2 = rcol()
				p.noStroke()
				p.fill(c1)
				p.arc(x, y, s, s, a - 0.01, a + p.PI + 0.01, p.OPEN)
				p.fill(c2)
				p.arc(x, y, s, s, a + p.PI, a + p.PI * 2)
			} else {
				const ccc = p.floor(p.random(2, 16))
				const ss = p.random(80, p.random(200, 500))
				const d = (ss / ccc) * p.random(0.1, 0.4)
				const des = ss / ccc
				const dx = -ss * 0.5
				const dy = -ss * 0.5
				const rec = p.random(1) < 0.5
				p.noStroke()
				p.push()
				p.translate(x, y)
				p.rotate(p.HALF_PI * 0.5 * p.floor(p.random(4)))
				// The original loops over cc (the shape count), not ccc
				for (let j = 0; j < cc; j++) {
					for (let i = 0; i < cc; i++) {
						if (rec) {
							p.push()
							p.translate(dx + i * des, dy + j * des)
							p.rotate(p.PI * 0.25)
							p.rect(0, 0, d, d)
							p.pop()
						} else p.ellipse(dx + i * des, dy + j * des, d, d)
					}
				}
				p.pop()
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "forms2017",
	})
}

new p5(sketch)
