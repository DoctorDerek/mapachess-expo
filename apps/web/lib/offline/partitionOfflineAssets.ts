import type { PrecacheEntry } from "serwist"
import { CHARACTER_PACK_ROOT } from "@/assets/characterArtPaths"
import { CHESS_APPEARANCE_PACK_ROOT } from "@/assets/chessAppearancePaths"

export type OfflineFile = Readonly<{
  url: string
  key: string
  integrity: string
}>

export function finalizedAfterPrerender(path: string) {
  return path.endsWith("/_ssgManifest.js")
}

export const SELECTED_ART_CACHE = "mapachess-selected-art"

const isOptionalArtwork = (path: string) =>
  path.startsWith("/generated/presentation-assets/") ||
  path.startsWith(CHESS_APPEARANCE_PACK_ROOT + "/") ||
  path.startsWith("/input-prompts/") ||
  (path.startsWith("/generated/first-arrival/") &&
    path !== "/generated/first-arrival/ice-cream.png")

export default function partitionOfflineAssets(
  entries: readonly (string | PrecacheEntry)[],
  origin: string,
) {
  const core: (string | PrecacheEntry)[] = []
  const art = new Map<string, OfflineFile>()
  for (const entry of entries) {
    const url = new URL(typeof entry === "string" ? entry : entry.url, origin)
    if (url.origin !== origin) continue
    if (!isOptionalArtwork(url.pathname)) {
      core.push(entry)
      continue
    }
    const source = url.href
    if (
      typeof entry !== "string" &&
      entry.revision &&
      !url.pathname.startsWith(CHARACTER_PACK_ROOT + "/") &&
      !url.pathname.startsWith(CHESS_APPEARANCE_PACK_ROOT + "/")
    )
      url.searchParams.set("revision", entry.revision)
    art.set(url.pathname, {
      url: source,
      key: url.href,
      integrity: typeof entry === "string" ? "" : (entry.integrity ?? ""),
    })
  }
  return { core, art }
}
