import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgba = [number, number, number, number]

const BLACK: Rgba = [0, 0, 0, 255]

// The original is a P3D sketch that only draws flat shapes, so it renders on a 2D canvas. It
// loads noiseShadowFrag.glsl but never applies it. Its vertex-color fades (arc, arc2) become
// radial gradients. Processing's fill and stroke state carries over between shapes, so the
// current fill is tracked: after a fade, it is the fade's last, transparent color.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let currentFill: Rgba = [255, 255, 255, 255]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.background(250)
		p.noiseSeed(seed)
		p.randomSeed(seed)

		// Processing's defaults: white fill, black 1 px stroke
		setFill([255, 255, 255, 255])
		p.stroke(0)

		// The original is 960 px square: sizes follow the short side, the count follows the area
		const span = p.min(p.width, p.height)
		const unit = span / 960
		const area = (p.width * p.height) / (span * span)
		p.strokeWeight(unit)

		const cccc = p.round(p.floor(p.random(80, p.random(120, 200))) * area)
		for (let c = 0; c < cccc; c++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			let s = span * p.random(1) * p.random(1) * p.random(1)

			const rnd = p.floor(p.random(3))

			if (rnd === 0) {
				const s1 = p.random(s * 0.5, s)
				setFill(rcol())
				p.ellipse(x, y, s1, s1)

				const s2 = p.random(s1)
				setFill(rcol())
				p.ellipse(x, y, s2, s2)

				const cc = p.floor(p.random(1, 6))
				for (let j = 0; j < cc; j++) {
					const a1 = p.random(p.TWO_PI)
					const a2 = a1 + p.random(p.TWO_PI) * p.random(1)
					p.noStroke()
					if (p.random(1) < 0.5) arc(x, y, s, a1, a2, rcol(), 255, 0)
					if (p.random(1) < 0.5) {
						const d1 = p.random(s)
						const d2 = p.random(2)
						arc2(x, y, d1, d2, a1, a2, rcol(), 255, 0)
					}
				}

				const ccc = p.floor(p.random(2, p.random(2, 60)))
				const a1 = p.random(p.TWO_PI)
				const amp = p.random(p.TWO_PI)
				// The original divides by cc here, not ccc
				const da = amp / cc
				const strokeColor = rcol()
				p.stroke(strokeColor[0], strokeColor[1], strokeColor[2])
				for (let i = 0; i < ccc; i++) {
					const ang = a1 + da * i
					processingArc(x, y, s, ang, ang + da * p.random(1))
				}
			}
			if (rnd === 1) {
				const cw = p.floor(p.random(1, p.random(1, 6)))
				const ch = p.floor(p.random(1, p.random(1, 6)))
				s *= p.random(0.12) * p.random(0.5, 1)

				for (let j = 0; j < ch; j++) {
					for (let i = 0; i < cw; i++) {
						setFill(rcol())
						p.rect(x + i * s, y + j * s, s, s)
					}
				}
			}

			if (rnd === 2) {
				const s1 = s * p.random(1)

				p.noStroke()
				arc2(x, y, s1, s, 0, p.TWO_PI, BLACK, 30, 0)

				if (p.random(1) < 0.5) setFill(rcol())
				else setFill(currentFill)
				p.ellipse(x, y, s1, s1)

				const cc = p.floor(p.random(2, p.random(2, 60)))
				const a1 = p.random(p.TWO_PI)
				const amp = p.random(p.TWO_PI)
				const da = amp / cc
				for (let i = 0; i < cc; i++) {
					const ang = a1 + da * i
					const end = ang + da * p.random(1)
					arc2(x, y, s, s1, ang, end, rcol(), 220, 255)
				}
			}
		}
	}

	// Processing's default arc(): the fill is a pie, the stroke an open arc
	const processingArc = (
		x: number,
		y: number,
		s: number,
		start: number,
		stop: number,
	): void => {
		if (stop <= start) return
		p.push()
		if (currentFill[3] > 0) {
			p.noStroke()
			p.fill(currentFill[0], currentFill[1], currentFill[2], currentFill[3])
			p.arc(x, y, s, s, start, stop, p.PIE)
		}
		p.pop()
		p.push()
		p.noFill()
		p.arc(x, y, s, s, start, stop, p.OPEN)
		p.pop()
	}

	// Pie slice of diameter s, alpha fading from alp1 at the center to alp2 at the rim
	const arc = (
		x: number,
		y: number,
		s: number,
		a1: number,
		a2: number,
		col: Rgba,
		alp1: number,
		alp2: number,
	): void => {
		const amp = (a2 - a1) % p.TWO_PI
		fade(x, y, 0, s * 0.5, a1, a1 + amp, col, alp1, alp2)
		currentFill = withAlpha(col, alp2)
	}

	// Ring sector between diameters s1 and s2, alpha fading from alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgba,
		alp1: number,
		alp2: number,
	): void => {
		fade(x, y, s1 * 0.5, s2 * 0.5, a1, a2, col, alp1, alp2)
		currentFill = withAlpha(col, alp2)
	}

	const fade = (
		x: number,
		y: number,
		r1: number,
		r2: number,
		a1: number,
		a2: number,
		col: Rgba,
		alp1: number,
		alp2: number,
	): void => {
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		if (outer <= inner || a2 <= a1) return
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, css(withAlpha(col, r1 <= r2 ? alp1 : alp2)))
		gradient.addColorStop(1, css(withAlpha(col, r1 <= r2 ? alp2 : alp1)))
		ctx.fillStyle = gradient
		ctx.beginPath()
		if (a2 - a1 >= p.TWO_PI) {
			ctx.arc(x, y, outer, 0, Math.PI * 2)
			if (inner > 0) {
				ctx.moveTo(x + inner, y)
				ctx.arc(x, y, inner, 0, Math.PI * 2, true)
			}
		} else {
			ctx.arc(x, y, outer, a1, a2)
			if (inner > 0) ctx.arc(x, y, inner, a2, a1, true)
			else ctx.lineTo(x, y)
			ctx.closePath()
		}
		ctx.fill()
	}

	const setFill = (col: Rgba): void => {
		currentFill = col
		p.fill(col[0], col[1], col[2], col[3])
	}

	const css = (col: Rgba): string =>
		`rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${p.constrain(col[3], 0, 255) / 255})`

	const withAlpha = (col: Rgba, alpha: number): Rgba => [
		col[0],
		col[1],
		col[2],
		alpha,
	]

	const rcol = (): Rgba => {
		const color = p.color(colors[p.floor(p.random(colors.length))])
		return [p.red(color), p.green(color), p.blue(color), 255]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circles003",
	})
}

new p5(sketch)
