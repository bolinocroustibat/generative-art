import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = { x: number; y: number }

// A band's outline before displacement: points on the middle line (going back), then its edge
type Band = {
	fill: p5.Color
	// For each point of the edge, its height above the middle line (0 for a point on it)
	edge: number[]
}

// Drawn in a 720-high space, scaled to the canvas height
const HH = 720
const DD = 10
// Radius of the circle the displacement noise travels in one loop
const DRIFT = 0.35
// Spline steps between two points
const DETAIL = 20

// A Catmull-Rom spline through every point but the first and last
const catmullRom = (points: Point[], detail: number): Point[] => {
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

// Moving version of gusanos: the same bands of worms, pushed around by a displacement noise field
// whose sample travels along a circle that starts at the still's sample, so the worms writhe.
// At time 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let det = 0
	let des = 0
	let amp = 0
	let backgroundColor: p5.Color | null = null
	let back: number[] = []
	let forth: number[] = []
	let bands: Band[] = []
	// Offsets of the displacement noise along its circle, set each frame
	let along = 0
	let across = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const displace = (x: number, y: number): Point => {
		const n = p.noise(x * det + des + along, y * det + des, across)
		const ang = n * p.TWO_PI * 2
		const dis = p.pow(n, 0.2) * amp
		return { x: x + p.cos(ang) * dis, y: y + p.sin(ang) * dis }
	}

	const build = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)

		det = p.random(0.012) * p.random(1)
		des = p.random(1000)
		amp = p.random(800) * p.random(1) * p.random(1)

		backgroundColor = rcol()

		const width = p.width / (p.height / HH)
		const cc = 8
		const init = -DD - p.ceil(amp)
		const end = width + DD + p.ceil(amp)
		const c = 10
		back = []
		for (let i = end; i >= init; i -= DD) back.push(i)
		forth = []
		for (let i = init; i <= end; i += DD) forth.push(i)

		bands = []
		for (let j = 0; j < cc; j++) {
			const det1 = p.random(0.02) * p.random(1)
			const det2 = p.random(0.02) * p.random(1)
			// The bands' own drift is drawn but stays at its starting point
			p.random(-1, 1)
			p.random(-1, 1)
			const pwr1 = p.random(1) < 0.5 ? p.random(0.5, 1) : p.random(1, 2)
			const pwr2 = p.random(1) < 0.5 ? p.random(0.5, 1) : p.random(1, 2)
			for (let k = 0; k < c; k++) {
				const a = p.map(k, 0, c, 3, 0)
				for (const sign of [1, -1]) {
					const fill = rcol()
					const edge = forth.map((i) => {
						let dy = p.noise(i * det1, j)
						const b = p.pow(p.noise(i * det2, j), pwr2)
						dy = p.constrain(dy - b, 0, 1.0) * HH * a
						return p.pow(dy, pwr1) * sign
					})
					bands.push({ fill, edge })
				}
			}
		}
	}

	p.draw = (): void => {
		if (!backgroundColor) return

		const loop = loopPhase(p)
		along = Math.sin(loop) * DRIFT
		across = (Math.cos(loop) - 1) * DRIFT

		p.background(backgroundColor)
		p.push()
		p.scale(p.height / HH)
		p.noStroke()

		// The middle line is shared by every band: displace it once
		const middle = HH * 0.5
		const backPoints = back.map((x) => displace(x, middle))
		const forthPoints = forth.map((x) => displace(x, middle))

		const ctx = p.drawingContext as CanvasRenderingContext2D
		for (const { fill, edge } of bands) {
			const points = backPoints.slice()
			for (let m = 0; m < forth.length; m++) {
				const dy = edge[m]
				points.push(dy === 0 ? forthPoints[m] : displace(forth[m], middle + dy))
			}
			p.fill(fill)
			const outline = catmullRom(points, DETAIL)
			ctx.beginPath()
			ctx.moveTo(outline[0].x, outline[0].y)
			for (let m = 1; m < outline.length; m++) {
				ctx.lineTo(outline[m].x, outline[m].y)
			}
			ctx.closePath()
			ctx.fill()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "gusanos/gusanos_motion",
	})
}

new p5(sketch)
