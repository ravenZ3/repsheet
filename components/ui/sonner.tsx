"use client"

import { Toaster as Sonner, ToasterProps } from "sonner"

// Toasts styled like the rest of Repsheet: a square dark panel with the
// Minecraft-style bevel and hard black drop shadow, a serif title, and a
// colored left edge for the kind of message.
const PANEL =
  "!rounded-none !border-0 !bg-[#1a1a1a] !text-white " +
  "!shadow-[inset_2px_2px_0_0_#ffffff22,inset_-2px_-2px_0_0_#00000080,3px_3px_0_0_#000]"

const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    theme="dark"
    toastOptions={{
      classNames: {
        toast: `${PANEL} !border-l-4 !border-l-[#8b8b8b] !gap-3 !py-3 !px-4`,
        title: "!text-[14px] [font-family:var(--font-merriweather)]",
        description: "!text-[13px] !text-gray-300",
        success: "!border-l-[#4ade80]",
        error: "!border-l-[#f87171]",
        warning: "!border-l-[#facc15]",
        info: "!border-l-[#60a5fa]",
        closeButton: "!rounded-full !bg-[#0f1016] !border-[#3a3d47] !text-white",
        actionButton: "!rounded-full !border !border-solid !border-[#3a3d47] !bg-[#0f1016] !px-3 !text-white",
      },
    }}
    {...props}
  />
)

export { Toaster }
