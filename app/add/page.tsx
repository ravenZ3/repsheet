"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select"
import { toast } from "sonner"
import { motion } from "framer-motion"
import { AlertCircle, Loader2, Search } from "lucide-react"
import { format } from "date-fns"
import CategoryAutocomplete from "@/components/CategoryAutocomplete"
import { resolveAutofillTarget, mapAutofillResult, type Difficulty } from "@/lib/autofill"
import { cn } from "@/lib/utils"
import { FIELD_INPUT, FIELD_LABEL, GLASS_PANEL, MC_BTN, MC_BTN_DARK, PAGE_TITLE, pixelFont } from "@/lib/ui"

const DIFFICULTY_OPTIONS: Difficulty[] = ["Easy", "Medium", "Hard"]
const MAX_LINK_LENGTH = 200

interface FormState {
  name: string
  platform: string
  link: string
  difficulty: Difficulty
  isStuck: boolean
  category: string
  dateSolved: string
}

type FormErrors = Partial<Record<keyof FormState | "form", string>>

const emptyForm = (): FormState => ({
  name: "",
  platform: "",
  link: "",
  difficulty: "Medium",
  isStuck: false,
  category: "",
  dateSolved: format(new Date(), "yyyy-MM-dd"),
})

function validate(form: FormState): FormErrors {
  const errors: FormErrors = {}
  if (!form.name.trim()) errors.name = "Problem name is required"
  if (!form.category.trim()) errors.category = "Add at least one category"
  if (form.link && !/^https?:\/\//i.test(form.link)) errors.link = "Link must start with http:// or https://"
  if (form.dateSolved && isNaN(new Date(form.dateSolved).getTime())) errors.dateSolved = "Invalid date"
  return errors
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={`${id}-error`} className="flex items-center gap-1 text-[12px] text-rose-400">
      <AlertCircle className="h-3.5 w-3.5" />
      {message}
    </p>
  )
}

function Field({
  id,
  label,
  value,
  onChange,
  placeholder,
  required,
  type = "text",
  maxLength,
  error,
}: {
  id: keyof FormState
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
  type?: "text" | "date"
  maxLength?: number
  error?: string
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={FIELD_LABEL}>
        {label} {required && <span className="text-rose-400">*</span>}
      </label>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        className={cn(FIELD_INPUT, error && "border-rose-500/60")}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <FieldError id={id} message={error} />
    </div>
  )
}

