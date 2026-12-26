import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// prueba1 (2014): a sunburst seen from the upper right of a night blue page: faint
// rings and rays, with cream dots that flicker along the rays every frame
// The Processing sketch was 600 x 800; the port centers that page on the canvas
const BASE_W = 600
const BASE_H = 800

// Palette: background, rings and rays, dots
const sketch = (p: p5) => {
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
	}

	p.draw = (): void => {
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		p.background(colors[0])
		p.push()
		p.translate((p.width - BASE_W * unit) / 2, (p.height - BASE_H * unit) / 2)
		p.scale(unit)
		p.noFill()
		const lines = p.color(colors[1 % colors.length])
		lines.setAlpha(40)
		p.stroke(lines)
		const x = 500
		const y = 180
		const height = BASE_H
		p.strokeWeight(0.8)
		for (let i = 0; i < height * 2; i += 30) {
			p.circle(x, y, i)
		}
		let a = p.TWO_PI / 40
		for (let i = 0; i < 40; i++) {
			const ang = a * i
			// (i % 4 + 1) / 4 is an integer division: Java2D drew weight 0 as a hairline
			p.strokeWeight(i % 4 === 3 ? 1 : 0.6)
			p.line(
				x + p.cos(ang) * 15,
				y + p.sin(ang) * 15,
				x + p.cos(ang) * height,
				y + p.sin(ang) * height,
			)
		}
		p.noStroke()
		const dot = p.color(colors[2 % colors.length])
		a = p.TWO_PI / 40
		for (let i = 0; i < 40; i++) {
			const ang = a * i
			for (let j = 0; j < 100; j++) {
				const dis = p.random(15, height)
				const tam = p.random(dis / height) * 100
				const alp = dis % 30
				dot.setAlpha(alp)
				p.fill(dot)
				p.circle(x + p.cos(ang) * dis, y + p.sin(ang) * dis, tam)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		algorithmName: "prueba1",
	})
}

new p5(sketch)
