import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
	triangulatePoints,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Spot = { x: number; y: number; z: number }

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 200
// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960

const sketch = (p: p5): void => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let running: Generator<void> | null = null
	let desAng = 0
	let detAng = 0
	let desAmp = 0
	let detAmp = 0
	let desDes = 0
	let detDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	p.draw = (): void => {
		if (!running) return
		const start = performance.now()
		setTransform()
		ctx.globalCompositeOperation = "lighter"
		while (performance.now() - start < FRAME_BUDGET) {
			if (running.next().done) {
				running = null
				ctx.globalCompositeOperation = "source-over"
				ctx.canvas.dataset.done = "true"
				p.noLoop()
				return
			}
		}
	}

	const setTransform = (): void => {
		const unit = p.max(p.width, p.height) / SPACE
		const density = p.pixelDensity()
		ctx.setTransform(
			unit * density,
			0,
			0,
			unit * density,
			(p.width - SPACE * unit) * 0.5 * density,
			(p.height - SPACE * unit) * 0.5 * density,
		)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.canvas.dataset.done = "false"
		ctx.globalCompositeOperation = "source-over"
		setTransform()
		ctx.fillStyle = "rgb(10,10,10)"
		ctx.fillRect(-SPACE, -SPACE, SPACE * 3, SPACE * 3)
		running = paint()
		p.loop()
	}

	const rgba = (c: Rgb, a: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${a / 255})`

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	// Bends the plane with three noise fields: angle, amplitude and displacement
	const def = (x: number, y: number): [number, number] => {
		const ang = simplexNoise(desAng + x * detAng, desAng + y * detAng)
		const amp = simplexNoise(desAmp + x * detAmp, desAmp + y * detAmp) * 500
		const des = simplexNoise(desDes + x * detDes, desDes + y * detDes) * amp
		return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
	}

	const dotAt = (x: number, y: number): void => {
		const [px, py] = def(x, y)
		ctx.fillRect(px - 0.5, py - 0.5, 1, 1)
	}

	function* circleShadow(
		x: number,
		y: number,
		s1: number,
		s2: number,
	): Generator<void> {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const area1 = Math.PI * r1 * r1
		const area2 = Math.PI * r2 * r2
		const sa = Math.max(area1, area2) - Math.min(area1, area2) * 0.6
		for (let i = 0; i < sa; i++) {
			const dis = p.lerp(r1, r2, p.random(1) * p.random(0.2, 1))
			const ang = p.random(p.TWO_PI)
			dotAt(x + Math.cos(ang) * dis, y + Math.sin(ang) * dis)
			if (i % 5000 === 0) yield
		}
	}

	function* arcShadow(
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
	): Generator<void> {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const area1 = Math.PI * r1 * r1
		const area2 = Math.PI * r2 * r2
		const sa = Math.max(area1, area2) - Math.min(area1, area2)
		for (let i = 0; i < sa * 0.1; i++) {
			const dis = p.lerp(r1, r2, p.random(1) * p.random(0.2, 1))
			const ang = p.lerp(a1, a2, p.random(1))
			dotAt(x + Math.cos(ang) * dis, y + Math.sin(ang) * dis)
			if (i % 5000 === 0) yield
		}
	}

	function* paint(): Generator<void> {
		desAng = p.random(1000)
		detAng = p.random(0.0002, 0.0003) * 10
		desAmp = p.random(1000)
		detAmp = p.random(0.0001, 0.0003) * 4
		desDes = p.random(1000)
		detDes = p.random(0.0002, 0.0003) * 0.5

		const points: Spot[] = []
		const cc = p.floor(p.random(20, 30) * 2)
		for (let i = 0; i < cc; i++) {
			let x = p.random(SPACE)
			let y = p.random(SPACE)
			const s = p.random(30, 50) * 0.8
			x -= x % s
			y -= y % s
			const blocked = points.some(
				(other) => p.dist(x, y, other.x, other.y) < (s + other.z) * 0.6,
			)
			if (!blocked) points.push({ x, y, z: s })
		}
		const triangles = triangulatePoints(points)

		for (const point of points) {
			ctx.fillStyle = rgba(rcol(), p.random(60, 90))
			yield* circleShadow(point.x, point.y, point.z, point.z * 10.4)
			for (let j = 0; j < 3; j++) {
				ctx.fillStyle = rgba(rcol(), p.random(60, 90))
				const a1 = p.random(p.TWO_PI)
				const a2 = a1 + p.random(p.PI) * p.random(1)
				yield* arcShadow(
					point.x,
					point.y,
					point.z,
					point.z * p.random(10, 40) * p.random(1),
					a1,
					a2,
				)
			}
		}

		for (const point of points) {
			for (let k = 0; k < 20; k++) {
				let ix = point.x
				let iy = point.y
				const ang = p.PI * 1.5 + p.random(-1, 1) * p.random(1)
				const c = p.floor(p.random(50, p.random(60, 120)))
				const col = rcol()
				// A filled curl whose alpha fades along its length, drawn with its mean alpha
				ctx.fillStyle = rgba(col, (180 * 0.3) / 5)
				ctx.beginPath()
				for (let j = 0; j < c; j++) {
					const a = p.map(j, 0, c, p.PI * 1.5, ang)
					const [px, py] = def(ix, iy)
					if (j === 0) ctx.moveTo(px, py)
					else ctx.lineTo(px, py)
					ix += Math.cos(a) * 2
					iy += Math.sin(a) * 2
				}
				ctx.fill()

				if (p.random(1) < 0.5) {
					ctx.fillStyle = rgba(rcol(), 255)
					const s = p.random(2, 4) * 0.7
					const [px, py] = def(ix, iy)
					ctx.beginPath()
					ctx.arc(px, py, s * 0.5, 0, Math.PI * 2)
					ctx.fill()
				}
			}
			yield
		}

		ctx.strokeStyle = "rgba(255,255,255,0.86)"
		ctx.lineWidth = 1
		for (const [a, b] of triangles) {
			if (p.random(1) < 0.3) dashedLine(a.x, a.y, b.x, b.y)
		}
	}

	// Short bent dashes along a segment
	const dashedLine = (x1: number, y1: number, x2: number, y2: number): void => {
		const dis = p.dist(x1, y1, x2, y2)
		const cc = p.floor(dis * 0.2)
		ctx.beginPath()
		for (let i = 0; i < cc; i++) {
			const v1 = i / cc
			const v2 = (i + 0.2) / cc
			const [ax, ay] = def(p.lerp(x1, x2, v1), p.lerp(y1, y2, v1))
			const [bx, by] = def(p.lerp(x1, x2, v2), p.lerp(y1, y2, v2))
			ctx.moveTo(ax, ay)
			ctx.lineTo(bx, by)
		}
		ctx.stroke()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nanaba",
	})
}

new p5(sketch)
