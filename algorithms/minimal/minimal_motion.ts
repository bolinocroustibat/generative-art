import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of minimal: the same stack of discs and half-canvas triangles over veils of
// stripes. Each triangle is a half plane cut through the centre: its edge pivots slowly about the
// centre and back, the veils of stripes turn with it, and the discs breathe, each layer on a
// phase of its own. At time 0 it is the still's picture; it loops.

const LAYERS = 20
// Swing of the half-plane edges and of the stripe veils, in radians
const PIVOT = 0.3
const VEIL = 0.2
// How much a disc's diameter changes, as a share of it
const BREATH = 0.1

// Which half plane: the diagonal it is cut along, and the side it fills
type Half = "upperRight" | "lowerRight" | "lowerLeft" | "upperLeft"

type Layer = {
	dir: number
	col: p5.Color
	// A disc of diameter ss, a half plane, or nothing
	kind: "disc" | "half" | "none"
	ss: number
	half: Half
	// Motion phases
	veilPhase: number
	shapePhase: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let background: p5.Color
	let layers: Layer[] = []
	let sub = 2
	let veil: p5.Geometry | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for the per-vertex alpha of the shadow stripes
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(9999999))
		build()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	// Picks a color different from the others; gives up after a while on tiny palettes
	const distinct = (...others: p5.Color[]): p5.Color => {
		let col = rcol()
		for (let k = 0; k < 100; k++) {
			if (!others.some((o) => o.toString() === col.toString())) break
			col = rcol()
		}
		return col
	}

	// The still's random calls, in its order, then the motion's
	const build = (): void => {
		p.randomSeed(seed)
		const size = p.dist(0, 0, p.width, p.height)
		const col1 = rcol()
		const col2 = distinct(col1)
		distinct(col1, col2)
		sub = p.floor(p.random(40, 260))
		sub -= sub % 2
		background = col1
		layers = []
		for (let i = 0; i < LAYERS; i++) {
			const ss = ((size * 2) / sub) * p.floor(p.random(sub * 0.1, sub * 0.4))
			const rnd = p.floor(p.random(3))
			const dir = p.floor(p.random(2))
			const col = rcol()
			let half: Half = "upperRight"
			if (rnd === 1) {
				if (p.random(1) < 0.5) {
					half = p.random(1) < 0.5 ? "upperRight" : "lowerRight"
				} else {
					half = p.random(1) < 0.5 ? "lowerLeft" : "upperLeft"
				}
			}
			layers.push({
				dir,
				col,
				kind: rnd === 0 ? "disc" : rnd === 1 ? "half" : "none",
				ss,
				half,
				veilPhase: 0,
				shapePhase: 0,
			})
		}
		for (const layer of layers) {
			layer.veilPhase = p.random(p.TWO_PI)
			layer.shapePhase = p.random(p.TWO_PI)
		}
		veil = buildVeil(sub)
	}

	// sub stripes across a square as wide as the canvas diagonal, centred on the origin
	const buildVeil = (cc: number): p5.Geometry => {
		if (veil) p.freeGeometry(veil)
		const size = p.dist(0, 0, p.width, p.height)
		const ss = size / cc
		return p.buildGeometry(() => {
			p.noStroke()
			p.beginShape(p.TRIANGLES)
			for (let i = 0; i < cc; i++) {
				const even = i % 2 === 0
				const top = even ? p.color(0, 10) : p.color(255, 0)
				const bottom = even ? p.color(0, 0) : p.color(255, 10)
				const corners: [number, number, p5.Color][] = [
					[i * ss, 0, top],
					[i * ss + ss, 0, top],
					[i * ss + ss, size, bottom],
					[i * ss, size, bottom],
				]
				for (const k of [0, 1, 2, 0, 2, 3]) {
					const [x, y, c] = corners[k]
					p.fill(c)
					p.vertex(x - size / 2, y - size / 2)
				}
			}
			p.endShape()
		})
	}

	// Swing that is 0 at time 0
	const swing = (phase: number, offset: number): number =>
		Math.sin(phase + offset) - Math.sin(offset)

	// A half plane through the centre, as a quad far larger than the canvas; at rest its edge is
	// one of the canvas diagonals
	const halfPlane = (half: Half, angle: number): void => {
		const w = p.width
		const h = p.height
		// Edge direction and the side it fills (pointing into the filled half)
		let dx = w
		let dy = h
		let nx = 1
		let ny = -1
		if (half === "lowerRight") {
			dx = w
			dy = -h
			nx = 1
			ny = 1
		} else if (half === "lowerLeft") {
			nx = -1
			ny = 1
		} else if (half === "upperLeft") {
			dx = w
			dy = -h
			nx = -1
			ny = -1
		}
		const far = 4
		p.push()
		p.rotate(angle)
		p.beginShape()
		p.vertex(-dx * far, -dy * far)
		p.vertex(dx * far, dy * far)
		p.vertex(dx * far + nx * w * far, dy * far + ny * h * far)
		p.vertex(-dx * far + nx * w * far, -dy * far + ny * h * far)
		p.endShape(p.CLOSE)
		p.pop()
	}

	p.draw = (): void => {
		if (!veil) return
		const phase = loopPhase(p)
		p.background(background)
		p.noStroke()
		for (const layer of layers) {
			p.push()
			p.rotate(
				p.HALF_PI * (layer.dir + 0.5) + VEIL * swing(phase, layer.veilPhase),
			)
			p.model(veil)
			p.pop()
			p.fill(layer.col)
			if (layer.kind === "disc") {
				const d = layer.ss * (1 + BREATH * swing(phase, layer.shapePhase))
				p.ellipse(0, 0, d, d, 96)
			} else if (layer.kind === "half") {
				halfPlane(layer.half, PIVOT * swing(phase, layer.shapePhase))
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			build()
		},
		algorithmName: "minimal_motion",
	})
}

new p5(sketch)
