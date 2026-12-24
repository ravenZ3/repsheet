import { bayer, hash, noise } from "./sakuraTree"

// What stands around the cherry tree at night: stars, a warm moon, far hills
// with a torii gate, and stone lanterns. Drawn pixel by pixel like the tree.

export interface Scene {
	w: number
	h: number
	horizon: number // the row the hills stand on
	clear: { x: number; y: number; w: number; h: number } // no stars here: the heading
	moon: { x: number; y: number; r: number }
	gate: { x: number } | null
	woods: number // how far firs may stand in from the left edge; 0 for none
	lanterns: { x: number; y: number }[] // where the foot stands
}

const MOON = [0x8d5a68, 0xc98a84, 0xeeb99c, 0xffdcb4, 0xfff1d4]
const HILLS = [
	{ lift: 62, body: 0x080b14, rim: 0x162033 },
	{ lift: 36, body: 0x0b101b, rim: 0x202e45 },
	{ lift: 16, body: 0x0e1521, rim: 0x324559 },
]

const FIRS = [ // far to near: shade, needles, moonlit needles, rim
	[0x0a0f18, 0x101a22, 0x1b2b30, 0x33474a],
	[0x070d12, 0x0f1f20, 0x1d3a34, 0x4a6a58],
	[0x04080b, 0x0b1a19, 0x1a3a30, 0x5d8063],
]

// One letter per pixel. The lit window is drawn separately, since it flickers.
const LANTERN = [
	".......b.......",
	"......bcc......",
	".....abbcd.....",
	"...aabbbccdd...",
	".aabbbbbcccddd.",
	"aa...........dd",
	"...abbbbbccd...",
	"...ab.....cd...",
	"...ab.....cd...",
	"...ab.....cd...",
	"...ab.....cd...",
	"...abbbbbccd...",
	"..aabbbbcccdd..",
	".....abbcd.....",
	"......abc......",
	"......abc......",
	"......abd......",
	"......abc......",
	"......abd......",
	"......abc......",
	".....abbcd.....",
	"...aabbbbccd...",
	"..aabbbbcccdd..",
]
const STONE: Record<string, number> = { a: 0x3a3346, b: 0x5e5463, c: 0x8f7d80, d: 0xd0aa98 }
export const WINDOW = { x: -2, y: -16, w: 5, h: 4 } // from the foot

export const inside = (b: Scene["clear"], x: number, y: number) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h

