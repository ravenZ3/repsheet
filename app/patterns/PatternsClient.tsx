"use client"

import Link from "next/link"
import { useRef, useState } from "react"
import { Silkscreen } from "next/font/google"
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion"
import { ExternalLink } from "lucide-react"
import type { PatternView } from "@/lib/patterns/match"
import { cn } from "@/lib/utils"
import PatternsGraph from "@/components/PatternsGraph"
import WanderingBee from "@/components/WanderingBee"

const pixelFont = Silkscreen({ weight: ["400", "700"], subsets: ["latin"] })

// Minecraft GUI stone-panel bevel — same treatment as the dashboard's
// platform toggle: light inset highlight top/left, dark inset shadow
// bottom/right; the recessed variant flips the bevel to read as pressed in.
const MC_PANEL = "rounded-none bg-[#8b8b8b] text-white shadow-[inset_2px_2px_0_0_#ffffff66,inset_-2px_-2px_0_0_#00000066,2px_2px_0_0_#000]"
const MC_PANEL_RECESSED = "rounded-none bg-[#3a3a3a] text-white shadow-[inset_-2px_-2px_0_0_#ffffff33,inset_2px_2px_0_0_#00000080,2px_2px_0_0_#000]"

// Minecraft item-rarity colors: common green, rare blue, epic purple.
const DIFF_COLOR: Record<string, string> = {
  Easy: "text-[#55ff55]",
  Medium: "text-[#5555ff] dark:text-[#8888ff]",
  Hard: "text-[#aa00aa] dark:text-[#dd66dd]",
}
const STATUS_DOT: Record<"not-solved" | "struggling" | "due" | "solved", string> = {
  "not-solved": "bg-gray-300 dark:bg-white/[0.15]",
  struggling: "bg-[#aa00aa] dark:bg-[#dd66dd]",
  due: "bg-[#5555ff] dark:bg-[#8888ff]",
  solved: "bg-[#55ff55]",
}

