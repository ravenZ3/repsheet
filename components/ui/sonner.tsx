"use client"

import { Silkscreen } from "next/font/google"
import { Toaster as Sonner, ToasterProps } from "sonner"

const pixelFont = Silkscreen({ weight: "400", subsets: ["latin"] })

// Toasts styled like the rest of Repsheet: a square dark panel with the
// Minecraft-style bevel and hard black drop shadow, a pixel-font title, and a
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
        title: `${pixelFont.className} !text-[11px] !tracking-wide !uppercase`,
        description: "!text-[13px] !text-gray-300",
        success: "!border-l-[#4ade80]",
        error: "!border-l-[#f87171]",
        warning: "!border-l-[#facc15]",
        info: "!border-l-[#60a5fa]",
        closeButton: "!rounded-none !bg-[#3a3a3a] !border-black !text-white",
        actionButton: "!rounded-none !bg-[#8b8b8b] !text-white",
      },
    }}
    {...props}
  />
)

export { Toaster }
