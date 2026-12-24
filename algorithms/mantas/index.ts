import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulate,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Vec = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: many small gradient fills raster faster in software
		const element = document.createElement("canvas")
		element.getContext("2d", { willReadFrequently: true })
		p.createCanvas(dimensions.width, dimensions.height, p.P2D, element)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		// The original picks the background before seeding, so it changes on every render
		const back = rcol()

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rgb(back))

		desAng = p.random(1000)
		detAng = p.random(0.01)
		desDes = p.random(1000)
		detDes = p.random(0.01)

		p.noiseDetail(2)

		// Warped discs, each in three layers
		const points: Vec[] = []
		for (let i = 0; i < 200; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(1) * p.random(1) * p.random(1)
			points.push({ x, y })
			rcol() // the original sets fills that the disc overrides
			p.random(120, 255)
			disc(x, y, s)
			rcol()
			p.random(120, 255)
			disc(x, y, s * 0.9)
			rcol()
			disc(x, y, s * 0.4)
		}

		// Warped Delaunay mesh over the disc centers
		// The Triangulate library sorts the points by x first
		const order = [...points].sort((a, b) => a.x - b.x)
		ctx.lineWidth = 1
		for (const t of triangulate(order)) {
			const p1 = order[t[0]]
			const p2 = order[t[1]]
			const p3 = order[t[2]]
			curve(p1, p2)
			curve(p2, p3)
			curve(p3, p1)
		}
	}

	// Edge pushed by the warp field, fading from one palette color to another
	const curve = (a: Vec, b: Vec): void => {
		const cc = p.floor(p.max(2, p.dist(a.x, a.y, b.x, b.y) * 0.8))
		const c1 = rcol()
		const c2 = rcol()
		const start = desform(a.x, a.y)
		const end = desform(b.x, b.y)
		const gradient = ctx.createLinearGradient(start.x, start.y, end.x, end.y)
		gradient.addColorStop(0, rgba(c1, 80))
		gradient.addColorStop(1, rgba(c2, 80))
		ctx.strokeStyle = gradient
		ctx.beginPath()
		for (let i = 0; i <= cc; i++) {
			const v = i / cc
			const q = desform(p.lerp(a.x, b.x, v), p.lerp(a.y, b.y, v))
			if (i === 0) ctx.moveTo(q.x, q.y)
			else ctx.lineTo(q.x, q.y)
		}
		ctx.stroke()
	}

	const desform = (x: number, y: number): Vec => {
		const ang = p.noise(desAng + x * detAng, desAng + y * detAng) * p.TWO_PI * 3
		const des = p.noise(desDes + x * detDes, desDes + y * detDes) * 80
		return { x: x + Math.cos(ang) * des, y: y + Math.sin(ang) * des }
	}

	// Warped disc: one color on the rim fading to another at the center
	const disc = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = p.floor(p.max(8, r * p.PI))
		const da = p.TWO_PI / cc
		const c1 = rcol()
		const c2 = rcol()
		const c = desform(x, y)
		const rim: Vec[] = []
		let reach = 0
		for (let i = 0; i <= cc; i++) {
			const q = desform(x + Math.cos(da * i) * r, y + Math.sin(da * i) * r)
			rim.push(q)
			reach += Math.hypot(q.x - c.x, q.y - c.y)
		}
		reach /= rim.length
		if (reach > 0) {
			const gradient = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, reach)
			gradient.addColorStop(0, rgb(c2))
			gradient.addColorStop(1, rgb(c1))
			ctx.fillStyle = gradient
		} else {
			ctx.fillStyle = rgb(c1)
		}
		ctx.beginPath()
		for (let i = 0; i < rim.length; i++) {
			if (i === 0) ctx.moveTo(rim[i].x, rim[i].y)
			else ctx.lineTo(rim[i].x, rim[i].y)
		}
		ctx.closePath()
		ctx.fill()
	}

	const rgb = (c: Rgb): string => `rgb(${c[0]},${c[1]},${c[2]})`

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${alpha / 255})`

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mantas",
	})
}

new p5(sketch)
