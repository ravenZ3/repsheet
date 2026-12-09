import { EXTENSION_LINKS } from "@/lib/links"
import { cn } from "@/lib/utils"
import { MC_BTN, pixelFont } from "@/lib/ui"

const STORES = [
  { name: "Firefox", href: EXTENSION_LINKS.firefox },
  { name: "Chrome", href: EXTENSION_LINKS.chrome },
]

/** Explains the browser extension and links to the stores that are live. */
export default function ExtensionCallout({ className }: { className?: string }) {
  const live = STORES.filter((s) => s.href)
  const pending = STORES.filter((s) => !s.href).map((s) => s.name)
  return (
    <div className={cn("border-l-4 border-[#8b8b8b] bg-black/20 px-4 py-3", className)}>
      <p className="text-[14px] text-white [font-family:var(--font-merriweather)]">Browser extension</p>
      <p className="mt-1 text-[13px] text-gray-400">
        Rate a problem right on LeetCode or Codeforces when you get Accepted, and see what is due from the toolbar.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {live.map((s) => (
          <a
            key={s.name}
            href={s.href!}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(MC_BTN, pixelFont.className, "inline-flex h-8 items-center px-3 text-[10px] uppercase tracking-wide")}
          >
            Add to {s.name}
          </a>
        ))}
        {pending.length > 0 && (
          <span className="text-[12px] text-gray-500">Coming soon to {pending.join(" and ")}.</span>
        )}
      </div>
    </div>
  )
}
