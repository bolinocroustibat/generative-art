import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 1920 x 1920: rows of dashes across the whole canvas, added
const REF = 1920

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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.max(p.width, p.height) / REF
		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(unit)
		const diag = p.dist(0, 0, p.width, p.height) / unit
		const ang = p.random(p.TWO_PI)

		let dx = -diag * 0.5
		const minLen = p.random(5, 40)
		const maxLen = minLen * p.random(2, 12)
		let sep = p.random(2, p.random(30))
		let b = sep * p.random(0.8, 1)
		const g = p.random(0.2, 0.9)
		p.noFill()
		while (dx < diag * 0.5) {
			sep = p.random(2, p.random(30))
			b = sep * p.random(0.8, 1)
			dx += sep * 0.5
			const cx = p.cos(ang) * dx
			const cy = p.sin(ang) * dx
			let dy = -diag * 0.5
			p.strokeWeight(sep * g)
			while (dy < diag * 0.5) {
				const x1 = p.cos(ang + p.HALF_PI) * dy
				const y1 = p.sin(ang + p.HALF_PI) * dy
				dy += p.random(minLen, maxLen)
				const x2 = p.cos(ang + p.HALF_PI) * dy
				const y2 = p.sin(ang + p.HALF_PI) * dy
				dy += b
				const col = p.color(colors[p.floor(p.random(colors.length))])
				col.setAlpha(p.random(50, 200))
				p.stroke(col)
				// Drawn twice, like the original
				p.line(cx + x1, cy + y1, cx + x2, cy + y2)
				p.line(cx + x1, cy + y1, cx + x2, cy + y2)
			}
			dx += sep * 0.5
		}
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "linetextures2",
	})
}

new p5(sketch)
