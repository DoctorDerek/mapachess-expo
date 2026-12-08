import createRetainedRelease from "@/lib/offline/createRetainedRelease"

const retainedChessAppearance = createRetainedRelease(
  "mapachess-chess-appearance",
  "verified-pack",
  (value) => (value instanceof ArrayBuffer ? value : undefined),
)

export default retainedChessAppearance
