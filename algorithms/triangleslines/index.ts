import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960
// Drawing stops for the frame after this many milliseconds
const FRAME_BUDGET_MS = 40

type Tri = {
	x: number
	y: number
	s: number
	r: number
	a: number
	sub: number
}
type Rgb = [number, number, number]

// A hexagon of triangles, subdivided at random; inside each triangle a fan of
// colored lines joins a random point to evenly spaced points on its edges.
// The lines are drawn over several frames.
const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let canvas: HTMLCanvasElement
	let tris: Tri[] = []
	let index = 0
	let sb = 4
	let offsetX = 0
	let offsetY = 0
	let rotation = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		const renderer = p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		canvas = renderer.elt as HTMLCanvasElement
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): string => {
		const v = p.abs(value) % colors.length
		const c1 = colors[p.floor(v % colors.length)]
		const c2 = colors[p.floor((v + 1) % colors.length)]
		const t = v % 1
		const r = p.lerp(c1[0], c2[0], t)
		const g = p.lerp(c1[1], c2[1], t)
		const b = p.lerp(c1[2], c2[2], t)
		return `rgba(${r}, ${g}, ${b}, ${160 / 255})`
	}

	const createTri = (
		x: number,
		y: number,
		s: number,
		a: number,
		sub: number,
	): Tri => ({ x, y, s, a, sub, r: s * 0.5 })

	const subdivide = (t: Tri): Tri[] => {
		const aux = [
			createTri(t.x, t.y, t.s * 0.5, (t.a + p.PI) % p.TWO_PI, t.sub + 1),
		]
		const da = p.TWO_PI / 3
		const mr = t.r * 0.5
		for (let i = 0; i < 3; i++) {
			const ang = (da * i + t.a) % p.TWO_PI
			aux.push(
				createTri(
					t.x + p.cos(ang) * mr,
					t.y + p.sin(ang) * mr,
					t.r,
					t.a,
					t.sub + 1,
				),
			)
		}
		return aux
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		offsetX = p.width / 2 + p.random(-50, 50) * unit
		offsetY = p.height / 2 + p.random(-50, 50) * unit
		rotation = p.random(p.TWO_PI)

		tris = []
		const ss = p.max(p.width, p.height) * p.random(1.8, 2.4)
		for (let k = 0; k < 6; k++) {
			const da = p.TWO_PI / 6
			const ang = da * k - p.PI / 6
			const rr = ss * 0.25
			tris.push(
				createTri(
					p.cos(ang) * rr,
					p.sin(ang) * rr,
					ss * 0.5,
					da * (k + 0.5),
					1,
				),
			)
		}

		const sub = p.floor(p.random(1, p.random(30000)))
		for (let k = 0; k < sub; k++) {
			const ind = p.floor(p.random(tris.length * p.random(1)))
			const aux = subdivide(tris[ind])
			tris.splice(ind, 1)
			tris.push(...aux)
		}
		sb = 2 ** p.floor(p.random(2, 12))
		index = 0
		canvas.dataset.done = "false"
		p.loop()
	}

	const drawTri = (t: Tri): void => {
		const a = p.random(p.TWO_PI)
		let r = t.r * p.random(1)
		r *= p.map(
			p.abs(((a + t.a) % (p.TWO_PI / 3)) - p.PI / 3),
			0,
			p.PI / 3,
			0.8,
			0.4,
		)
		const cx = t.x + p.cos(a) * r
		const cy = t.y + p.sin(a) * r
		const da = p.TWO_PI / 3
		const sb2 = sb / 2 ** t.sub
		for (let j = 0; j < 3; j++) {
			const ang = t.a + da * j
			const x1 = t.x + p.cos(ang) * t.r
			const x2 = t.x + p.cos(ang + da) * t.r
			const y1 = t.y + p.sin(ang) * t.r
			const y2 = t.y + p.sin(ang + da) * t.r
			for (let i = 0; i < sb2; i++) {
				ctx.strokeStyle = getColor(p.random(colors.length))
				ctx.beginPath()
				ctx.moveTo(cx, cy)
				ctx.lineTo(p.map(i, 0, sb2, x1, x2), p.map(i, 0, sb2, y1, y2))
				ctx.stroke()
			}
		}
	}

	p.draw = (): void => {
		if (index >= tris.length) {
			canvas.dataset.done = "true"
			p.noLoop()
			return
		}
		ctx.save()
		ctx.translate(offsetX, offsetY)
		ctx.rotate(rotation)
		ctx.lineWidth = 1
		const start = performance.now()
		while (index < tris.length && performance.now() - start < FRAME_BUDGET_MS) {
			drawTri(tris[index])
			index++
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "triangleslines",
	})
}

new p5(sketch)
