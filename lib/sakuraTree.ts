// The landing page's cherry tree, drawn pixel by pixel. No image files.
export const TREE_SIZE = 200
const W = TREE_SIZE, H = TREE_SIZE

type Point = [x: number, y: number]
type Spot = [x: number, y: number, r: number] // r: radius of a limb, or depth of a tip
type Limb = { pts: Spot[]; depth: number }
const BLOOM = [0x4a1444, 0x85215f, 0xb8327a, 0xe8508f, 0xff7fab, 0xffb3c9, 0xfff0ee]
const BARK = [0x0c0510, 0x241026, 0x4c1f3a, 0x92434c, 0xd9806a]
// the ground: violet in the shade, coral where the sun reaches it
export const GRASS = [0x25122f, 0x43204a, 0x7d3c52, 0xbf6a5c, 0xf0a07c]
const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export const bayer = (x: number, y: number) => (B[(y & 3) * 4 + (x & 3)] + 0.5) / 16
export const hash = (x: number, y: number) => { let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) >>> 0; n = Math.imul(n ^ (n >>> 13), 1274126177) >>> 0; return ((n ^ (n >>> 16)) & 0xffff) / 65536 }
const mix = (a: number, b: number, t: number) => a + (b - a) * t, soft = (t: number) => t * t * (3 - 2 * t)
export const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = soft(x - i), v = soft(y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v) }

