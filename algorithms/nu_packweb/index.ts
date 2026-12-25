import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"
import { type Disc, packDiscs, spanningTree } from "../../helpers/packedTree.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Packed discs used three times: as the vertices of a Delaunay mesh whose triangles take
// palette gradients, as the nodes of the spanning tree drawn over the mesh as tapered
// ribbons, and as rings, each disc a target of concentric bands. A grain pass ends it.

const css = (c: Rgb, alpha = 1): string =>
	`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`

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

	// Darkest palette color, for the background and the lead lines
	const darkest = (rgb: Rgb[]): Rgb =>
		rgb.reduce((a, b) => (a[0] + a[1] + a[2] <= b[0] + b[1] + b[2] ? a : b))

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const w = p.width
		const h = p.height
		const u = h / 960
		const rgb = p.shuffle(paletteToRgb(p, colors))
		const dark = darkest(rgb)
		const light = rgb.filter((c) => c !== dark)
		const ramp = light.length > 1 ? light : rgb

		ctx.save()
		ctx.fillStyle = css(dark)
		ctx.fillRect(0, 0, w, h)

		// Discs: large where the noise is high, a dust of small ones elsewhere
		const det = p.random(0.0015, 0.004) / u
		const maxSize = 150 * u
		const discs = packDiscs(p.round(60000 * (w / h)), maxSize, (): Disc => {
			const x = p.random(-0.05, 1.05) * w
			const y = p.random(-0.05, 1.05) * h
			const n = p.noise(x * det, y * det) ** 1.6
			const s = Math.max(6 * u, n * maxSize * p.random(p.random(0.3, 1), 1))
			return { x, y, s }
		})

		// Mesh: each triangle a gradient between two palette positions
		const colDet = p.random(0.0008, 0.002) / u
		const colShift = p.random(100)
		const along = (x: number, y: number): number =>
			p.noise(colShift + x * colDet, colShift + y * colDet) * ramp.length * 2
		ctx.lineJoin = "round"
		for (const [a, b, c] of triangulatePoints(discs)) {
			const cx = (a.x + b.x + c.x) / 3
			const cy = (a.y + b.y + c.y) / 3
			const v = along(cx, cy)
			const g = ctx.createLinearGradient(
				a.x,
				a.y,
				(b.x + c.x) / 2,
				(b.y + c.y) / 2,
			)
			g.addColorStop(0, css(gradientColor(ramp, v, 1.4)))
			g.addColorStop(1, css(gradientColor(ramp, v + p.random(0.3, 0.9), 1.4)))
			ctx.beginPath()
			ctx.moveTo(a.x, a.y)
			ctx.lineTo(b.x, b.y)
			ctx.lineTo(c.x, c.y)
			ctx.closePath()
			ctx.fillStyle = g
			ctx.fill()
			ctx.strokeStyle = css(dark, 0.85)
			ctx.lineWidth = 2.5 * u
			ctx.stroke()
		}

		// Spanning tree: ribbons that thin out from the larger disc to the smaller one
		const tree = spanningTree(discs, p.floor(p.random(discs.length)))
		const lightest = rgb.reduce((a, b) =>
			a[0] + a[1] + a[2] >= b[0] + b[1] + b[2] ? a : b,
		)
		ctx.fillStyle = css(lightest, 0.92)
		ctx.strokeStyle = css(dark)
		ctx.lineWidth = 1.5 * u
		for (const [a, b] of tree) {
			const ang = Math.atan2(b.y - a.y, b.x - a.x) + p.HALF_PI
			const wa = a.s * 0.13
			const wb = b.s * 0.13
			ctx.beginPath()
			ctx.moveTo(a.x + Math.cos(ang) * wa, a.y + Math.sin(ang) * wa)
			ctx.lineTo(b.x + Math.cos(ang) * wb, b.y + Math.sin(ang) * wb)
			ctx.lineTo(b.x - Math.cos(ang) * wb, b.y - Math.sin(ang) * wb)
			ctx.lineTo(a.x - Math.cos(ang) * wa, a.y - Math.sin(ang) * wa)
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}

		// Rings: a shadow, a dark rim, then concentric bands walking the palette
		for (const d of discs) {
			const r = d.s * 0.36
			const v = along(d.x, d.y) + 0.5
			const shadow = ctx.createRadialGradient(
				d.x,
				d.y,
				r * 0.8,
				d.x,
				d.y,
				r * 1.6,
			)
			shadow.addColorStop(0, css(dark, 0.45))
			shadow.addColorStop(1, css(dark, 0))
			ctx.fillStyle = shadow
			ctx.beginPath()
			ctx.arc(d.x, d.y, r * 1.6, 0, p.TWO_PI)
			ctx.fill()
			ctx.fillStyle = css(dark)
			ctx.beginPath()
			ctx.arc(d.x, d.y, r * 1.08, 0, p.TWO_PI)
			ctx.fill()
			const bands = Math.max(1, Math.round(r / (7 * u)))
			for (let k = 0; k < bands; k++) {
				const rr = r * (1 - k / bands)
				ctx.fillStyle = css(gradientColor(ramp, v + k * 0.37, 1))
				ctx.beginPath()
				ctx.arc(d.x, d.y, rr, 0, p.TWO_PI)
				ctx.fill()
			}
		}
		ctx.restore()
		grain(ctx)
	}

	// Brightness noise over every device pixel
	const grain = (ctx: CanvasRenderingContext2D): void => {
		const { width, height } = ctx.canvas
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		const image = ctx.getImageData(0, 0, width, height)
		const data = image.data
		for (let i = 0; i < data.length; i += 4) {
			const n = (Math.random() - 0.5) * 22
			data[i] += n
			data[i + 1] += n
			data[i + 2] += n
		}
		ctx.putImageData(image, 0, 0)
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_packweb",
	})
}

new p5(sketch)
