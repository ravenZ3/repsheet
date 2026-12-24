"use client"

import { useEffect, useRef } from "react"
import { windAt } from "@/lib/wind"

// Petals and whole flowers coming off the tree (SakuraTree). They drag along
// with the shared wind, tumble as they fall, and gusts tear extra ones loose.
// Those that come down under the tree lie there until a gust picks them up.

const PIXEL = 2 // CSS px per pixel, the same as the tree at full size
const ALWAYS = 30 // in the air at any time
const MOST = 70 // including what gusts bring
const FALL = 34 // px per second

const COLORS: Record<string, string> = { d: "#b8327a", m: "#e8508f", p: "#ff7fab", l: "#ffb3c9", w: "#fff0ee", y: "#f6c65b" }

// Drawn as text: one letter per pixel. Frames follow each other as they turn.
const PETAL = [
	["..lw", ".lwl", "plp.", "mp.."],
	["wwl.", "lllp", ".ppm"],
	["wl..", "lwl.", ".plp", "..pm"],
	[".lw.", "plwl", "mpp."],
	[".wl", "lwp", "plp", "mp."],
	["lwwl", "mppm"],
]
const FLOWER = [
	["..lwl..", ".lwwwl.", "llwdwll", "wwdydww", "llpdpll", ".lp.pl.", ".pp.pp."],
	[".ll.ll.", "lwwlwwl", "lwwdwwl", ".ldydl.", "lwpdpwl", "llp.pll", ".p...p."],
	["..ll...", ".lwwl.l", "lwwdlww", ".ldydwl", "lwwdpl.", "lwppll.", ".l.pl.."],
]

interface Petal {
	flower: boolean
	x: number
	y: number
	vx: number
	vy: number
	turn: number // which frame, as a running number
	spin: number // frames per second
	phase: number
	ground: number // the row of the tree's ground it would land on, 0..1 of the tree
	rest: number // seconds left lying there
}

export default function SakuraPetals({ className = "" }: { className?: string }) {
	const canvasRef = useRef<HTMLCanvasElement>(null)

	useEffect(() => {
		const canvas = canvasRef.current
		const parent = canvas?.parentElement
		const ctx = canvas?.getContext("2d")
		if (!canvas || !parent || !ctx) return
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

		let width = 0
		let height = 0
		let tree = { x: 0, y: 0, size: 0 } // inside the parent
		const measure = () => {
			const page = parent.getBoundingClientRect()
			const box = document.querySelector("[data-sakura-tree]")?.getBoundingClientRect()
			width = page.width
			height = page.height
			tree = box ? { x: box.left - page.left, y: box.top - page.top, size: box.width } : { x: width * 0.6, y: 0, size: 300 }
			canvas.width = Math.ceil(width / PIXEL)
			canvas.height = Math.ceil(height / PIXEL)
		}
		measure()
		// Opening an accordion changes the height without a window resize.
		const sizes = new ResizeObserver(measure)
		sizes.observe(parent)

		const loosen = (): Petal => {
			const angle = Math.random() * Math.PI * 2
			const out = Math.sqrt(Math.random())
			const flower = Math.random() < 0.3
			return {
				flower,
				x: tree.x + tree.size * (0.53 + 0.4 * out * Math.cos(angle)), // somewhere in the crown
				y: tree.y + tree.size * (0.36 + 0.2 * out * Math.sin(angle)),
				vx: 0,
				vy: 0,
				turn: Math.random() * 60,
				spin: (flower ? 2 : 4) + Math.random() * 3,
				phase: Math.random() * Math.PI * 2,
				ground: 0.905 + Math.random() * 0.03,
				rest: 0,
			}
		}
		// Start as if it had been going for a while, not with an empty page.
		const petals = Array.from({ length: ALWAYS }, () => {
			const p = loosen()
			p.y += Math.random() * (height - p.y)
			p.x -= Math.random() * width * 0.4
			return p
		})

		const draw = (p: Petal) => {
			const frames = p.flower ? FLOWER : PETAL
			const rows = frames[Math.floor(p.turn) % frames.length]
			const left = Math.round(p.x / PIXEL)
			const top = Math.round(p.y / PIXEL)
			rows.forEach((row, j) => {
				for (let i = 0; i < row.length; i++) {
					const color = COLORS[row[i]]
					if (!color) continue
					ctx.fillStyle = color
					ctx.fillRect(left + i, top + j, 1, 1)
				}
			})
		}

		let raf = 0
		let last = performance.now()
		const step = (now: number) => {
			raf = requestAnimationFrame(step)
			const dt = Math.min(0.05, Math.max(0, now - last) / 1000) // the first frame can be stamped before `last`, and a tab in the background must not make them jump
			last = now
			const t = now / 1000
			const pageLeft = parent.getBoundingClientRect().left

			const gust = Math.max(0, -windAt(pageLeft + tree.x + tree.size / 2, t) - 0.55)
			if (petals.length < MOST && Math.random() < gust * 14 * dt) petals.push(loosen())

			ctx.clearRect(0, 0, canvas.width, canvas.height)
			for (let i = petals.length - 1; i >= 0; i--) {
				const p = petals[i]
				const wind = windAt(pageLeft + p.x, t)
				if (p.rest > 0) {
					p.rest -= dt
					if (wind < -0.95) { // picked up again
						p.rest = 0
						p.ground = 2
						p.vy = -46 - Math.random() * 30
					} else if (p.rest > 0) {
						draw(p)
						continue
					}
				} else {
					const flutter = Math.sin(t * 2.6 + p.phase) // swings side to side, sinking fastest in the middle
					const heavy = p.flower ? 1.25 : 1
					p.vx += (wind * 120 / heavy + flutter * 26 - p.vx) * 1.9 * dt
					p.vy += (FALL * heavy * (0.75 + 0.45 * Math.cos(t * 5.2 + p.phase * 2)) + wind * 9 - p.vy) * 2.4 * dt
					p.x += p.vx * dt
					p.y += p.vy * dt
					p.turn += p.spin * (0.5 + Math.min(1.5, Math.abs(wind))) * dt
					const across = (p.x - tree.x) / tree.size
					const down = (p.y - tree.y) / tree.size
					if (across > 0.1 && across < 0.92 && down > p.ground && down < p.ground + 0.03) p.rest = 5 + Math.random() * 9
				}
				if (p.y > height || p.x < -20 || p.x > width + 60 || (p.ground < 2 && p.rest < 0)) {
					if (petals.length > ALWAYS) petals.splice(i, 1)
					else petals[i] = loosen()
					continue
				}
				draw(p)
			}
		}
		raf = requestAnimationFrame(step)

		return () => {
			cancelAnimationFrame(raf)
			sizes.disconnect()
		}
	}, [])

	return (
		<canvas
			ref={canvasRef}
			className={`absolute inset-0 h-full w-full pointer-events-none ${className}`}
			style={{ imageRendering: "pixelated" }}
			aria-hidden="true"
		/>
	)
}
