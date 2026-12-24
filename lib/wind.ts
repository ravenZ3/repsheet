// One wind for the whole landing page, so the tree and the petals move together.

const hash = (n: number) => {
	const v = Math.sin(n * 127.1) * 43758.5453
	return v - Math.floor(v)
}

const GUST_EVERY = 6 // seconds, roughly
const FRONT_SPEED = 420 // how fast a gust crosses the page, px per second

/** Wind at a place (page px) and time (seconds). Negative blows left; calm is about -0.2, a strong gust about -1.4. */
export function windAt(x: number, seconds: number): number {
	const t = seconds + x / FRONT_SPEED // it comes from the right, so the right feels it first
	const breeze = 0.2 + 0.16 * Math.sin(t * 0.37) + 0.1 * Math.sin(t * 0.91 + 1.3)
	let gust = 0
	const slot = Math.floor(t / GUST_EVERY)
	for (const k of [slot - 1, slot]) {
		if (hash(k) < 0.3) continue // sometimes it just stays calm
		const since = t - (k + hash(k + 0.5) * 0.5) * GUST_EVERY
		if (since > 0) gust += (0.5 + 0.6 * hash(k + 0.25)) * Math.min(1, since / 0.7) * Math.exp(-since / 1.6)
	}
	return -(breeze + gust)
}
