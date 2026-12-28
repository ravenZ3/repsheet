"use client"

import Link from "next/link"
import { Plus } from "lucide-react"
import { useSession } from "next-auth/react"
import { usePathname } from "next/navigation"

// Pages where adding a problem is not what you came for.
const HIDDEN_ON = ["/add", "/login", "/forgot-password", "/reset-password"]

export default function FloatingAddButton() {
	const { status } = useSession()
	const pathname = usePathname()

	if (status !== "authenticated" || HIDDEN_ON.some((p) => pathname.startsWith(p))) return null

	return (
		<Link
			href="/add"
			className="pill-btn fixed bottom-6 right-12 z-50 h-14 w-14"
			aria-label="Add Problem"
		>
			<Plus className="w-6 h-6" />
		</Link>
	)
}
