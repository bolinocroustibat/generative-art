import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of dada: the same grid squares, each with a ring that fades outward from
// transparent, made of thin stroked quads. Each ring's radius swings slowly about its center on a
// phase of its own, while the squares stay put. At time 0 it is the still's picture; it loops.

// Share of its radius by which a ring swings
const SWING = 0.06

type Rgb = [number, number, number]

type Cell = {
	x: number
	y: number
	fill: string
	// Stroke of the square: black for the first one, faint white after
	stroke: string
	// Ring, drawn once on a canvas placed at (ox, oy) at time 0
	ring: HTMLCanvasElement
	cx: number
	cy: number
	ox: number
	oy: number
	offset: number
}

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let cells: Cell[] = []
	let ss = 1
	// Line width, 1 on a short side of 960 px
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		cells = []
		unit = p.min(p.width, p.height) / 960

		const sub = p.floor(p.random(6, 15))
		ss = p.width / sub
		// Same density of squares on any aspect ratio
		const cc = p.floor(sub * sub * p.random(0.4) * (p.height / p.width))
		for (let i = 0; i < cc; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % ss
			y -= y % ss
			const [r, g, b] = rcol()
			const sss = ss * p.floor(p.random(1, 8))
			const cx = x + ss * 0.5
			const cy = y + ss * 0.5
			const size = Math.ceil(sss + 4 * unit)
			const ox = Math.floor(cx - size / 2)
			const oy = Math.floor(cy - size / 2)
			const ring = document.createElement("canvas")
			ring.width = size
			ring.height = size
			const rctx = ring.getContext("2d") as CanvasRenderingContext2D
			arc2(rctx, cx - ox, cy - oy, sss * 0.8, sss, rcol(), 0, 200)
			cells.push({
				x,
				y,
				fill: `rgb(${r},${g},${b})`,
				stroke: i === 0 ? "rgb(0,0,0)" : `rgba(255,255,255,${20 / 255})`,
				ring,
				cx,
				cy,
				ox,
				oy,
				offset: 0,
			})
		}
		// Drawn after the still's random values
		for (const cell of cells) cell.offset = p.random(Math.PI * 2)
	}

	// Ring of quads fading from alpha1 inside to alpha2 outside, each quad stroked
	const arc2 = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		s1: number,
		s2: number,
		rgb: Rgb,
		alpha1: number,
		alpha2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const [r, g, b] = rgb
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, `rgba(${r},${g},${b},${alpha1 / 255})`)
		gradient.addColorStop(1, `rgba(${r},${g},${b},${alpha2 / 255})`)
		ctx.fillStyle = gradient
		ctx.strokeStyle = `rgba(255,255,255,${20 / 255})`
		ctx.lineWidth = unit
		const cc = Math.max(2, Math.floor((Math.max(r1, r2) * Math.PI) / unit))
		const da = p.TWO_PI / cc
		for (let i = 0; i < cc; i++) {
			const ang = da * i
			const c1 = Math.cos(ang)
			const s1a = Math.sin(ang)
			const c2 = Math.cos(ang + da)
			const s2a = Math.sin(ang + da)
			ctx.beginPath()
			ctx.moveTo(x + c1 * r1, y + s1a * r1)
			ctx.lineTo(x + c2 * r1, y + s2a * r1)
			ctx.lineTo(x + c2 * r2, y + s2a * r2)
			ctx.lineTo(x + c1 * r2, y + s1a * r2)
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "source-over"
		ctx.fillStyle = "#000"
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.lineWidth = unit
		for (const cell of cells) {
			ctx.fillStyle = cell.fill
			ctx.strokeStyle = cell.stroke
			ctx.beginPath()
			ctx.rect(cell.x, cell.y, ss, ss)
			ctx.fill()
			ctx.stroke()
			// Zero at time 0, back to zero after a whole loop
			const scale =
				1 + SWING * (Math.sin(phase + cell.offset) - Math.sin(cell.offset))
			const size = cell.ring.width * scale
			ctx.drawImage(
				cell.ring,
				cell.cx + (cell.ox - cell.cx) * scale,
				cell.cy + (cell.oy - cell.cy) * scale,
				size,
				size,
			)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "dada_motion",
	})
}

new p5(sketch)