export function drawNight(s: Scene): Uint32Array {
	const px = new Uint32Array(s.w * s.h) // 0 is see-through, else 0xff______
	const put = (x: number, y: number, c: number) => { if (x >= 0 && x < s.w && y >= 0 && y < s.h) px[y * s.w + x] = (0xff000000 | c) >>> 0 }
	const pick = (r: number[], v: number, x: number, y: number) => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * (r.length - 1) + bayer(x, y))))]

	for (let y = 0; y < s.horizon; y++) for (let x = 0; x < s.w; x++) {
		if (inside(s.clear, x, y)) continue
		const v = hash(x * 3 + 1, y * 7 + 5)
		if (v > 0.9984 - 0.0008 * (1 - y / s.horizon)) put(x, y, [0x3a3548, 0x5d566c, 0x9a90a6][Math.floor(hash(y, x) * 3)])
	}

	const { x: mx, y: my, r } = s.moon
	for (let y = Math.floor(my - r * 2.4); y <= my + r * 2.4; y++) for (let x = Math.floor(mx - r * 2.4); x <= mx + r * 2.4; x++) {
		const dx = (x - mx) / r, dy = (y - my) / r, d = Math.hypot(dx, dy)
		if (d < 1) {
			const seas = noise(dx * 2.1 + 11, dy * 2.1 + 5) * 0.65 + noise(dx * 5 + 3, dy * 5 + 8) * 0.35
			let v = 0.92 - Math.max(0, seas - 0.46) * 2.1 - 0.35 * Math.max(0, d - 0.72)
			for (const [cx, cy, cr] of [[-0.35, 0.45, 0.13], [0.42, 0.5, 0.09], [0.3, -0.45, 0.1], [-0.55, -0.2, 0.08]]) {
				const c = Math.hypot(dx - cx, dy - cy) / cr
				if (c < 1) v -= 0.16
				else if (c < 1.5) v += 0.1
			}
			put(x, y, pick(MOON, v, x, y))
		} else {
			const glow = 0.5 * Math.pow(Math.max(0, 1 - (d - 1) / 1.4), 1.8)
			if (glow > bayer(x, y)) put(x, y, d < 1.35 ? 0x3a2d22 : 0x1e1a1c)
		}
	}

	// the hills are high at the left and run out before the tree
	const ridge = (k: number, x: number) => {
		const away = Math.max(0, 1 - x / (s.w * 0.72))
		return s.horizon - HILLS[k].lift * Math.pow(away, 0.8) * (0.55 + 0.75 * noise(x / (46 - k * 9) + k * 17, k)) - noise(x / 5, k + 3) * 2.5 * away
	}
	HILLS.forEach(({ body, rim }, k) => {
		for (let x = 0; x < s.w * 0.72; x++) {
			const top = Math.round(ridge(k, x)), fade = Math.min(1, (s.w * 0.72 - x) / 60)
			for (let y = top; y < s.horizon + 26; y++) {
				if (Math.min(fade, 1 - (y - s.horizon) / 26) <= bayer(x, y)) continue
				put(x, y, y - top < 1 || (y - top < 4 && bayer(x, y) < 0.35) ? rim : body)
			}
			// a line of firs along the ridges
			const tall = k < 2 && hash(x, k + 40) > 0.8 ? 3 + Math.floor(hash(x, k + 41) * 6) : 0
			if (fade === 1) for (let j = 0; j < tall; j++) for (let i = -(j >> 1); i <= j >> 1; i++) if (j - (tall - 1) <= 0) put(x + i, top - tall + j, body)
		}
	})

	// a Douglas fir: drooping tiers that widen toward the foot, the moon on their right
	const fir = (cx: number, foot: number, tall: number, near: number) => {
		const colors = FIRS[near], wide = tall * 0.21, tier = 5 + near * 1.5
		for (let j = 0; j < tall; j++) {
			const y = foot - tall + j, down = j / tall
			const bark = down > 0.5 ? 1 + (near > 1 ? 1 : 0) : 0
			for (let i = -bark; i <= bark; i++) put(cx + i, y, i > 0 ? 0x4a3036 : 0x150d14)
			if (down > 0.93) continue // the bare foot of the trunk
			for (const side of [-1, 1]) {
				const row = j + side * tier * 0.25 + noise(cx + side * 9, j / 9) * 3 // the two sides don't match
				const k = Math.floor(row / tier), step = row / tier - k
				const reach = (1.2 + wide * Math.pow(down, 0.85)) * (0.45 + 0.55 * step) * (0.72 + 0.5 * hash(k + cx, side + 7))
				for (let i = 0; i <= reach; i++) {
					const x = cx + side * i, out = i / Math.max(1, reach)
					const sag = Math.round(out * out * tier * 0.45) // boughs hang at their tips
					if (out > 0.55 && hash(x, y) < (out - 0.55) * 1.1) continue
					const v = 0.3 + side * out * 0.34 + (0.5 - step) * 0.42 + (noise(x / 2, y / 2) - 0.5) * 0.5
					put(x, y + sag, pick(colors, Math.max(0, v), x, y))
				}
			}
		}
	}
	// a sword fern: fronds arching out from one point
	const fern = (cx: number, foot: number, size: number) => {
		for (let f = 0; f < 9; f++) {
			const lean = (f - 4) / 4, long = size * (0.75 + hash(cx + f, 3) * 0.4)
			for (let t = 0; t <= 1; t += 0.5 / long) {
				const x = Math.round(cx + lean * long * t), y = Math.round(foot - long * (1.15 - Math.abs(lean) * 0.45) * (t - 0.62 * t * t * (0.5 + Math.abs(lean))))
				put(x, y, pick(FIRS[2], 0.25 + lean * 0.25 + t * 0.4, x, y))
				if ((x + f) % 2 === 0) put(x, y + 1, FIRS[2][1])
			}
		}
	}
	const ground = (x: number) => Math.round(ridge(2, x)) + 7
	if (s.woods) for (const [at, tall, near] of [[0.2, 74, 0], [0.33, 62, 0], [0.74, 58, 0], [0.86, 70, 0], [0.97, 50, 0], [0.27, 88, 1], [0.8, 46, 1], [0.93, 62, 1]]) {
		const x = Math.round(at * s.woods)
		fir(x, ground(x) - (near ? 0 : 5), tall, near)
	}

	if (s.gate) { // a torii: two leaning posts, a tie beam and a curved lintel
		const gx = s.gate.x, foot = Math.round(ridge(2, gx)) + 5
		const red = (x: number, y: number, v: number) => put(x, y, pick([0x2a0d1a, 0x5c1a2a, 0x97303a, 0xd2604f], v + (noise(x / 2, y / 3) - 0.5) * 0.25, x, y))
		for (let y = foot - 44; y <= foot; y++) for (const side of [-1, 1]) {
			const cx = gx + side * (15 + (y - foot + 44) * 0.06)
			for (let i = -2; i <= 2; i++) red(Math.round(cx) + i, y, y > foot - 4 ? 0.02 : 0.3 + i * 0.16)
		}
		for (let x = gx - 22; x <= gx + 22; x++) for (let j = 0; j < 4; j++) red(x, foot - 36 + j, 0.62 - j * 0.16)
		for (let j = 0; j < 7; j++) for (let i = -2; i <= 2; i++) red(gx + i, foot - 43 + j, 0.4)
		for (let x = gx - 29; x <= gx + 29; x++) {
			const lift = Math.round(Math.pow(Math.abs(x - gx) / 29, 2.4) * 4)
			for (let j = 0; j < 7; j++) if (j < 3) put(x, foot - 51 - lift + j, j ? 0x1b1022 : 0x6d4552)
			else red(x, foot - 51 - lift + j, 0.7 - (j - 3) * 0.17)
		}
	}

	if (s.woods) { // the nearest ones, in front of the gate's hill
		for (const [at, tall] of [[0.15, 128], [0.02, 150]]) { const x = Math.round(at * s.woods); fir(x, s.horizon + 12, tall, 2) }
		for (let x = 0; x < s.woods + 10; x++) { // low salal bushes, thinning out toward the gate
			const high = (4 + 9 * noise(x / 7, 31)) * Math.max(0.3, 1 - (x / s.woods) * 0.9)
			for (let j = 0; j < high + 9; j++) {
				const y = Math.round(s.horizon + 12 - high + j)
				if (hash(x, y) < 0.12 || 1 - (j - high) / 9 <= bayer(x, y)) continue
				put(x, y, pick(FIRS[2], 0.62 - j / (high + 4) * 0.5 + (noise(x / 2.2, y / 2) - 0.5) * 0.8, x, y))
			}
		}
		for (const at of [0.08, 0.24, 0.37, 0.68, 0.84]) fern(Math.round(at * s.woods), s.horizon + 13, 11 + hash(at * 100, 4) * 5)
	}

	for (const { x, y } of s.lanterns) LANTERN.forEach((row, j) => {
		for (let i = 0; i < row.length; i++) if (STONE[row[i]]) put(x + i - 7, y - LANTERN.length + 1 + j, STONE[row[i]])
	})
	return px
}

