import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }

// Processing's curveVertex(): a Catmull-Rom spline through every point but the first and last
const catmullRom = (points: Point[], detail = 20): Point[] => {
	const result: Point[] = []
	for (let i = 1; i < points.length - 2; i++) {
		const p0 = points[i - 1]
		const p1 = points[i]
		const p2 = points[i + 1]
		const p3 = points[i + 2]
		for (let k = i === 1 ? 0 : 1; k <= detail; k++) {
			const t = k / detail
			const t2 = t * t
			const t3 = t2 * t
			result.push({
				x:
					0.5 *
					(2 * p1.x +
						(-p0.x + p2.x) * t +
						(2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
						(-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
				y:
					0.5 *
					(2 * p1.y +
						(-p0.y + p2.y) * t +
						(2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
						(-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
			})
		}
	}
	return result
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let det = 0
	let des = 0
	let amp = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const displace = (x: number, y: number): Point => {
		const n = p.noise(x * det + des, y * det + des)
		const ang = n * p.TWO_PI * 2
		const dis = p.pow(n, 0.2) * amp
		return { x: x + p.cos(ang) * dis, y: y + p.sin(ang) * dis }
	}

	const generate = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)

		det = p.random(0.012) * p.random(1)
		des = p.random(1000)
		amp = p.random(800) * p.random(1) * p.random(1)

		p.background(rcol())

		// The original is 720 x 720: draw in its units, scaled to the canvas height
		const unit = p.height / 720
		const width = p.width / unit
		const hh = 720
		p.push()
		p.scale(unit)

		const cc = 8
		const dd = 10
		const init = -dd - p.ceil(amp)
		const end = width + dd + p.ceil(amp)
		const c = 10
		p.noStroke()
		for (let j = 0; j < cc; j++) {
			const yy = 0
			const det1 = p.random(0.02) * p.random(1)
			const det2 = p.random(0.02) * p.random(1)
			// The band edges read noise without an offset, so a seed is one picture; the two draws
			// keep the random sequence of the rest of the picture
			p.random(-1, 1)
			p.random(-1, 1)
			const des1 = 0
			const des2 = 0
			const pwr1 = p.random(1) < 0.5 ? p.random(0.5, 1) : p.random(1, 2)
			const pwr2 = p.random(1) < 0.5 ? p.random(0.5, 1) : p.random(1, 2)
			for (let k = 0; k < c; k++) {
				const a = p.map(k, 0, c, 3, 0)
				for (const sign of [1, -1]) {
					p.fill(rcol())
					const points: Point[] = []
					for (let i = end; i >= init; i -= dd) {
						points.push(displace(i, yy + hh * 0.5))
					}
					for (let i = init; i <= end; i += dd) {
						let dy = p.noise(des1 + i * det1, j)
						const b = p.pow(p.noise(des2 + i * det2, j), pwr2)
						dy = p.constrain(dy - b, 0, 1.0) * hh * a
						dy = p.pow(dy, pwr1) * sign
						points.push(displace(i, yy + dy + hh * 0.5))
					}
					p.beginShape()
					for (const pt of catmullRom(points)) p.vertex(pt.x, pt.y)
					p.endShape(p.CLOSE)
				}
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gusanos",
	})
}

new p5(sketch)
