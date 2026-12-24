"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

/**
 * Tells the server which timezone this browser is in, so "today" is the
 * user's day. Sends only when it differs from what is saved, then reloads the
 * page data so the counts are right straight away.
 */
export default function TimezoneSync({ saved }: { saved: string | null }) {
  const router = useRouter()
  useEffect(() => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (!timezone || timezone === saved) return
    fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timezone }),
    })
      .then((res) => { if (res.ok) router.refresh() })
      .catch(() => { /* tried again on the next visit */ })
  }, [saved, router])
  return null
}
