"use client"

import { useId } from "react"

// Renders one frame-cycle of a pre-extracted vertical sprite sheet instead
// of an animated GIF.
//
// Why not a GIF: an animated GIF on an element that's also moved via CSS
// `transform` gets frozen mid-frame by Chrome — transform promotes the
// element to its own GPU-composited layer, and the compositor just
// repositions the existing rasterized bitmap without repainting it, so the
// GIF's internal frame timer never shows through until the transform
// animation stops and a real repaint happens. background-position changes
// are not GPU-compositable, so they always force a repaint, keeping this
// sprite's pose animation alive regardless of any transform a parent
// applies to move it around.
//
// Why a per-instance <style> tag instead of a shared CSS class: CSS custom
// properties (var()) are not reliable inside the values this needs —
// steps() won't resolve var() as its integer argument at all (silently
// falls back to `ease`, which smoothly slides between frames), and even
// using var() just for the keyframe's background-position-y end value was
// unreliable (the animation stopped running entirely). Baking the exact
// pixel values into a real, unique @keyframes rule sidesteps both.
export default function SpriteCritter({
	sheet,
	frameWidth,
	frameHeight,
	frames,
	displayWidth,
	durationMs,
	className,
}: {
	sheet: string
	frameWidth: number
	frameHeight: number
	frames: number
	displayWidth: number
	durationMs: number
	className?: string
}) {
	const scale = displayWidth / frameWidth
	const displayHeight = frameHeight * scale
	// Shift by `frames` (not frames-1) frame-heights: steps(frames) divides
	// that range into `frames` equal, frame-aligned jumps. The animation
	// only ever touches the final (frames+1-th, off-sheet) position for a
	// zero-length instant at loop wraparound, so it's never visible.
	const shiftPx = -frames * displayHeight
	const rawId = useId().replace(/[^a-zA-Z0-9]/g, "")
	const animName = `sprite-cycle-${rawId}`

	return (
		<>
			<style>{`
				@keyframes ${animName} {
					from { background-position-y: 0px; }
					to { background-position-y: ${shiftPx}px; }
				}
			`}</style>
			<div
				className={className}
				style={{
					width: displayWidth,
					height: displayHeight,
					backgroundImage: `url(${sheet})`,
					backgroundSize: `${displayWidth}px ${displayHeight * frames}px`,
					backgroundRepeat: "no-repeat",
					imageRendering: "pixelated",
					animationName: animName,
					animationDuration: `${durationMs}ms`,
					animationTimingFunction: `steps(${frames})`,
					animationIterationCount: "infinite",
				}}
				aria-hidden="true"
			/>
		</>
	)
}
