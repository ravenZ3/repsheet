"use client"

import { useEffect, useRef } from "react"

// Interactive hanging vine(s) built on the same technique as the referenced
// demo (https://www.ccrch.com/playground/ropes/) — Verlet-integrated point
// chains with distance constraints, rendered on canvas. Cursor proximity
// nudges nearby points instead of a traditional force-based engine.
// Pixel-art flower/leaf sprites (CC0, ARoachIFoundOnMyPillow/OpenGameArt)
// are drawn at chosen points along each rope.

const GRAVITY = 0.35
const FRICTION = 0.985
const CONSTRAINT_ITERATIONS = 6
const INTERACTION_RADIUS = 70
const INTERACTION_STRENGTH = 0.6

interface RopePoint {
	x: number
	y: number
	oldX: number
	oldY: number
	pinned: boolean
}

function createRope(anchorX: number, points: number, segmentLength: number): RopePoint[] {
	const rope: RopePoint[] = []
	for (let i = 0; i < points; i++) {
		const y = i * segmentLength
		rope.push({ x: anchorX, y, oldX: anchorX, oldY: y, pinned: i === 0 })
	}
	return rope
}

export interface VineSprite {
	ropeIndex: number
	pointIndex: number
	src: string
	size?: number
}

export default function VineRope({
	height = 520,
	anchors = [0.04, 0.96],
	pointsPerRope = 22,
	segmentLength = 18,
	sprites = [],
}: {
	height?: number
	/** Fractional x position (0-1) of each rope's fixed top anchor. */
	anchors?: number[]
	pointsPerRope?: number
	segmentLength?: number
	sprites?: VineSprite[]
}) {
	const canvasRef = useRef<HTMLCanvasElement>(null)
	const containerRef = useRef<HTMLDivElement>(null)

	useEffect(() => {
		const canvas = canvasRef.current
		const container = containerRef.current
		if (!canvas || !container) return
		const maybeCtx = canvas.getContext("2d")
		if (!maybeCtx) return
		// Typed as non-null so the hoisted draw helpers below keep the narrowing.
		const ctx: CanvasRenderingContext2D = maybeCtx

		const dpr = window.devicePixelRatio || 1
		let width = container.clientWidth
		let ropes: RopePoint[][] = []

		const resize = () => {
			width = container.clientWidth
			canvas.width = width * dpr
			canvas.height = height * dpr
			canvas.style.width = `${width}px`
			canvas.style.height = `${height}px`
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
			ropes = anchors.map((frac) => createRope(width * frac, pointsPerRope, segmentLength))
		}
		resize()

		const imageCache = new Map<string, HTMLImageElement>()
		for (const s of sprites) {
			if (!imageCache.has(s.src)) {
				const img = new Image()
				img.src = s.src
				imageCache.set(s.src, img)
			}
		}

		// Tracked at window level (not canvas-scoped pointer capture) so the
		// vine reacts to the cursor anywhere on the page without ever
		// intercepting clicks — the canvas stays pointer-events-none.
		let mouseX = -9999
		let mouseY = -9999
		let lastMouseX = -9999
		let lastMouseY = -9999
		let hasMouse = false

		const handlePointerMove = (e: PointerEvent) => {
			const rect = canvas.getBoundingClientRect()
			mouseX = e.clientX - rect.left
			mouseY = e.clientY - rect.top
			hasMouse = true
		}
		window.addEventListener("pointermove", handlePointerMove)
		window.addEventListener("resize", resize)

		let raf = 0
		let cancelled = false

		function step() {
			const mvx = hasMouse ? mouseX - lastMouseX : 0
			const mvy = hasMouse ? mouseY - lastMouseY : 0

			for (const rope of ropes) {
				for (const p of rope) {
					if (p.pinned) continue
					const vx = (p.x - p.oldX) * FRICTION
					const vy = (p.y - p.oldY) * FRICTION
					p.oldX = p.x
					p.oldY = p.y
					p.x += vx
					p.y += vy + GRAVITY

					if (hasMouse) {
						const dx = p.x - mouseX
						const dy = p.y - mouseY
						const dist = Math.sqrt(dx * dx + dy * dy)
						if (dist < INTERACTION_RADIUS && dist > 0.01) {
							const falloff = 1 - dist / INTERACTION_RADIUS
							p.x += mvx * falloff * INTERACTION_STRENGTH
							p.y += mvy * falloff * INTERACTION_STRENGTH
						}
					}
				}

				for (let iter = 0; iter < CONSTRAINT_ITERATIONS; iter++) {
					for (let i = 0; i < rope.length - 1; i++) {
						const p1 = rope[i]
						const p2 = rope[i + 1]
						const dx = p2.x - p1.x
						const dy = p2.y - p1.y
						const dist = Math.sqrt(dx * dx + dy * dy) || 0.01
						const diff = (segmentLength - dist) / dist
						const offsetX = dx * diff * 0.5
						const offsetY = dy * diff * 0.5
						if (!p1.pinned) {
							p1.x -= offsetX
							p1.y -= offsetY
						}
						if (!p2.pinned) {
							p2.x += offsetX
							p2.y += offsetY
						}
					}
				}
			}

			lastMouseX = mouseX
			lastMouseY = mouseY

			ctx.clearRect(0, 0, width, height)
			ropes.forEach((rope, ropeIndex) => {
				ctx.strokeStyle = "#3a6b1f"
				ctx.lineWidth = 4
				ctx.lineCap = "round"
				ctx.beginPath()
				ctx.moveTo(rope[0].x, rope[0].y)
				for (let i = 1; i < rope.length; i++) ctx.lineTo(rope[i].x, rope[i].y)
				ctx.stroke()

				for (const s of sprites) {
					if (s.ropeIndex !== ropeIndex) continue
					const p = rope[s.pointIndex]
					if (!p) continue
					const img = imageCache.get(s.src)
					const size = s.size ?? 18
					if (img && img.complete) {
						ctx.imageSmoothingEnabled = false
						ctx.drawImage(img, p.x - size / 2, p.y - size / 2, size, size)
					}
				}
			})

			if (!cancelled) raf = requestAnimationFrame(step)
		}
		raf = requestAnimationFrame(step)

		return () => {
			cancelled = true
			cancelAnimationFrame(raf)
			window.removeEventListener("pointermove", handlePointerMove)
			window.removeEventListener("resize", resize)
		}
	}, [height, anchors, pointsPerRope, segmentLength, sprites])

	return (
		<div ref={containerRef} className="absolute inset-x-0 top-0 pointer-events-none" style={{ height }} aria-hidden="true">
			<canvas ref={canvasRef} />
		</div>
	)
}
