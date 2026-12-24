import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, v % 1)
	}

	const rgba = (c: p5.Color, alpha: number): string =>
		`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(10)
		const unit = p.min(p.width, p.height) / SPACE
		p.scale(unit)
		const width = p.width / unit
		const height = p.height / unit
		// Same density on any aspect ratio
		const count = p.round((100 * width * height) / (SPACE * SPACE))

		const det1 = p.random(0.005)
		const des1 = p.random(10000)
		const det2 = p.random(0.005)
		const des2 = p.random(10000)

		p.noStroke()
		for (let i = 0; i < count; i++) {
			let x = p.random(-80, width + 80)
			let y = p.random(-80, height + 80)
			x -= x % 40
			y -= y % 40

			p.fill(getRandomColor(p, colors))
			p.push()
			p.translate(x, y)
			p.rotate(p.HALF_PI * p.floor(p.random(8)))
			const w = 4 * p.floor(2 ** p.floor(p.random(2, p.random(4))))
			const h = 200

			const c1 = getColor(
				p.noise(des1 + x * det1, des1 + y * det1) * colors.length * 2,
			)
			const c2 = getColor(
				p.noise(des2 + x * det2, des2 + y * det2) * colors.length * 2,
			)

			const sub = 20 * p.floor(p.random(1, 5))
			for (let j = 0; j < sub; j++) {
				const h1 = p.map(j, 0, sub, -h, h)
				const h2 = p.map(j + 0.8, 0, sub, -h, h)
				// Opaque first color at the top edge fading to the translucent second color
				const gradient = ctx.createLinearGradient(0, h1, 0, h2)
				gradient.addColorStop(0, rgba(c1, 255))
				gradient.addColorStop(1, rgba(c2, 80))
				ctx.fillStyle = gradient
				ctx.fillRect(-w, h1, 2 * w, h2 - h1)
			}
			p.pop()

			p.fill(255, 12)
			p.ellipse(x, y, 120, 120)
			p.fill(255)
			p.ellipse(x, y, 20, 20)
			p.fill(
				p.lerpColor(
					p.color(getRandomColor(p, colors)),
					p.color(0),
					p.random(1) * p.random(1),
				),
			)
			p.ellipse(x, y, 16, 16)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lilililinn",
	})
}

new p5(sketch)
