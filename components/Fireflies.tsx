"use client"

import { useEffect, useRef } from "react"
import { hash } from "@/lib/sakuraTree"

const PIXEL = 2 // CSS px per pixel
const HEIGHT = 104
const FRAME_MS = 70
const WITH_MAGE = 9 // these keep the mage company
const ROAM_EVERY = 85 // CSS px of row per roaming firefly

// Fireflies over the undergrowth. Stands in the same box as the mage.
export default function Fireflies() {
	const canvasRef = useRef<HTMLCanvasElement>(null)

	useEffect(() => {
		const canvas = canvasRef.current
		const ctx = canvas?.getContext("2d")
		if (!canvas || !ctx) return
		const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
		const mage = canvas.parentElement?.querySelector<HTMLElement>("[data-mage]")
		const h = HEIGHT / PIXEL
		const trail: number[] = [] // where each follower thinks the mage is; they lag behind

		const paint = (t: number) => {
			const w = canvas.width
			ctx.clearRect(0, 0, w, h)
			const center = mage ? (mage.offsetLeft + mage.offsetWidth / 2) / PIXEL : w / 2
			const roaming = Math.round((w * PIXEL) / ROAM_EVERY)
			for (let i = 0; i < WITH_MAGE + roaming; i++) {
				const a = hash(i, 11), b = hash(i, 12), c = hash(i, 13)
				const driftX = Math.sin(t * (0.35 + a * 0.4) + b * 40) + 0.5 * Math.sin(t * (0.9 + c * 0.5) + a * 40)
				const driftY = Math.sin(t * (0.5 + b * 0.4) + c * 40) + 0.4 * Math.sin(t * (1.3 + a * 0.4) + b * 40)
				let x: number, y: number
				if (i < WITH_MAGE) {
					trail[i] = trail[i] === undefined ? center : trail[i] + (center - trail[i]) * (0.03 + a * 0.05)
					x = trail[i] + (a - 0.5) * 26 + driftX * 9
					y = h - 20 - b * 14 + driftY * 6
				} else {
					x = ((i - WITH_MAGE + 0.2 + a * 0.6) / roaming) * w + driftX * 14
					y = h - 14 - b * 20 + driftY * 7
				}
				x = Math.round(x)
				y = Math.round(Math.max(3, y))
				// a slow swell, then dark for a while, each in its own time
				const glow = Math.max(0, Math.sin(t * (0.9 + c * 0.7) + a * 40) + 0.45) / 1.45
				if (glow < 0.08) continue
				ctx.fillStyle = `rgba(168, 206, 70, ${0.2 * glow})`
				ctx.fillRect(x - 2, y - 1, 5, 3)
				ctx.fillRect(x - 1, y - 2, 3, 5)
				ctx.fillStyle = `rgba(206, 226, 92, ${0.6 * glow})`
				ctx.fillRect(x - 1, y, 3, 1)
				ctx.fillRect(x, y - 1, 1, 3)
				ctx.fillStyle = `rgba(252, 250, 178, ${Math.min(1, 0.35 + glow)})`
				ctx.fillRect(x, y, 1, 1)
			}
		}
		const build = () => {
			canvas.width = Math.ceil(canvas.getBoundingClientRect().width / PIXEL)
			canvas.height = h
			paint(3)
		}
		build()
		const sizes = new ResizeObserver(build)
		sizes.observe(canvas)

		let raf = 0
		let last = 0
		const step = (now: number) => {
			raf = requestAnimationFrame(step)
			if (now - last < FRAME_MS) return
			last = now
			paint(now / 1000)
		}
		const seen = new IntersectionObserver(([entry]) => {
			cancelAnimationFrame(raf)
			if (entry.isIntersecting && !still) raf = requestAnimationFrame(step)
		})
		seen.observe(canvas)
		return () => {
			seen.disconnect()
			sizes.disconnect()
			cancelAnimationFrame(raf)
		}
	}, [])

	return <canvas ref={canvasRef} className="absolute bottom-0 left-0 z-20 w-full pointer-events-none" style={{ height: HEIGHT, imageRendering: "pixelated" }} aria-hidden="true" />
}
