import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { type Disc, packDiscs } from "../../helpers/packedTree.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// A herbarium sheet. Leaves lie on paper, one in each disc of a circle packing, turned
// at random. Each leaf is a pointed outline filled with a soft gradient over a shadow,
// and its veins grow by space colonization: a midrib runs from the stalk to the tip and
// secondary veins branch from it toward points scattered inside the outline. A vein is as
// thick as the number of tips it feeds (thick midrib, hair-thin ends). One leaf per frame.

type Leaf = {
	disc: Disc
	angle: number
	color: Rgb
}

type Vein = {
	x: number
	y: number
	parent: number
	tips: number
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
]

const css = (c: Rgb, alpha = 1): string =>
	`rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha})`

const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let unit = 1
	let paper: Rgb = [240, 235, 220]
	let ink: Rgb = [30, 30, 30]
	let leaves: Leaf[] = []
	let next = 0
	let veinLight = true
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		paper = mix(sorted[sorted.length - 1], [250, 246, 236], 0.35)
		ink = sorted[0]
		const middle = sorted.slice(1, -1)
		const pool = middle.length > 0 ? middle : sorted
		veinLight = p.random(1) < 0.6

		const maxSize = p.random(300, 440) * unit
		const minSize = 60 * unit
		const margin = 40 * unit
		const discs = packDiscs(9000, maxSize, () => ({
			x: p.random(-margin, p.width + margin),
			y: p.random(-margin, p.height + margin),
			s: minSize + (maxSize - minSize) * p.random(1) ** 2.2,
		}))
		const baseAngle = p.random(p.TWO_PI)
		const aligned = p.random(1) < 0.3
		leaves = discs.map(
			(disc): Leaf => ({
				disc,
				angle: aligned ? baseAngle + p.random(-0.5, 0.5) : p.random(p.TWO_PI),
				color: p.random(pool),
			}),
		)
		// Shuffled so that the overlaps fall at random
		for (let i = leaves.length - 1; i > 0; i--) {
			const j = p.floor(p.random(i + 1))
			;[leaves[i], leaves[j]] = [leaves[j], leaves[i]]
		}

		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.fillStyle = css(paper)
		context.fillRect(0, 0, context.canvas.width, context.canvas.height)
		context.restore()
		// Paper grain
		const grains = Math.round(p.width * p.height * 0.02)
		for (let i = 0; i < grains; i++) {
			context.fillStyle = css(
				p.random(1) < 0.5 ? ink : [255, 255, 255],
				p.random(0.02, 0.06),
			)
			context.fillRect(
				p.random(p.width),
				p.random(p.height),
				p.random(0.5, 1.5) * unit,
				p.random(0.5, 1.5) * unit,
			)
		}

		next = 0
		ready = true
		context.canvas.dataset.done = "false"
		p.loop()
	}

	// Space colonization in leaf coordinates: nodes grow from a midrib toward attractors
	// inside the outline until every attractor is reached or growth stops
	const growVeins = (
		length: number,
		inside: (x: number, y: number) => boolean,
		width: number,
	): Vein[] => {
		const step = length * 0.012
		const influence = length * 0.16
		const kill = step * 2.5
		const veins: Vein[] = []
		const cell = influence
		const grid = new Map<number, number[]>()
		const key = (gx: number, gy: number): number =>
			(gx + 2048) * 4096 + (gy + 2048)
		const addNode = (x: number, y: number, parent: number): number => {
			veins.push({ x, y, parent, tips: 0 })
			const id = veins.length - 1
			const k = key(Math.floor(x / cell), Math.floor(y / cell))
			const list = grid.get(k)
			if (list) list.push(id)
			else grid.set(k, [id])
			return id
		}

		// Midrib from the base to near the tip, slightly bent
		const bend = p.random(-0.04, 0.04) * length
		let previous = addNode(0, 0, -1)
		const ribEnd = length * p.random(0.86, 0.94)
		for (let x = step; x < ribEnd; x += step) {
			const t = x / length
			previous = addNode(x, bend * Math.sin(Math.PI * t), previous)
		}

		// Attractors scattered inside the outline
		const count = p.floor(p.random(160, 320))
		const ax: number[] = []
		const ay: number[] = []
		for (let t = 0; t < count * 20 && ax.length < count; t++) {
			const x = p.random(length)
			const y = p.random(-width, width)
			if (inside(x, y)) {
				ax.push(x)
				ay.push(y)
			}
		}
		const alive = new Uint8Array(ax.length).fill(1)
		let remaining = ax.length

		for (let iteration = 0; iteration < 400 && remaining > 0; iteration++) {
			const pull = new Map<number, [number, number]>()
			for (let a = 0; a < ax.length; a++) {
				if (!alive[a]) continue
				const gx = Math.floor(ax[a] / cell)
				const gy = Math.floor(ay[a] / cell)
				let best = -1
				let record = influence
				for (let ox = -1; ox <= 1; ox++) {
					for (let oy = -1; oy <= 1; oy++) {
						const list = grid.get(key(gx + ox, gy + oy))
						if (!list) continue
						for (const id of list) {
							const d = Math.hypot(veins[id].x - ax[a], veins[id].y - ay[a])
							if (d < record) {
								record = d
								best = id
							}
						}
					}
				}
				if (best < 0) continue
				if (record < kill) {
					alive[a] = 0
					remaining--
					continue
				}
				const dx = (ax[a] - veins[best].x) / record
				const dy = (ay[a] - veins[best].y) / record
				const sum = pull.get(best)
				if (sum) {
					sum[0] += dx
					sum[1] += dy
				} else pull.set(best, [dx, dy])
			}
			if (pull.size === 0) break
			for (const [id, [sx, sy]] of pull) {
				const m = Math.hypot(sx, sy)
				if (m < 1e-3) continue
				const v = veins[id]
				addNode(v.x + (sx / m) * step, v.y + (sy / m) * step, id)
			}
		}

		// Pipe model: each node counts the tips it feeds
		const children = new Uint16Array(veins.length)
		for (const v of veins) if (v.parent >= 0) children[v.parent]++
		for (let i = veins.length - 1; i >= 0; i--) {
			const v = veins[i]
			if (children[i] === 0) v.tips += 1
			if (v.parent >= 0) veins[v.parent].tips += v.tips
		}
		return veins
	}

	const drawLeaf = (leaf: Leaf): void => {
		const { disc, angle, color } = leaf
		const total = disc.s * 1.3
		const stalk = total * p.random(0.06, 0.12)
		const length = total - stalk
		const width = length * p.random(0.17, 0.32)
		const skew = p.random(-0.12, 0.12)
		const shape = p.random(0.65, 1.15)
		const serrated = p.random(1) < 0.3
		const teeth = p.floor(p.random(14, 30))
		const halfWidth = (x: number, side: number): number => {
			const t = p.constrain(x / length, 0, 1)
			let h = width * Math.sin(Math.PI * t ** shape) ** 0.8
			h *= 1 + skew * side
			if (serrated) {
				const tooth = (t * teeth) % 1
				h *= 1 - 0.06 * tooth
			}
			return h
		}
		const inside = (x: number, y: number): boolean =>
			y < 0 ? -y < halfWidth(x, -1) * 0.94 : y < halfWidth(x, 1) * 0.94

		const veins = growVeins(length, inside, width * 1.2)

		context.save()
		context.translate(disc.x, disc.y)
		context.rotate(angle)
		context.translate(-total / 2 + stalk, 0)

		const outline = new Path2D()
		const samples = 120
		outline.moveTo(0, 0)
		for (let i = 1; i <= samples; i++) {
			const x = (i / samples) * length
			outline.lineTo(x, -halfWidth(x, -1))
		}
		for (let i = samples - 1; i >= 1; i--) {
			const x = (i / samples) * length
			outline.lineTo(x, halfWidth(x, 1))
		}
		outline.closePath()

		const dark = mix(color, ink, 0.45)
		const light = mix(color, paper, 0.3)

		// Shadow, cast by a filled copy of the outline
		context.save()
		context.shadowColor = css(ink, 0.28)
		context.shadowBlur = 16 * unit
		context.shadowOffsetX = 5 * unit
		context.shadowOffsetY = 7 * unit
		context.fillStyle = css(color)
		context.fill(outline)
		context.restore()

		const gradient = context.createLinearGradient(0, -width, 0, width)
		gradient.addColorStop(0, css(mix(color, ink, 0.25)))
		gradient.addColorStop(0.45, css(light))
		gradient.addColorStop(0.55, css(color))
		gradient.addColorStop(1, css(mix(color, ink, 0.3)))
		context.fillStyle = gradient
		context.fill(outline)
		const along = context.createLinearGradient(0, 0, length, 0)
		along.addColorStop(0, css(paper, 0))
		along.addColorStop(1, css(paper, 0.18))
		context.fillStyle = along
		context.fill(outline)

		// Veins, clipped to the blade
		const root = veins[0]
		const maxTips = root ? root.tips : 1
		const veinColor = veinLight ? mix(color, paper, 0.65) : dark
		const maxWidth = Math.max(1.2 * unit, width * 0.09)
		context.save()
		context.clip(outline)
		context.lineCap = "round"
		context.strokeStyle = css(veinColor, 0.95)
		for (let i = 1; i < veins.length; i++) {
			const v = veins[i]
			if (v.parent < 0) continue
			const parent = veins[v.parent]
			context.lineWidth = Math.max(
				0.35 * unit,
				maxWidth * (v.tips / maxTips) ** 0.6,
			)
			context.beginPath()
			context.moveTo(parent.x, parent.y)
			context.lineTo(v.x, v.y)
			context.stroke()
		}
		context.restore()

		context.lineWidth = 1.2 * unit
		context.strokeStyle = css(dark, 0.8)
		context.stroke(outline)

		// Stalk
		context.lineCap = "round"
		context.strokeStyle = css(mix(color, ink, 0.3))
		context.lineWidth = maxWidth * 1.1
		context.beginPath()
		context.moveTo(-stalk, stalk * p.random(-0.25, 0.25))
		context.quadraticCurveTo(-stalk * 0.4, 0, maxWidth * 0.5, 0)
		context.stroke()
		context.restore()
	}

	p.draw = (): void => {
		if (!ready) return
		const start = performance.now()
		while (next < leaves.length && performance.now() - start < 30) {
			drawLeaf(leaves[next])
			next++
		}
		if (next >= leaves.length) {
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_leafveins",
	})
}

new p5(sketch)
