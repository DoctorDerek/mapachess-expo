import { ImageResponse } from "next/og"
import { faviconEdge } from "./installedGame"

export default function renderMapachessIcon(edge: number) {
  const scale = edge / faviconEdge
  return new ImageResponse(
    <div
      tw={`flex h-full w-full items-center justify-center border-[${6 * scale}px] border-[#1e1e1e] bg-[#a77e18] text-[${40 * scale}px] font-black text-[#1e1e1e]`}
    >
      M
    </div>,
    { width: edge, height: edge },
  )
}
