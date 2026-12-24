import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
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

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = colors[p.floor(v) % colors.length]
		const c2 = colors[p.floor(v + 1) % colors.length]
		return p.lerpColor(p.color(c1), p.color(c2), (v % 1) ** 4)
	}

	const rgba = (hex: string, alpha: number): string => {
		const c = p.color(hex)
		return `rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`
	}

	// Fills a polygon with a linear fade between two points
	const fadePolygon = (
		points: [number, number][],
		from: [number, number, number],
		to: [number, number, number],
		hex: string,
	): void => {
		const gradient = ctx.createLinearGradient(from[0], from[1], to[0], to[1])
		gradient.addColorStop(0, rgba(hex, from[2]))
		gradient.addColorStop(1, rgba(hex, to[2]))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(points[0][0], points[0][1])
		for (const point of points.slice(1)) ctx.lineTo(point[0], point[1])
		ctx.closePath()
		ctx.fill()
	}

	// A ring that fades from alpha1 at diameter s1 to alpha2 at diameter s2
	const arc2 = (
		s1: number,
		s2: number,
		hex: string,
		alpha1: number,
		alpha2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(0, 0, r1, 0, 0, r2)
		gradient.addColorStop(0, rgba(hex, alpha1))
		gradient.addColorStop(1, rgba(hex, alpha2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(0, 0, r2, 0, p.TWO_PI)
		ctx.arc(0, 0, r1, p.TWO_PI, 0, true)
		ctx.fill()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(230)

		const scale = p.max(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * scale) / 2, (p.height - SPACE * scale) / 2)
		p.scale(scale)

		p.random(1000)
		p.random(0.0008)
		p.random(1000)
		p.random(0.006, 0.001)

		const des = p.random(1000)
		const det = p.random(0.0006, 0.001) * 240
		const des2 = p.random(1000)
		const det2 = p.random(0.0006, 0.001) * 240

		const cc = p.floor(p.random(30, 40) * 0.8)
		const dd = p.floor(p.random(5))
		const ss = SPACE / cc
		p.noStroke()
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				p.noise(des2 + i * det2, des2 + j * det2)
				const nc = p.floor(p.noise(des + i * det, des + j * det) * 8)
				const xx = i * ss
				const yy = j * ss
				const alp1 = p.random(80) * p.random(1)
				const alp2 = p.random(180) * p.random(1)
				const col = rcol()
				p.fill(getColor(i * dd + j + nc))
				p.rect(xx, yy, ss, ss)
				fadePolygon(
					[
						[xx, yy],
						[xx + ss, yy],
						[xx + ss, yy + ss],
						[xx, yy + ss],
					],
					[xx, yy, 0],
					[xx, yy + ss, alp1],
					col,
				)

				p.fill(rcol())
				const s3 = ss * p.random(0.4)
				if (p.random(1) < 0.2)
					p.rect(xx + ss * 0.5 - s3 * 0.5, yy + ss * 0.5 - s3 * 0.5, s3, s3)

				fadePolygon(
					[
						[xx + 1, yy + ss + 1],
						[xx + 1, yy + 1],
						[xx + ss, yy],
						[xx + ss, yy + ss],
					],
					[xx + 1, yy, 0],
					[xx + ss, yy, alp2],
					col,
				)

				for (let l = 0; l < 5; l++) {
					const s2 = ss * p.random(0.3) * p.random(1) * p.random(1)
					const x2 =
						xx + ss * (0.5 + p.random(-0.2, 0.2) * p.random(1)) - s2 * 0.5
					p.fill(rcol())
					p.rect(x2, yy - s2, s2, s2)
					p.random(1)
				}
			}
		}

		const points: p5.Vector[] = []
		for (let i = 0; i < 120; i++) {
			let x = p.random(SPACE)
			let y = p.random(SPACE)
			const s = p.random(10, 250)
			x -= x % ss
			y -= y % ss
			let add = true
			for (const other of points) {
				if (p.dist(x, y, other.x, other.y) < (s + other.z) * 0.5) {
					add = false
					break
				}
			}
			if (add) points.push(p.createVector(x, y, s))
		}

		p.strokeCap(p.SQUARE)
		for (const point of points) {
			const s = ss * p.floor(p.random(1, 5))
			p.push()
			p.translate(point.x, point.y)
			const r = s * 0.5
			p.random(100)
			const col = rcol()
			p.noStroke()
			p.rotate(p.floor(p.random(8)) * p.HALF_PI)
			fadePolygon(
				[
					[-r, 0],
					[r, 0],
					[r, r * 8],
					[-r, r * 8],
				],
				[0, 0, 180],
				[0, r * 8, 0],
				col,
			)
			arc2(ss, ss * 5, rcol(), 200, 0)
			arc2(ss * 0.2, ss, rcol(), 40, 0)

			p.fill(rcol())
			p.ellipse(0, 0, s, s)

			p.strokeWeight(ss * 0.05 * p.random(1))
			p.stroke(rcol())
			const amp = p.random(0.2, 0.4) * 0.3
			p.line(-s * amp, -s * amp, s * amp, s * amp)
			p.line(-s * amp, s * amp, s * amp, -s * amp)
			p.pop()
		}
		p.noStroke()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "grills",
	})
}

new p5(sketch)
