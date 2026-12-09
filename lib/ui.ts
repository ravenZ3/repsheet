import { Silkscreen } from "next/font/google"

// Shared Repsheet look. Type has three jobs:
//   pixel font: the logo and big numbers only (it is hard to read small)
//   Merriweather: headings and reading text
//   sans (Geist): controls, buttons, small labels
// plus Minecraft-style bevelled buttons and the dark glass panel.

export const pixelFont = Silkscreen({ weight: ["400", "700"], subsets: ["latin"] })

// Grey stone button: light bevel top/left, dark bevel bottom/right, hard black
// shadow. Pressing swaps the bevel so it reads as pushed in.
export const MC_BTN =
  "rounded-none bg-[#8b8b8b] text-white [text-shadow:1px_1px_0_#3f3f3f] " +
  "shadow-[inset_2px_2px_0_0_#ffffff66,inset_-2px_-2px_0_0_#00000066,2px_2px_0_0_#000] " +
  "hover:bg-[#9d9d9d] hover:text-white " +
  "active:shadow-[inset_-2px_-2px_0_0_#ffffff66,inset_2px_2px_0_0_#00000066,2px_2px_0_0_#000] active:translate-y-[1px] " +
  "disabled:opacity-50 disabled:pointer-events-none"

// Same bevel, darker and sunken: secondary actions and "on" toggles.
export const MC_BTN_DARK =
  "rounded-none bg-[#3a3a3a] text-gray-200 " +
  "shadow-[inset_-2px_-2px_0_0_#ffffff22,inset_2px_2px_0_0_#00000080,2px_2px_0_0_#000] " +
  "hover:bg-[#474747] hover:text-white active:translate-y-[1px] " +
  "disabled:opacity-50 disabled:pointer-events-none"

export const GLASS_PANEL =
  "bg-white/[0.03] border border-white/[0.08] backdrop-blur-3xl rounded-[16px] shadow-2xl"

export const SERIF = "[font-family:var(--font-merriweather)]"

export const PAGE_TITLE = "text-3xl italic font-bold text-white [font-family:var(--font-merriweather)]"

// Headings of cards and panels.
export const CARD_TITLE =
  "text-[14px] font-bold text-gray-900 dark:text-[rgba(255,255,255,0.95)] [font-family:var(--font-merriweather)]"

// Text on bevelled buttons and toggles.
export const BTN_TEXT = "text-[13px] font-medium"

export const FIELD_LABEL = "block text-[13px] italic text-gray-300 [font-family:var(--font-merriweather)]"

export const FIELD_INPUT =
  "rounded-none bg-black/30 text-white/90 border border-white/10 focus-visible:ring-0 " +
  "focus-visible:border-white/30 text-[13px] h-9"
