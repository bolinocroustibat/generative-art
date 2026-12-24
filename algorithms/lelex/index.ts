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
		p.blendMode(p.BLEND)
		p.background(0)

		// Drawn in a 960 x 960 space, scaled and centered on the canvas
		const unit = p.min(p.width, p.height) / 960
		p.push()
		p.translate((p.width - 960 * unit) / 2, (p.height - 960 * unit) / 2)
		p.scale(unit)
		const size = 960

		const cc = p.floor(p.random(30, 50))
		const ss = size / cc
		p.blendMode(p.ADD)
		const bb = 1
		for (let i = bb; i <= cc - 1; i++) {
			p.stroke(155, p.random(20, 40) * 0.4)
			p.line(i * ss, ss * bb, i * ss, size - ss * bb)
			p.line(ss * bb, i * ss, size - ss * bb, i * ss)
		}

		// Woven ribbons: lines across two pairs of grid segments, with oscillating alpha
		p.noFill()
		for (let i = 0; i < 30; i++) {
			const x1 = p.floor(p.random(2, cc - 1)) * ss
			const y1 = p.floor(p.random(2, cc - 1)) * ss
			const x2 = p.floor(p.random(2, cc - 1)) * ss
			const y2 = p.floor(p.random(2, cc - 1)) * ss
			const x3 = p.floor(p.random(2, cc - 1)) * ss
			const y3 = p.floor(p.random(2, cc - 1)) * ss
			const x4 = p.floor(p.random(2, cc - 1)) * ss
			const y4 = p.floor(p.random(2, cc - 1)) * ss
			const ic = p.random(colors.length)
			const dc = p.random(0.1) / 30
			const alp = p.random(120, 180) * 0.09
			let dis = p.max(p.dist(x1, y1, x2, y2), p.dist(x3, y3, x4, y4))
			dis = p.floor(dis * p.random(0.15, 0.35))
			const velOscAlp = p.random(20)
			p.random(30)
			p.random(30)
			for (let j = 0; j <= dis; j++) {
				const v = j / dis
				const oscAlp = p.cos(v * velOscAlp) * 0.5 + 0.5
				const col = getColor(ic + dc * j)
				col.setAlpha(alp + oscAlp * alp * 0.8)
				p.stroke(col)
				p.line(
					p.lerp(x1, x2, v),
					p.lerp(y1, y2, v),
					p.lerp(x3, x4, v),
					p.lerp(y3, y4, v),
				)
				p.line(
					p.lerp(x1, x3, v),
					p.lerp(y1, y3, v),
					p.lerp(x2, x4, v),
					p.lerp(y2, y4, v),
				)
			}
		}
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lelex",
	})
}

new p5(sketch)
