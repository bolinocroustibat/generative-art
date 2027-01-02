import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of circulosdete: the same grid of pie-sliced dots. Every dot turns one whole
// turn per loop, half of them clockwise, half counterclockwise, so neighbours shear past each
// other. At time 0 it is the still's picture; it loops.

// Drawn in a 1000 x 600 space
const DESIGN_HEIGHT = 600

type Dot = { x: number; y: number; ang: number; dir: number; slices: string[] }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let background = "#000"
	let tam = 1
	let dots: Dot[] = []
	let atlas: HTMLCanvasElement
	let cell = 1
	let perRow = 1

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
	const pick = (): string => colors[p.floor(p.random(colors.length))]

	const build = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_HEIGHT
		background = pick()
		const bordes = p.floor(p.random(4, 12)) * 2 * unit
		tam = p.floor(p.random(4, 10)) * unit
		const cx = p.floor((p.width - bordes * 2) / tam)
		const sw = (p.width - bordes * 2 - cx * tam) / (cx - 1)
		const cy = p.floor((p.height - bordes * 2) / tam)
		const sh = (p.height - bordes * 2 - cy * tam) / (cy - 1)
		dots = []
		for (let j = 0; j < cy; j++) {
			for (let i = 0; i < cx; i++) {
				const x = bordes + tam / 2 + (tam + sw) * i
				const y = bordes + tam / 2 + (tam + sh) * j
				const ang = p.random(p.TWO_PI)
				const cant = p.floor(p.random(2, 12))
				const slices: string[] = []
				for (let k = 0; k < cant; k++) slices.push(pick())
				dots.push({ x, y, ang, dir: 1, slices })
			}
		}
		// Motion only, after all of the still's random calls
		for (const d of dots) d.dir = p.random(1) < 0.5 ? -1 : 1
		paintAtlas()
		ready = true
	}

	// Every dot drawn once, unturned, in its own square of an atlas; each frame turns the squares
	const paintAtlas = (): void => {
		cell = Math.ceil(tam) + 2
		perRow = Math.max(1, Math.floor(4096 / cell))
		atlas = document.createElement("canvas")
		atlas.width = Math.min(dots.length, perRow) * cell
		atlas.height = Math.ceil(dots.length / perRow) * cell
		const ctx = atlas.getContext("2d")
		if (!ctx) return
		const r = tam / 2
		dots.forEach((d, n) => {
			const x = (n % perRow) * cell + cell / 2
			const y = Math.floor(n / perRow) * cell + cell / 2
			const da = (Math.PI * 2) / d.slices.length
			for (let k = 0; k < d.slices.length; k++) {
				ctx.fillStyle = d.slices[k]
				ctx.beginPath()
				ctx.moveTo(x, y)
				ctx.arc(x, y, r, d.ang + da * k, d.ang + da * (k + 1))
				ctx.closePath()
				ctx.fill()
			}
		})
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		const h = cell / 2
		dots.forEach((d, n) => {
			const sx = (n % perRow) * cell
			const sy = Math.floor(n / perRow) * cell
			const a = phase * d.dir
			const c = Math.cos(a)
			const s = Math.sin(a)
			ctx.setTransform(c, s, -s, c, d.x, d.y)
			ctx.drawImage(atlas, sx, sy, cell, cell, -h, -h, cell, cell)
		})
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "circulosdete/circulosdete_motion",
	})
}

new p5(sketch)
