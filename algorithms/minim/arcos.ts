import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import jingleUrl from "./jingle.mp3?url"

// Processing sketch was 600 x 600
const BASE = 600
const BUFFER_SIZE = 1024

// In-place radix-2 FFT; returns the magnitudes of the first n / 2 + 1 bins, unscaled
// like Minim's FFT.getBand with its default rectangular window
const spectrum = (samples: Float32Array): Float32Array => {
	const n = samples.length
	const re = Float32Array.from(samples)
	const im = new Float32Array(n)
	for (let i = 1, j = 0; i < n; i++) {
		let bit = n >> 1
		for (; j & bit; bit >>= 1) j ^= bit
		j ^= bit
		if (i < j) {
			;[re[i], re[j]] = [re[j], re[i]]
		}
	}
	for (let len = 2; len <= n; len <<= 1) {
		const ang = (-2 * Math.PI) / len
		for (let i = 0; i < n; i += len) {
			for (let k = 0; k < len / 2; k++) {
				const wr = Math.cos(ang * k)
				const wi = Math.sin(ang * k)
				const a = i + k
				const b = a + len / 2
				const tr = re[b] * wr - im[b] * wi
				const ti = re[b] * wi + im[b] * wr
				re[b] = re[a] - tr
				im[b] = im[a] - ti
				re[a] += tr
				im[a] += ti
			}
		}
	}
	const out = new Float32Array(n / 2 + 1)
	for (let i = 0; i < out.length; i++) out[i] = Math.hypot(re[i], im[i])
	return out
}

// arcos (2014, Minim): the spectrum of a looping jingle drawn as a fan of pie slices,
// one per frequency band. The jingle is decoded and analyzed in the browser, in time
// with the clock, so it moves without sound; click to hear it.
const sketch = (p: p5) => {
	let mix: Float32Array = new Float32Array(BUFFER_SIZE)
	let sampleRate = 44100
	let buffer: AudioBuffer | null = null
	let audio: AudioContext | null = null
	let startedAt = 0
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		const data = await (await fetch(jingleUrl)).arrayBuffer()
		// An offline context decodes without needing a user gesture
		const decoder = new OfflineAudioContext(1, 1, 44100)
		buffer = await decoder.decodeAudioData(data)
		sampleRate = buffer.sampleRate
		mix = new Float32Array(buffer.length)
		for (let c = 0; c < buffer.numberOfChannels; c++) {
			const channel = buffer.getChannelData(c)
			for (let i = 0; i < mix.length; i++) {
				mix[i] += channel[i] / buffer.numberOfChannels
			}
		}
		ready = true
	}

	// Plays the jingle in a loop, restarting the analysis clock with it
	const play = (): void => {
		if (!buffer) return
		if (audio) {
			audio.close()
			audio = null
			return
		}
		audio = new AudioContext()
		const source = audio.createBufferSource()
		source.buffer = buffer
		source.loop = true
		source.connect(audio.destination)
		source.start()
		startedAt = audio.currentTime
	}

	p.mousePressed = play

	const currentSample = (): number => {
		const seconds = audio ? audio.currentTime - startedAt : p.millis() / 1000
		return Math.floor(seconds * sampleRate) % mix.length
	}

	p.draw = (): void => {
		p.background("#2D2434")
		if (!ready) return
		const end = currentSample()
		const frame = new Float32Array(BUFFER_SIZE)
		for (let i = 0; i < BUFFER_SIZE; i++) {
			const k = (end - BUFFER_SIZE + i + mix.length) % mix.length
			frame[i] = mix[k]
		}
		const bands = spectrum(frame)

		const unit = p.min(p.width, p.height) / BASE
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(unit)
		p.noStroke()
		p.fill(247, 195, 80, 220)
		const cant = Math.trunc(bands.length / 8)
		const da = p.TWO_PI / cant
		for (let i = 0; i < cant; i++) {
			const tam = bands[i] * 8
			if (tam > 0) p.arc(0, 0, tam, tam, da * i, da * (i + 1))
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: play,
		algorithmName: "minim/arcos",
	})
}

new p5(sketch)
