import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of mmggmm: the same grid of nodes over squares and discs. At every node the
// quarter arc and the spokes spin one whole turn per loop around the node, neighbouring nodes
// spinning opposite ways. At time 0 it is the still's picture; it loops.

// Drawn on a square of the canvas's short side, centered, in a 960 space for the line width
const SPACE = 960

// One node: the colors in force for each of its parts (null: not drawn), in drawing order
type Node = {
	x: number
	y: number
	dir: number
	stroke: string | null
	disc: string | null
	arc: [number, number] | null
	diamondFill: string | null
	diamond: boolean
	square: boolean
	squareFill: string | null
	spokes: number[]
	small: string | null
	dot: string
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let nodes: Node[] = []
	let cells: HTMLCanvasElement
	let ss = 1
	let rr = 1
	let lineWidth = 1
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	// A palette color, with the same random call as getRandomColor
	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// The still's random calls, in the same order: the squares and discs between the nodes go to a
	// canvas that does not move, the nodes are stored
	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		cells = document.createElement("canvas")
		cells.width = p.width
		cells.height = p.height
		const bg = cells.getContext("2d")
		if (!bg) return
		bg.fillStyle = rcol()
		bg.fillRect(0, 0, p.width, p.height)

		const size = p.min(p.width, p.height)
		lineWidth = (2 * size) / SPACE
		const cc = p.floor(p.random(4, 13))
		ss = size / (cc + 1)
		rr = ss * 0.5
		bg.translate((p.width - size) / 2, (p.height - size) / 2)
		for (let j = 0; j < cc - 1; j++) {
			for (let i = 0; i < cc - 1; i++) {
				const xx = (i + 1) * ss
				const yy = (j + 1) * ss
				const rnd = p.floor(p.random(4))
				bg.fillStyle = rcol()
				if (rnd === 0) bg.fillRect(xx, yy, ss, ss)
				if (rnd === 1) {
					bg.beginPath()
					bg.arc(xx + rr, yy + rr, rr, 0, p.TWO_PI)
					bg.fill()
				}
			}
		}

		nodes = []
		const ox = (p.width - size) / 2
		const oy = (p.height - size) / 2
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const rnd = p.floor(p.random(3))
				let stroke: string | null = rcol()
				let fill: string | null = rcol()
				const node: Node = {
					x: ox + (i + 1) * ss,
					y: oy + (j + 1) * ss,
					dir: (i + j) % 2 === 0 ? 1 : -1,
					stroke: null,
					disc: null,
					arc: null,
					diamondFill: null,
					diamond: false,
					square: false,
					squareFill: null,
					spokes: [],
					small: null,
					dot: "",
				}
				if (rnd === 0) {
					stroke = null
					node.disc = fill
				}
				node.stroke = stroke
				if (p.random(1) < 0.6) {
					const a1 = p.floor(p.random(4)) * p.HALF_PI
					const a2 = a1 + p.floor(p.random(4)) * p.HALF_PI
					fill = null
					// Nothing is drawn when both angles match
					if (a2 > a1) node.arc = [a1, a2]
				}
				if (rnd === 2) {
					node.diamond = true
					node.diamondFill = fill
				}
				if (p.random(1) < 0.2) {
					node.square = true
					node.squareFill = fill
				}
				if (p.random(1) < 0.9) {
					// Right, down, left, up
					for (let k = 0; k < 4; k++) {
						if (p.random(1) < 0.6) node.spokes.push((k * p.PI) / 2)
					}
				}
				if (p.random(1) < 0.4) node.small = rcol()
				node.dot = rcol()
				nodes.push(node)
			}
		}
		ready = true
	}

	// Fills, then strokes, the current path with the node's colors
	const paint = (
		ctx: CanvasRenderingContext2D,
		fill: string | null,
		stroke: string | null,
	): void => {
		if (fill) {
			ctx.fillStyle = fill
			ctx.fill()
		}
		if (stroke) {
			ctx.strokeStyle = stroke
			ctx.stroke()
		}
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(cells, 0, 0)
		ctx.lineWidth = lineWidth
		ctx.lineCap = "butt"
		ctx.lineJoin = "miter"
		for (const n of nodes) {
			const { x, y, stroke } = n
			const turn = phase * n.dir
			if (n.disc) {
				ctx.beginPath()
				ctx.arc(x, y, rr, 0, p.TWO_PI)
				paint(ctx, n.disc, null)
			}
			if (n.arc && stroke) {
				ctx.beginPath()
				ctx.arc(x, y, rr, n.arc[0] + turn, n.arc[1] + turn)
				paint(ctx, null, stroke)
			}
			if (n.diamond) {
				ctx.beginPath()
				ctx.moveTo(x - rr, y)
				ctx.lineTo(x, y - rr)
				ctx.lineTo(x + rr, y)
				ctx.lineTo(x, y + rr)
				ctx.closePath()
				paint(ctx, n.diamondFill, stroke)
			}
			if (n.square) {
				ctx.beginPath()
				ctx.rect(x - rr, y - rr, ss, ss)
				paint(ctx, n.squareFill, stroke)
			}
			if (n.spokes.length > 0 && stroke) {
				ctx.beginPath()
				for (const a of n.spokes) {
					ctx.moveTo(x + Math.cos(a + turn) * rr, y + Math.sin(a + turn) * rr)
					ctx.lineTo(x, y)
				}
				paint(ctx, null, stroke)
			}
			if (n.small) {
				ctx.beginPath()
				ctx.rect(x - rr * 0.5, y - rr * 0.5, rr, rr)
				paint(ctx, n.small, stroke)
			}
			ctx.beginPath()
			ctx.arc(x, y, ss * 0.025, 0, p.TWO_PI)
			paint(ctx, n.dot, stroke)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "mmggmm/mmggmm_motion",
	})
}

new p5(sketch)
