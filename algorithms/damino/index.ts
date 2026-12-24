import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Grid of noisy bands crossing the frame, with a few faceted discs on top.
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

		const bb = -40
		const ss = 960 - bb * 2
		const cc = p.floor(p.random(12, 45) * p.random(0.2, 4) * 0.6)
		const dd = ss / cc
		const det1 = p.random(0.1)
		const det2 = p.random(0.1)
		const det3 = p.random(0.1)
		const det4 = p.random(0.1)

		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const dx = bb + dd * (p.floor(p.random(cc)) + 0.5)
			const dy = bb + dd * (p.floor(p.random(cc)) + 0.5)
			const str1 = p.noise(dx * det1, dy * det1, 0) * dd * 5.2
			const str2 = p.noise(dx * det2, dy * det2, 1) * dd * 5.2
			const str3 = p.noise(dx * det3, dy * det3, 2) * dd * 5.2
			const str4 = p.noise(dx * det4, dy * det4, 3) * dd * 5.2

			const col1 = getRandomColor(p, colors)
			const col2 = getRandomColor(p, colors)
			const alp1 = p.random(140, 255)
			const alp2 = p.random(140, 255)
			band(dx, bb, dx, 960 - bb, str1, str2, col1, col2, alp1, alp2)
			band(bb, dy, 960 - bb, dy, str3, str4, col1, col2, alp1, alp2)
		}
		p.endShape()

		for (let i = 0; i < 10; i++) {
			let xx = p.random(960)
			let yy = p.random(960)
			const s = p.random(360) * p.random(0.8, 1.8)
			xx -= xx % dd
			yy -= yy % dd
			xx += bb
			yy += bb
			const c = getRandomColor(p, colors)
			c.setAlpha(p.random(p.random(120), 255))
			p.fill(c)
			disc(xx, yy, s)
		}
		p.pop()
	}

	// A polygon through a random tenth of the points of a circle.
	const disc = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const res = p.floor(r * p.PI * 0.5)
		const da = p.TWO_PI / res
		const id = p.random(p.TWO_PI)
		const points: [number, number][] = []
		for (let i = 0; i < res; i++) {
			if (p.random(1) < 0.1) {
				const a = da * i + id
				points.push([x + p.cos(a) * r, y + p.sin(a) * r])
			}
		}
		if (points.length < 3) return
		p.beginShape()
		for (const [vx, vy] of points) p.vertex(vx, vy)
		p.endShape(p.CLOSE)
	}

	const band = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		str1: number,
		str2: number,
		col1: p5.Color,
		col2: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const d = p.dist(x1, y1, x2, y2)
		const res = p.floor(d / 2)
		const det = 0.002
		for (let i = 0; i < res; i++) {
			const v1 = i / res
			const v2 = (i + 0.5) / res
			const xx1 = p.lerp(x1, x2, v1)
			const xx2 = p.lerp(x1, x2, v2)
			const yy1 = p.lerp(y1, y2, v1)
			const yy2 = p.lerp(y1, y2, v2)
			const n1 = simplexNoise(xx1 * det, yy1 * det)
			const n2 = simplexNoise(xx2 * det, yy2 * det)
			const s1 = p.lerp(str1, str2, v1) * n1
			const s2 = p.lerp(str1, str2, v1) * n2
			const c1 = p.lerpColor(col1, col2, v1)
			const c2 = p.lerpColor(col1, col2, v2)
			c1.setAlpha(p.lerp(alp1, alp2, v1))
			c2.setAlpha(p.lerp(alp1, alp2, v2))
			segment(xx1, yy1, xx2, yy2, s1, s2, c1, c2)
		}
	}

	const segment = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		str1: number,
		str2: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const ang = p.atan2(y2 - y1, x2 - x1)
		const h = p.HALF_PI
		const a = [x1 + p.cos(ang - h) * str1, y1 + p.sin(ang - h) * str1]
		const b = [x1 + p.cos(ang + h) * str1, y1 + p.sin(ang + h) * str1]
		const c = [x2 + p.cos(ang + h) * str2, y2 + p.sin(ang + h) * str2]
		const e = [x2 + p.cos(ang - h) * str2, y2 + p.sin(ang - h) * str2]
		const tris: [number[], p5.Color][] = [
			[a, c1],
			[b, c1],
			[c, c2],
			[a, c1],
			[c, c2],
			[e, c2],
		]
		for (const [pt, col] of tris) {
			p.fill(col)
			p.vertex(pt[0], pt[1])
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "damino",
	})
}

new p5(sketch)
