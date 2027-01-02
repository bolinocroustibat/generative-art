import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of arcttt: the same grid of quarter discs and fading rings. Every quarter disc
// swings slowly back and forth about the tile corner it hangs from, with its glow, in a wave that
// runs diagonally across the grid; the discs and dots stay put. At time 0 it is the still's
// picture; it loops.

// Drawn in a 960 x 960 space, scaled to cover the canvas.
const SPACE = 960

// Half the largest swing of a quarter disc, in radians
const SWING = 0.25

// One drawing step, replayed every frame in the still's order
type Op = (phase: number) => void

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let ready = false
	let background = "#000"
	let ops: Op[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Annular sector from diameter s1 to s2, fading from alp1 (inner) to alp2 (outer).
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: string,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const c = p.color(col)
		const rgba = (a: number): string =>
			`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${a / 255})`
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(alp1))
		gradient.addColorStop(1, rgba(alp2))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, a1, a2)
		ctx.arc(x, y, r1, a2, a1, true)
		ctx.closePath()
		ctx.fill()
		ctx.restore()
	}

	// Angle of a shape hanging from (px, py): 0 at time 0, with a phase that follows the diagonal
	const swing = (phase: number, px: number, py: number): number => {
		const offset = ((px + py) / SPACE) * Math.PI * 1.5
		return SWING * (Math.sin(phase + offset) - Math.sin(offset))
	}

	// Draws turned by `angle` about (px, py). Only the transform changes, so the fill state that
	// p5 caches stays in step with the canvas.
	const turned = (
		px: number,
		py: number,
		angle: number,
		draw: () => void,
	): void => {
		if (angle === 0) {
			draw()
			return
		}
		const matrix = ctx.getTransform()
		ctx.translate(px, py)
		ctx.rotate(angle)
		ctx.translate(-px, -py)
		draw()
		ctx.setTransform(matrix)
	}

	// Spends the still's random calls in its order and records its drawing steps
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ops = []

		background = rcol()
		const cc = p.floor(p.random(6, p.random(9, 12)))
		const ss = SPACE / cc

		for (let i = 0; i < cc * cc * 2; i++) {
			const xx = ss * (p.floor(p.random(1, cc - 1)) + 0.5)
			const yy = ss * (p.floor(p.random(1, cc - 1)) + 0.5)
			// Two discarded picks keep the random sequence of the layout.
			rcol()
			rcol()

			if (p.random(1) < 0.4) {
				const dir = p.floor(p.random(4))
				const ang = dir * p.HALF_PI
				const fill = rcol()
				const dx = dir === 0 || dir === 3 ? -ss * 0.5 : ss * 0.5
				const dy = dir === 0 || dir === 1 ? -ss * 0.5 : ss * 0.5
				const px = xx + dx
				const py = yy + dy
				const alp = p.random(110, 130)
				const glow1 = rcol()
				const glow2 = rcol()
				ops.push((phase) => {
					p.fill(fill)
					turned(px, py, swing(phase, px, py), () => {
						p.arc(px, py, ss * 2, ss * 2, ang, ang + p.HALF_PI)
						arc2(px, py, 0, ss * 2, ang, ang + p.HALF_PI, glow1, alp, 0)
						arc2(px, py, ss * 2, ss * 4, ang, ang + p.HALF_PI, glow2, alp, 0)
					})
				})
			}

			if (p.random(1) < 0.5) {
				rcol()
				const ddx = p.floor(p.random(-2, 2)) * ss * 0.5
				const ddy = p.floor(p.random(-2, 2)) * ss * 0.5
				if (p.random(1) < 0.05) {
					const fill = rcol()
					const c = p.floor(p.random(4))
					const glow = rcol()
					const alp = p.random(30, 50)
					ops.push((phase) => {
						p.fill(fill)
						turned(xx, yy, swing(phase, xx, yy), () => {
							const a1 = p.HALF_PI * c
							const a2 = p.HALF_PI * (c + 1)
							p.arc(xx, yy, ss * 2, ss * 2, a1, a2)
							arc2(xx, yy, ss * 2, ss * 4, a1, a2, glow, alp, 0)
						})
					})
				}
				if (p.random(1) < 0.15) {
					const fill = rcol()
					const glow = rcol()
					const alp = p.random(30, 50)
					ops.push(() => {
						p.fill(fill)
						p.ellipse(xx + ddx, yy + ddy, ss, ss)
						arc2(xx + ddx, yy + ddy, ss, ss * 2, 0, p.TWO_PI, glow, alp, 0)
					})
				}
				if (p.random(1) < 0.8) {
					const s2 = ss * 0.2
					const fill = rcol()
					ops.push(() => {
						p.fill(fill)
						p.ellipse(xx, yy, s2, s2)
					})
				}
			}
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		p.push()
		const scale = p.max(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * scale) / 2, (p.height - SPACE * scale) / 2)
		p.scale(scale)
		p.background(background)
		p.noStroke()
		for (const op of ops) op(phase)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "arcttt_motion",
	})
}

new p5(sketch)
