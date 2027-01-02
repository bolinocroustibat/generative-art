import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Moving version of polos: the same grid of nested disks warped by a noise field. The points
// where the two warp fields are read travel along small circles, so the blobs slowly flow and
// fold. At time 0 it is the still's picture; it loops.
// Drawn in a 960 x 960 space scaled to the canvas.

// Radii of the circles the warp's sampling points follow, in design pixels: the angle field
// turns the displacement fast, so it moves less
const ANGLE_FLOW = 4
const DISPLACEMENT_FLOW = 40

type Disk = { x: number; y: number; r: number; cc: number; color: string }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	let disks: Disk[] = []
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		desAng = p.random(1000)
		detAng = p.random(0.0008)
		desDes = p.random(1000)
		detDes = p.random(0.006, 0.001) * 0.5

		disks = []
		const cc = p.floor(p.random(60, 120) * p.random(0.2))
		const ss = 960 / cc
		for (let j = 1; j < cc; j++) {
			for (let i = 1; i < cc; i++) {
				for (const f of [2, 1, 0.5, 0.25]) {
					const color = rcol()
					if (p.random(1) < 0.3) {
						const r = ss * f * 0.5
						disks.push({
							x: ss * i,
							y: ss * j,
							r,
							cc: Math.floor(Math.max(8, r * Math.PI)),
							color,
						})
					}
				}
			}
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const s = Math.sin(phase)
		const c = 1 - Math.cos(phase)
		// The sampling offsets, in noise units
		const ax = desAng + ANGLE_FLOW * s * detAng
		const ay = desAng + ANGLE_FLOW * c * detAng
		const dx = desDes + DISPLACEMENT_FLOW * c * detDes
		const dy = desDes + DISPLACEMENT_FLOW * s * detDes
		const turn = Math.PI * 2 * 8

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "#EBE2D5"
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.setTransform(p.width / 960, 0, 0, p.height / 960, 0, 0)
		for (const d of disks) {
			const da = (Math.PI * 2) / d.cc
			ctx.beginPath()
			for (let i = 0; i < d.cc; i++) {
				const x = d.x + Math.cos(da * i) * d.r
				const y = d.y + Math.sin(da * i) * d.r
				const ang = simplexNoise(ax + x * detAng, ay + y * detAng) * turn
				const des = simplexNoise(dx + x * detDes, dy + y * detDes) * 80
				const vx = x + Math.cos(ang) * des
				const vy = y + Math.sin(ang) * des
				if (i === 0) ctx.moveTo(vx, vy)
				else ctx.lineTo(vx, vy)
			}
			ctx.closePath()
			ctx.fillStyle = d.color
			ctx.fill()
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "polos/polos_motion",
	})
}

new p5(sketch)
