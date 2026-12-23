import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// This sketch eases the blend between palette colors (pow 2)
	const getColor = (v: number = p.random(colors.length)): p5.Color => {
		const value = Math.abs(v) % colors.length
		const c1 = p.color(colors[Math.floor(value) % colors.length])
		const c2 = p.color(colors[Math.floor(value + 1) % colors.length])
		return p.lerpColor(c1, c2, (value % 1) ** 2)
	}

	const randomQuarterTurns = (): void => {
		p.rotateX((p.TAU / 4) * p.floor(p.random(8)))
		p.rotateY((p.TAU / 4) * p.floor(p.random(8)))
		p.rotateZ((p.TAU / 4) * p.floor(p.random(8)))
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getColor(p.random(10)))

		const fov = p.PI / p.random(2.2, 3.0)
		const cameraZ = p.height / 2.0 / p.tan(fov / 2.0)
		p.perspective(fov, p.width / p.height, cameraZ / 10.0, cameraZ * 10.0)
		// Processing draws strokes at a constant screen width
		p.linePerspective(false)

		p.push()
		p.rotateX(p.random(p.TAU))
		p.rotateY(p.random(p.TAU))
		p.rotateZ(p.random(p.TAU))

		const size = 500

		p.stroke(0, 20)
		p.strokeWeight(0.5)

		// The original was 960 px tall
		p.scale(1.2 * (p.height / 960))

		for (let i = 0; i < 640; i++) {
			p.push()
			randomQuarterTurns()
			p.translate(
				p.random(-size, size),
				p.random(-size, size),
				p.random(-size, size),
			)
			const w = p.random(10, 80)
			const h = p.random(10, 80)
			const d = p.random(10, 80)
			p.fill(getColor())
			boxGrid(
				w,
				h,
				d,
				p.floor(p.random(4, 19)),
				p.floor(p.random(4, 19)),
				p.floor(p.random(4, 19)),
				0.2,
			)
			p.pop()
		}
		p.stroke(0, 20)
		for (let i = 0; i < 640; i++) {
			p.push()
			randomQuarterTurns()
			p.translate(
				p.random(-size, size),
				p.random(-size, size),
				p.random(-size, size),
			)
			const w = p.random(10, 80)
			const h = p.random(10, 80)
			const d = p.random(10, 80)
			p.fill(getColor())
			p.box(w * 20, h * 0.02, d * 0.02)
			p.pop()
		}
		for (let i = 0; i < 6400; i++) {
			p.push()
			randomQuarterTurns()
			p.translate(
				p.random(-size, size),
				p.random(-size, size),
				p.random(-size, size),
			)
			const w = p.random(10, 80)
			const h = p.random(10, 80)
			const d = p.random(10, 80)
			p.fill(getColor())
			p.box(w * 0.04, h * 0.04, d * 0.04)
			p.pop()
		}
		p.pop()
	}

	// The original stacks cw * ch * cd small boxes in a checkerboard, separated by gaps of bb.
	// Only the outer faces of that stack can be seen, so only those are drawn, as one shape.
	const boxGrid = (
		w: number,
		h: number,
		d: number,
		cw: number,
		ch: number,
		cd: number,
		bb: number,
	): void => {
		const sw = w / cw
		const sh = h / ch
		const sd = d / cd
		p.random(0.01) // det, unused in the original
		p.random(1000) // des, unused in the original
		const c1 = getColor()
		const c2 = getColor()
		const counts = [cw, ch, cd]
		const steps = [sw, sh, sd]
		const halves = [w * 0.5, h * 0.5, d * 0.5]

		p.noStroke()
		p.beginShape(p.TRIANGLES)
		// For each axis, the two faces of the stack perpendicular to it
		for (let axis = 0; axis < 3; axis++) {
			const u = (axis + 1) % 3
			const v = (axis + 2) % 3
			for (const side of [0, counts[axis] - 1]) {
				const plane =
					-halves[axis] +
					(side + 0.5) * steps[axis] +
					(side === 0 ? -1 : 1) * (steps[axis] - bb) * 0.5
				for (let j = 0; j < counts[v]; j++) {
					for (let i = 0; i < counts[u]; i++) {
						p.fill((i + j + side) % 2 === 0 ? c1 : c2)
						const cu = -halves[u] + (i + 0.5) * steps[u]
						const cv = -halves[v] + (j + 0.5) * steps[v]
						// Cells touch: the gaps of the original show their neighbors' side faces
						const hu = steps[u] * 0.5
						const hv = steps[v] * 0.5
						const corner = (du: number, dv: number): void => {
							const position = [0, 0, 0]
							position[axis] = plane
							position[u] = cu + du * hu
							position[v] = cv + dv * hv
							p.vertex(position[0], position[1], position[2])
						}
						corner(-1, -1)
						corner(1, -1)
						corner(1, 1)
						corner(-1, -1)
						corner(1, 1)
						corner(-1, 1)
					}
				}
			}
		}
		p.endShape()
		p.stroke(0, 20)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cuadris",
	})
}

new p5(sketch)
