import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of rots: the same 80 bars, each trailing a gradient that fades out along its
// long side. Each bar swings gently back and forth about its centre, its trail with it, with a
// phase of its own. At time 0 it is the still's picture; it loops.

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

type Bar = {
	x: number
	y: number
	w: number
	h: number
	angle: number
	body: p5.Color
	head: p5.Color
	tail: p5.Color
	amp: number
	// Swing, in radians, and phase
	swing: number
	offset: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let bars: Bar[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (alpha = 255): p5.Color => {
		const c = getRandomColor(p, colors)
		c.setAlpha(p.min(alpha, 255))
		return c
	}

	// The still's random calls, in the same order; the bars are stored
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		bars = []
		const cc = 80
		for (let i = 0; i < cc; i++) {
			let x = p.random(SPACE)
			let y = p.random(SPACE)
			x = p.lerp(x, SPACE * 0.5, p.random(0.5))
			y = p.lerp(y, SPACE * 0.5, p.random(0.5))
			let w = SPACE * p.random(0.1, 0.8) * 2
			if (p.random(1) < 0.8) w *= 0.1
			let h = SPACE * p.random(0.1, 0.8) * 2
			if (p.random(1) < 0.8) h *= 0.1
			const sca = p.random(1) * (1 - i / cc) ** 0.2
			w *= sca
			h *= sca
			const angle = p.floor(p.random(16)) * (p.HALF_PI * 0.25)
			const body = rcol()
			const head = rcol(p.random(120, 260))
			const tail = rcol(0)
			const amp = p.random(4, p.random(6, 10))
			bars.push({
				x,
				y,
				w,
				h,
				angle,
				body,
				head,
				tail,
				amp,
				swing: 0,
				offset: 0,
			})
		}

		// Motion only, after all of the still's random calls
		for (const bar of bars) {
			const dir = p.random(1) < 0.5 ? -1 : 1
			bar.swing = dir * p.random(0.12, 0.3)
			bar.offset = p.random(p.TWO_PI)
		}
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		p.background(230)
		p.push()
		p.scale(p.max(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		p.rectMode(p.CENTER)
		p.noStroke()
		for (const b of bars) {
			const { w, h } = b
			p.push()
			p.translate(b.x, b.y)
			p.rotate(
				b.angle + b.swing * (Math.sin(phase + b.offset) - Math.sin(b.offset)),
			)
			p.fill(b.body)
			p.rect(0, 0, w, h)
			p.beginShape()
			p.fill(b.head)
			p.vertex(w * 0.5, -h * 0.5)
			p.vertex(w * 0.5, h * 0.5)
			p.fill(b.tail)
			p.vertex(w * (0.5 + b.amp), h * 0.5)
			p.vertex(w * (0.5 + b.amp), -h * 0.5)
			p.endShape()
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "rots_motion",
	})
}

new p5(sketch)
