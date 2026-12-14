import { faviconEdge } from "@/lib/offline/installedGame"
import renderMapachessIcon from "@/lib/offline/renderMapachessIcon"

export const size = {
  width: faviconEdge,
  height: faviconEdge,
}

export const contentType = "image/png"

export default function Icon() {
  return renderMapachessIcon(size.width)
}
