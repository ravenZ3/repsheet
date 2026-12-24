"use client"

import { useEffect, useRef } from "react"
import { drawTree, TREE_SIZE } from "@/lib/sakuraTree"

// The petals look for this element to know where the crown is.
export default function SakuraTree({ className = "" }: { className?: string }) {
	const canvasRef = useRef<HTMLCanvasElement>(null)

	useEffect(() => {
		const ctx = canvasRef.current?.getContext("2d")
		if (!ctx) return
		const image = ctx.createImageData(TREE_SIZE, TREE_SIZE)
		drawTree().forEach((c, i) => image.data.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, c >>> 24], i * 4))
		ctx.putImageData(image, 0, 0)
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
