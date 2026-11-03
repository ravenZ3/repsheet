"use client"

import Link from "next/link"
import { Plus } from "pixelarticons/react"
import { useSession } from "next-auth/react"

export default function FloatingAddButton() {
	const { status } = useSession()

	if (status !== "authenticated") return null

	return (
		<Link
			href="/add"
			className="fixed bottom-6 right-12 z-50 flex items-center justify-center w-14 h-14 rounded-none bg-[#8b8b8b] text-white shadow-[inset_2px_2px_0_0_#ffffff66,inset_-2px_-2px_0_0_#00000066,3px_3px_0_0_#000] hover:bg-[#9d9d9d] hover:-translate-y-1 active:shadow-[inset_-2px_-2px_0_0_#ffffff66,inset_2px_2px_0_0_#00000066,3px_3px_0_0_#000] active:translate-y-0 transition-all duration-200"
			aria-label="Add Problem"
		>
			<Plus className="w-8 h-8" />
		</Link>
	)
}
