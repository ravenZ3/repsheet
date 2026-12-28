import { Silkscreen } from "next/font/google"

// Shared Repsheet look. Type has three jobs:
//   pixel font: the logo and big numbers only (it is hard to read small)
//   Merriweather: headings and reading text
//   sans (Geist): controls, buttons, small labels
// plus the dark glass panel. Buttons are .pill-btn and .pill-btn-dim (globals.css).

export const pixelFont = Silkscreen({ weight: ["400", "700"], subsets: ["latin"] })

export const GLASS_PANEL =
  "bg-white/[0.03] border border-white/[0.08] backdrop-blur-3xl rounded-[16px] shadow-2xl"

export const SERIF = "[font-family:var(--font-merriweather)]"

export const PAGE_TITLE = "text-3xl italic font-bold text-white [font-family:var(--font-merriweather)]"

// Headings of cards and panels.
export const CARD_TITLE =
  "text-[14px] font-bold text-gray-900 dark:text-[rgba(255,255,255,0.95)] [font-family:var(--font-merriweather)]"

// Text on buttons and toggles.
export const BTN_TEXT = "text-[13px] font-medium"

export const FIELD_LABEL = "block text-[13px] italic text-gray-300 [font-family:var(--font-merriweather)]"

export const FIELD_INPUT =
  "rounded-none bg-black/30 text-white/90 border border-white/10 focus-visible:ring-0 " +
  "focus-visible:border-white/30 text-[13px] h-9"
