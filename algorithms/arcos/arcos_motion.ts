import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Ring = {
	radius: number
	// One CSS colour per arc, the arcs splitting the ring evenly
	fills: string[]
}

// Moving version of arcos: the same concentric rings of shaded arcs turn, each ring the
// opposite way to the one around it, the outer rings one turn per loop and the inner ones
// two or three, while two ripples run through the rings' radii. At time 0 it is the
// still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rings: Ring[] = []
	let ripple = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height)
		p.smooth()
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
		// The ripple's depth: small enough that a ring never passes the one around it
		ripple = (0.8 * tam_max) / (20 * Math.PI)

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
				fills.push(luz(c, p.random(-20, 20)).toString())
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
		const count = rings.length
		for (let i = 0; i < count; i++) {
			const ring = rings[i]
			// Whole turns, since the arcs' colours never repeat around a ring
			const turns = 1 + Math.floor((3 * i) / count)
			const spin = (i % 2 === 0 ? 1 : -1) * turns * phase
			// Two ripples across the rings, faded to nothing at the outer ring (which must
			// keep covering the corners) and at the centre
			const wave = (4 * Math.PI * i) / count
			const depth = ripple * Math.sin((Math.PI * i) / count)
			const radius =
				ring.radius + depth * (Math.sin(phase + wave) - Math.sin(wave))
			const da = p.TWO_PI / ring.fills.length
			for (let j = 0; j < ring.fills.length; j++) {
				ctx.fillStyle = ring.fills[j]
				ctx.beginPath()
				ctx.moveTo(x, y)
				ctx.arc(x, y, radius, spin + da * j, spin + da * (j + 1))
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
		algorithmName: "arcos/arcos_motion",
	})
}

new p5(sketch)
