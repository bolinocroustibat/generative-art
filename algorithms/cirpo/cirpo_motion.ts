import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopFlip,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of cirpo: the same tiles of nested quarter discs. In a wave that crosses the
// grid, led by noise, the quarters of each tile flip like a card, across the tile's middle, to the
// neighbouring corner; half a loop later a second wave flips them back. Tiles, discs and dots stay
// put. At time 0 it is the still's picture; it loops.

// Share of the loop a flip takes
const FLIP_LENGTH = 0.14

type Quarters = {
	cx: number
	cy: number
	a: number
	fills: p5.Color[]
	// Tile centre, flip axis and start of the flip (share of the loop)
	tx: number
	ty: number
	horizontal: boolean
	start: number
}

// One drawing step, replayed every frame in the still's order
type Op = (time: number) => void

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let background: p5.Color
	let ops: Op[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	// Four nested quarter discs centered on (q.cx, q.cy), flipped across the tile's middle
	const drawQuarters = (q: Quarters, ss: number, time: number): void => {
		const flip = loopFlip(time, q.start, FLIP_LENGTH)
		p.push()
		if (flip !== 1) {
			p.translate(q.tx, q.ty)
			if (q.horizontal) p.scale(flip, 1)
			else p.scale(1, flip)
			p.translate(-q.tx, -q.ty)
		}
		const ks = [2, 1, 0.5, 0.25]
		for (let n = 0; n < ks.length; n++) {
			p.fill(q.fills[n])
			const s = ss * ks[n]
			p.arc(q.cx, q.cy, s, s, q.a, q.a + p.HALF_PI, p.PIE, 24)
		}
		p.pop()
	}

	// Spends the still's random calls in its order and records its drawing steps
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rcol()
		ops = []

		const cc = p.floor(p.random(12, 18) * 0.3) * 2
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)
		const det = p.random(0.008) * (960 / p.width)

		const flipping: { q: Quarters; i: number; j: number }[] = []
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				const xx = i * ss
				const yy = j * ss
				const tile = rcol()
				ops.push(() => {
					p.fill(tile)
					p.rect(xx, yy, ss, ss)
				})
				if (p.random(1) < 0.5) {
					const fill = rcol()
					ops.push(() => {
						p.fill(fill)
						p.ellipse(xx + ss * 0.5, yy + ss * 0.5, ss, ss, 48)
					})
				}
				if (p.random(1) < 0.5) {
					const fill = rcol()
					ops.push(() => {
						p.fill(fill)
						p.ellipse(xx + ss * 0.5, yy + ss * 0.5, ss * 0.5, ss * 0.5, 32)
					})
				}
				const noi = p.noise(xx * det, yy * det) * 8
				let rnd = p.floor(noi + (i % 2) + j * 2) % 4
				if (p.random(1) < 0.25) rnd = -1
				if (rnd < 0) continue
				const corner = [
					[ss, ss, p.PI],
					[0, ss, p.PI * 1.5],
					[ss, 0, p.HALF_PI],
					[0, 0, 0],
				][rnd]
				const q: Quarters = {
					cx: xx + corner[0],
					cy: yy + corner[1],
					a: corner[2],
					fills: [rcol(), rcol(), rcol(), rcol()],
					tx: xx + ss * 0.5,
					ty: yy + ss * 0.5,
					horizontal: true,
					start: 0,
				}
				flipping.push({ q, i, j })
				ops.push((time) => drawQuarters(q, ss, time))
			}
		}

		for (let j = 0; j <= rows * 2; j++) {
			for (let i = 0; i <= cc * 2; i++) {
				if (p.random(1) < 0.4) continue
				const xx = i * ss * 0.5
				const yy = j * ss * 0.5
				const sca = 1 + ((i + j + 1) % 2)
				const s = ss * 0.125 * sca
				const outer = rcol()
				const inner = rcol()
				ops.push(() => {
					p.fill(outer)
					p.ellipse(xx, yy, s, s, 24)
					p.fill(inner)
					p.ellipse(xx, yy, s * 0.5, s * 0.5, 24)
				})
			}
		}

		// Motion only, after all of the still's random calls: a diagonal wave bent by noise
		const span = cc + rows - 2
		for (const { q, i, j } of flipping) {
			q.horizontal = p.random(1) < 0.5
			const wave =
				((i + j) / span) * 0.7 + (p.noise(i * 0.4 + 50, j * 0.4 + 50) - 0.5)
			q.start = (0.5 - FLIP_LENGTH) * p.constrain(wave, 0, 1)
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const time = loopPhase(p) / (Math.PI * 2)
		p.background(background)
		p.push()
		// Top-left origin, y down
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		for (const op of ops) op(time)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "cirpo_motion",
	})
}

new p5(sketch)
