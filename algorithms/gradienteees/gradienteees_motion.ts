import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of gradienteees: the same eighty gradient pieces. The discs turn their sweep
// gradients back and forth about their centers, each on its own beat; the hatched corner triangles
// stay still. At time 0 it is the still's picture; it loops.

// Drawn in an 800 x 800 space
const BASE = 800

type Rgb = [number, number, number]

type Piece =
	| {
			kind: "disc"
			x: number
			y: number
			dim: number
			ang: number
			c1: string
			c2: string
			swing: number
			offset: number
	  }
	// A hatched triangle, drawn once into its own canvas at (ox, oy) pixels
	| { kind: "cube"; image: HTMLCanvasElement; ox: number; oy: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let pieces: Piece[] = []
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const rgb = (hex: string): Rgb => {
		const c = p.color(hex)
		return [p.red(c), p.green(c), p.blue(c)]
	}

	// Stores the pieces, spending the still's random calls in its order
	const build = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width, p.height) / BASE
		const w = p.width / unit
		const h = p.height / unit
		pieces = []
		for (let i = 0; i < 80; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const d = p.random(20, 300)
			const r = p.floor(p.random(4)) * p.PI * 0.5
			const c1 = rcol()
			let c2 = rcol()
			while (colors.length > 1 && c1 === c2) c2 = rcol()
			if (p.random(1) < 0.5) pieces.push(cubito(x, y, d, c1, c2))
			else
				pieces.push({
					kind: "disc",
					x,
					y,
					dim: d,
					ang: r,
					c1,
					c2,
					swing: 0,
					offset: 0,
				})
		}
		// Motion only: each disc swings by its own amount, on its own beat
		for (const piece of pieces) {
			if (piece.kind !== "disc") continue
			piece.swing = p.random(0.35, 0.7) * (p.random(1) < 0.5 ? -1 : 1)
			piece.offset = p.random(p.TWO_PI)
		}
	}

	// A corner triangle hatched with diagonal lines fading from c1 to c2, drawn into a canvas
	const cubito = (
		x: number,
		y: number,
		t: number,
		c1: string,
		c2: string,
	): Piece => {
		const cant = p.floor(p.dist(0, 0, t, t))
		const tipo = p.floor(p.random(4))
		const a = rgb(c1)
		const b = rgb(c2)
		// The lines run up to cant (t·√2) long, so they reach past the t square on each side
		const reach = cant - t + 2
		const ox = Math.floor((x - reach) * unit)
		const oy = Math.floor((y - reach) * unit)
		const image = document.createElement("canvas")
		image.width = Math.ceil((t + 2 * reach) * unit) + 2
		image.height = image.width
		const ctx = image.getContext("2d") as CanvasRenderingContext2D
		ctx.translate(-ox, -oy)
		ctx.scale(unit, unit)
		ctx.lineWidth = 1
		ctx.lineCap = "round"
		for (let i = 0; i < cant; i += 0.5) {
			const k = i / cant
			ctx.strokeStyle = `rgb(${a[0] + (b[0] - a[0]) * k}, ${a[1] + (b[1] - a[1]) * k}, ${a[2] + (b[2] - a[2]) * k})`
			ctx.beginPath()
			if (tipo === 0) {
				ctx.moveTo(x, y + i)
				ctx.lineTo(x + i, y)
			} else if (tipo === 1) {
				ctx.moveTo(x + t, y + t - i)
				ctx.lineTo(x + t - i, y + t)
			} else if (tipo === 2) {
				ctx.moveTo(x, y + t - i)
				ctx.lineTo(x + i, y + t)
			} else {
				ctx.moveTo(x + t, y + i)
				ctx.lineTo(x + t - i, y)
			}
			ctx.stroke()
		}
		return { kind: "cube", image, ox, oy }
	}

	p.draw = (): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.save()
		// The default gray background
		ctx.fillStyle = "rgb(204,204,204)"
		ctx.fillRect(0, 0, p.width, p.height)
		for (const piece of pieces) {
			if (piece.kind === "cube") {
				ctx.drawImage(piece.image, piece.ox, piece.oy)
				continue
			}
			const turn =
				(Math.sin(phase + piece.offset) - Math.sin(piece.offset)) * piece.swing
			const x = piece.x * unit
			const y = piece.y * unit
			const gradient = ctx.createConicGradient(piece.ang + turn, x, y)
			gradient.addColorStop(0, piece.c1)
			gradient.addColorStop(1, piece.c2)
			ctx.fillStyle = gradient
			ctx.beginPath()
			ctx.arc(x, y, (piece.dim * unit) / 2, 0, p.TWO_PI)
			ctx.fill()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "gradienteees_motion",
	})
}

new p5(sketch)
