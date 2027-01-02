import p5 from "p5"
import {
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of hsbsdde: the same stacks of thick rings on a dusty pink ground. Each stack
// slides along its own direction and back in a slow swing, with a phase of its own; the faint
// scratches stay in place. At time 0 it is the still's picture; it loops.
// Drawn in a 600 x 600 space scaled to the canvas, with colors built in HSB (0 to 255)
const BASE = 600
// Largest slide of a stack, as a share of its ring size
const SLIDE = 0.7

type Stack = {
	x: number
	y: number
	tam: number
	dx: number
	dy: number
	rings: string[]
	slide: number
	offset: number
}

const sketch = (p: p5) => {
	let seed: number
	let ready = false
	let unit = 1
	let stacks: Stack[] = []
	let texture: HTMLCanvasElement
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width, p.height) / BASE
		const w = p.width / unit
		const h = p.height / unit
		p.colorMode(p.HSB, 255)
		stacks = []
		const cant = p.floor(p.random(4, 30))
		for (let i = 0; i < cant; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tam = p.random(20, 120)
			const des = p.random(0.1, 0.2)
			const ang = p.random(p.TWO_PI)
			const dx = p.cos(ang) * tam * des
			const dy = p.sin(ang) * tam * des
			const col = p.random(360)
			// Unused by the ring style the sketch kept
			p.random(3, 10)
			p.random(p.TWO_PI)
			const can = p.floor(p.random(4, 30))
			const dcol = p.random(1, 3)
			const rings: string[] = []
			for (let j = 0; j < can; j++) {
				// Hues above 255 are clamped to 255; p.stroke turns the color into a CSS string
				p.stroke(p.min((col + j * dcol) % 360, 255), 120, 180)
				rings.push(String(ctx.strokeStyle))
			}
			stacks.push({ x, y, tam, dx, dy, rings, slide: 0, offset: 0 })
		}
		p.colorMode(p.RGB, 255)
		texture = textura(w, h)

		// Motion only, after all of the still's random calls
		for (const s of stacks) {
			s.slide = SLIDE * p.random(0.5, 1) * (p.random(1) < 0.5 ? -1 : 1)
			s.offset = p.random(p.TWO_PI)
		}
		ready = true
	}

	// Faint short strokes, drawn once on a transparent layer laid over the rings
	const textura = (w: number, h: number): HTMLCanvasElement => {
		const layer = document.createElement("canvas")
		layer.width = p.width
		layer.height = p.height
		const g = layer.getContext("2d") as CanvasRenderingContext2D
		g.scale(unit, unit)
		g.lineWidth = 1
		g.lineCap = "round"
		const count = p.round((40000 * w * h) / (BASE * BASE))
		for (let i = 0; i < count; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const ang = p.random(p.TWO_PI)
			const lar = p.random(2, 4)
			const dx = p.cos(ang) * lar * 0.5
			const dy = p.sin(ang) * lar * 0.5
			const v = p.random(256)
			g.strokeStyle = `rgba(${v}, ${v}, ${v}, ${4 / 255})`
			g.beginPath()
			g.moveTo(x - dx, y - dy)
			g.lineTo(x + dx, y + dy)
			g.stroke()
		}
		return layer
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "#D3C4C7"
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.setTransform(unit, 0, 0, unit, 0, 0)
		for (const s of stacks) {
			// The slide is measured along the stack, in ring sizes
			const k =
				(s.slide * s.tam * (Math.sin(phase + s.offset) - Math.sin(s.offset))) /
				Math.hypot(s.dx, s.dy)
			const ox = s.x + s.dx * k
			const oy = s.y + s.dy * k
			ctx.lineWidth = s.tam / 4
			const r = s.tam / 2
			for (let j = 0; j < s.rings.length; j++) {
				ctx.strokeStyle = s.rings[j]
				ctx.beginPath()
				ctx.arc(ox + s.dx * j, oy + s.dy * j, r, 0, Math.PI * 2)
				ctx.stroke()
			}
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(texture, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "hsbsdde_motion",
	})
}

new p5(sketch)
