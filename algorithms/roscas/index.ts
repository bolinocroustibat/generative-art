import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Disc = { x: number; y: number; z: number }

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.push()
		p.background(250)
		// Cover the canvas with the drawing space, centered
		const s = p.max(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * s) / 2, (p.height - SPACE * s) / 2)
		p.scale(s)
		const w = SPACE
		const h = SPACE

		// Large anchor discs snapped to a 30 grid
		const points: Disc[] = []
		for (let i = 0; i < 60; i++) {
			let xx = w * p.random(-0.5, 1.5)
			let yy = h * p.random(-0.5, 1.5)
			xx -= xx % 30
			yy -= yy % 30
			const ss = w * p.random(p.random(0.01, 0.1), 0.6) * 0.3 * p.random(1)
			if (points.every((o) => p.dist(xx, yy, o.x, o.y) >= (ss + o.z) * 0.51))
				points.push({ x: xx, y: yy, z: ss })
		}

		// Small discs that ring the anchors
		for (let i = 0; i < 18000 * 5; i++) {
			const xx = w * p.random(-0.5, 1.5)
			const yy = h * p.random(-0.5, 1.5)
			const ss = w * p.random(p.random(0.01, 0.1), 0.6) * 0.03
			let add = true
			let inRange = false
			for (const o of points) {
				const d = Math.hypot(xx - o.x, yy - o.y)
				if (d < (ss + o.z) * 0.6) {
					add = false
					break
				}
				if (d < (ss + o.z) * 0.8) inRange = true
			}
			if (add && inRange) points.push({ x: xx, y: yy, z: ss })
		}

		const triangles = triangulatePoints(points)
		rcol()
		for (let i = 0; i < points.length; i++) {
			rcol()
			rcol()
		}

		// Faint shadow halo around each disc
		const ctx = p.drawingContext as CanvasRenderingContext2D
		for (const d of points) {
			rcol()
			const r1 = d.z * 2
			const r2 = d.z
			const g = ctx.createRadialGradient(d.x, d.y, r2, d.x, d.y, r1)
			g.addColorStop(0, "rgba(0,0,0,0.0157)")
			g.addColorStop(1, "rgba(0,0,0,0)")
			ctx.fillStyle = g
			ctx.beginPath()
			ctx.arc(d.x, d.y, r1, 0, Math.PI * 2)
			ctx.arc(d.x, d.y, r2, 0, Math.PI * 2, true)
			ctx.fill()
		}

		// Triangles and their inner copies, redrawn four times with growing jitter
		ctx.strokeStyle = "rgba(0,0,0,0.118)"
		ctx.lineWidth = 1.2
		ctx.lineJoin = "round"
		for (let k = 0; k < 4; k++) {
			ctx.beginPath()
			for (const t of triangles) {
				const cx = (t[0].x + t[1].x + t[2].x) / 3
				const cy = (t[0].y + t[1].y + t[2].y) / 3
				ctx.moveTo(t[0].x, t[0].y)
				ctx.lineTo(t[1].x, t[1].y)
				ctx.lineTo(t[2].x, t[2].y)
				ctx.closePath()
				ctx.moveTo(p.lerp(t[0].x, cx, 0.8), p.lerp(t[0].y, cy, 0.8))
				ctx.lineTo(p.lerp(t[1].x, cx, 0.8), p.lerp(t[1].y, cy, 0.8))
				ctx.lineTo(p.lerp(t[2].x, cx, 0.8), p.lerp(t[2].y, cy, 0.8))
				ctx.closePath()
				for (const v of t) {
					const ang = p.random(p.TWO_PI)
					const amp = p.sqrt(p.random(1)) * k * p.random(0.6, 1)
					v.x += p.cos(ang) * amp
					v.y += p.sin(ang) * amp
				}
			}
			ctx.stroke()
		}

		p.noStroke()
		p.fill(0)
		for (const d of points) p.ellipse(d.x, d.y, d.z * 0.06, d.z * 0.06)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "roscas",
	})
}

new p5(sketch)
