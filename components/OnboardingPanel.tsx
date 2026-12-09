"use client"

import { useState } from "react"
import Link from "next/link"
import { AlertCircle, ArrowRight, Check, Loader2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import ExtensionCallout from "@/components/ExtensionCallout"
import { connectAndSync, type SyncResult, type SyncStep } from "@/lib/syncClient"
import { cn } from "@/lib/utils"
import { FIELD_INPUT, FIELD_LABEL, GLASS_PANEL, MC_BTN, PAGE_TITLE, pixelFont } from "@/lib/ui"

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`

function Summary({ result }: { result: SyncResult }) {
  return (
    <div className="space-y-3" role="status">
      <ul className="space-y-2">
        {result.platforms.map((p) => (
          <li key={p.platform} className="flex items-start gap-2 text-[14px] text-gray-200">
            {p.error ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            ) : (
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#4ade80]" />
            )}
            <span>
              <span className="text-white">{p.platform}:</span>{" "}
              {p.error
                ? p.error
                : `imported ${plural(p.synced, "problem", "problems")}` +
                  (p.skipped > 0 ? `, ${p.skipped.toLocaleString("en-US")} already here` : "")}
            </span>
          </li>
        ))}
      </ul>
      {result.warnings.map((w) => (
        <p key={w} className="border-l-4 border-[#facc15] bg-[#facc15]/5 px-3 py-2 text-[13px] text-gray-300">
          {w}
        </p>
      ))}
      {result.synced > 0 && (
        <p className="text-[13px] text-gray-400">
          Each problem is scheduled from the day you solved it. Reviews come in daily batches, oldest first.
        </p>
      )}
    </div>
  )
}

export default function OnboardingPanel() {
  const [leetcode, setLeetcode] = useState("")
  const [codeforces, setCodeforces] = useState("")
  const [step, setStep] = useState<SyncStep | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<SyncResult | null>(null)

  const syncing = step !== null
  const canSync = !!(leetcode.trim() || codeforces.trim()) && !syncing

  const handleSync = async () => {
    setError(null)
    try {
      const out = await connectAndSync({ leetcodeUsername: leetcode, codeforcesHandle: codeforces }, setStep)
      setResult(out)
    } catch (e) {
      setError((e as Error).message || "Sync failed")
    } finally {
      setStep(null)
    }
  }

  const btn = cn(MC_BTN, pixelFont.className, "inline-flex h-9 items-center justify-center gap-2 px-4 text-[10px] uppercase tracking-wide")

  return (
    <div className="mx-auto mt-10 max-w-xl px-4 pb-16">
      <h1 className={PAGE_TITLE}>Welcome to Repsheet</h1>
      <p className="mb-6 mt-2 text-[14px] text-gray-400">
        Repsheet brings back problems you have solved right before you would forget them, so the patterns stick.
      </p>

      <div className={cn(GLASS_PANEL, "space-y-5 p-6 md:p-8")}>
        {result ? (
          <>
            <Summary result={result} />
            <div className="flex flex-wrap gap-3">
              {result.synced > 0 ? (
                <a href="/review" className={btn}>
                  Start reviewing <ArrowRight className="h-3.5 w-3.5" />
                </a>
              ) : (
                <Link href="/add" className={btn}>
                  Add a problem <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
              <a href="/dashboard" className={cn(btn, "bg-[#3a3a3a] hover:bg-[#474747]")}>
                Open dashboard
              </a>
            </div>
          </>
        ) : (
          <>
            <div>
              <p className="text-[15px] text-white [font-family:var(--font-merriweather)]">Import what you have solved</p>
              <p className="mt-1 text-[13px] text-gray-400">Enter one or both handles. Nothing is posted to your accounts.</p>
            </div>
            <form
              className="max-w-sm space-y-4"
              onSubmit={(e) => {
                e.preventDefault()
                if (canSync) handleSync()
              }}
            >
              <div className="space-y-1.5">
                <label htmlFor="lc-handle" className={FIELD_LABEL}>LeetCode username</label>
                <Input id="lc-handle" value={leetcode} onChange={(e) => setLeetcode(e.target.value)} disabled={syncing} className={FIELD_INPUT} autoComplete="off" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="cf-handle" className={FIELD_LABEL}>Codeforces handle</label>
                <Input id="cf-handle" value={codeforces} onChange={(e) => setCodeforces(e.target.value)} disabled={syncing} className={FIELD_INPUT} autoComplete="off" />
              </div>
              <button type="submit" disabled={!canSync} className={cn(btn, "w-full")}>
                {syncing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {syncing ? "Importing" : "Connect and import"}
              </button>
              <p aria-live="polite" className="min-h-[1.25rem] text-[13px] text-gray-400">
                {step ? `${step}...` : ""}
              </p>
              {error && (
                <p className="flex items-center gap-2 border-l-4 border-rose-400 bg-rose-500/10 px-3 py-2 text-[13px] text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {error}
                </p>
              )}
            </form>
            <Link
              href="/add"
              className="inline-flex items-center gap-1 text-[13px] text-gray-400 transition-colors hover:text-white"
            >
              or add your first problem by hand
              <ArrowRight className="h-3 w-3" />
            </Link>
          </>
        )}
        <ExtensionCallout />
      </div>
    </div>
  )
}
