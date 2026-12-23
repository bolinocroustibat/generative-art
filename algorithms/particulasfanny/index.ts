import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 600 x 600
const DESIGN_SIZE = 600
const IDLE_MS = 2000

type Kind = "cubito" | "cargador" | "linea"

type Particula = {
	kind: Kind
	col: p5.Color
	x: number
	y: number
	ang: number
	initTime: number
	lifeTime: number
	tam: number
	tt: number
	vel: number
	time: number
	// Cubito
	ace: number
	// Cargador
	carga: number
	lfo: number
	rot: number
	velRot: number
	// Linea
	dir: number
}

// Dragging the mouse sprays little squares that chase the cursor, loaders and diagonal
// strokes over a striped background. Without input, a noise-driven cursor sprays on its own.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let particulas: Particula[] = []
	let unit = 1
	let lastInput = Number.NEGATIVE_INFINITY
	// The cursor the particles see, in canvas pixels
	let cx = 0
	let cy = 0
	let pcx = 0
	let pcy = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		particulas = []
	}

	const idle = (): boolean => p.millis() - lastInput > IDLE_MS

	const updateCursor = (): void => {
		pcx = cx
		pcy = cy
		if (idle()) {
			const t = p.millis() * 0.0006
			cx = p.width * (0.1 + 0.8 * p.noise(t, 10))
			cy = p.height * (0.1 + 0.8 * p.noise(t, 20))
		} else {
			cx = p.mouseX
			cy = p.mouseY
		}
	}

	const base = (x: number, y: number, kind: Kind): Particula => ({
		kind,
		col: getRandomColor(p, colors),
		x,
		y,
		ang: p.random(p.TWO_PI),
		initTime: p.millis(),
		lifeTime: 2,
		tam: 0,
		tt: 0,
		vel: 0,
		time: 0,
		ace: 0,
		carga: 0,
		lfo: 0,
		rot: 0,
		velRot: 0,
		dir: 0,
	})

	const cubito = (x: number, y: number): Particula => {
		const q = base(x, y, "cubito")
		q.ace = p.random(0.01, 0.5)
		q.tam = p.random(1, 10)
		q.vel = p.random(2)
		q.col = getRandomColor(p, colors)
		q.lifeTime = p.random(2, 3)
		return q
	}

	const cargador = (x: number, y: number): Particula => {
		const q = base(x, y, "cargador")
		q.tam = p.random(5, 30)
		q.ang = p.PI * 1.5
		q.carga = p.random(p.PI / 4, p.TWO_PI)
		q.rot = p.random(p.TWO_PI)
		q.velRot = p.random(0.01, 0.28)
		q.lfo = p.random(0.01, 0.2)
		q.col = getRandomColor(p, colors)
		q.lifeTime = p.random(2, 3)
		q.vel = p.random(0.4)
		return q
	}

	const linea = (x: number, y: number): Particula => {
		const q = base(x, y, "linea")
		q.tam = p.random(10, 50)
		q.dir = p.random(10) < 5 ? p.PI / 4 : p.PI * 0.75
		q.ang = p.random(p.TWO_PI)
		q.vel = p.random(0.8)
		q.col = getRandomColor(p, colors)
		q.lifeTime = p.random(1, 2)
		return q
	}

	p.draw = (): void => {
		unit = p.min(p.width, p.height) / DESIGN_SIZE
		updateCursor()

		p.background(220)
		p.stroke(250)
		p.strokeWeight(unit)
		const sep = 8 * unit
		const dd = ((p.frameCount * 0.2) % 8) * unit
		for (let i = -sep; i < p.width + p.height; i += sep) {
			p.line(-2, i + dd, i + dd, -2)
		}

		if (p.mouseIsPressed || idle()) {
			const dis = p.dist(cx, cy, pcx, pcy)
			for (let i = 0; i < 10; i++) {
				const r = p.random(0, 1.12)
				const aa = p.random(p.TWO_PI)
				const dd = p.random(dis)
				const xx = cx + p.cos(aa) * dd
				const yy = cy + p.sin(aa) * dd
				if (r < 1) particulas.push(cubito(xx, yy))
				else if (r < 1.05) particulas.push(cargador(xx, yy))
				else particulas.push(linea(xx, yy))
			}
		}

		for (let i = 0; i < particulas.length; i++) {
			const q = particulas[i]
			update(q)
			if (q.time >= q.lifeTime) particulas.splice(i--, 1)
		}
	}

	const update = (q: Particula): void => {
		q.time = (p.millis() - q.initTime) / 1000
		const time = q.time
		if (q.kind === "cubito") {
			if (time < 1) q.tt = q.tam * time
			if (time > q.lifeTime - 1) q.tt = q.tam * (time - q.lifeTime)
			q.ang +=
				p.random(-0.1, 0.1) + (p.atan2(cy - q.y, cx - q.x) - q.ang) * 0.02
			q.x += p.cos(q.ang) * q.vel * q.ace * unit
			q.y += p.sin(q.ang) * q.vel * q.ace * unit
			p.noStroke()
			p.rectMode(p.CENTER)
			const c = p.color(q.col)
			c.setAlpha(220)
			p.fill(c)
			// A negative size draws mirrored, as in Processing
			const s = p.abs(q.tt) * unit
			p.rect(q.x, q.y, s, s)
			p.rectMode(p.CORNER)
		} else if (q.kind === "cargador") {
			if (time < 0.5) q.tt = q.tam * time * 2
			if (time > q.lifeTime - 0.5) q.tt = q.tam * (q.lifeTime - time)
			q.rot += q.velRot
			q.ang += p.random(-0.06, 0.06)
			q.x += p.cos(q.ang) * q.vel * unit
			q.y += p.sin(q.ang) * q.vel * unit
			const tt = p.max(0, q.tt) * unit
			p.noStroke()
			p.fill(q.col)
			p.ellipse(q.x, q.y, tt, tt)
			if (tt > 0) {
				p.stroke(246, 220)
				p.strokeWeight(tt * 0.2)
				p.strokeCap(p.SQUARE)
				p.noFill()
				const cc = q.carga * (p.cos(time * q.lfo) * 0.5 + 0.5)
				p.arc(q.x, q.y, tt * 0.6, tt * 0.6, q.rot, q.rot + cc)
				p.strokeCap(p.ROUND)
			}
		} else {
			if (time < 0.5) q.tt = q.tam * p.sin(time * p.PI)
			if (time > q.lifeTime - 0.5) {
				q.tt = q.tam * p.sin((q.lifeTime - time) * p.PI)
			}
			q.ang += p.random(-0.02, 0.02)
			q.x += p.cos(q.ang) * q.vel * unit
			q.y += p.sin(q.ang) * q.vel * unit
			if (q.tt > 0) {
				const tt = q.tt * unit
				p.stroke(q.col)
				p.strokeWeight(tt * 0.04)
				p.strokeCap(p.SQUARE)
				const dx = p.cos(q.dir) * tt
				const dy = p.sin(q.dir) * tt
				p.line(q.x - dx, q.y - dy, q.x + dx, q.y + dy)
				p.strokeCap(p.ROUND)
			}
		}
	}

	p.mousePressed = (): void => {
		lastInput = p.millis()
		cx = p.mouseX
		cy = p.mouseY
	}

	p.mouseDragged = (): void => {
		lastInput = p.millis()
	}

	p.mouseMoved = (): void => {
		lastInput = p.millis()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "particulasfanny",
	})
}

new p5(sketch)
