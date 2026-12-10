import createRetainedRelease from "@/lib/offline/createRetainedRelease"

function retainedArtPack(databaseName: string) {
  return createRetainedRelease(databaseName, "verified-pack", (value) =>
    value instanceof ArrayBuffer ? value : undefined,
  )
}

export const retainedChessAppearance = retainedArtPack(
  "mapachess-chess-appearance",
)
export const retainedCharacterArt = retainedArtPack("mapachess-character-art")