export default function PatternsClient({ patterns }: { patterns: PatternView[] }) {
  const [view, setView] = useState<"list" | "graph">("list")
  const [openIds, setOpenIds] = useState<string[]>([])
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map())

  const openFromGraph = (patternId: string) => {
    setView("list")
    setOpenIds((ids) => (ids.includes(patternId) ? ids : [...ids, patternId]))
    requestAnimationFrame(() => {
      itemRefs.current.get(patternId)?.scrollIntoView({ behavior: "smooth", block: "center" })
    })
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="relative">
        <WanderingBee kind="butterfly" />
        <h1 className={cn(pixelFont.className, "text-3xl sm:text-4xl md:text-6xl mb-2 text-gray-900 dark:text-white flex flex-wrap items-center gap-2 sm:gap-3 md:gap-4")}>
          Patterns
          <img src="/textures/critters/deer.gif" alt="" width={64} height={64} className="w-24 h-24 sm:w-32 sm:h-32 md:w-44 md:h-44 object-contain shrink-0" aria-hidden="true" />
        </h1>
        <p className="text-[13px] text-gray-500 dark:text-[#666] mb-6">
          Coverage and review health by technique.
        </p>
      </div>

      <div className={cn(pixelFont.className, "mb-6 flex w-fit gap-1")}>
        <button
          type="button"
          onClick={() => setView("list")}
          className={cn("px-4 py-1.5 text-[11px] transition-colors", view === "list" ? MC_PANEL_RECESSED : MC_PANEL)}
        >
          List
        </button>
        <button
          type="button"
          onClick={() => setView("graph")}
          className={cn("px-4 py-1.5 text-[11px] transition-colors", view === "graph" ? MC_PANEL_RECESSED : MC_PANEL)}
        >
          Graph
        </button>
      </div>

      {view === "list" && (
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-gray-500 dark:text-[#888]">
          {([
            ["solved", "Solved"],
            ["due", "Due for review"],
            ["struggling", "Struggling"],
            ["not-solved", "Not solved"],
          ] as const).map(([key, label]) => (
            <span key={key} className="flex items-center gap-1.5">
              <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", STATUS_DOT[key])} />
              {label}
            </span>
          ))}
        </div>
      )}

      {view === "graph" ? (
        <PatternsGraph patterns={patterns} onSelectPattern={openFromGraph} />
      ) : (
        <div className="no-scrollbar max-h-[65vh] overflow-y-auto pr-1">
        <Accordion type="multiple" value={openIds} onValueChange={setOpenIds} className="space-y-2">
          {patterns.map((pat) => {
            const pct = pat.total ? Math.round((pat.solved / pat.total) * 100) : 0
            return (
              <AccordionItem
                key={pat.id}
                value={pat.id}
                ref={(el) => {
                  if (el) itemRefs.current.set(pat.id, el)
                }}
                className="border border-gray-200 dark:border-white/[0.08] rounded-[12px] px-4 bg-white dark:bg-white/[0.03]"
              >
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex-1 min-w-0 pr-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[14px] font-medium text-gray-900 dark:text-[rgba(255,255,255,0.9)] break-words">
                        {pat.name}
                      </span>
                      <span className="text-[12px] text-gray-500 dark:text-[#888] shrink-0 tabular-nums">
                        {pat.solved} / {pat.total}
                        {pat.due > 0 && <span className="ml-2 text-[#5555ff] dark:text-[#8888ff]">· {pat.due} due</span>}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-gray-100 dark:bg-white/[0.06] overflow-hidden">
                      <div className="h-full rounded-full bg-gray-900 dark:bg-white transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <ul className="divide-y divide-gray-100 dark:divide-white/[0.05]">
                    {pat.problems.map((p) => (
                      <li key={p.slug} className="flex items-center justify-between gap-3 py-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full shrink-0",
                              STATUS_DOT[
                                p.status === "not-solved" ? "not-solved" : p.struggling ? "struggling" : p.due ? "due" : "solved"
                              ]
                            )}
                            title={
                              p.status === "not-solved"
                                ? "Not solved"
                                : p.struggling
                                ? "Struggling"
                                : p.due
                                ? "Due for review"
                                : "Solved"
                            }
                          />
                          {p.status === "solved" && p.problemId ? (
                            <Link
                              href={`/problems?selected=${p.problemId}`}
                              className="text-[13px] text-gray-900 dark:text-[rgba(255,255,255,0.85)] hover:underline truncate"
                            >
                              {p.name}
                            </Link>
                          ) : (
                            <a
                              href={p.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[13px] text-gray-500 dark:text-[#888] hover:text-gray-900 dark:hover:text-white flex items-center gap-1 truncate"
                            >
                              {p.name}
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          )}
                        </div>
                        <span className={`text-[11px] font-medium shrink-0 ${DIFF_COLOR[p.difficulty] ?? ""}`}>
                          {p.difficulty}
                        </span>
                      </li>
                    ))}
                  </ul>
                </AccordionContent>
              </AccordionItem>
            )
          })}
        </Accordion>
        </div>
      )}

      {view === "list" && (
        <div className="flex items-end justify-end gap-1 mt-4 pr-16" aria-hidden="true">
          <img src="/textures/plants/grass_tall.png" alt="" width={20} height={20} style={{ imageRendering: "pixelated" }} className="opacity-80" />
          <img src="/textures/plants/fern.png" alt="" width={20} height={20} style={{ imageRendering: "pixelated" }} className="opacity-80" />
          <img
            src="/textures/critters/cat-sleeping.gif"
            alt=""
            width={64}
            height={52}
            className="opacity-90"
            title="all caught up, take a nap"
          />
          <img src="/textures/plants/grass_tall_flowering.png" alt="" width={20} height={20} style={{ imageRendering: "pixelated" }} className="opacity-80" />
          <img src="/textures/plants/grass_tall.png" alt="" width={20} height={20} style={{ imageRendering: "pixelated" }} className="opacity-80" />
        </div>
      )}
    </div>
  )
}
