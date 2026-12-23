import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		p.noiseDetail(1)
		for (let l = 0; l < 3; l++) {
			// Thin veil of a palette color over the previous layer
			const veil = p.color(rcol())
			veil.setAlpha(10)
			p.noStroke()
			p.fill(veil)
			p.rect(0, 0, p.width, p.height)

			const des = p.random(10000)
			const det = p.random(0.002)
			ctx.lineCap = "butt"
			ctx.lineJoin = "miter"
			for (let i = 0; i < 30; i++) {
				let x = p.random(-100, p.width + 100)
				let y = p.random(-100, p.height + 100)
				p.random(colors.length) // the original sets a stroke it overrides at once
				ctx.strokeStyle = rcol()
				for (let k = 0; k < 20; k++) {
					ctx.lineWidth = p.random(2, 14)
					ctx.beginPath()
					for (let j = 0; j < 200; j++) {
						const ang = p.noise(des + x * det, des + y * det) * p.TWO_PI * 2
						if (j === 0) ctx.moveTo(x, y)
						else ctx.lineTo(x, y)
						x += p.cos(ang)
						y += p.sin(ang)
					}
					ctx.stroke()
				}
			}
		}
	}

	const rcol = (): string => {
		return colors[p.floor(p.random(colors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "linesssll",
	})
}

new p5(sketch)