export const WATER_ROWS = 130
const SQUASH = 0.52 // a low view of water shortens what it mirrors, so the moon still fits
const WATER = [0x03060b, 0x060f19, 0x0a1a28, 0x12293a]

export const waterline = (s: Scene) => s.horizon + 8

// The still lake: the scene upside down, dimmed and tinted. `tree` is the cherry
// tree's own picture, which is not part of `night`, and where it stands.
export function drawMirror(s: Scene, night: Uint32Array, tree: { px: Uint32Array; size: number; x: number; y: number; scale: number }): Uint32Array {
	const out = new Uint32Array(s.w * WATER_ROWS)
	const line = waterline(s)
	for (let j = 0; j < WATER_ROWS; j++) for (let x = 0; x < s.w; x++) {
		const y = Math.round(line - 1 - j / SQUASH)
		const v = 0.75 * (1 - j / WATER_ROWS) + (noise(x / 26, j / 3) - 0.5) * 0.45
		const base = WATER[Math.max(0, Math.min(3, Math.floor(Math.max(0, v) * 3 + bayer(x, j))))]
		const tx = Math.floor((x - tree.x) / tree.scale), ty = Math.floor((y - tree.y) / tree.scale)
		const inTree = tx >= 0 && ty >= 0 && tx < tree.size && ty < tree.size ? tree.px[ty * tree.size + tx] : 0
		const c = inTree >>> 24 ? inTree : y >= 0 ? night[y * s.w + x] : 0
		const keep = c ? 0.5 * (1 - 0.45 * (j / WATER_ROWS)) : 0
		const mix = (shift: number) => Math.min(255, Math.round(((c >> shift) & 255) * keep + ((base >> shift) & 255) * (1 - keep * 0.5)))
		out[j * s.w + x] = ((0xff << 24) | (mix(16) << 16) | (mix(8) << 8) | mix(0)) >>> 0
	}
	return out
}

