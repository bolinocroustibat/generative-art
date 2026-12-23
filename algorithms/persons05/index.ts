import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Vec = { x: number; y: number }

type Person = {
	size: number
	position: Vec
	newPosition: Vec
	pants: string
	skin: string
	shirt: string
	hh: number
	widthBody: number
	heightBody: number
	headWidth: number
	headHeight: number
	handsSize: number
	angle: number
	rotAngle: number
	handsVel: number
	foot1: Vec
	foot2: Vec
	pelvis1: Vec
	pelvis2: Vec
	hip: Vec
	body: Vec
	head: Vec
	hand1: Vec
	hand2: Vec
	shoulder1: Vec
	shoulder2: Vec
	handDis1: number
	handDis2: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let persons: Person[] = []
	let backColor = "#000000"
	let gridCount = 0
	let gridSize = 1
	// The Processing sketch was 720 x 720
	let unit = 1
	let time = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		p.rectMode(p.CENTER)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string =>
		colors[p.floor(p.random(colors.length))].toUpperCase()

	// Draws a new color until it differs from the excluded ones; gives up on tiny palettes
	const rcolExcept = (...excluded: string[]): string => {
		let col = rcol()
		for (let tries = 0; tries < 100 && excluded.includes(col); tries++) {
			col = rcol()
		}
		return col
	}

	const dist = (a: Vec, b: Vec): number => p.dist(a.x, a.y, b.x, b.y)

	// Processing's curve(): the Catmull-Rom segment between the two middle points, as a Bezier
	const curve = (
		x0: number,
		y0: number,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		x3: number,
		y3: number,
	): void => {
		p.bezier(
			x1,
			y1,
			x1 + (x2 - x0) / 6,
			y1 + (y2 - y0) / 6,
			x2 - (x3 - x1) / 6,
			y2 - (y3 - y1) / 6,
			x2,
			y2,
		)
	}

	const createPerson = (): Person => {
		let x = p.random(-p.width * 0.1, p.width * 1.1)
		let y = p.random(-p.height * 0.1, p.height * 1.1)
		let size = gridSize * 0.8
		if (p.random(1) < 0.1) size *= p.random(0.5, 2.4)

		const hh = p.random(0.2, 1)
		const widthBody = size * p.random(1, 1.3)

		x -= x % gridSize
		y -= y % gridSize

		const pants = rcolExcept(backColor)
		const shirt = rcolExcept(backColor)
		const skin = rcolExcept(backColor, shirt)

		const zero = { x: 0, y: 0 }
		return {
			size,
			position: { x, y },
			newPosition: { x, y },
			pants,
			shirt,
			skin,
			hh,
			widthBody,
			heightBody: size * 5.2 * hh,
			headWidth: size * 0.12,
			headHeight: size * 0.12,
			handsSize: size * 0.06,
			angle: 0,
			rotAngle: p.random(0.04, 0.1) * 20 * (p.random(1) < 0.5 ? -1 : 1),
			handsVel: p.random(-0.8, 0.8),
			foot1: zero,
			foot2: zero,
			pelvis1: zero,
			pelvis2: zero,
			hip: zero,
			body: zero,
			head: zero,
			hand1: zero,
			hand2: zero,
			shoulder1: zero,
			shoulder2: zero,
			handDis1: 0,
			handDis2: 0,
		}
	}

	const update = (person: Person): void => {
		const { size, hh } = person
		person.angle = time * person.handsVel * 10
		const angle = person.angle
		const pos = person.position
		if (dist(pos, person.newPosition) < unit && p.random(1) < 0.03) {
			person.newPosition = {
				x: p.random(-p.width * 0.1, p.width * 1.1),
				y: p.random(-p.height * 0.1, p.height * 1.1),
			}
		} else {
			const mx = person.newPosition.x - pos.x
			const my = person.newPosition.y - pos.y
			const mag = Math.hypot(mx, my)
			if (mag > 0) {
				const step = p.constrain(mag, 0, 0.3 * unit) / mag
				pos.x += mx * step
				pos.y += my * step
			}
		}

		const dy = p.cos(time * 10) * hh * 5 * unit

		person.hip = { x: 0, y: -size * 3 * hh + dy }
		person.body = { x: 0, y: person.hip.y - person.heightBody * 0.45 }
		person.head = { x: 0, y: -size * 8.2 * hh + dy }

		person.foot1 = {
			x: size * p.cos(angle) * 0.3,
			y: size * p.sin(angle) * 0.1,
		}
		person.foot2 = {
			x: size * p.cos(angle + p.PI) * 0.3,
			y: size * p.sin(angle + p.PI) * 0.1,
		}
		person.pelvis1 = { x: size * p.cos(angle) * 0.35, y: person.hip.y }
		person.pelvis2 = { x: size * p.cos(angle + p.PI) * 0.35, y: person.hip.y }

		person.shoulder1 = {
			x: person.widthBody * p.cos(angle) * 0.4,
			y: -size * (7.8 * hh + p.sin(angle) * 0.1) + dy,
		}
		person.shoulder2 = {
			x: person.widthBody * p.cos(angle + p.PI) * 0.4,
			y: -size * (7.8 * hh + p.sin(angle + p.PI) * 0.1) + dy,
		}

		person.hand1 = {
			x: size * 2.2 * p.cos(angle),
			y: -size * (7.8 * hh + p.sin(angle)) + dy,
		}
		person.hand2 = {
			x: size * 2.2 * p.cos(angle + p.PI),
			y: -size * (7.8 * hh + p.sin(angle + p.PI)) + dy,
		}

		person.handDis1 = size * 5.2 * hh - dist(person.hand1, person.shoulder1)
		person.handDis2 = size * 5.2 * hh - dist(person.hand2, person.shoulder2)
	}

	const show = (person: Person): void => {
		const { size, hand1, hand2, shoulder1, shoulder2 } = person
		p.push()
		p.translate(person.position.x, person.position.y)

		p.noStroke()
		p.fill(0, 8)
		p.ellipse(0, 0, size, size * 0.3)
		p.ellipse(0, 0, size * 1.8, size * 0.3 * 1.8)

		p.strokeWeight(1.2 * unit)
		p.stroke(person.pants)
		p.line(person.foot1.x, person.foot1.y, person.pelvis1.x, person.pelvis1.y)
		p.line(person.foot2.x, person.foot2.y, person.pelvis2.x, person.pelvis2.y)
		p.noStroke()
		p.fill(person.pants)
		const ampWidth = 0.9 + p.cos(person.angle * 2) * 0.1
		p.ellipse(person.hip.x, person.hip.y, size * 0.8 * ampWidth, size * 0.8)

		p.fill(person.shirt)
		p.rect(
			person.body.x,
			person.body.y,
			person.widthBody * ampWidth,
			person.heightBody,
			size * 0.4,
			size * 0.4,
			size * 0.9,
			size * 0.9,
		)

		p.fill(person.skin)
		p.ellipse(person.head.x, person.head.y, person.headWidth, person.headHeight)

		p.strokeWeight(unit)
		p.noFill()
		p.stroke(person.shirt)
		curve(
			hand1.x,
			hand1.y + person.handDis1,
			hand1.x,
			hand1.y,
			shoulder1.x,
			shoulder1.y,
			shoulder1.x,
			shoulder1.y + person.handDis1,
		)
		// The original reuses the first arm's bend for the last control point
		curve(
			hand2.x,
			hand2.y + person.handDis2,
			hand2.x,
			hand2.y,
			shoulder2.x,
			shoulder2.y,
			shoulder2.x,
			shoulder2.y + person.handDis1,
		)
		p.noStroke()
		p.fill(person.skin)
		p.ellipse(hand1.x, hand1.y, person.handsSize, person.handsSize)
		p.ellipse(hand2.x, hand2.y, person.handsSize, person.handsSize)

		p.pop()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const span = p.min(p.width, p.height)
		unit = span / 720

		backColor = rcolExcept(colors[0].toUpperCase())

		gridCount = p.floor(p.random(40, 60) * 0.5)
		gridSize = span / gridCount

		// Same crowd density on any aspect ratio
		const countPersons = p.round(
			(gridCount * 1.6 * p.width * p.height) / (span * span),
		)
		persons = []
		for (let i = 0; i < countPersons; i++) {
			const person = createPerson()
			let add = true
			for (const other of persons) {
				if (dist(person.position, other.position) < 5 * unit) {
					add = false
					break
				}
			}
			if (add) persons.push(person)
		}
	}

	// The people dance and swing their arms: the piece is an animation, like the original
	p.draw = (): void => {
		if (colors.length === 0) return
		p.noiseSeed(seed)
		time = p.millis() * 0.001
		p.background(backColor)

		p.strokeWeight(unit)
		p.stroke(255, 12)
		for (let i = 0; i * gridSize <= p.width; i++) {
			p.line(i * gridSize, 0, i * gridSize, p.height)
		}
		for (let i = 0; i * gridSize <= p.height; i++) {
			p.line(p.width, i * gridSize, 0, i * gridSize)
		}

		persons.sort((a, b) => Math.trunc(a.position.y - b.position.y))

		for (const person of persons) {
			update(person)
			show(person)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "persons05",
	})
}

new p5(sketch)
