import { HERO_BODY_IDLE_BOUNDS, HERO_IDLE_GEOMETRY } from "./heroCatalog.js"

type ArtworkBounds = Readonly<{ width: number; height: number }>
type ArtworkPlacement = Readonly<{
  x: number
  y: number
  width: number
  height: number
}>

export default function profileCardCharacterLayout({
  width,
  height,
  heroBounds,
  animalBounds,
}: Readonly<{
  width: number
  height: number
  heroBounds: ArtworkPlacement
  animalBounds: ArtworkBounds | null
}>): Readonly<{
  hero: ArtworkPlacement
  animal: ArtworkPlacement | null
  ground: Readonly<{ x: number; y: number; radiusX: number; radiusY: number }>
}> {
  const floor = Math.round(height * 0.88)
  const heroScale = Math.max(
    1,
    Math.floor(
      Math.min(
        (height * 0.76) / HERO_BODY_IDLE_BOUNDS.height,
        width / HERO_IDLE_GEOMETRY.width,
      ),
    ),
  )
  const bodyCenter = HERO_BODY_IDLE_BOUNDS.x + HERO_BODY_IDLE_BOUNDS.width / 2
  const preferredOrigin =
    width * (animalBounds === null ? 0.5 : 0.4) - bodyCenter * heroScale
  const originX = Math.max(
    0,
    Math.min(
      width - HERO_IDLE_GEOMETRY.width * heroScale,
      Math.round(preferredOrigin),
    ),
  )
  const originY =
    floor - (HERO_BODY_IDLE_BOUNDS.y + HERO_BODY_IDLE_BOUNDS.height) * heroScale
  const animalScale =
    animalBounds === null
      ? 1
      : Math.max(
          1,
          Math.floor(
            Math.min(
              (height * 0.28) / animalBounds.height,
              (width * 0.32) / animalBounds.width,
            ),
          ),
        )
  return {
    hero: {
      x: originX + heroBounds.x * heroScale,
      y: originY + heroBounds.y * heroScale,
      width: heroBounds.width * heroScale,
      height: heroBounds.height * heroScale,
    },
    animal:
      animalBounds === null
        ? null
        : {
            x: Math.round(
              width * 0.73 - (animalBounds.width * animalScale) / 2,
            ),
            y: floor - animalBounds.height * animalScale,
            width: animalBounds.width * animalScale,
            height: animalBounds.height * animalScale,
          },
    ground: {
      x: width * 0.5,
      y: floor,
      radiusX: width * 0.32,
      radiusY: height * 0.021,
    },
  }
}
