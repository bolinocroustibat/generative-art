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
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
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
		return p.lerpColor(c1, c2, (v % 1) ** 10.8)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#D4C8B8")

		// Drawn in a 960 x 960 space, scaled and centered on the canvas
		const unit = p.min(p.width, p.height) / 960
		p.push()
		p.translate((p.width - 960 * unit) / 2, (p.height - 960 * unit) / 2)
		p.scale(unit)
		const size = 960

		const cc = p.floor(p.random(20, 50))
		const ss = size / cc

		for (let i = 2; i < cc - 1; i++) {
			p.stroke(0, p.random(20, 40) * 0.9)
			p.line(i * ss, ss * 2, i * ss, size - ss * 2)
			p.line(ss * 2, i * ss, size - ss * 2, i * ss)
		}

		// Faint rectangles fading from top to bottom or bottom to top
		const ctx = p.drawingContext as CanvasRenderingContext2D
		p.noStroke()
		for (let i = 0; i < 100; i++) {
			let x1 = p.floor(p.random(2, cc - 2)) * ss
			let y1 = p.floor(p.random(2, cc - 2)) * ss
			let x2 = p.floor(p.random(2, cc - 2)) * ss
			let y2 = p.floor(p.random(2, cc - 2)) * ss
			;[x1, x2] = [p.min(x1, x2), p.max(x1, x2)]
			;[y1, y2] = [p.min(y1, y2), p.max(y1, y2)]
			let alp1 = 2
			let alp2 = 0
			if (p.random(1) < 0.5) {
				alp2 = alp1
				alp1 = 0
			}
			const gradient = ctx.createLinearGradient(0, y1, 0, y2)
			gradient.addColorStop(0, `rgba(227, 222, 218, ${alp1 / 255})`)
			gradient.addColorStop(1, `rgba(227, 222, 218, ${alp2 / 255})`)
			ctx.fillStyle = gradient
			ctx.fillRect(x1, y1, x2 - x1, y2 - y1)
		}

		// Ribbons of lines between two segments of the grid
		p.noFill()
		for (let i = 0; i < 200; i++) {
			const x1 = p.floor(p.random(2, cc - 1)) * ss
			const y1 = p.floor(p.random(2, cc - 1)) * ss
			const x2 = p.floor(p.random(2, cc - 1)) * ss
			const y2 = p.floor(p.random(2, cc - 1)) * ss
			const x3 = p.floor(p.random(2, cc - 1)) * ss
			const y3 = p.floor(p.random(2, cc - 1)) * ss
			const x4 = p.floor(p.random(2, cc - 1)) * ss
			const y4 = p.floor(p.random(2, cc - 1)) * ss
			const ic = p.random(colors.length)
			const dc = 2 / 100
			const alp = p.random(40, 180)
			let dis = p.max(p.dist(x1, y1, x2, y2), p.dist(x3, y3, x4, y4))
			dis = p.floor(dis * p.random(0.15, 0.35))
			const col = getColor(ic + dc)
			col.setAlpha(alp)
			p.stroke(col)
			for (let j = 0; j <= dis; j++) {
				const v = j / dis
				// The far end follows the x coordinates on both axes, which folds ribbons onto the diagonal
				p.line(
					p.lerp(x1, x2, v),
					p.lerp(y1, y2, v),
					p.lerp(x3, x4, v),
					p.lerp(x3, x4, v),
				)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "leles",
	})
}

new p5(sketch)
