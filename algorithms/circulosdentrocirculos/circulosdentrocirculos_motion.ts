import p5 from "p5"
import {
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of circulosdentrocirculos: the same black and white concentric rings
// (ticks, beads, polygons, zigzag triangles, target dots) turn, each ring the opposite
// way to its neighbour. At time 0 it is the still's picture; it loops seamlessly.
// Each ring takes its random angle as its width and the ring step as its angle.
// Drawn in a 600 x 600 space
const BASE = 600

const sketch = (p: p5) => {
	let seed: number
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		ready = true
	}

	// The still's picture, redrawn every frame from the same seed with each ring turned
	p.draw = (): void => {
		if (!ready) return
		phase = loopPhase(p)
		generate()
	}

	// Each ring turns by a whole number of its own symmetry steps (da) per loop, about a sixth
	// of a turn, so the loop closes on the same picture; neighbouring rings turn opposite ways
	let phase = 0
	let ringDir = 1
	const turn = (da: number): number => {
		if (!Number.isFinite(da)) return 0
		const steps = Math.max(1, Math.round(p.PI / 3 / da))
		return (ringDir * steps * da * phase) / p.TWO_PI
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / BASE
		const w = p.width / unit
		const h = p.height / unit
		p.push()
		p.scale(unit)
		p.background(0)
		let tam = p.dist(0, 0, w, h)
		const x = w / 2
		const y = h / 2
		let ring = 0
		while (tam > 0) {
			ringDir = ring % 2 === 0 ? 1 : -1
			const t = p.floor(p.random(10) + 1) * 10
			const dim = tam
			const ang = p.random(p.TWO_PI)
			const r = p.floor(p.random(5)) + 1
			switch (r) {
				case 1:
					circulo1(
						x,
						y,
						dim,
						ang,
						t,
						p.floor(p.random(3, 72)),
						p.floor(p.random(8)),
					)
					break
				case 2:
					circulo2(x, y, dim, ang, t, p.floor(p.random(72)))
					break
				case 3:
					circulo3(
						x,
						y,
						dim,
						ang,
						t,
						p.floor(p.random(8)),
						p.random(p.TWO_PI),
						p.floor(p.random(3, 8)),
					)
					break
				case 4:
					circulo4(x, y, dim, ang, t, p.floor(p.random(4, 73)))
					break
				default:
					circulo5(
						x,
						y,
						dim,
						ang,
						t,
						p.floor(p.random(72)),
						p.floor(p.random(8)),
					)
			}
			tam -= t
			ring++
		}
		p.pop()
	}

	const circulo1 = (
		x: number,
		y: number,
		dim: number,
		anc: number,
		ang0: number,
		cant: number,
		cant2: number,
	): void => {
		p.strokeWeight(anc)
		p.stroke(255)
		p.noFill()
		p.circle(x, y, dim)
		const da = p.TWO_PI / cant
		const spin = turn(da)
		const ang = ang0 + spin
		p.strokeWeight(1)
		p.stroke(0)
		for (let i = 1; i < cant2; i++) {
			const dd = ((anc * 2) / cant2) * i
			p.circle(x, y, dim - anc + dd)
		}
		for (let i = 0; i < cant; i++) {
			const xx = (p.cos(ang + da * i) * dim) / 2
			const yy = (p.sin(ang + da * i) * dim) / 2
			const dx = (p.cos(ang + da * i) * anc) / 2
			const dy = (p.sin(ang + da * i) * anc) / 2
			p.line(x + xx + dx, y + yy + dy, x + xx - dx, y + yy - dy)
		}
	}

	const circulo2 = (
		x: number,
		y: number,
		dim: number,
		anc: number,
		ang0: number,
		cant: number,
	): void => {
		p.strokeWeight(anc)
		p.stroke(0)
		p.noFill()
		p.circle(x, y, dim)
		const da = p.TWO_PI / cant
		const spin = turn(da)
		const ang = ang0 + spin
		p.noStroke()
		p.fill(255)
		for (let i = 0; i < cant; i++) {
			const xx = (p.cos(ang + da * i) * dim) / 2
			const yy = (p.sin(ang + da * i) * dim) / 2
			p.circle(x + xx, y + yy, anc)
		}
	}

	const circulo3 = (
		x: number,
		y: number,
		dim: number,
		anc: number,
		ang0: number,
		cant: number,
		ang20: number,
		cant2: number,
	): void => {
		const tam = anc * 0.6
		p.strokeWeight(anc)
		p.stroke(255)
		p.noFill()
		p.circle(x, y, dim)
		const da = p.TWO_PI / cant
		const spin = turn(da)
		const ang = ang0 + spin
		p.noStroke()
		p.fill(0)
		for (let i = 0; i < cant; i++) {
			const xx = (p.cos(ang + da * i) * dim) / 2
			const yy = (p.sin(ang + da * i) * dim) / 2
			figura(x + xx, y + yy, tam, ang20 + spin + da * i, cant2)
		}
	}

	const circulo4 = (
		x: number,
		y: number,
		dim: number,
		anc: number,
		ang0: number,
		cant: number,
	): void => {
		p.strokeWeight(anc / 2)
		p.stroke(0)
		p.noFill()
		p.circle(x, y, dim + anc / 2)
		p.stroke(255)
		p.circle(x, y, dim - anc / 2)
		const da = (p.TWO_PI / cant) * 2
		const spin = turn(da)
		const ang = ang0 + spin
		const da2 = da / 2
		p.noStroke()
		const ro = dim / 2 + anc / 2
		const ri = dim / 2 - anc / 2
		for (let i = 0; i < cant; i++) {
			const x1 = x + p.cos(ang + da * i) * ro
			const y1 = y + p.sin(ang + da * i) * ro
			const x2 = x + p.cos(ang + da * (i + 1)) * ro
			const y2 = y + p.sin(ang + da * (i + 1)) * ro
			const x3 = x + p.cos(ang + da * i + da2) * ri
			const y3 = y + p.sin(ang + da * i + da2) * ri
			const x4 = x + p.cos(ang + da * (i + 1) + da2) * ri
			const y4 = y + p.sin(ang + da * (i + 1) + da2) * ri
			p.fill(0)
			p.triangle(x1, y1, x2, y2, x3, y3)
			p.fill(255)
			p.triangle(x2, y2, x3, y3, x4, y4)
		}
	}

	const circulo5 = (
		x: number,
		y: number,
		dim: number,
		anc: number,
		ang0: number,
		cant: number,
		tam: number,
	): void => {
		p.strokeWeight(anc)
		p.stroke(0)
		p.noFill()
		p.circle(x, y, dim - anc / 2)
		const da = p.TWO_PI / cant
		const spin = turn(da)
		const ang = ang0 + spin
		p.noStroke()
		for (let i = 0; i < cant; i++) {
			const xx = x + p.cos(ang + da * i) * (dim / 2)
			const yy = y + p.sin(ang + da * i) * (dim / 2)
			for (let t = tam; t > 0; t -= 5) {
				p.fill(t % 10 === 0 ? 0 : 255)
				p.circle(xx, yy, t)
			}
		}
	}

	const figura = (
		x: number,
		y: number,
		dim: number,
		ang: number,
		cant: number,
	): void => {
		const da = p.TWO_PI / cant
		const rad = dim / 2
		p.beginShape()
		for (let i = 0; i < cant; i++) {
			p.vertex(x + p.cos(ang + da * i) * rad, y + p.sin(ang + da * i) * rad)
		}
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "circulosdentrocirculos/circulosdentrocirculos_motion",
	})
}

new p5(sketch)
