import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Discs snapped to a grid, each wrapped in soft halos that fade outward.
// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[]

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
		p.background(getRandomColor(p, colors))
		p.noStroke()

		const k = p.min(p.width, p.height) / 960
		p.push()
		p.translate(-480 * k, -480 * k)
		p.scale(k)

		for (let i = 0; i < 10; i++) {
			let x = p.random(960)
			let y = p.random(960)
			x = p.lerp(x, 480, p.random(0.5))
			y = p.lerp(y, 480, p.random(0.5))
			x -= x % 60
			y -= y % 60
			let s =
				960 * p.random(1.8 - i * 0.018) * p.random(0.5, 1) * p.random(0.6, 1)
			s -= s % 50
			if (s < 20) s = 20
			p.fill(getRandomColor(p, colors))
			p.ellipse(x, y, s, s, 96)
			halo(x, y, s, s * 2, getRandomColor(p, colors))
			halo(x, y, s, s * 4, getRandomColor(p, colors))
			halo(x, y, s, s * 3, getRandomColor(p, colors))
		}
		p.pop()
	}

	// A ring from diameter s1 to s2 that fades from a random alpha to transparent.
	const halo = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const res = p.floor(p.TWO_PI * p.max(r1, r2) * p.PI * 0.1)
		const inner = p.color(
			p.red(col),
			p.green(col),
			p.blue(col),
			190 * p.random(1),
		)
		const outer = p.color(p.red(col), p.green(col), p.blue(col), 0)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < res; i++) {
			const a1 = (p.TWO_PI * i) / res
			const a2 = (p.TWO_PI * (i + 1)) / res
			const pts: [number, number, p5.Color][] = [
				[a1, r1, inner],
				[a2, r1, inner],
				[a2, r2, outer],
				[a1, r1, inner],
				[a2, r2, outer],
				[a1, r2, outer],
			]
			for (const [a, r, c] of pts) {
				p.fill(c)
				p.vertex(x + p.cos(a) * r, y + p.sin(a) * r)
			}
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "diez",
	})
}

new p5(sketch)
