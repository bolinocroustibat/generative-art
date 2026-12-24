import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Crossing bands whose width and color fade from one end to the other.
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
		p.background(230)
		p.noStroke()

		const k = p.min(p.width, p.height) / 960
		p.push()
		p.translate(-480 * k, -480 * k)
		p.scale(k)

		const bb = 40
		const ss = 960 - bb * 2
		const cc = p.floor(p.random(12, 45))
		const dd = ss / cc
		const det1 = p.random(0.01)
		const det2 = p.random(0.01)
		const det3 = p.random(0.01)
		const det4 = p.random(0.01)

		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const dx = bb + dd * (p.floor(p.random(cc)) + 0.5)
			const dy = bb + dd * (p.floor(p.random(cc)) + 0.5)
			const str1 = p.noise(dx * det1, dy * det1, 0) * dd * 2
			const str2 = p.noise(dx * det2, dy * det2, 1) * dd * 2
			const str3 = p.noise(dx * det3, dy * det3, 2) * dd * 2
			const str4 = p.noise(dx * det4, dy * det4, 3) * dd * 2
			band(dx, bb, dx, 960 - bb, str1, str2)
			band(bb, dy, 960 - bb, dy, str3, str4)
		}
		p.endShape()
		p.pop()
	}

	const band = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		str1: number,
		str2: number,
	): void => {
		const ang = p.atan2(y2 - y1, x2 - x1)
		const c1 = p.color(getRandomColor(p, colors))
		const c2 = p.color(getRandomColor(p, colors))
		c1.setAlpha(p.random(255))
		c2.setAlpha(p.random(255))
		const h = p.HALF_PI
		const a = [x1 + p.cos(ang - h) * str1, y1 + p.sin(ang - h) * str1]
		const b = [x1 + p.cos(ang + h) * str1, y1 + p.sin(ang + h) * str1]
		const c = [x2 + p.cos(ang + h) * str2, y2 + p.sin(ang + h) * str2]
		const d = [x2 + p.cos(ang - h) * str2, y2 + p.sin(ang - h) * str2]
		for (const [pt, col] of [
			[a, c1],
			[b, c1],
			[c, c2],
			[a, c1],
			[c, c2],
			[d, c2],
		] as [number[], p5.Color][]) {
			p.fill(col)
			p.vertex(pt[0], pt[1])
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "daaa",
	})
}

new p5(sketch)
