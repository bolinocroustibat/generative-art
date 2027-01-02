import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of arcos/thin: the same concentric rings of split arcs. Every ring makes one
// whole turn per loop, each the opposite way to the ring around it, so neighbouring rings slide
// past each other. At time 0 it is the still's picture; it loops.

type Ring = {
	radius: number
	// One CSS colour per arc, the arcs splitting the ring evenly
	fills: string[]
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rings: Ring[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	// The still's random calls, in the same order, stored as rings
	const build = (): void => {
		p.randomSeed(seed)
		rings = []
		const cant = p.floor(p.random(3, 200))
		const tam_max = p.dist(0, 0, p.width, p.height)
		const incremento = tam_max / cant

		// Select a base color from the palette
		const baseColorIndex = p.floor(p.random(colors.length))
		const col = p.color(colors[baseColorIndex])

		for (let i = 0; i < cant; i++) {
			const tam = tam_max - incremento * i
			const cc = 2 * p.floor(p.random(1, 10))
			// Alternate between shifting hue and using different palette colors
			const c =
				i % 2 === 0
					? desplazar(col, 1 / p.floor(p.random(2, 5)))
					: p.color(colors[(baseColorIndex + i) % colors.length])
			const fills: string[] = []
			for (let j = 0; j < cc; j++) {
				fills.push(luz(c, p.random(-90, 90)).toString())
			}
			rings.push({ radius: tam / 2, fills })
		}
	}

	p.draw = (): void => {
		if (rings.length === 0) return
		const phase = loopPhase(p)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const x = p.width / 2
		const y = p.height / 2
		for (let i = 0; i < rings.length; i++) {
			const ring = rings[i]
			// Each ring only fills the band down to the next one (with a pixel of overlap), so the
			// canvas is painted about once per frame instead of once per ring
			const inner = i + 1 < rings.length ? rings[i + 1].radius - 1 : 0
			const spin = (i % 2 === 0 ? 1 : -1) * phase
			const da = p.TWO_PI / ring.fills.length
			for (let j = 0; j < ring.fills.length; j++) {
				const a1 = spin + da * j
				const a2 = spin + da * (j + 1)
				ctx.fillStyle = ring.fills[j]
				ctx.beginPath()
				ctx.arc(x, y, ring.radius, a1, a2)
				if (inner > 0) ctx.arc(x, y, inner, a2, a1, true)
				else ctx.lineTo(x, y)
				ctx.closePath()
				ctx.fill()
			}
		}
	}

	const luz = (col: p5.Color, c: number): p5.Color => {
		return p.color(p.red(col) + c, p.green(col) + c, p.blue(col) + c)
	}

	const desplazar = (ori: p5.Color, d: number): p5.Color => {
		p.push()
		p.colorMode(p.HSB, 256, 256, 256)
		const aux = p.color(
			(p.hue(ori) + 256 * d) % 256,
			p.saturation(ori),
			p.brightness(ori),
		)
		p.pop()
		return aux
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "arcos/thin_motion",
	})
}

new p5(sketch)
