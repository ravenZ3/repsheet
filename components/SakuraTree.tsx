"use client"

import { useEffect, useRef } from "react"
import { drawTree, TREE_SIZE } from "@/lib/sakuraTree"
import { windAt } from "@/lib/wind"

const FRAME_MS = 80 // slow frames suit pixel art
const ROOTED = 150 // below this row nothing moves

// The petals look for this element to know where the crown is.
export default function SakuraTree({ className = "" }: { className?: string }) {
	const canvasRef = useRef<HTMLCanvasElement>(null)

	useEffect(() => {
		const canvas = canvasRef.current
		const ctx = canvas?.getContext("2d")
		if (!canvas || !ctx) return
		const still = new ImageData(TREE_SIZE, TREE_SIZE)
		drawTree().forEach((c, i) => still.data.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, c >>> 24], i * 4))
		ctx.putImageData(still, 0, 0)
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

		const frame = new ImageData(new Uint8ClampedArray(still.data), TREE_SIZE, TREE_SIZE)
		const from = new Uint32Array(still.data.buffer)
		const to = new Uint32Array(frame.data.buffer)

		// Each pixel is fetched from where the wind has moved it: the whole tree
		// leans, more so toward the top, and the blossom ripples on top of that.
		function sway(t: number) {
			const box = canvas!.getBoundingClientRect()
			const scale = box.width / TREE_SIZE
			for (let y = 0; y < ROOTED; y++) {
				const height = (ROOTED - y) / ROOTED
				const lean = 4.2 * Math.pow(height, 1.4)
				const loose = Math.min(1, Math.max(0, (128 - y) / 30))
				for (let x = 0; x < TREE_SIZE; x++) {
					const wind = winds[x >> 3] ?? 0
					const strength = Math.min(1.2, Math.abs(wind)) * loose
					const ripple = Math.sin(t * 5.2 + x * 0.16 + y * 0.07)
					const flutter = Math.sin(t * 3.7 + x * 0.09 - y * 0.19)
					const sx = x - Math.round(wind * lean + ripple * strength * 1.1)
					const sy = y - Math.round(flutter * strength * 0.9)
					to[y * TREE_SIZE + x] = sx < 0 || sx >= TREE_SIZE || sy < 0 ? 0 : from[sy * TREE_SIZE + sx]
				}
			}
			ctx!.putImageData(frame, 0, 0)
			for (let i = 0; i < winds.length; i++) winds[i] = windAt(box.left + i * 8 * scale, t)
		}
		const winds = new Float32Array(TREE_SIZE / 8)

		let raf = 0
		let last = 0
		const step = (now: number) => {
			raf = requestAnimationFrame(step)
			if (now - last < FRAME_MS) return
			last = now
			sway(now / 1000)
		}
		// Nothing to animate once the tree is scrolled out of view.
		const seen = new IntersectionObserver(([entry]) => {
			cancelAnimationFrame(raf)
			if (entry.isIntersecting) raf = requestAnimationFrame(step)
		})
		seen.observe(canvas)
		return () => {
			seen.disconnect()
			cancelAnimationFrame(raf)
		}
	}, [])

	return (
		<canvas
			ref={canvasRef}
			width={TREE_SIZE}
			height={TREE_SIZE}
			data-sakura-tree
			className={`pointer-events-none select-none ${className}`}
			style={{ imageRendering: "pixelated" }}
			aria-hidden="true"
		/>
	)
}
