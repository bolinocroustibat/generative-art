import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Hilbert curves in a quadtree. The canvas is split into large squares, subdivided where a
// noise field is high. Each leaf holds a Hilbert curve whose order follows the leaf's size,
// so the line spacing stays about the same everywhere (or, in some pictures, grows with the
// leaf). Each curve is a thick ribbon with round joins over the leaf's background, colored
// in chunks along its length between two palette colors, with a faint offset shadow. Leaves
// in the same area share colors, so the picture reads as regions; thin grout separates them.

type Leaf = { x: number; y: number; s: number; depth: number }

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

	// Position of index d along a Hilbert curve filling an n x n grid (n a power of two)
	const d2xy = (n: number, d: number): [number, number] => {
		let x = 0
		let y = 0
		let t = d
		for (let s = 1; s < n; s *= 2) {
			const rx = 1 & Math.floor(t / 2)
			const ry = 1 & (t ^ rx)
			if (ry === 0) {
				if (rx === 1) {
					x = s - 1 - x
					y = s - 1 - y
				}
				const tmp = x
				x = y
				y = tmp
			}
			x += s * rx
			y += s * ry
			t = Math.floor(t / 4)
		}
		return [x, y]
	}

	const luminance = (hex: string): number => {
		const c = p.color(hex)
		return p.red(c) * 0.3 + p.green(c) * 0.59 + p.blue(c) * 0.11
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const u = p.height / 960
		const sorted = [...colors].sort((a, b) => luminance(a) - luminance(b))
		// Grout: the darkest color, or now and then the lightest
		const groutDark = p.random(1) < 0.75
		const grout = groutDark ? sorted[0] : sorted[sorted.length - 1]
		let inks = groutDark ? sorted.slice(1) : sorted.slice(0, -1)
		if (inks.length < 3) inks = [...sorted]
		inks = p.shuffle(inks)

		ctx.fillStyle = grout
		ctx.fillRect(0, 0, p.width, p.height)

		// Quadtree
		const rows = p.random([1, 2, 2, 3])
		const size = p.height / rows
		const cols = Math.ceil(p.width / size)
		const offsetX = (p.width - cols * size) / 2
		const det = p.random(0.0015, 0.0035) / u
		const maxDepth = p.random([3, 4, 4, 5])
		const leaves: Leaf[] = []
		const split = (t: Leaf): void => {
			const n = p.noise((t.x + t.s / 2) * det, (t.y + t.s / 2) * det)
			const chance = n * 1.6 - t.depth * 0.17 + (t.depth === 0 ? 0.3 : 0)
			if (t.depth < maxDepth && t.s / 2 > 40 * u && p.random(1) < chance) {
				const h = t.s / 2
				for (const [dx, dy] of [
					[0, 0],
					[h, 0],
					[0, h],
					[h, h],
				]) {
					split({ x: t.x + dx, y: t.y + dy, s: h, depth: t.depth + 1 })
				}
			} else {
				leaves.push(t)
			}
		}
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				split({ x: offsetX + i * size, y: j * size, s: size, depth: 0 })
			}
		}

		// Spacing: even across leaves, or growing with the leaf for texture
		const even = p.random(1) < 0.7
		const spacing = p.random(11, 20) * u
		const fixedOrder = p.random([3, 4])
		const weight = p.random(0.42, 0.62)
		const chunk = p.random([3, 5, 8, 13])
		const colorDet = p.random(0.0007, 0.0016) / u
		const shadowColor = groutDark ? grout : sorted[0]

		for (const leaf of leaves) {
			const cx = leaf.x + leaf.s / 2
			const cy = leaf.y + leaf.s / 2
			const k = Math.floor(
				p.noise(100 + cx * colorDet, 100 + cy * colorDet) * inks.length * 2.2,
			)
			const bg = inks[k % inks.length]
			const c1 = inks[(k + 1) % inks.length]
			const c2 = inks[(k + 2) % inks.length]
			const gap = Math.max(1, Math.min(3 * u, leaf.s * 0.025))
			const order = even
				? Math.max(1, Math.min(7, Math.round(Math.log2(leaf.s / spacing))))
				: Math.max(
						1,
						Math.min(fixedOrder, Math.floor(Math.log2(leaf.s / (6 * u)))),
					)
			drawLeaf(ctx, leaf, order, bg, c1, c2, shadowColor, gap, weight, chunk, u)
		}
	}

	const drawLeaf = (
		ctx: CanvasRenderingContext2D,
		leaf: Leaf,
		order: number,
		bg: string,
		c1: string,
		c2: string,
		shadow: string,
		gap: number,
		weight: number,
		chunk: number,
		u: number,
	): void => {
		const x = leaf.x + gap / 2
		const y = leaf.y + gap / 2
		const s = leaf.s - gap
		ctx.save()
		ctx.beginPath()
		ctx.rect(x, y, s, s)
		ctx.clip()
		ctx.fillStyle = bg
		ctx.fillRect(x, y, s, s)

		const n = 2 ** order
		const cell = s / n
		// Random rotation and mirror of the curve
		const rot = Math.floor(p.random(4))
		const flip = p.random(1) < 0.5
		const pts: [number, number][] = []
		for (let d = 0; d < n * n; d++) {
			let [i, j] = d2xy(n, d)
			if (flip) i = n - 1 - i
			for (let r = 0; r < rot; r++) {
				const tmp = i
				i = n - 1 - j
				j = tmp
			}
			pts.push([x + (i + 0.5) * cell, y + (j + 0.5) * cell])
		}

		ctx.lineCap = "round"
		ctx.lineJoin = "round"
		const lw = cell * weight

		// Shadow
		const off = Math.max(1, lw * 0.22)
		ctx.strokeStyle = shadow
		ctx.globalAlpha = 0.28
		ctx.lineWidth = lw
		ctx.beginPath()
		ctx.moveTo(pts[0][0] + off, pts[0][1] + off)
		for (let q = 1; q < pts.length; q++)
			ctx.lineTo(pts[q][0] + off, pts[q][1] + off)
		ctx.stroke()
		ctx.globalAlpha = 1

		// Ribbon in chunks: lengths vary around `chunk` segments
		let q = 0
		let alt = p.random(1) < 0.5
		while (q < pts.length - 1) {
			const len = Math.max(1, Math.round(chunk * p.random(0.5, 1.6)))
			const end = Math.min(pts.length - 1, q + len)
			ctx.strokeStyle = alt ? c1 : c2
			ctx.beginPath()
			ctx.moveTo(pts[q][0], pts[q][1])
			for (let r = q + 1; r <= end; r++) ctx.lineTo(pts[r][0], pts[r][1])
			ctx.stroke()
			q = end
			alt = !alt
		}

		// Thin highlight along the middle of the ribbon
		if (lw > 6 * u) {
			ctx.strokeStyle = bg
			ctx.globalAlpha = 0.25
			ctx.lineWidth = Math.max(0.6, lw * 0.1)
			ctx.beginPath()
			ctx.moveTo(pts[0][0], pts[0][1])
			for (let r = 1; r < pts.length; r++) ctx.lineTo(pts[r][0], pts[r][1])
			ctx.stroke()
			ctx.globalAlpha = 1
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_hilbertquad",
	})
}

new p5(sketch)
