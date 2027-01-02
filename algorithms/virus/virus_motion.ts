import p5 from "p5"
import {
	type AtlasSprite,
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	loopPhase,
	packSprites,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of virus: the same discs with their rings of fading sectors. Each disc turns
// back and forth about its center, one clockwise and the next counterclockwise, furthest at
// half the loop. At time 0 it is the still's picture; it loops.

type Rgb = [number, number, number]

type Disc = AtlasSprite & {
	x: number
	y: number
	// Radius of the sprite's half side, around the disc's center
	half: number
	// Turn at half the loop, signed
	swing: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let background: Rgb = [0, 0, 0]
	let discs: Disc[] = []
	let pages: HTMLCanvasElement[] = []
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	type Sector = {
		s1: number
		s2: number
		a1: number
		a2: number
		col: Rgb
		shd1: number
	}

	// The still's random calls, in the same order; each disc becomes a sprite drawn once
	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rcol()

		// Unused, kept for the same random sequence
		p.random(60, 220)
		const shapes: {
			col1: Rgb
			col2: Rgb
			s: number
			amp: number
			sectors: Sector[]
		}[] = []
		discs = []
		for (let i = 0; i < 100; i++) {
			const col1 = getColor()
			const col2 = getColor()
			const s = p.width / p.floor(p.random(3, 20))
			let x = p.random(p.width + s)
			let y = p.random(p.height + s)
			const amp = p.random(0.2, 0.8)
			x -= x % s
			y -= y % s

			const sectors: Sector[] = []
			const div = p.floor(p.random(3, 120))
			const sub = p.floor(p.random(2, 20))
			const ss = s / sub
			const a = p.random(p.TWO_PI)
			const da = p.TWO_PI / div
			for (let j = 0; j < div; j++) {
				const a1 = a + da * j
				const a2 = a + da * (j + 1)
				sectors.push({ s1: s, s2: s * 2, a1, a2, col: rcol(), shd1: 100 })
				const alp = p.random(100, 200) / sub
				for (let k = 0; k < sub; k++) {
					sectors.push({
						s1: s + ss * k,
						s2: s + ss * (k + 1),
						a1,
						a2,
						col: rcol(),
						shd1: alp * (sub - k),
					})
				}
			}
			shapes.push({ col1, col2, s, amp, sectors })
			const half = Math.ceil(s) + 2
			discs.push({
				x,
				y,
				half,
				swing: 0,
				w: half * 2,
				h: half * 2,
				page: 0,
				sx: 0,
				sy: 0,
			})
		}
		// Motion only, after all of the still's random calls
		discs.forEach((d, i) => {
			d.swing = p.random(0.25, 0.5) * (i % 2 === 0 ? 1 : -1)
		})

		pages = packSprites(discs)
		shapes.forEach((shape, i) => {
			const d = discs[i]
			const ctx = pages[d.page].getContext("2d")
			if (!ctx) return
			const cx = d.sx + d.half
			const cy = d.sy + d.half
			const { col1, col2, s, amp } = shape
			arc2(ctx, cx, cy, 0, s, 0, p.TAU, col2, 100)
			for (const sec of shape.sectors) {
				arc2(ctx, cx, cy, sec.s1, sec.s2, sec.a1, sec.a2, sec.col, sec.shd1)
			}
			ctx.strokeStyle = rgba(col1, 250)
			ctx.lineWidth = 1
			ctx.beginPath()
			ctx.arc(cx, cy, s / 2, 0, p.TAU)
			ctx.stroke()
			ctx.fillStyle = rgba(col1, 245)
			ctx.beginPath()
			ctx.arc(cx, cy, (s * amp) / 2, 0, p.TAU)
			ctx.fill()
		})
		ready = true
	}

	// Annular sector whose alpha fades from shd1 at the inner radius to 0 at the outer one
	const arc2 = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		shd1: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, shd1))
		gradient.addColorStop(1, rgba(col, 0))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, a1, a2)
		if (r1 > 0) ctx.arc(x, y, r1, a2, a1, true)
		else ctx.lineTo(x, y)
		ctx.closePath()
		ctx.fill()
	}

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${p.constrain(alpha, 0, 255) / 255})`

	const getColor = (): Rgb => {
		const c = getInterpolatedColor(p, colors, p.random(colors.length))
		return [p.red(c), p.green(c), p.blue(c)]
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const turn = (1 - Math.cos(loopPhase(p))) / 2
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = rgba(background, 255)
		ctx.fillRect(0, 0, p.width, p.height)
		for (const d of discs) {
			const a = d.swing * turn
			const c = Math.cos(a)
			const s = Math.sin(a)
			ctx.setTransform(c, s, -s, c, d.x, d.y)
			ctx.drawImage(
				pages[d.page],
				d.sx,
				d.sy,
				d.w,
				d.h,
				-d.half,
				-d.half,
				d.w,
				d.h,
			)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "virus_motion",
	})
}

new p5(sketch)
