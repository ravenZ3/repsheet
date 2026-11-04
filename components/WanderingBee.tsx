"use client"

import { useEffect, useRef } from "react"
import SpriteCritter from "@/components/SpriteCritter"

// Sprite-sheet metadata for each flying critter kind. bee: extracted from
// the original bee.gif. butterfly: one direction/3 frames cropped from
// AntumDeluge's "butterfly" sprite (OpenGameArt, CC-BY 3.0) — swapped in
// for a sheet that doesn't depend on re-deriving frames from a GIF. See
// SpriteCritter / globals.css for why a sheet is used over a raw GIF.
const CRITTERS = {
	bee: {
		sheet: "/textures/critters/sprites/bee-sheet.png",
		frameWidth: 200,
		frameHeight: 186,
		frames: 14,
		durationMs: 750,
	},
	butterfly: {
		sheet: "/textures/critters/sprites/butterfly-sheet.png",
		frameWidth: 16,
		frameHeight: 32,
		frames: 3,
		durationMs: 450,
	},
} as const

// Decorative flying critter that flies a random 2D path within its
// positioned parent — unlike PixelCreature/LightningMage it moves on both
// axes (flying, not walking a ground line), with a gentle tilt toward its
// direction of travel.
//
// Motion is a CSS transition on `transform`, not a per-frame rAF tween:
// setting one target transform and letting the compositor interpolate
// keeps the main thread idle during travel instead of busy every vsync
// tick. The sprite's own pose animation runs independently via
// SpriteCritter's background-position cycling, so it's unaffected either
// way — see globals.css .sprite-anim for the full story.
export default function WanderingBee({
	kind = "bee",
	size = 22,
}: {
	kind?: keyof typeof CRITTERS
	size?: number
}) {
	const wrapRef = useRef<HTMLDivElement>(null)
	const critter = CRITTERS[kind]

	useEffect(() => {
		let cancelled = false
		let timeoutId: ReturnType<typeof setTimeout> | undefined
		let x = 10 + Math.random() * 20 // percent of parent width
		let y = 20 + Math.random() * 40 // percent of parent height

		const parent = wrapRef.current?.offsetParent as HTMLElement | null

		const setPos = (nx: number, ny: number, angleDeg: number, durationMs: number) => {
			const el = wrapRef.current
			if (!el) return
			const pw = parent?.clientWidth ?? 0
			const ph = parent?.clientHeight ?? 0
			el.style.transitionDuration = `${durationMs}ms`
			el.style.transform = `translate(${(nx / 100) * pw}px, ${(ny / 100) * ph}px) rotate(${angleDeg}deg)`
		}

		setPos(x, y, 0, 0)

		function scheduleNextHop() {
			if (cancelled) return
			timeoutId = setTimeout(() => {
				if (cancelled) return
				const targetX = 2 + Math.random() * 90
				const targetY = 5 + Math.random() * 80
				const dx = targetX - x
				const dy = targetY - y
				const distance = Math.hypot(dx, dy)
				const speedPctPerSec = 10 + Math.random() * 14
				const durationMs = (distance / speedPctPerSec) * 1000
				const angle = (Math.atan2(dy, dx) * 180) / Math.PI
				x = targetX
				y = targetY
				setPos(x, y, angle, durationMs)
				timeoutId = setTimeout(scheduleNextHop, durationMs + 300 + Math.random() * 1200)
			}, 0)
		}
		scheduleNextHop()

		return () => {
			cancelled = true
			if (timeoutId) clearTimeout(timeoutId)
		}
	}, [])

	return (
		<div
			ref={wrapRef}
			className="absolute top-0 left-0 z-20 pointer-events-none"
			style={{ transitionProperty: "transform", transitionTimingFunction: "ease-in-out" }}
			aria-hidden="true"
		>
			<SpriteCritter
				sheet={critter.sheet}
				frameWidth={critter.frameWidth}
				frameHeight={critter.frameHeight}
				frames={critter.frames}
				displayWidth={size}
				durationMs={critter.durationMs}
			/>
		</div>
	)
}
