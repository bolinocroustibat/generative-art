import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of truchet: the same tiles at several scales. One after another, most tiles turn
// a slow quarter turn, which reroutes the ribbons through them, and later another quarter, back
// to their first layout; every tile picks its own two moments in the loop, so the ribbons keep
// rearranging here and there. At time 0 it is the still's picture; it loops.

// Share of the loop a quarter turn takes, and share of the tiles that turn
const TURN_LENGTH = 0.3
const TURNING = 0.6

type Tile = { x: number; y: number; s: number; depth: number }

type Placed = Tile & {
	bg: string
	fg: string
	accent: string
	turn: boolean
	gap: number
	// Start of each quarter turn, as a share of the loop (none when t1 is negative)
	t1: number
	t2: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let grout = "#000"
	let u = 1
	let placed: Placed[] = []
	// Every tile at rest (first layout) and turned a quarter (second layout)
	let rest: HTMLCanvasElement
	let turned: HTMLCanvasElement

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const layer = (): HTMLCanvasElement => {
		const canvas = document.createElement("canvas")
		canvas.width = p.width
		canvas.height = p.height
		return canvas
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		u = p.height / 960
		const palette = p.shuffle([...colors])
		grout = palette[0]
		const inks = palette.length > 2 ? palette.slice(1) : palette

		// Quadtree: subdivide where the noise is high, more rarely at each depth
		const rows = p.random([2, 3, 4])
		const size = p.height / rows
		const cols = Math.ceil(p.width / size)
		const offsetX = (p.width - cols * size) / 2
		const det = p.random(0.0015, 0.004) / u
		const maxDepth = p.random([3, 4, 4, 5])
		const tiles: Tile[] = []
		const split = (t: Tile): void => {
			const n = p.noise((t.x + t.s / 2) * det, (t.y + t.s / 2) * det)
			const chance = n * 1.5 - t.depth * 0.18
			const small = t.s / 2 < 24 * u
			if (t.depth < maxDepth && !small && p.random(1) < chance) {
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
				tiles.push(t)
			}
		}
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				split({ x: offsetX + i * size, y: j * size, s: size, depth: 0 })
			}
		}

		// Color pairs by area: a slow noise picks the background, the band takes the next
		const colorDet = p.random(0.0006, 0.0015) / u
		const flipDet = p.random(0.004, 0.012) / u
		placed = tiles.map((t) => {
			const cx = t.x + t.s / 2
			const cy = t.y + t.s / 2
			const k = Math.floor(
				p.noise(100 + cx * colorDet, 100 + cy * colorDet) * inks.length * 2,
			)
			// Inverted colors at odd depths, as in multi-scale Truchet patterns
			const swap = t.depth % 2 === 1
			const turn =
				p.noise(200 + cx * flipDet, 200 + cy * flipDet) > 0.5 !==
				p.random(1) < 0.25
			return {
				...t,
				bg: inks[(k + (swap ? 1 : 0)) % inks.length],
				fg: inks[(k + (swap ? 0 : 1)) % inks.length],
				accent: inks[(k + 2) % inks.length],
				turn,
				// Grout thinner around small tiles
				gap: Math.max(0.5, Math.min(2 * u, t.s * 0.02)),
				t1: 0,
				t2: 0,
			}
		})

		// Motion only, after all of the still's random calls: two quarter turns that do not
		// overlap and both end within the loop
		for (const t of placed) {
			if (p.random(1) >= TURNING) {
				t.t1 = -1
				continue
			}
			t.t1 = p.random(0, 1 - 2 * TURN_LENGTH)
			t.t2 = p.random(t.t1 + TURN_LENGTH, 1 - TURN_LENGTH)
		}

		if (!rest) rest = layer()
		if (!turned) turned = layer()
		paint(rest, false)
		paint(turned, true)
		ready = true
	}

	const paint = (canvas: HTMLCanvasElement, flipped: boolean): void => {
		const ctx = canvas.getContext("2d")
		if (!ctx) return
		ctx.fillStyle = grout
		ctx.fillRect(0, 0, canvas.width, canvas.height)
		for (const t of placed) drawTile(ctx, t, flipped ? Math.PI / 2 : 0)
	}

	// A tile turned by `angle` around its center, clipped to its square
	const drawTile = (
		ctx: CanvasRenderingContext2D,
		t: Placed,
		angle: number,
	): void => {
		const { bg, fg, accent, turn, gap } = t
		const x = t.x + gap / 2
		const y = t.y + gap / 2
		const s = t.s - gap
		ctx.save()
		ctx.beginPath()
		ctx.rect(x, y, s, s)
		ctx.clip()
		ctx.fillStyle = bg
		ctx.fillRect(x, y, s, s)
		if (angle !== 0) {
			ctx.translate(x + s / 2, y + s / 2)
			ctx.rotate(angle)
			ctx.translate(-x - s / 2, -y - s / 2)
		}

		// The two corners the bands turn around, and the two left free
		const corners: [number, number][] = turn
			? [
					[x, y],
					[x + s, y + s],
				]
			: [
					[x + s, y],
					[x, y + s],
				]
		const free: [number, number][] = turn
			? [
					[x + s, y],
					[x, y + s],
				]
			: [
					[x, y],
					[x + s, y + s],
				]

		const inner = s / 3
		const outer = (2 * s) / 3
		for (const [cx, cy] of corners) {
			ctx.beginPath()
			ctx.arc(cx, cy, outer, 0, p.TWO_PI)
			ctx.arc(cx, cy, inner, 0, p.TWO_PI, true)
			ctx.fillStyle = fg
			ctx.fill()
			// Lines along the band
			const lines = Math.max(1, Math.round(s / (18 * u)))
			ctx.strokeStyle = bg
			ctx.globalAlpha = 0.35
			ctx.lineWidth = Math.max(0.5, s * 0.008)
			for (let i = 1; i <= lines; i++) {
				const r = inner + ((outer - inner) * i) / (lines + 1)
				ctx.beginPath()
				ctx.arc(cx, cy, r, 0, p.TWO_PI)
				ctx.stroke()
			}
			ctx.globalAlpha = 1
			// Small dot where the band's corner was
			ctx.beginPath()
			ctx.arc(cx, cy, s / 9, 0, p.TWO_PI)
			ctx.fillStyle = accent
			ctx.fill()
		}
		for (const [cx, cy] of free) {
			ctx.beginPath()
			ctx.arc(cx, cy, s / 6, 0, p.TWO_PI)
			ctx.fillStyle = fg
			ctx.fill()
		}
		ctx.restore()
	}

	// Progress of a quarter turn that starts at `start`, eased in and out
	const progress = (time: number, start: number): number => {
		const k = Math.min(1, Math.max(0, (time - start) / TURN_LENGTH))
		return k * k * (3 - 2 * k)
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const time = loopPhase(p) / p.TWO_PI
		ctx.drawImage(rest, 0, 0)
		for (const t of placed) {
			if (t.t1 < 0) continue
			const quarters = progress(time, t.t1) + progress(time, t.t2)
			if (quarters === 0 || quarters === 2) continue
			if (quarters === 1) {
				ctx.drawImage(turned, t.x, t.y, t.s, t.s, t.x, t.y, t.s, t.s)
			} else {
				drawTile(ctx, t, (quarters * Math.PI) / 2)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "truchet/truchet_motion",
	})
}

new p5(sketch)
