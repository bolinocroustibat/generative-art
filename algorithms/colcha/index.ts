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
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		p.push()
		// Top-left origin, Y down
		p.translate(-p.width / 2, -p.height / 2)

		const cc = p.floor(p.random(6, 15))
		const ss = p.width / (cc + 1)
		const rows = Math.ceil(p.height / ss)
		p.noStroke()

		const desCol1 = p.random(1000)
		const detCol1 = (p.random(0.0005, 0.0018) * 0.5 * 960) / p.width
		const desCol2 = p.random(1000)
		const detCol2 = (p.random(0.0005, 0.0018) * 0.5 * 960) / p.width

		for (let j = -1; j <= rows; j++) {
			for (let i = -1; i <= cc; i++) {
				const xx = (i + 0.5 + p.random(-0.08, 0.08) * p.random(0.5, 1)) * ss
				const yy = (j + 0.5 + p.random(-0.08, 0.08) * p.random(0.5, 1)) * ss
				for (let k = 0; k < 3; k++) p.random()
				const div = p.floor(p.random(12, p.random(20, 120))) * 2
				const amp = p.random(2, 3.2)

				let c1 = getColor(
					p.noise(desCol1 + xx * detCol1, desCol1 + yy * detCol1) *
						colors.length *
						3,
				)
				let c2 = getColor(
					p.noise(desCol2 + xx * detCol2, desCol2 + yy * detCol2) *
						colors.length *
						3,
				)
				c1 = p.lerpColor(c1, p.color(0), p.random(0.1))
				c2 = p.lerpColor(c2, p.color(255), p.random(0.1))

				const dir = p.floor(p.random(2)) * 2 - 1
				const ax = p.random(0.1, 0.2) * p.PI
				const des = p.random(0.2, 0.4)
				for (let k = 0; k < div; k++) {
					const a = (p.TWO_PI / div) * k
					p.fill(k % 2 === 0 ? c1 : c2)
					p.push()
					p.translate(xx + ss * 0.5, yy + ss * 0.5)
					p.rotate(a * dir)
					p.rotateY(ax)
					p.arc(
						ss * des,
						0,
						ss * 0.5 * amp,
						ss * 0.5 * amp,
						p.PI * dir,
						p.PI + p.PI * dir,
						p.PIE,
						24,
					)
					p.pop()
				}
				p.random()
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "colcha",
	})
}

new p5(sketch)
