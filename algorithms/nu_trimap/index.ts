import p5 from "p5"
import { HeightField } from "../../helpers/heightField.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
	triangulate,
} from "../../helpers/index.ts"
import { packDiscs } from "../../helpers/packedTree.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// A relief laid as a mosaic of triangles. Points are packed over a noise height field,
// closer together where the slope is steep, and joined by a Delaunay triangulation. Each
// triangle is lifted to 3D by the height of its corners and shaded by how its face turns
// toward a light from the top left; its color is the height band of its middle, and below
// sea level the tiles lie flat in the water's color. Thin gaps of grout separate the tiles.

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb): string => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.height / 960
		const rgb = paletteToRgb(p, colors)
		const water = rgb.reduce((a, b) => (b[2] - b[0] > a[2] - a[0] ? b : a))
		const rest = rgb.filter((c) => c !== water)
		const sortedRest = [...rest].sort((a, b) => luminance(a) - luminance(b))
		const grout = sortedRest[0] ?? [20, 20, 20]
		let land = sortedRest.slice(1)
		if (land.length === 0) land = rgb
		if (p.random(1) < 0.5) land = p.shuffle(land)

		const ox = p.random(1000)
		const oy = p.random(1000)
		const det = p.random(0.0012, 0.0022) / unit
		const field = new HeightField(p.width, p.height, 6 * unit, (x, y) => {
			let h = 0
			let amp = 1
			let f = det
			for (let o = 0; o < 4; o++) {
				h += simplexNoise(ox + x * f, oy + y * f, o * 5) * amp
				amp *= 0.5
				f *= 2.2
			}
			return h * 0.5 + 0.5
		})
		const sea = p.random(0.3, 0.45)
		const bands = p.floor(p.random(5, 10))
		const relief = p.random(200, 420) * unit

		// Small tiles on steep ground, large ones on flat ground and at sea
		const small = p.random(9, 14) * unit
		const large = small * p.random(2.5, 4)
		const points = packDiscs(
			Math.floor(p.random(30000, 45000) * (p.width / p.height)),
			large,
			() => {
				const x = p.random(-20, p.width + 20)
				const y = p.random(-20, p.height + 20)
				const [hh, dx, dy] = field.sample(x, y)
				const slope = Math.min(1, Math.hypot(dx, dy) * 40)
				const flat = hh < sea ? 1 : 1 - slope
				return { x, y, s: small + (large - small) * flat }
			},
		)
		for (let x = -40; x <= p.width + 40; x += large) {
			points.push({ x, y: -40, s: large }, { x, y: p.height + 40, s: large })
		}
		for (let y = -40; y <= p.height + 40; y += large) {
			points.push({ x: -40, y, s: large }, { x: p.width + 40, y, s: large })
		}

		context.fillStyle = css(grout)
		context.fillRect(0, 0, p.width, p.height)
		const height = (x: number, y: number): number => {
			const h = field.sample(x, y)[0]
			return Math.max(h, sea)
		}
		const light = [-0.5, -0.6, 0.62]
		const lm = Math.hypot(light[0], light[1], light[2])
		const groutWidth = p.random(0.8, 2) * unit
		context.lineJoin = "round"
		context.lineWidth = groutWidth
		context.strokeStyle = css(grout)
		for (const [a, b, c] of triangulate(points)) {
			const A = points[a]
			const B = points[b]
			const C = points[c]
			const za = height(A.x, A.y) * relief
			const zb = height(B.x, B.y) * relief
			const zc = height(C.x, C.y) * relief
			// Face normal, facing the viewer
			const ux = B.x - A.x
			const uy = B.y - A.y
			const uz = zb - za
			const vx = C.x - A.x
			const vy = C.y - A.y
			const vz = zc - za
			let nx = uy * vz - uz * vy
			let ny = uz * vx - ux * vz
			let nz = ux * vy - uy * vx
			if (nz < 0) {
				nx = -nx
				ny = -ny
				nz = -nz
			}
			const nm = Math.hypot(nx, ny, nz) || 1
			const lit = (nx * light[0] + ny * light[1] + nz * light[2]) / (nm * lm)
			const mx = (A.x + B.x + C.x) / 3
			const my = (A.y + B.y + C.y) / 3
			const hm = field.sample(mx, my)[0]
			let col: Rgb
			if (hm < sea) {
				const depth = (sea - hm) / sea
				col = gradientColor([water, grout], Math.min(0.6, depth * 1.6), 1)
				const sparkle = p.random(0.94, 1.06)
				col = [col[0] * sparkle, col[1] * sparkle, col[2] * sparkle]
			} else {
				const v = (hm - sea) / (1 - sea)
				const band = Math.min(bands - 1, Math.floor(v * bands))
				col = gradientColor(
					land,
					(band / Math.max(1, bands - 1)) * (land.length - 1) * 0.999,
					1,
				)
				const shade = 0.55 + lit * 0.6
				col = [col[0] * shade, col[1] * shade, col[2] * shade]
			}
			context.fillStyle = css(col)
			context.beginPath()
			context.moveTo(A.x, A.y)
			context.lineTo(B.x, B.y)
			context.lineTo(C.x, C.y)
			context.closePath()
			context.fill()
			context.stroke()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_trimap",
	})
}

new p5(sketch)
