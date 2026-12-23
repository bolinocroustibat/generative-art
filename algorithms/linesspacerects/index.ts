import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// Stand-in for Processing's millis() * 0.001 when generate() ran
		const time = p.random(0.5, 3)
		// Processing sketch was 960 x 960
		const unit = p.min(p.width, p.height) / 960
		const size = 30 * unit

		p.push()
		// The original rotates around the top-left corner, then moves to the center
		p.translate(-p.width / 2, -p.height / 2)
		p.rotateX(time * p.random(-0.1, 0.1))
		p.rotateY(time * p.random(-0.1, 0.1))
		p.rotateZ(time * p.random(-0.1, 0.1))
		p.translate(p.width / 2, p.height / 2, 0)

		p.rectMode(p.CENTER)
		p.noFill()
		let ic = p.random(1)
		const dc = p.random(0.003)
		for (let c = 0; c < 4; c++) {
			for (let i = 0; i < 20; i++) {
				p.push()
				for (let j = 0; j < 10; j++) {
					const des = size * p.floor(p.random(1, 5)) ** 2
					let dx = p.floor(p.random(2)) * 2 - 1
					let dy = p.floor(p.random(2)) * 2 - 1
					let dz = p.floor(p.random(2)) * 2 - 1
					if (p.random(1) < 0.3333) {
						dy = 0
						dz = 0
					} else if (p.random(1) < 0.5) {
						dx = 0
						dz = 0
					} else {
						dx = 0
						dy = 0
					}

					p.rotateX(dx * p.HALF_PI)
					p.rotateY(dy * p.HALF_PI)
					p.rotateZ(dz * p.HALF_PI)

					ic += dc

					const rot = p.random(0.8)
					const step = 4 * unit
					for (let k = size * 0.5; k < des - size * 0.5; k += step) {
						p.stroke(withAlpha(getColor(ic + (dc * k) / unit), 200))
						p.push()
						p.translate(k, 0, 0)
						p.rotateY(p.HALF_PI)
						p.rotateZ(j * rot)
						p.rect(0, 0, size * 0.1, size * 0.1)
						p.pop()
					}
					p.stroke(withAlpha(rcol(), 140))
					p.line(0, 0, 0, des, 0, 0)
					p.translate(des, 0, 0)
				}
				p.pop()
			}
		}
		p.pop()
	}

	// Palette position from the fractional part of v, spread over the whole palette
	const getColor = (v: number): p5.Color =>
		getInterpolatedColor(p, colors, (Math.abs(v) % 1) * colors.length)

	const withAlpha = (col: p5.Color, alpha: number): p5.Color => {
		const c = p.color(p.red(col), p.green(col), p.blue(col))
		c.setAlpha(alpha)
		return c
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "linesspacerects",
	})
}

new p5(sketch)
