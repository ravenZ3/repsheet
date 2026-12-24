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
	lanterns: { x: number; y: number }[] // where the foot stands
}

const MOON = [0x8d5a68, 0xc98a84, 0xeeb99c, 0xffdcb4, 0xfff1d4]
const HILLS = [
	{ lift: 62, body: 0x0b0914, rim: 0x1c1529 },
	{ lift: 36, body: 0x100b1a, rim: 0x2b1c38 },
	{ lift: 16, body: 0x150d1f, rim: 0x452a47 },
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
			if (glow > bayer(x, y)) put(x, y, d < 1.35 ? 0x3a1f30 : 0x211422)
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

	for (const { x, y } of s.lanterns) LANTERN.forEach((row, j) => {
		for (let i = 0; i < row.length; i++) if (STONE[row[i]]) put(x + i - 7, y - LANTERN.length + 1 + j, STONE[row[i]])
	})
	return px
}
