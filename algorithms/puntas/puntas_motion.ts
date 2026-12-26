import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of puntas: the same gradient discs and nested-square tiles, their colour
// rings sliding outward from each centre, one whole trip through the palette per loop, so
// the stacks pulse like ripples. At time 0 it is the still's picture; it loops seamlessly.
// Drawn in a 920 x 920 space, scaled to the canvas
const DESIGN_SIZE = 920

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	// How far the colours have slid along the palette, in palette entries
	let shift = 0
	// The palette's channels, read once, for the thousands of ring colours a frame
	let channels: number[][] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		channels = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		ready = true
	}

	// The still's picture, redrawn every frame from the same seed with the colours slid
	p.draw = (): void => {
		if (!ready) return
		shift = (loopPhase(p) / p.TWO_PI) * colors.length
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)
	// The same colour as getInterpolatedColor, as a CSS string, without building p5 colours
	const ringColor = (v: number): string => {
		const position = Math.abs(v) % channels.length
		const a = channels[Math.floor(position)]
		const b = channels[Math.floor(position + 1) % channels.length]
		const t = position % 1
		const r = a[0] + (b[0] - a[0]) * t
		const g = a[1] + (b[1] - a[1]) * t
		const bl = a[2] + (b[2] - a[2]) * t
		return `rgb(${r}, ${g}, ${bl})`
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.scale(unit)
		const width = p.width / unit
		const height = p.height / unit
		p.background(0)

		// Gradient discs scattered over the background, on the canvas directly: a few
		// thousand p.ellipse() calls and p5 colours a frame are too slow
		p.noStroke()
		const ctx = p.drawingContext as CanvasRenderingContext2D
		for (let i = 0; i < 100; i++) {
			const x = p.random(width)
			const y = p.random(height)
			const s = p.random(DESIGN_SIZE) * p.random(1)

			const cc = p.floor(p.random(s * 0.3, s * 0.5) * p.random(0.1, 1))
			const ic = p.random(colors.length)
			const dc = p.random(10) * p.random(1) * p.random(1)
			for (let j = 0; j < cc; j++) {
				const ss = p.map(j, 0, cc, s, 0)
				// Adding to the colour index moves each colour toward the outer rings
				ctx.fillStyle = ringColor(ic + dc * j + shift)
				ctx.beginPath()
				ctx.arc(x, y, ss / 2, 0, p.TWO_PI)
				ctx.fill()
			}
		}

		// An 8 x 8 grid of tiles: empty, nested squares, or a square with corner tips
		const size = p.min(width, height) * 0.9
		const dx = (width - size) * 0.5
		const dy = (height - size) * 0.5
		const cc = 8
		const ss = size / cc

		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				p.fill(rcol())
				const rnd = p.floor(p.random(3))
				const xx = dx + i * ss
				const yy = dy + j * ss

				if (rnd === 1) {
					const ccc = p.floor(p.random(ss * 0.3, ss * 0.5) * p.random(0.1, 1))
					const ic = p.random(colors.length)
					const dc = p.random(100) * p.random(1) * p.random(1)
					for (let k = 0; k < ccc; k++) {
						const sss = p.map(k, 0, ccc, ss, 0)
						ctx.fillStyle = ringColor(ic + dc * k + shift)
						ctx.fillRect(
							xx + ss * 0.5 - sss * 0.5,
							yy + ss * 0.5 - sss * 0.5,
							sss,
							sss,
						)
					}
				} else if (rnd === 2) {
					const s2 = ss * p.random(0.5)
					p.rect(xx, yy, ss, ss)
					p.fill(rcol())
					if (p.random(1) < 0.5) {
						p.triangle(xx + s2, yy, xx, yy + s2, xx, yy)
						p.triangle(xx + ss - s2, yy, xx + ss, yy + s2, xx + ss, yy)
						p.triangle(
							xx + ss - s2,
							yy + ss,
							xx + ss,
							yy + ss - s2,
							xx + ss,
							yy + ss,
						)
						p.triangle(xx + s2, yy + ss, xx, yy + ss - s2, xx, yy + ss)
					} else {
						p.arc(xx, yy, s2, s2, 0, p.HALF_PI)
						p.arc(xx + ss, yy, s2, s2, p.HALF_PI, p.PI)
						p.arc(xx + ss, yy + ss, s2, s2, p.PI, p.PI * 1.5)
						p.arc(xx, yy + ss, s2, s2, p.PI * 1.5, p.TWO_PI)
					}
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "puntas/puntas_motion",
	})
}

new p5(sketch)
