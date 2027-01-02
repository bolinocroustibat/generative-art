import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of eyes2017/eyes001: the same nested almonds twisting down to an eye. The twist
// winds further and unwinds again over the loop, the outer almonds turning the most, so the bands
// wind around the still eye; the still's almonds stay underneath, so no bare ground opens at the
// corners. At time 0 it is the still's picture; it loops.

// Drawn in a 960 x 960 space
const DESIGN_SIZE = 960
// Extra twist of the outermost almond at the middle of the loop, in radians
const TWIST = 0.45

type Almond = { path: Path2D; angle: number; color: string }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ground = ""
	let under: HTMLCanvasElement | null = null
	let almonds: Almond[] = []
	let twistSign = 1
	let eye: {
		white: Path2D
		s: number
		iris: string
		amp: number
	} | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const css = (c: p5.Color): string =>
		`rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${p.alpha(c) / 255})`

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = p.abs(value) % n
		const c1 = p.color(colors[p.floor(v) % n])
		const c2 = p.color(colors[p.floor(v + 1) % n])
		return p.lerpColor(c1, c2, v % 1)
	}

	// Almond outline of an eye centered on the origin, s wide on each side, with control offsets
	// mx and my
	const almond = (s: number, mx: number, my: number): Path2D => {
		const path = new Path2D()
		path.moveTo(-s * 1.1, 0)
		path.bezierCurveTo(-s * 1.1, -my, -mx, -s * 0.6, 0, -s * 0.6)
		path.bezierCurveTo(mx, -s * 0.6, s * 1.1, -my, s * 1.1, 0)
		path.bezierCurveTo(s * 1.1, my, mx, s * 0.6, 0, s * 0.6)
		path.bezierCurveTo(-mx, s * 0.6, -s * 1.1, my, -s * 1.1, 0)
		path.closePath()
		return path
	}

	// Stores the nested almonds and the eye, spending the still's random calls in its order
	const build = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		ground = css(rcol())
		under = null

		const cc = p.floor(p.random(10, 200))
		const mdx = p.random(0.55, 0.64)
		const mdy = p.random(0.08, 0.13)
		const ic = p.random(colors.length)
		const dc = p.random(10) * p.random(1)
		const ss = p.random(50, 260) * unit
		const rot = p.random(-p.PI, p.PI)

		almonds = []
		for (let i = 0; i < cc; i++) {
			const s = p.map(i, 0, cc, DESIGN_SIZE * unit * 1.5, ss)
			almonds.push({
				path: almond(s, s * mdx, s * mdy),
				angle: p.map(i, 0, cc, rot, 0),
				color: css(getColor(ic + dc * i)),
			})
		}

		const amp = p.random(0.5, p.random(0.5, 0.9))
		const white = almond(
			ss,
			ss * p.random(0.55, 0.64),
			ss * p.random(0.08, 0.13),
		)
		eye = { white, s: ss, iris: css(rcol()), amp }

		// Motion only: the twist goes further in the direction it already turns
		twistSign = rot < 0 ? -1 : 1
	}

	// The ground and the almonds, the outer ones turned by `wind` more than the still's twist
	const paintAlmonds = (ctx: CanvasRenderingContext2D, wind: number): void => {
		ctx.save()
		ctx.translate(p.width / 2, p.height / 2)
		const n = almonds.length
		for (let i = 0; i < n; i++) {
			const a = almonds[i]
			ctx.save()
			ctx.rotate(a.angle + wind * (1 - i / n))
			ctx.fillStyle = a.color
			ctx.fill(a.path)
			ctx.restore()
		}
		ctx.restore()
	}

	p.draw = (): void => {
		if (!eye) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const wind = ((1 - Math.cos(loopPhase(p))) / 2) * TWIST * twistSign
		// The still's almonds, cached, lie under the turning ones: where the outer almonds turn
		// away from a corner they leave the still's stripes there, never bare ground
		if (!under) {
			under = document.createElement("canvas")
			under.width = p.width
			under.height = p.height
			const uctx = under.getContext("2d") as CanvasRenderingContext2D
			uctx.fillStyle = ground
			uctx.fillRect(0, 0, p.width, p.height)
			paintAlmonds(uctx, 0)
		}
		ctx.save()
		ctx.drawImage(under, 0, 0)
		paintAlmonds(ctx, wind)
		ctx.translate(p.width / 2, p.height / 2)
		ctx.fillStyle = "#EADBC6"
		ctx.fill(eye.white)
		ctx.fillStyle = eye.iris
		ctx.beginPath()
		ctx.arc(0, 0, eye.s / 2, 0, Math.PI * 2)
		ctx.fill()
		ctx.fillStyle = "rgb(10,10,10)"
		ctx.beginPath()
		ctx.arc(0, 0, (eye.s * eye.amp) / 2, 0, Math.PI * 2)
		ctx.fill()
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "eyes2017/eyes001_motion",
	})
}

new p5(sketch)