export default function AddProblemPage() {
  const router = useRouter()
  const [lookup, setLookup] = useState("")
  const [form, setForm] = useState<FormState>(emptyForm)
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [fetching, setFetching] = useState(false)

  const set = <K extends keyof FormState>(name: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [name]: value }))
    setErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  const autofill = async () => {
    const target = resolveAutofillTarget(lookup)
    if (!target.ok) {
      toast.error(target.error)
      return
    }
    setFetching(true)
    try {
      const response = await fetch(target.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: target.identifier }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok || !result?.success || !result.data) {
        throw new Error(result?.error || "Couldn't find that problem")
      }
      const fields = mapAutofillResult(result.data)
      setForm((prev) => ({ ...prev, ...fields, category: fields.category || prev.category }))
      setErrors({})
      toast.success(`Found "${fields.name}"`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't find that problem")
    } finally {
      setFetching(false)
    }
  }

  const submit = async () => {
    const found = validate(form)
    if (Object.keys(found).length > 0) {
      setErrors(found)
      return
    }
    setSubmitting(true)
    setErrors({})
    try {
      const response = await fetch("/api/problem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          platform: form.platform.trim() || "Other",
          link: form.link.trim(),
          difficulty: form.difficulty,
          isStuck: form.isStuck,
          category: form.category.split(",").map((t) => t.trim()).filter(Boolean),
          dateSolved: form.dateSolved || undefined,
        }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok || result?.success === false) {
        throw new Error(result?.message || result?.error || "Couldn't save the problem")
      }
      toast.success(`Added "${form.name.trim()}"`)
      // Open the problem just added rather than a review page that may not
      // show it yet.
      const id = result?.problem?.id
      router.push(id ? `/problems?selected=${id}` : "/problems")
    } catch (err) {
      const message = err instanceof Error ? err.message : "Couldn't save the problem"
      setErrors({ form: message })
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full pb-20">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto mt-6 max-w-xl"
      >
        <h1 className={cn(PAGE_TITLE, "mb-1")}>Add a problem</h1>
        <p className="mb-6 text-[13px] text-gray-400">
          Paste a LeetCode or Codeforces link to fill everything in, or enter it by hand.
        </p>

        <form
          className={cn(GLASS_PANEL, "relative overflow-hidden p-6 md:p-8 space-y-5")}
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
          noValidate
        >
          <div className="pointer-events-none absolute left-0 right-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/[0.12] to-transparent" />

          {errors.form && (
            <div className="flex items-center gap-2 border-l-4 border-rose-400 bg-rose-500/10 px-3 py-2 text-[13px] text-rose-300">
              <AlertCircle className="h-4 w-4" />
              {errors.form}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="lookup" className={FIELD_LABEL}>
              Find problem
            </label>
            <div className="flex gap-2">
              <Input
                id="lookup"
                value={lookup}
                onChange={(e) => setLookup(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    if (!fetching) autofill()
                  }
                }}
                placeholder="two-sum, 1, 4A, or a problem link"
                maxLength={MAX_LINK_LENGTH}
                className={cn(FIELD_INPUT, "flex-1")}
              />
              <button
                type="button"
                onClick={autofill}
                disabled={fetching || !lookup.trim()}
                className={cn(MC_BTN, pixelFont.className, "flex h-9 min-w-[112px] items-center justify-center gap-1.5 px-3 text-[10px] uppercase tracking-wide")}
              >
                {fetching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                {fetching ? "Finding" : "Auto-fill"}
              </button>
            </div>
            <p className="text-[12px] text-gray-500">Optional. Press Enter to look it up.</p>
          </div>

          <div className="h-px bg-white/[0.06]" />

          <Field
            id="name"
            label="Problem name"
            value={form.name}
            onChange={(v) => set("name", v)}
            placeholder="Two Sum"
            required
            maxLength={100}
            error={errors.name}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              id="platform"
              label="Platform"
              value={form.platform}
              onChange={(v) => set("platform", v)}
              placeholder="LeetCode, Codeforces..."
              maxLength={50}
              error={errors.platform}
            />
            <div className="space-y-1.5">
              <label htmlFor="difficulty" className={FIELD_LABEL}>
                Difficulty
              </label>
              <Select value={form.difficulty} onValueChange={(v: Difficulty) => set("difficulty", v)}>
                <SelectTrigger id="difficulty" className={cn(FIELD_INPUT, "w-full")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-none border-white/10 bg-[#111] text-[13px] text-white/90">
                  {DIFFICULTY_OPTIONS.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Field
            id="link"
            label="Link"
            value={form.link}
            onChange={(v) => set("link", v)}
            placeholder="https://..."
            maxLength={MAX_LINK_LENGTH}
            error={errors.link}
          />

          <CategoryAutocomplete
            id="category"
            value={form.category}
            onChange={(v) => set("category", v)}
            error={errors.category}
          />

          <div className="grid items-end gap-5 sm:grid-cols-2">
            <Field
              id="dateSolved"
              label="Date solved"
              value={form.dateSolved}
              onChange={(v) => set("dateSolved", v)}
              type="date"
              error={errors.dateSolved}
            />
            <button
              type="button"
              onClick={() => set("isStuck", !form.isStuck)}
              aria-pressed={form.isStuck}
              className={cn(
                form.isStuck ? MC_BTN_DARK : MC_BTN,
                pixelFont.className,
                "h-9 text-[10px] uppercase tracking-wide",
                form.isStuck && "text-rose-300"
              )}
            >
              {form.isStuck ? "Stuck: yes" : "Mark as stuck"}
            </button>
          </div>

          <div className="flex justify-end gap-3 border-t border-white/[0.06] pt-5">
            <button
              type="button"
              onClick={() => {
                setForm(emptyForm())
                setLookup("")
                setErrors({})
              }}
              disabled={submitting}
              className={cn(MC_BTN_DARK, pixelFont.className, "h-9 px-4 text-[10px] uppercase tracking-wide")}
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => router.back()}
              disabled={submitting}
              className={cn(MC_BTN_DARK, pixelFont.className, "h-9 px-4 text-[10px] uppercase tracking-wide")}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={cn(MC_BTN, pixelFont.className, "flex h-9 items-center gap-2 px-5 text-[10px] uppercase tracking-wide")}
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {submitting ? "Saving" : "Save problem"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}