export function drawTree() {
	const px = new Uint32Array(W * H) // 0 is see-through, else 0xff______
	const put = (x: number, y: number, c: number) => { if (x >= 0 && x < W && y >= 0 && y < H) px[y * W + x] = (0xff000000 | c) >>> 0 }
	const ramp = (r: number[], v: number, x: number, y: number) => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * (r.length - 1) + bayer(x, y))))]
	let seed = 1
	const rnd = () => hash(seed++, 77)

	// the skeleton: a hand-placed trunk and main limbs, then twigs that keep splitting
	const limbs: Limb[] = [], tips: Spot[] = []
	const curve = (p: Point[], r0: number, r1: number, depth: number) => { // a smooth line through a few points
		const pts: Spot[] = []
		for (let k = 0; k < p.length - 1; k++) {
			const a = p[Math.max(0, k - 1)], b = p[k], c = p[k + 1], d = p[Math.min(p.length - 1, k + 2)], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]))
			for (let s = 0; s < n; s++) {
				const t = s / n, q = (i: 0 | 1) => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t)
				pts.push([q(0), q(1), mix(r0, r1, (k + t) / (p.length - 1))])
			}
		}
		limbs.push({ pts, depth })
		return pts
	}
	const twig = (x: number, y: number, a: number, r: number, len: number, depth: number) => {
		const pts: Spot[] = []
		for (let s = 0; s < len; s++) {
			a += (noise(x / 5, y / 5) - 0.5) * 0.16
			x += Math.cos(a); y += Math.sin(a) * 0.8
			pts.push([x, y, mix(r, r * 0.6, s / len)])
		}
		if (y > 118) return // nothing hangs below the crown
		limbs.push({ pts, depth })
		tips.push([x, y, depth])
		if (depth < 4) for (const side of [-1, 1]) twig(x, y, a + side * (0.35 + rnd() * 0.35), r * 0.65, len * (0.6 + rnd() * 0.25), depth + 1)
	}
	curve([[91, 178], [95, 166], [103, 150], [101, 133], [98, 118]], 9, 6, 0)
	const mains: [Point[], number][] = [
		[[[101, 134], [86, 122], [68, 114], [50, 111], [36, 106]], 4.6],
		[[[99, 122], [87, 105], [71, 90], [56, 79], [45, 71]], 4.4],
		[[[99, 120], [94, 99], [88, 79], [80, 62], [74, 50]], 4.2],
		[[[99, 120], [102, 98], [102, 76], [100, 58], [101, 44]], 3.6],
		[[[99, 120], [107, 99], [114, 80], [121, 62], [128, 49]], 4.2],
		[[[101, 122], [117, 105], [132, 91], [146, 79], [155, 71]], 4.4],
		[[[103, 136], [120, 125], [136, 117], [148, 112], [157, 106]], 4.4],
	]
	for (const [p, r] of mains) {
		const pts = curve(p, r, 1.1, 1)
		for (let f = 0.38, side = 1; f < 1; f += 0.15, side = -side) {
			const k = Math.floor(f * (pts.length - 1)), [x, y] = pts[k], [u, v] = pts[Math.min(k + 3, pts.length - 1)]
			twig(x, y, Math.atan2(v - y, u - x) + side * (0.55 + rnd() * 0.4), 1.5, 9 + rnd() * 5, 2)
		}
		const [ex, ey] = pts[pts.length - 1]
		tips.push([ex, ey, 2])
	}

	// ground: a low mound
	for (let x = 14; x < 188; x++) {
		const u = (x - 101) / 87, top = 183 - 7 * Math.sqrt(Math.max(0, 1 - u * u)) + (noise(x / 5, 3) - 0.5) * 2
		const deep = 11 * (1 - u * u) + noise(x / 4, 9) * 3
		for (let y = Math.round(top); y < top + deep; y++) {
			const sun = 1 / (1 + Math.exp(-(x - 92 - (y - top) * -3.2) / 7)) // the edge of the tree's shadow, slanting
			put(x, y, ramp(GRASS, 0.1 + 0.66 * sun - (y - top) * 0.012 + (noise(x / 4, y / 1.5) - 0.5) * 0.42, x, y))
		}
		if (hash(x, 5) > 0.5) for (let k = 1; k < 2 + hash(x, 6) * 3; k++) put(x, Math.round(top) - k, GRASS[x > 112 ? 3 + (k & 1) : 1])
	}

	// blossom: round clumps, lit from the upper right, ragged at the edge
	const clump = (cx: number, cy: number, r: number, light: number, calm: number) => {
		for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) for (let x = Math.floor(cx - r - 3); x <= cx + r + 3; x++) {
			const dx = (x - cx) / (r * 1.3), dy = (y - cy) / (r * 0.78), d = Math.hypot(dx, dy)
			const rag = (noise(x / 2.3 + cx, y / 2.3) - 0.5) * 0.75 + (hash(x, y) - 0.5) * 0.25
			if (d + rag > 0.97) continue
			const tuft = noise(x / 2.6 + 40, y / 2.1 + 9) - 0.5
			const v = light + 0.42 * (-dy * 0.7 + dx * 0.6) - 0.1 * d * d + tuft * calm
			put(x, y, ramp(BLOOM, Math.max(0.02, Math.min(0.98, v)), x, y))
		}
	}
	const bough = ({ pts, depth }: Limb) => {
		for (const [x, y, r] of pts) for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) {
			if (i * i + j * j > r * r + 0.4) continue
			const X = Math.round(x + i), Y = Math.round(y + j)
			const side = (depth === 0 ? i : i * 0.55 - j * 0.85) / Math.max(r, 1) // the bark is nearly black, with a rim of sun on the right and on top of the limbs
			const v = (side > 0.05 ? 0.3 + side * 0.72 : 0.16 + side * 0.1) + (noise(X / 1.5, Y / 5) - 0.5) * 0.55 - (depth === 0 ? Math.max(0, (138 - Y) / 30) * 0.4 : depth === 1 ? 0.12 : 0.3)
			put(X, Y, r < 0.9 ? BARK[0] : ramp(BARK, v, X, Y))
		}
	}
	// roots
	for (const [a, l] of [[2.85, 20], [0.3, 21], [2.6, 12], [0.55, 12]]) { const pts: Spot[] = []; for (let s = 0; s < l; s++) pts.push([92 + Math.cos(a) * s * 1.05 + (Math.cos(a) > 0 ? 3 : -3), 174 + Math.sin(a) * s * 0.75, mix(4.6, 0.9, s / l)]); bough({ pts, depth: 0 }) }

	const inside = tips.filter(t => t[1] < 122)
	const top = Math.min(...inside.map(t => t[1])), high = (y: number) => Math.max(0, 1 - (y - top) / 90) // 1 at the crown
	const sunny = (x: number) => Math.max(0, Math.min(1, (x - 45) / 105)) // the right of the crown faces the sun
	inside.sort((a, b) => a[1] - b[1])
	for (const [x, y, d] of inside) if (d > 2 && hash(x * 9, y) < 0.85) clump(x, y + 3, 6 + hash(y, x) * 4, 0.16 + 0.1 * high(y) + 0.1 * sunny(x), 0.3) // the shaded far side
	limbs.sort((a, b) => b.depth - a.depth).forEach(bough)
	const near = inside.filter(([x, y, d]) => d > 2 && hash(x * 3, y * 7) < 0.36)
	for (const [x, y] of near) clump(x, y - 1, 5 + hash(y + 3, x) * 4.5, 0.34 + 0.14 * high(y) + 0.3 * sunny(x), 0.36) // the lit near side, with gaps for the branches
	const flower = (x: number, y: number, c: number) => { // five petals around a dark eye
		for (const [i, j] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (px[(y + j) * W + x + i]) put(x + i, y + j, c)
		put(x, y, BLOOM[3])
	}
	for (const [x, y] of near) for (let k = 0; k < 3; k++) {
		const X = Math.round(x - 3 + (hash(x + k, y) - 0.5) * 13), Y = Math.round(y - 3 + (hash(x, y + k * 3) - 0.5) * 7)
		if (X > 1 && X < W - 1 && Y > 1 && px[Y * W + X] && hash(k, x * y) < 0.6) flower(X, Y, BLOOM[hash(X, Y) < 0.35 + 0.5 * sunny(X) ? 6 : 5])
	}
	// fallen petals
	for (let i = 0; i < 150; i++) { const u = (hash(i, 1) + hash(i, 2) + hash(i, 4)) / 1.5 - 1, x = Math.round(101 + u * 84), y = Math.round(178 + hash(i, 3) * 9 + u * u * 5); if (px[y * W + x]) { put(x, y, BLOOM[4 + (i % 3)]); if (i % 3 === 0) put(x + 1, y, BLOOM[4]) } }
	return px
}
