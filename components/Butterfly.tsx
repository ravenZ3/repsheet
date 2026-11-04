"use client"

import { useEffect, useRef } from "react"
import SpriteCritter from "@/components/SpriteCritter"

// Same roaming finite-state-machine as LightningMage (idle pause -> move to
// a random point -> repeat, flipping to face the direction of travel) but
// in 2D and confined to a small area instead of walking a full-width floor —
// the butterfly just flutters near wherever it's placed (the REPSHEET title).
//
// Motion is a CSS transition on `transform`, not a per-frame rAF tween, and
// the pose itself comes from SpriteCritter's sprite-sheet cycling rather
// than a raw animated GIF — see globals.css .sprite-anim for why: a GIF on
// a transform-moved element gets frozen mid-frame by Chrome's layer
// compositing, while background-position cycling isn't affected.
const BOUNDS_W = 220
const BOUNDS_H = 90

export default function Butterfly() {
	const wrapRef = useRef<HTMLDivElement>(null)
	const facingRef = useRef<HTMLDivElement>(null)

	useEffect(() => {
		let cancelled = false
		let timeoutId: ReturnType<typeof setTimeout> | undefined
		let x = BOUNDS_W / 2
		let y = BOUNDS_H / 2

		const setPos = (px: number, py: number) => {
			if (wrapRef.current) wrapRef.current.style.transform = `translate(${px}px, ${py}px)`
		}
		const setFacing = (dir: 1 | -1) => {
			if (facingRef.current) facingRef.current.style.transform = `scaleX(${dir})`
		}

		setPos(x, y)

		function scheduleNextHop(delayMs: number) {
			if (cancelled) return
			timeoutId = setTimeout(() => {
				if (cancelled) return
				const targetX = 10 + Math.random() * (BOUNDS_W - 20)
				const targetY = 10 + Math.random() * (BOUNDS_H - 20)
				const dx = targetX - x
				const dy = targetY - y
				const distance = Math.hypot(dx, dy)
				const speedPxPerSec = 40 + Math.random() * 30
				const durationMs = (distance / speedPxPerSec) * 1000
				setFacing(targetX > x ? 1 : -1)
				x = targetX
				y = targetY
				if (wrapRef.current) wrapRef.current.style.transitionDuration = `${durationMs}ms`
				setPos(x, y)
				scheduleNextHop(durationMs + 700 + Math.random() * 1200)
			}, delayMs)
		}
		scheduleNextHop(700 + Math.random() * 1200)

		return () => {
			cancelled = true
			if (timeoutId) clearTimeout(timeoutId)
		}
	}, [])

	return (
		<div
			ref={wrapRef}
			className="absolute pointer-events-none"
			style={{ width: BOUNDS_W, height: BOUNDS_H, left: 0, top: 0, transitionProperty: "transform", transitionTimingFunction: "ease-in-out" }}
			aria-hidden="true"
		>
			<div ref={facingRef} style={{ transformOrigin: "50% 50%" }}>
				<SpriteCritter
					sheet="/textures/critters/sprites/butterfly-sheet.png"
					frameWidth={16}
					frameHeight={32}
					frames={3}
					displayWidth={28}
					durationMs={450}
				/>
			</div>
		</div>
	)
}