// One moment of the moving water, written as canvas pixels (0xAABBGGRR).
export function ripple(s: Scene, mirror: Uint32Array, t: number, out: Uint32Array) {
	const lamps = [{ x: s.moon.x, wide: s.moon.r * 0.8, c: 0xffe6bd, from: 0.1 }, ...s.lanterns.map(({ x }) => ({ x, wide: 5, c: 0xffa858, from: 0 }))]
	for (let j = 0; j < WATER_ROWS; j++) {
		const near = j / WATER_ROWS // rows further down are closer to the viewer
		const shift = Math.sin(j * 0.9 - t * 1.7) * (0.6 + near * 3.2) + Math.sin(j * 0.31 + t * 0.9) * near * 2.5
		for (let x = 0; x < s.w; x++) {
			const from = Math.max(0, Math.min(s.w - 1, Math.round(x + shift + Math.sin(x / 19 + t * 0.7 + j) * near * 1.4)))
			let c = mirror[j * s.w + from]
			// wave crests: short level dashes that drift, brightest under the lights
			const dash = noise((x + t * 3) / (5 + near * 9), j * 1.7 + Math.floor(t * 1.4 + hash(j, 5)) * 0.37)
			if (j > 0) for (const lamp of lamps) {
				const off = Math.abs(x - lamp.x) / (lamp.wide * (0.6 + near * 1.3))
				if (near >= lamp.from && off < 1 && dash > 0.6 + off * 0.25 + (lamp.from ? 0 : near * 0.8)) c = (0xff000000 | lamp.c) >>> 0
			}
			if (dash > 0.86 && c !== 0) c = (c & 0xfefefe) / 2 + 0x1c3040 | 0xff000000
			if (j === 0 && dash > 0.4) c = 0xff2a4152
			const gone = (near - 0.45) / 0.55 // the lake sinks into the black page
			out[j * s.w + x] = gone > bayer(x, j) ? 0 : ((c & 0xff00ff00) | ((c >> 16) & 255) | ((c & 255) << 16)) >>> 0
		}
	}
}
